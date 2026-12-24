// node --test tests/mounts.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { mountDir, mountName, privateMountPoint, existingMounts } = require('../app/mounts');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mnt-test-'));

test('mount points live in the private runtime folder, never /tmp', () => {
  assert.strictEqual(mountDir({ XDG_RUNTIME_DIR: '/run/user/1000' }, '/home/u'), '/run/user/1000/winex-mounts');
  assert.strictEqual(mountDir({}, '/home/u'), '/home/u/.cache/winex-mounts');
});

test('names become one safe path component: no slashes, no leading dot', () => {
  assert.strictEqual(mountName('srv-a.test'), 'srv-a.test');
  assert.strictEqual(mountName('../../etc'), '_._.._etc');
  assert.strictEqual(mountName('..'), '_.');
  assert.strictEqual(mountName('a/b c'), 'a_b_c');
  assert.strictEqual(mountName(''), '_');
  assert.ok(!mountName('../x').includes('/'));
});

test('makes a 0700 folder and a mount point inside it, and reuses it', async () => {
  const dir = path.join(tmp(), 'winex-mounts');
  const mp = await privateMountPoint(dir, 'smb', 'srv-a.test', 'Share One');
  assert.strictEqual(mp, path.join(dir, 'smb-srv-a.test-Share_One'));
  assert.strictEqual(fs.statSync(dir).mode & 0o777, 0o700);
  assert.ok(fs.statSync(mp).isDirectory());
  assert.strictEqual(await privateMountPoint(dir, 'smb', 'srv-a.test', 'Share One'), mp);
});

test('a hostile host name stays inside the folder', async () => {
  const dir = path.join(tmp(), 'winex-mounts');
  const mp = await privateMountPoint(dir, 'smb', '../../etc', '..');
  assert.strictEqual(path.dirname(mp), dir);
});

test('a too-open folder is closed to 0700', async () => {
  const dir = path.join(tmp(), 'winex-mounts');
  fs.mkdirSync(dir, { mode: 0o777 }); fs.chmodSync(dir, 0o777);
  await privateMountPoint(dir, 'nfs', 'h', 's');
  assert.strictEqual(fs.statSync(dir).mode & 0o777, 0o700);
});

test('refuses a mount point that is a symlink (never follows it)', async () => {
  const base = tmp(), dir = path.join(base, 'winex-mounts'), elsewhere = path.join(base, 'elsewhere');
  fs.mkdirSync(dir, { mode: 0o700 }); fs.mkdirSync(elsewhere);
  fs.symlinkSync(elsewhere, path.join(dir, 'smb-h-s'));
  await assert.rejects(privateMountPoint(dir, 'smb', 'h', 's'), /unsafe mount point/);
});

test('refuses a mount folder that is a symlink', async () => {
  const base = tmp(), real = path.join(base, 'real');
  fs.mkdirSync(real); fs.symlinkSync(real, path.join(base, 'winex-mounts'));
  await assert.rejects(privateMountPoint(path.join(base, 'winex-mounts'), 'smb', 'h', 's'), /unsafe mount folder/);
});

test('refuses a mount point that is a file, or not this user\'s', async () => {
  const dir = path.join(tmp(), 'winex-mounts');
  fs.mkdirSync(dir, { mode: 0o700 }); fs.writeFileSync(path.join(dir, 'smb-h-s'), '');
  await assert.rejects(privateMountPoint(dir, 'smb', 'h', 's'), /unsafe mount point/);
  await assert.rejects(privateMountPoint(path.join(tmp(), 'm'), 'smb', 'h', 's', process.getuid() + 1), /unsafe mount folder/);
});

test('finds shares already mounted, from /proc/mounts text', () => {
  const t = [
    'sysfs /sys sysfs rw 0 0',
    '//SRV-A.test/Share\\040One /tmp/winex-smb-srv-a.test-Share_One cifs rw,vers=3.1.1 0 0',
    '//srv-a.test/other /mnt/x cifs rw 0 0',
    'srv-b.test:/export /run/user/1000/winex-mounts/nfs-srv-b.test-_export nfs4 rw 0 0',
  ].join('\n');
  assert.deepStrictEqual(existingMounts(t, '//srv-a.test/Share One', ['cifs', 'smb3']), ['/tmp/winex-smb-srv-a.test-Share_One']);
  assert.deepStrictEqual(existingMounts(t, 'srv-b.test:/export', ['nfs', 'nfs4']), ['/run/user/1000/winex-mounts/nfs-srv-b.test-_export']);
  assert.deepStrictEqual(existingMounts(t, 'srv-b.test:/EXPORT', ['nfs', 'nfs4']), []); // NFS paths keep their case
  assert.deepStrictEqual(existingMounts('', '//h/s', ['cifs']), []);
});
