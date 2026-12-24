// Thumbnail / display-copy maker, run as a separate process on the SYSTEM Node (not Electron).
//
// Why a separate process: inside Electron (main process, or the Electron binary run as Node)
// memory freed by libvips is not handed back, so the main process grew ~1.4 MB per thumbnail
// (600 thumbnails: Electron ~910-960 MB RSS vs plain Node ~160 MB, same sharp, same files).
// Past 1 GB the app throttled itself to one thumbnail a second. Here it stays small, and a
// native fault in a decoder kills only this helper, which main restarts.
//
// Protocol: one JSON request per line on stdin, one JSON reply per line on stdout.
//   {id, op: "thumb",   src, dst}           -> {id, ok}
//   {id, op: "display", src, dst, max}      -> {id, ok, small}  (small: already <= max, no copy made)
//   {id, op: "rss"}                          -> {id, ok, rssMB}
'use strict';
const path = require('path');
const readline = require('readline');

let sharp = null;
try {
  sharp = require(path.join(__dirname, '..', 'node_modules', 'sharp'));
  sharp.cache(false); // nothing here is decoded twice
} catch (e) {
  process.stdout.write(JSON.stringify({ id: 0, fatal: 'sharp unavailable: ' + e.message }) + '\n');
  process.exit(3);
}

async function thumb({ src, dst }) {
  await sharp(src, { failOn: 'none', limitInputPixels: 300000000 })
    .rotate() // honor EXIF orientation
    .resize(200, 200, { fit: 'cover', withoutEnlargement: true })
    .jpeg({ quality: 72, mozjpeg: true })
    .toFile(dst);
  return {};
}

async function display({ src, dst, max }) {
  const meta = await sharp(src).metadata();
  if (meta && Math.max(meta.width || 0, meta.height || 0) <= max) return { small: true };
  await sharp(src, { failOn: 'none', limitInputPixels: 1000000000 })
    .rotate()
    .resize(max, max, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 86 })
    .toFile(dst);
  return { small: false };
}

const ops = { thumb, display, rss: async () => ({ rssMB: Math.round(process.memoryUsage().rss / 1048576) }) };
process.stdout.write(JSON.stringify({ id: 0, ready: true }) + '\n'); // main: jobs may come here now

readline.createInterface({ input: process.stdin }).on('line', async (line) => {
  let req;
  try { req = JSON.parse(line); } catch { return; }
  const fn = ops[req.op];
  let out;
  try {
    out = fn ? { ok: true, ...(await fn(req)) } : { ok: false, error: 'unknown op' };
  } catch (e) {
    out = { ok: false, error: String((e && e.message) || e) };
  }
  process.stdout.write(JSON.stringify({ id: req.id, ...out }) + '\n');
});
process.stdin.on('end', () => process.exit(0)); // main went away: so do we
