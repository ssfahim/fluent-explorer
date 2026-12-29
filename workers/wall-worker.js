// Wallpaper picture work, run by main.js in a SYSTEM Node process (`node wall-worker.js '<json>'`).
// Decoding several pictures with libvips inside Electron crashed the whole app (SIGTRAP) — the
// same reason thumbnails run in thumb-worker.js. main.js also requires this file for its
// one-at-a-time fallback when no `node` is installed.
const { wallLayout } = require('./wall-layout');
const { joinLayout } = require('../windows/join-layout');

const FILLS = 1.2; // width/height at or above this fills a wide screen on its own
const BLACK = { r: 0, g: 0, b: 0 };

async function dims(open, fp) {
  const { info } = await (await open(fp)).resize(64, 64, { fit: 'inside' }).toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height }; // upright; the aspect is all that is needed
}

// Width and height as each picture is SHOWN (orientation tags 5-8 are a quarter turn), from
// the header alone: nothing is decoded, so Explorer's Portrait / Landscape filter measures a
// folder of thousands in seconds. null for a file that cannot be read.
async function dimsMany(sharp, paths) {
  const out = [];
  for (const fp of paths) {
    try {
      const m = await sharp(fp).metadata();
      out.push(m.width && m.height ? (m.orientation >= 5 ? [m.height, m.width] : [m.width, m.height]) : null);
    } catch { out.push(null); }
  }
  return out;
}

// One picture filling one space of the wallpaper. At zoom 1 the picture is scaled to just cover
// the space (`sw` x `sh`); `z` (ZOOM_MIN..ZOOM_MAX, never below "the whole picture shows") scales
// it from there: above 1 a smaller part shows, bigger; below 1 the picture gets smaller than its
// space and the rest stays black. `fx`/`fy` (0-1) say where it sits: the share of the cut-off part
// that is left/above, or of the black part when it is smaller than its space. `left`/`top` are
// where the space starts inside the scaled picture (negative when black shows there).
// No focus: the most interesting part is kept (single picture: the middle).
// Returned so the preview can let the user drag and zoom each picture inside its space.
const ZOOM_MAX = 4;
const clamp01 = v => Math.min(1, Math.max(0, Number(v) || 0));
async function place(sharp, open, fp, c, focus, auto) {
  const o = await (await open(fp)).resize(c.w, c.h, { fit: 'outside' }).raw().toBuffer({ resolveWithObject: true });
  const raw = { width: o.info.width, height: o.info.height, channels: o.info.channels };
  const zMin = Math.min(c.w / raw.width, c.h / raw.height);
  const zIn = Number(focus && focus.z);
  const z = Number.isFinite(zIn) ? Math.min(ZOOM_MAX, Math.max(zMin, zIn)) : 1;
  let data = o.data, zw = raw.width, zh = raw.height, left, top;
  if (z !== 1) {
    zw = Math.max(1, Math.round(raw.width * z)); zh = Math.max(1, Math.round(raw.height * z));
    data = z > 1 // zoom in from the original, so it stays sharp
      ? await (await open(fp)).resize(zw, zh, { fit: 'fill' }).raw().toBuffer()
      : await sharp(o.data, { raw }).resize(zw, zh, { fit: 'fill' }).raw().toBuffer();
  }
  const sx = zw - c.w, sy = zh - c.h;
  if (focus) { left = Math.round(sx * clamp01(focus.fx)); top = Math.round(sy * clamp01(focus.fy)); }
  else if (auto === 'middle') { left = Math.round(sx / 2); top = Math.round(sy / 2); }
  else {
    const r = await sharp(o.data, { raw }).resize(c.w, c.h, { fit: 'cover', position: sharp.strategy.attention }).raw().toBuffer({ resolveWithObject: true });
    left = Math.min(sx, Math.max(0, -(r.info.cropOffsetLeft || 0))); top = Math.min(sy, Math.max(0, -(r.info.cropOffsetTop || 0)));
  }
  // The part of the scaled picture inside the space, and where it goes on the wallpaper.
  const ix = Math.max(0, left), iy = Math.max(0, top);
  const width = Math.min(zw, left + c.w) - ix, height = Math.min(zh, top + c.h) - iy;
  const input = await sharp(data, { raw: { width: zw, height: zh, channels: raw.channels } }).extract({ left: ix, top: iy, width, height }).raw().toBuffer();
  return { part: { input, raw: { width, height, channels: raw.channels }, left: c.x + ix - left, top: c.y + iy - top },
    cell: { ...c, sw: raw.width, sh: raw.height, z, left, top } };
}

