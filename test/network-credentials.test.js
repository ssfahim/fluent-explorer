const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { keyring, metadata, networkConfig, withCredsFile } = require('../network-credentials');

const sample = { type: 'smb', host: 'example.invalid', share: 'My Share', user: 'sample', domain: 'WORKGROUP' };
const fakePassword = 'example-only / spaces & $';

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'fluent-network-test-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return { current: path.join(dir, 'winex-networks.json'), legacy: path.join(dir, 'win-explorer-networks.json') };
}

test('keeps bookmarks but scrubs current and legacy plaintext before returning them', async t => {
  const { current, legacy } = await fixture(t);
  await fs.writeFile(current, JSON.stringify({ locations: [{ ...sample, pass: fakePassword, password: fakePassword }] }));
  await fs.writeFile(legacy, JSON.stringify({ locations: [{ ...sample, name: 'older', pass: fakePassword }] }));
  const bookmarks = networkConfig(current, legacy);
  const [loc, old] = await bookmarks.list();
  assert.equal(old.name, 'older');
  assert.notEqual(old.id, loc.id);
  assert.equal(loc.host, sample.host);
  assert.equal(loc.share, sample.share);
  assert.match(loc.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(JSON.parse(await fs.readFile(current, 'utf8')), { locations: [loc, old] });
  assert.equal((await fs.stat(current)).mode & 0o777, 0o600);
  await assert.rejects(fs.access(legacy), { code: 'ENOENT' });
  await bookmarks.put({ ...loc, pass: fakePassword, remembered: true });
  const stored = await fs.readFile(current, 'utf8');
  assert.ok(!stored.includes(fakePassword));
  assert.deepEqual((await networkConfig(current, legacy).list())[0], { ...loc, remembered: true });
  await bookmarks.remove(loc.id);
  assert.deepEqual(await bookmarks.list(), [old]);
});

test('migrates legacy-only bookmark metadata and does not overwrite an unreadable config', async t => {
  const { current, legacy } = await fixture(t);
  await fs.writeFile(legacy, JSON.stringify({ locations: [{ ...sample, pass: fakePassword }] }));
  const [loc] = await networkConfig(current, legacy).list();
  assert.equal(loc.host, sample.host);
  assert.equal(Object.hasOwn(loc, 'pass'), false);
  await assert.rejects(fs.access(legacy), { code: 'ENOENT' });
  await fs.writeFile(current, 'not valid JSON');
  await assert.rejects(networkConfig(current, legacy).list(), SyntaxError);
  assert.equal(await fs.readFile(current, 'utf8'), 'not valid JSON');
});

test('credentials file is private, absent for guest, and cleaned up after use or failure', async () => {
  let written;
  await withCredsFile({ ...sample, pass: fakePassword }, async file => {
    written = file;
    assert.equal((await fs.stat(file)).mode & 0o777, 0o600);
    assert.equal((await fs.stat(path.dirname(file))).mode & 0o777, 0o700);
    assert.ok((await fs.readFile(file, 'utf8')).includes(`password=${fakePassword}\n`));
  });
  await assert.rejects(fs.access(written), { code: 'ENOENT' });
  assert.equal(await withCredsFile({}, async file => file), undefined);
  await assert.rejects(withCredsFile({ ...sample, pass: 'literal\nline' }, async () => assert.fail()), /Invalid network credential field/);
  await assert.rejects(withCredsFile({ ...sample, pass: fakePassword }, async file => {
    written = file;
    throw new Error('helper failed');
  }), /helper failed/);
  await assert.rejects(fs.access(written), { code: 'ENOENT' });
});

test('Secret Service sends the password through stdin and fails closed when absent', async () => {
  const loc = { ...sample, id: 'testing-keyring-identity' };
  function helper(cmd, args, opts) {
    assert.equal(cmd, 'secret-tool');
    assert.equal(args.includes(fakePassword), false);
    assert.equal(Object.hasOwn(opts, 'env'), false);
    const child = new EventEmitter();
    child.stdin = new PassThrough();
    child.stdout = new PassThrough();
    child.stdin.once('data', data => assert.equal(data.toString(), fakePassword));
    queueMicrotask(() => {
      if (args[0] === 'lookup') child.stdout.end(fakePassword);
      child.emit('close', 0);
    });
    return child;
  }
  assert.deepEqual(await keyring(loc, 'store', fakePassword, helper), { ok: true });
  assert.deepEqual(await keyring(loc, 'lookup', undefined, helper), { ok: true, password: fakePassword });
  assert.deepEqual(await keyring(loc, 'lookup', undefined, () => {
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    queueMicrotask(() => child.emit('error', new Error('test: no keyring utility')));
    return child;
  }), { ok: false });
  assert.equal(Object.hasOwn(metadata({ ...loc, pass: fakePassword }), 'pass'), false);
});

test('round-trips through a real Secret Service when explicitly run in a disposable test session', {
  skip: process.env.FLUENT_TEST_PRIVATE_KEYRING !== '1',
}, async () => {
  const loc = { ...sample, id: require('node:crypto').randomUUID() };
  try {
    assert.deepEqual(await keyring(loc, 'store', fakePassword), { ok: true });
    assert.deepEqual(await keyring(loc, 'lookup'), { ok: true, password: fakePassword });
  } finally {
    assert.deepEqual(await keyring(loc, 'clear'), { ok: true });
  }
  assert.deepEqual(await keyring(loc, 'lookup'), { ok: false });
});
