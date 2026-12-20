const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { randomUUID, createHash } = require('node:crypto');

const FIELDS = ['type', 'name', 'host', 'share', 'domain', 'user', 'mountPath'];
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

// Only these fields ever cross back into the renderer or onto disk.
function metadata(loc) {
  return Object.fromEntries(['id', ...FIELDS]
    .filter(key => typeof loc?.[key] === 'string')
    .map(key => [key, loc[key]]).concat(loc?.remembered === true ? [['remembered', true]] : []));
}

async function readConfig(file) {
  try {
    const data = JSON.parse(await fs.readFile(file, 'utf8'));
    if (!Array.isArray(data?.locations)) throw new Error('Invalid network bookmark file.');
    return data;
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    return null;
  }
}

async function writeConfig(file, data) {
  const dir = path.dirname(file);
  await fs.mkdir(dir, { recursive: true });
  const stage = await fs.mkdtemp(path.join(dir, '.winex-net-'));
  try {
    const next = path.join(stage, 'networks.json');
    await fs.writeFile(next, JSON.stringify(data, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    await fs.rename(next, file);
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
}

function networkConfig(file, legacyFile) {
  const initial = async () => {
    const current = await readConfig(file);
    const legacy = await readConfig(legacyFile);
    const used = new Set();
    const seen = new Set();
    const clean = { locations: [] };
    for (const item of [...(current?.locations || []), ...(legacy?.locations || [])]) {
      if (!item || typeof item !== 'object') continue;
      const loc = metadata(item);
      // A previous release could leave both names. Merge nonduplicate bookmarks before
      // deleting the legacy file; prefer the current copy when both have the same fields.
      const fingerprint = JSON.stringify(FIELDS.map(key => loc[key] ?? null));
      if (seen.has(fingerprint)) continue;
      seen.add(fingerprint);
      if (!UUID.test(loc.id || '') || used.has(loc.id)) loc.id = randomUUID();
      used.add(loc.id);
      clean.locations.push(loc);
    }
    if ((current || legacy) && JSON.stringify(current) !== JSON.stringify(clean)) await writeConfig(file, clean);
    if (legacy) await fs.unlink(legacyFile);
    return clean;
  };
  let queue = Promise.resolve();
  const serial = fn => {
    const result = queue.then(fn);
    queue = result.catch(() => {});
    return result;
  };
  let data;
  const state = async () => data ??= await initial();
  const change = fn => serial(async () => {
    const previous = await state();
    const next = { locations: fn(previous.locations) };
    await writeConfig(file, next);
    data = next;
    return next;
  });
  return {
    list: () => serial(async () => (await state()).locations.map(metadata)),
    get: id => serial(async () => (await state()).locations.find(loc => loc.id === id)),
    put: loc => change(items => {
      const clean = metadata(loc);
      const index = items.findIndex(item => item.id === clean.id);
      return index < 0 ? [...items, clean] : items.map((item, i) => i === index ? clean : item);
    }),
    remove: id => change(items => items.filter(item => item.id !== id)),
  };
}

function identity(loc) {
  return createHash('sha256').update(JSON.stringify([loc.id, loc.host, loc.share, loc.domain, loc.user])).digest('hex');
}

// Secret Service is optional. No plaintext or "basic text" fallback, no password in argv/env.
function keyring(loc, action, password, spawnCommand = spawn) {
  const args = [action];
  if (action === 'store') args.push('--label=Fluent Explorer SMB password');
  args.push('application', 'fluent-explorer', 'network-location', identity(loc));
  return new Promise(resolve => {
    const child = spawnCommand('secret-tool', args, { stdio: [action === 'store' ? 'pipe' : 'ignore', 'pipe', 'ignore'] });
    let output = '';
    let failed = false;
    const timeout = setTimeout(() => { failed = true; child.kill('SIGKILL'); }, 15000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', value => {
      if (action !== 'lookup' || failed) return;
      output += value;
      if (output.length > 4096) { failed = true; child.kill('SIGKILL'); }
    });
    child.once('error', () => { clearTimeout(timeout); resolve({ ok: false }); });
    child.once('close', code => {
      clearTimeout(timeout);
      resolve(failed || code !== 0 ? { ok: false } : { ok: true, ...(action === 'lookup' ? { password: output.replace(/\n$/, '') } : {}) });
    });
    if (action === 'store') {
      child.stdin.on('error', () => { failed = true; });
      child.stdin.end(password);
    }
  });
}

function validCredential(value) {
  return typeof value === 'string' && value.length <= 4096 && !/[\r\n\0]/.test(value);
}

async function withCredsFile(loc, fn) {
  if (!loc.user) return fn();
  const values = [loc.user, loc.pass ?? '', loc.domain || 'WORKGROUP'];
  if (!values.every(validCredential)) throw new Error('Invalid network credential field.');
  // Prefer the session's runtime directory (normally tmpfs); still use a private directory
  // and file on systems without one. A SIGKILL can prevent cleanup on either path.
  const runtime = process.env.XDG_RUNTIME_DIR;
  const base = runtime && path.isAbsolute(runtime) && await fs.stat(runtime)
    .then(s => s.isDirectory() && s.uid === process.getuid() && (s.mode & 0o077) === 0, () => false) ? runtime : await fs.access('/dev/shm', require('node:fs').constants.W_OK).then(() => '/dev/shm', () => os.tmpdir());
  const dir = await fs.mkdtemp(path.join(base, 'winex-smbcreds-'));
  try {
    const file = path.join(dir, 'credentials');
    const [user, pass, domain] = values;
    await fs.writeFile(file, `username=${user}\npassword=${pass}\ndomain=${domain}\n`, { mode: 0o600, flag: 'wx' });
    return await fn(file);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

module.exports = { metadata, networkConfig, keyring, identity, validCredential, withCredsFile };
