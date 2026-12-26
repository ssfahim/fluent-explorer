'use strict';
// "Play in the video player": several videos (or the videos of a folder) in ONE player window,
// so the player's playlist holds them all. Opening them one by one starts a player per file.
const fs = require('fs'), path = require('path');

const VID_EXT = new Set(['mp4', 'avi', 'mkv', 'mov', 'webm', 'flv', 'wmv', 'm4v', 'mpg', 'mpeg', '3gp']);
const isVideo = n => !n.startsWith('.') && VID_EXT.has(path.extname(n).slice(1).toLowerCase());

// Folders become the videos directly in them, in the order Explorer lists them (2 before 10).
async function videosOf(paths) {
  const out = [];
  for (const p of paths) {
    let st; try { st = await fs.promises.stat(p); } catch { continue; }
    if (!st.isDirectory()) { if (isVideo(path.basename(p))) out.push(p); continue; }
    let names; try { names = await fs.promises.readdir(p); } catch { continue; }
    names = names.filter(isVideo).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    for (const n of names) {
      const f = path.join(p, n);
      try { if ((await fs.promises.stat(f)).isFile()) out.push(f); } catch {}
    }
  }
  return out;
}

// run(cmd, args) -> stdout. The default player for the first video gets every path as its own argument.
async function playVideos(paths, run) {
  const vids = await videosOf(paths);
  if (!vids.length) return { ok: 0, error: 'There are no videos there.' };
  try {
    const mime = (await run('xdg-mime', ['query', 'filetype', vids[0]])).trim();
    const app = (await run('xdg-mime', ['query', 'default', mime])).trim();
    if (!app) return { ok: 0, error: 'No video player is set as the default app for this kind of video.' };
    await run('gtk-launch', [app, ...vids]);
    return { ok: 1, count: vids.length };
  } catch (e) { return { ok: 0, error: e.message }; }
}

module.exports = { videosOf, playVideos };
