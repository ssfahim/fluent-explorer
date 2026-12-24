// Where network shares are mounted. Never under /tmp: another user could create the same
// predictable name there first (a symlink), and the root mount would land wherever it points.
// Mount points live in a folder only this user can open (0700): $XDG_RUNTIME_DIR/winex-mounts
// (per login, cleared at logout like the mounts themselves), else /run/user/<uid>/winex-mounts,
// else ~/.cache/winex-mounts.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function mountDir(env = process.env, home = require('os').homedir(), uid = process.getuid(), exists = fs.existsSync) {
  if (env.XDG_RUNTIME_DIR) return path.join(env.XDG_RUNTIME_DIR, 'winex-mounts');
  const run = `/run/user/${uid}`;
  return path.join(exists(run) ? run : path.join(home, '.cache'), 'winex-mounts');
}

// A readable part of a path component: no slashes, no leading dot, at most 40 characters.
const mountName = s => (String(s == null ? '' : s).replace(/[^a-zA-Z0-9.-]/g, '_').replace(/^\./, '_') || '_').slice(0, 40);
// One mount point per share: readable, plus a hash of the exact kind/host/share, so two shares
// never share a name (`nas-1`/`x` and `nas`/`1-x`, `a b` and `a_b`) and long names stay short.
function mountLeaf(kind, host, share) {
  const h = crypto.createHash('sha256').update(JSON.stringify([String(kind), String(host), String(share)])).digest('hex').slice(0, 12);
  return `${mountName(kind)}-${mountName(host)}-${mountName(share)}-${h}`;
}

// Mount table rows from the text of /proc/mounts: { source, point, type, opts }.
function parseMounts(text) {
  const unesc = s => s.replace(/\\([0-7]{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));
  const out = [];
  for (const ln of String(text || '').split('\n')) {
    const f = ln.split(' ');
    if (f.length >= 4) out.push({ source: unesc(f[0]), point: unesc(f[1]), type: f[2], opts: f[3].split(',') });
  }
  return out;
}

// The mount point for one share: { point, mounted }. Made if missing. `mounted` is true when
// something is already mounted on it: the name is unique to this share and the folder is this
// user's, so that is this share, mounted earlier; it is reused, never mounted on again. Throws
// (never mounts) when the folder or the mount point is a symlink, not a directory, or not this
// user's.
async function privateMountPoint(dir, kind, host, share, uid = process.getuid(), mountsText = '') {
  const own = async (p, what) => {
    const st = await fs.promises.lstat(p);
    if (st.isSymbolicLink() || !st.isDirectory() || st.uid !== uid) throw new Error(`refusing an unsafe ${what}: ${p}`);
    return st;
  };
  await fs.promises.mkdir(dir, { recursive: true, mode: 0o700 });
  const st = await own(dir, 'mount folder');
  if (st.mode & 0o077) await fs.promises.chmod(dir, 0o700);
  const point = path.join(dir, mountLeaf(kind, host, share));
  if (parseMounts(mountsText).some(m => m.point === point)) return { point, mounted: true }; // its root belongs to the server
  try { await fs.promises.mkdir(point, { mode: 0o700 }); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  await own(point, 'mount point');
  return { point, mounted: false };
}

// Mounts of this share that this user may reuse: made by Fluent (in its private folder, or at
// its old /tmp/winex-* names) and, for SMB, for this user (uid=) with the same login (username=,
// none for a guest). A mount by another user, an admin or another login is never reused.
function reusableMounts(text, { kind, host, share, uid, user, dir }) {
  const smb = kind === 'smb';
  const types = smb ? ['cifs', 'smb3'] : ['nfs', 'nfs4'];
  const want = smb ? `//${host}/${share}`.toLowerCase() : `${host}:${share}`;
  const oldTmp = smb ? /^\/tmp\/winex-smb-/ : /^\/tmp\/winex-nfs-/;
  return parseMounts(text).filter(m => {
    if (!types.includes(m.type) || (smb ? m.source.toLowerCase() : m.source) !== want) return false;
    if (!(m.point.startsWith(dir + '/') || oldTmp.test(m.point))) return false;
    if (!smb) return true;
    const opt = k => { const o = m.opts.find(x => x.startsWith(k + '=')); return o == null ? null : o.slice(k.length + 1); };
    if (opt('uid') !== String(uid)) return false;
    const login = opt('username');
    return user ? login === String(user) : (login == null || login === '');
  }).map(m => m.point);
}

module.exports = { mountDir, mountName, mountLeaf, parseMounts, privateMountPoint, reusableMounts };
