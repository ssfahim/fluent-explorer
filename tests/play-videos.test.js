'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { videosOf, playVideos } = require('../app/play-videos.js');

function folder(names) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fx-play-'));
  for (const n of names) n.endsWith('/') ? fs.mkdirSync(path.join(d, n)) : fs.writeFileSync(path.join(d, n), '');
  return d;
}

test('a folder gives its videos only, 2 before 10, not subfolders or hidden files', async () => {
  const d = folder(['v10.mp4', 'v2.MP4', 'v1.mkv', 'a.jpg', 'b.ts', '.v3.mp4', 'sub.mp4/']);
  assert.deepEqual((await videosOf([d])).map(p => path.basename(p)), ['v1.mkv', 'v2.MP4', 'v10.mp4']);
});

test('a selection keeps its order; other files and missing ones are left out', async () => {
  const d = folder(['b.mp4', 'a.mp4', 'x.txt']), f = n => path.join(d, n);
  assert.deepEqual(await videosOf([f('b.mp4'), f('x.txt'), f('gone.mp4'), f('a.mp4')]), [f('b.mp4'), f('a.mp4')]);
});

test('one launch of the default player with every path as its own argument', async () => {
  const d = folder(['a "$(x)".mp4', 'b c.mp4']), calls = [];
  const run = async (c, a) => { calls.push([c, ...a]); return a[1] === 'default' ? 'player.desktop\n' : a[1] === 'filetype' ? 'video/mp4\n' : ''; };
  assert.deepEqual(await playVideos([d], run), { ok: 1, count: 2 });
  assert.deepEqual(calls.at(-1), ['gtk-launch', 'player.desktop', path.join(d, 'a "$(x)".mp4'), path.join(d, 'b c.mp4')]);
});

test('no videos, no default player, or a failed launch: an error, not silence', async () => {
  const d = folder(['a.jpg']), v = folder(['a.mp4']);
  assert.equal((await playVideos([d], async () => { throw new Error('must not run'); })).ok, 0);
  assert.match((await playVideos([v], async () => '')).error, /default/);
  assert.equal((await playVideos([v], async () => { throw new Error('nope'); })).error, 'nope');
});