// `par` pictures at a time (each decoded only to its space's size): one at a time made a
// 10-picture wallpaper take ~2 s for every change in the editor. The worker process reads 4 at
// once; main.js's in-Electron fallback keeps 1 (several decodes at once crashed Electron).
async function mapLimit(list, n, fn) {
  const out = new Array(list.length); let next = 0;
  const run = async () => { while (next < list.length) { const i = next++; out[i] = await fn(list[i], i); } };
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, run));
  return out;
}

// One picture the size of the screen.
// `focus[i]` ({fx, fy}) places picture i inside its space; `cells` says where each one went.
async function compose(sharp, open, { paths, W, H, out, focus = [], par = 1 }) {
  let img, cells = [];
  const d0 = paths.length === 1 ? await dims(open, paths[0]) : null;
  if (!d0 || d0.w / d0.h >= FILLS) { // several pictures, or one wide one cropped to fill
    let spaces = [{ x: 0, y: 0, w: W, h: H }];
    if (!d0) {
      const aspects = await mapLimit(paths, par, async fp => { const d = await dims(open, fp); return d.w / d.h; });
      spaces = wallLayout(aspects, W, H);
    }
    const placed = await mapLimit(paths, par, (fp, i) => place(sharp, open, fp, spaces[i], focus[i], d0 ? 'middle' : 'attention'));
    const parts = placed.map(p => p.part); cells = placed.map(p => p.cell);
    img = sharp({ create: { width: W, height: H, channels: 3, background: BLACK } }).composite(parts);
  } else { // one narrow picture, whole, in the middle on black: nothing to move
    img = (await open(paths[0])).resize(W, H, { fit: 'contain', background: BLACK }).flatten({ background: BLACK });
  }
  await img.jpeg({ quality: 92 }).toFile(out);
  return { ok: 1, cells };
}

// Several pictures merged into one new picture, kept for good (Explorer's "Merge N pictures into
// one"): side by side or top to bottom, each whole (nothing cropped), see-through parts white.
// Sizes come from the headers as each picture is shown; the result is written to `out`.
const WHITE = { r: 255, g: 255, b: 255 };
async function join(sharp, open, { paths, dir, size, out, par = 1 }) {
  const shown = await dimsMany(sharp, paths);
  const L = joinLayout(shown, dir, size);
  if (!L) throw new Error(shown.some(d => !d) ? 'a picture can’t be read' : 'pick two or more pictures');
  const parts = await mapLimit(paths, par, async (fp, i) => {
    const c = L.cells[i];
    const input = await (await open(fp)).resize(c.w, c.h, { fit: 'fill' }).flatten({ background: WHITE }).removeAlpha().raw().toBuffer();
    return { input, raw: { width: c.w, height: c.h, channels: 3 }, left: c.x, top: c.y };
  });
  await sharp({ create: { width: L.W, height: L.H, channels: 3, background: WHITE }, limitInputPixels: false })
    .composite(parts).jpeg({ quality: 95 }).toFile(out);
  return { ok: 1, w: L.W, h: L.H };
}

module.exports = { dims, dimsMany, compose, join, FILLS, ZOOM_MAX };

if (require.main === module) {
  const sharp = require('sharp');
  sharp.concurrency(2);
  const open = async fp => sharp(fp, { failOn: 'none', limitInputPixels: 1e9 }).rotate();
  (async () => {
    let r;
    try {
      const req = JSON.parse(process.argv[2] || '{}');
      r = req.op === 'dims' ? { ok: 1, ...(await dims(open, req.path)) }
        : req.op === 'dimsMany' ? { ok: 1, dims: await dimsMany(sharp, req.paths || []) }
        : req.op === 'join' ? await join(sharp, open, { ...req, par: 4 })
        : await compose(sharp, open, { ...req, par: 4 });
    } catch (e) { r = { ok: 0, error: e.message }; }
    process.stdout.write(JSON.stringify(r));
  })();
}
