// Wallpaper picture work, run by main.js in a SYSTEM Node process (`node wall-worker.js '<json>'`).
// Decoding several pictures with libvips inside Electron crashed the whole app (SIGTRAP) — the
// same reason thumbnails run in thumb-worker.js. main.js also requires this file for its
// one-at-a-time fallback when no `node` is installed.
const { wallLayout } = require('./wall-layout');

const FILLS = 1.2; // width/height at or above this fills a wide screen on its own
const BLACK = { r: 0, g: 0, b: 0 };

async function dims(open, fp) {
  const { info } = await (await open(fp)).resize(64, 64, { fit: 'inside' }).toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height }; // upright; the aspect is all that is needed
}

// One picture filling one space of the wallpaper. The picture is scaled to just cover the space;
// what is left over (`sx`/`sy` pixels) is cut off, and `fx`/`fy` (0-1) say how much of it goes
// on the left/top. No focus: the most interesting part is kept (single picture: the middle).
// Returned so the preview can let the user drag each picture inside its space.
const clamp01 = v => Math.min(1, Math.max(0, Number(v) || 0));
async function place(sharp, open, fp, c, focus, auto) {
  const o = await (await open(fp)).resize(c.w, c.h, { fit: 'outside' }).raw().toBuffer({ resolveWithObject: true });
  const raw = { width: o.info.width, height: o.info.height, channels: o.info.channels };
  const sx = Math.max(0, raw.width - c.w), sy = Math.max(0, raw.height - c.h);
  let left, top;
  if (focus) { left = Math.round(sx * clamp01(focus.fx)); top = Math.round(sy * clamp01(focus.fy)); }
  else if (auto === 'middle') { left = Math.round(sx / 2); top = Math.round(sy / 2); }
  else {
    const r = await sharp(o.data, { raw }).resize(c.w, c.h, { fit: 'cover', position: sharp.strategy.attention }).raw().toBuffer({ resolveWithObject: true });
    left = Math.min(sx, Math.max(0, -(r.info.cropOffsetLeft || 0))); top = Math.min(sy, Math.max(0, -(r.info.cropOffsetTop || 0)));
  }
  const input = await sharp(o.data, { raw }).extract({ left, top, width: c.w, height: c.h }).raw().toBuffer();
  return { part: { input, raw: { width: c.w, height: c.h, channels: raw.channels }, left: c.x, top: c.y },
    cell: { ...c, sw: raw.width, sh: raw.height, left, top } };
}

// One picture the size of the screen. Pictures are read ONE AT A TIME, never together.
// `focus[i]` ({fx, fy}) places picture i inside its space; `cells` says where each one went.
async function compose(sharp, open, { paths, W, H, out, focus = [] }) {
  let img, cells = [];
  const d0 = paths.length === 1 ? await dims(open, paths[0]) : null;
  if (!d0 || d0.w / d0.h >= FILLS) { // several pictures, or one wide one cropped to fill
    let spaces = [{ x: 0, y: 0, w: W, h: H }];
    if (!d0) {
      const aspects = [];
      for (const fp of paths) { const d = await dims(open, fp); aspects.push(d.w / d.h); }
      spaces = wallLayout(aspects, W, H);
    }
    const parts = [];
    for (let i = 0; i < paths.length; i++) {
      const p = await place(sharp, open, paths[i], spaces[i], focus[i], d0 ? 'middle' : 'attention');
      parts.push(p.part); cells.push(p.cell);
    }
    img = sharp({ create: { width: W, height: H, channels: 3, background: BLACK } }).composite(parts);
  } else { // one narrow picture, whole, in the middle on black: nothing to move
    img = (await open(paths[0])).resize(W, H, { fit: 'contain', background: BLACK }).flatten({ background: BLACK });
  }
  await img.jpeg({ quality: 92 }).toFile(out);
  return { ok: 1, cells };
}

module.exports = { dims, compose, FILLS };

if (require.main === module) {
  const sharp = require('sharp');
  sharp.concurrency(2);
  const open = async fp => sharp(fp, { failOn: 'none', limitInputPixels: 1e9 }).rotate();
  (async () => {
    let r;
    try {
      const req = JSON.parse(process.argv[2] || '{}');
      r = req.op === 'dims' ? { ok: 1, ...(await dims(open, req.path)) } : await compose(sharp, open, req);
    } catch (e) { r = { ok: 0, error: e.message }; }
    process.stdout.write(JSON.stringify(r));
  })();
}
