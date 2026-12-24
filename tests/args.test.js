// node --test tests/args.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { positional, launchRequest } = require('../app/args');

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'args-test-'));
fs.mkdirSync(path.join(base, 'Pics')); fs.writeFileSync(path.join(base, 'Pics', 'a.jpg'), '');
test.after(() => fs.rmSync(base, { recursive: true, force: true }));

test('flags and their values are not taken for paths', () => {
  assert.deepStrictEqual(positional(['--select', '/x.jpg', '--no-sandbox', '--remote-debugging-port=9', '/dir', '--fresh']), ['/dir']);
  assert.deepStrictEqual(positional(['--photos-reuse', '/f', '/i', '--photos', '/a', '/b']), []);
});

test('a folder opens; --fresh is read; relative paths use the launch folder', () => {
  assert.deepStrictEqual(launchRequest([path.join(base, 'Pics'), '--fresh']), { open: path.join(base, 'Pics'), reveal: null, fresh: true });
  assert.deepStrictEqual(launchRequest(['Pics'], base), { open: path.join(base, 'Pics'), reveal: null, fresh: false });
  assert.deepStrictEqual(launchRequest(['--open', 'Pics'], base).open, path.join(base, 'Pics'));
});

test('a file is shown in its folder; a file:// URI (menu entries) works', () => {
  const f = path.join(base, 'Pics', 'a.jpg');
  assert.strictEqual(launchRequest([f]).reveal, f);
  assert.strictEqual(launchRequest(['file://' + f]).reveal, f);
});

test('missing paths, other URLs and nothing at all ask for nothing', () => {
  assert.deepStrictEqual(launchRequest([path.join(base, 'nope')]), { open: null, reveal: null, fresh: false });
  assert.deepStrictEqual(launchRequest(['smb://srv/share']), { open: null, reveal: null, fresh: false });
  assert.deepStrictEqual(launchRequest([]), { open: null, reveal: null, fresh: false });
  assert.deepStrictEqual(launchRequest(['--fresh']), { open: null, reveal: null, fresh: true });
});

test('relative paths mean the caller\'s folder (FX_CWD), not where the launcher moved to', () => {
  process.env.FX_CWD = base;
  try { assert.strictEqual(launchRequest(['Pics']).open, path.join(base, 'Pics')); } finally { delete process.env.FX_CWD; }
});

test('~ means the home folder', () => {
  assert.strictEqual(launchRequest(['~'], '/').open, os.homedir());
});
