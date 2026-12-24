// node --test tests/mounts.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { mountDir, mountName, mountLeaf, parseMounts, privateMountPoint, reusableMounts } = require('../app/mounts');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mnt-test-'));

test('mount points live in a private runtime folder, never /tmp', () => {
  assert.strictEqual(mountDir({ XDG_RUNTIME_DIR: '/run/user/1000' }, '/home/u', 1000), '/run/user/1000/winex-mounts');
  assert.strictEqual(mountDir({}, '/home/u', 1000, () => true), '/run/user/1000/winex-mounts');
  assert.strictEqual(mountDir({}, '/home/u', 1000, () => false), '/home/u/.cache/winex-mounts');
});

test('names become one safe, short path component', () => {
  assert.strictEqual(mountName('srv-a.test'), 'srv-a.test');
  assert.strictEqual(mountName('../../etc'), '_._.._etc');
  assert.strictEqual(mountName(''), '_');
  assert.ok(!mountLeaf('smb', '../x', 'a/b').includes('/'));
  assert.ok(mountLeaf('nfs', 'h', '/' + 'deep/'.repeat(80)).length < 140); // long exports stay short
});

test('two different shares never get the same mount point', () => {
  assert.notStrictEqual(mountLeaf('smb', 'nas-1', 'x'), mountLeaf('smb', 'nas', '1-x'));
  assert.notStrictEqual(mountLeaf('smb', 'h', 'a b'), mountLeaf('smb', 'h', 'a_b'));
  assert.notStrictEqual(mountLeaf('smb', 'h', 's'), mountLeaf('nfs', 'h', 's'));
  assert.strictEqual(mountLeaf('smb', 'h', 's'), mountLeaf('smb', 'h', 's'));
});

test('makes a 0700 folder and a mount point inside it, and reuses it', async () => {
  const dir = path.join(tmp(), 'winex-mounts');
  const a = await privateMountPoint(dir, 'smb', 'srv-a.test', 'Share One');
  assert.strictEqual(path.dirname(a.point), dir);
  assert.ok(path.basename(a.point).startsWith('smb-srv-a.test-Share_One-'));
  assert.strictEqual(a.mounted, false);
  assert.strictEqual(fs.statSync(dir).mode & 0o777, 0o700);
  assert.deepStrictEqual(await privateMountPoint(dir, 'smb', 'srv-a.test', 'Share One'), a);
});

test('a hostile host name stays inside the folder', async () => {
  const dir = path.join(tmp(), 'winex-mounts');
  const { point } = await privateMountPoint(dir, 'smb', '../../etc', '..');
  assert.strictEqual(path.dirname(point), dir);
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
  fs.symlinkSync(elsewhere, path.join(dir, mountLeaf('smb', 'h', 's')));
  await assert.rejects(privateMountPoint(dir, 'smb', 'h', 's'), /unsafe mount point/);
});

test('refuses a mount folder that is a symlink, a file, or not this user\'s', async () => {
  const base = tmp(), real = path.join(base, 'real');
  fs.mkdirSync(real); fs.symlinkSync(real, path.join(base, 'winex-mounts'));
  await assert.rejects(privateMountPoint(path.join(base, 'winex-mounts'), 'smb', 'h', 's'), /unsafe mount folder/);
  const dir = path.join(tmp(), 'winex-mounts');
  fs.mkdirSync(dir, { mode: 0o700 }); fs.writeFileSync(path.join(dir, mountLeaf('smb', 'h', 's')), '');
  await assert.rejects(privateMountPoint(dir, 'smb', 'h', 's'), /unsafe mount point/);
  await assert.rejects(privateMountPoint(path.join(tmp(), 'm'), 'smb', 'h', 's', process.getuid() + 1), /unsafe mount folder/);
});

test('a share already mounted on its own point is reported, not mounted again', async () => {
  const dir = path.join(tmp(), 'winex-mounts');
  const point = path.join(dir, mountLeaf('nfs', 'srv-b.test', '/export/'));
  const r = await privateMountPoint(dir, 'nfs', 'srv-b.test', '/export/', process.getuid(), `srv-b.test:/export ${point} nfs4 rw 0 0`);
  assert.deepStrictEqual(r, { point, mounted: true });
});

test('/proc/mounts rows, with escaped spaces', () => {
  assert.deepStrictEqual(parseMounts('//h/a\\040b /p\\040q cifs rw,uid=1 0 0\nbad'), [{ source: '//h/a b', point: '/p q', type: 'cifs', opts: ['rw', 'uid=1'] }]);
});

test('only this user\'s own Fluent mounts of the share are reused', () => {
  const dir = '/run/user/1000/winex-mounts';
  const t = [
    `//SRV-A.test/Share\\040One /tmp/winex-smb-srv-a.test-Share_One cifs rw,vers=3.1.1,username=u1,uid=1000 0 0`,
    `//srv-a.test/Share\\040One /mnt/admin cifs rw,username=admin,uid=0 0 0`,
    `//srv-a.test/Share\\040One ${dir}/smb-x cifs rw,username=u2,uid=1000 0 0`,
    `//srv-a.test/Share\\040One /run/user/1001/winex-mounts/smb-x cifs rw,username=u1,uid=1001 0 0`,
    `//srv-a.test/Share\\040One ${dir}/smb-r cifs rw,username=u1,uid=0 0 0`, // files owned by root, not this user
    `//srv-a.test/Guest ${dir}/smb-g cifs rw,uid=1000 0 0`,
    `srv-b.test:/export ${dir}/nfs-x nfs4 rw 0 0`,
    `srv-b.test:/export /mnt/other nfs4 rw 0 0`,
  ].join('\n');
  const q = (kind, host, share, user) => reusableMounts(t, { kind, host, share, uid: 1000, user, dir });
  assert.deepStrictEqual(q('smb', 'srv-a.test', 'Share One', 'u1'), ['/tmp/winex-smb-srv-a.test-Share_One']); // old /tmp one, same login
  assert.deepStrictEqual(q('smb', 'srv-a.test', 'Share One', 'u2'), [`${dir}/smb-x`]); // another login of the same user
  assert.deepStrictEqual(q('smb', 'srv-a.test', 'Share One', ''), []); // a guest never gets someone's login
  assert.deepStrictEqual(q('smb', 'srv-a.test', 'Guest', ''), [`${dir}/smb-g`]);
  assert.deepStrictEqual(q('nfs', 'srv-b.test', '/export', ''), [`${dir}/nfs-x`]); // not the admin's /mnt one
  assert.deepStrictEqual(q('nfs', 'srv-b.test', '/EXPORT', ''), []); // NFS paths keep their case
});
