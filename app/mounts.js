// Where network shares are mounted. Never under /tmp: another user could create the same
// predictable name there first (a symlink), and the root mount would land wherever it points.
// Mount points live in a folder only this user can open (0700): $XDG_RUNTIME_DIR/winex-mounts
// (per login, cleared at logout like the mounts themselves), else ~/.cache/winex-mounts.
const fs = require('fs');
const path = require('path');

function mountDir(env = process.env, home = require('os').homedir()) {
  return path.join(env.XDG_RUNTIME_DIR || path.join(home, '.cache'), 'winex-mounts');
}

// One safe path component: no slashes, nothing that starts with a dot.
const mountName = s => String(s == null ? '' : s).replace(/[^a-zA-Z0-9.-]/g, '_').replace(/^\./, '_') || '_';

// The mount point for one share, made if missing. Throws (never mounts) when the folder or the
// mount point is a symlink, not a directory, or not this user's.
async function privateMountPoint(dir, kind, host, share, uid = process.getuid()) {
  const own = async (p, what) => {
    const st = await fs.promises.lstat(p);
    if (st.isSymbolicLink() || !st.isDirectory() || st.uid !== uid) throw new Error(`refusing an unsafe ${what}: ${p}`);
    return st;
  };
  await fs.promises.mkdir(dir, { recursive: true, mode: 0o700 });
  const st = await own(dir, 'mount folder');
  if (st.mode & 0o077) await fs.promises.chmod(dir, 0o700);
  const mp = path.join(dir, `${mountName(kind)}-${mountName(host)}-${mountName(share)}`);
  try { await fs.promises.mkdir(mp, { mode: 0o700 }); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  await own(mp, 'mount point');
  return mp;
}

// Mount points where `source` (e.g. //host/share, host:/export) is already mounted with one of
// `types`, read from the text of /proc/mounts. Only the kernel writes that table, so these are
// real mounts; the caller still checks it can open one before using it. CIFS names compare
// without case (the server name may come back in another case).
function existingMounts(text, source, types) {
  const unesc = s => s.replace(/\\([0-7]{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));
  const want = types.includes('cifs') ? source.toLowerCase() : source;
  const out = [];
  for (const ln of String(text || '').split('\n')) {
    const f = ln.split(' ');
    if (f.length < 3 || !types.includes(f[2])) continue;
    const src = unesc(f[0]);
    if ((types.includes('cifs') ? src.toLowerCase() : src) === want) out.push(unesc(f[1]));
  }
  return out;
}

module.exports = { mountDir, mountName, privateMountPoint, existingMounts };
