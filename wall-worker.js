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

// One picture the size of the screen. Pictures are read ONE AT A TIME, never together.
async function compose(sharp, open, { paths, W, H, out }) {
  let img;
  if (paths.length >= 2) {
    const aspects = [];
    for (const fp of paths) { const d = await dims(open, fp); aspects.push(d.w / d.h); }
    const cells = wallLayout(aspects, W, H), parts = [];
    for (let i = 0; i < paths.length; i++) {
      const c = cells[i];
      const input = await (await open(paths[i])).resize(c.w, c.h, { fit: 'cover', position: sharp.strategy.attention }).toBuffer();
      parts.push({ input, left: c.x, top: c.y });
    }
    img = sharp({ create: { width: W, height: H, channels: 3, background: BLACK } }).composite(parts);
  } else {
    const d = await dims(open, paths[0]);
    img = (await open(paths[0])).resize(W, H, { fit: d.w / d.h >= FILLS ? 'cover' : 'contain', background: BLACK }).flatten({ background: BLACK });
  }
  await img.jpeg({ quality: 92 }).toFile(out);
  return { ok: 1 };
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
