// Made-up test pictures for the harness (coloured shapes, never real photos):
//   node fixtures.js <home> [savedCount]
// Pictures/a: 14 portrait p00-p13 · Pictures/b: 4 wide w0-w3 · Videos: 2 fake .mp4 · Documents: 2
// files. savedCount > 0 also writes that many extra pictures (Pictures/c) into "Saved for later".
const fs = require('fs'), path = require('path');
const sharp = require('sharp');
const [home, savedArg] = process.argv.slice(2);
const saved = Number(savedArg) || 0;
const pic = (f, w, h, r, g, b) => sharp({ create: { width: w, height: h, channels: 3, background: { r, g, b } } })
  .composite([{ input: Buffer.from(`<svg width="${w}" height="${h}"><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 3}" fill="white"/></svg>`) }])
  .jpeg().toFile(f);
(async () => {
  const P = path.join(home, 'Pictures');
  for (let i = 0; i < 14; i++) await pic(path.join(P, 'a', `p${String(i).padStart(2, '0')}.jpg`), 800, 1200, 20 * i, 100, 200 - 10 * i);
  for (let i = 0; i < 4; i++) await pic(path.join(P, 'b', `w${i}.jpg`), 1920, 1080, 200, 40 * i, 60);
  for (const v of ['clip1.mp4', 'clip2.mp4']) fs.writeFileSync(path.join(home, 'Videos', v), 'not a real video');
  fs.writeFileSync(path.join(home, 'Documents', 'notes.txt'), 'made-up notes\n');
  fs.writeFileSync(path.join(home, 'Documents', 'plan.pdf'), '%PDF-1.4 made-up\n');
  if (saved) {
    fs.mkdirSync(path.join(P, 'c'), { recursive: true });
    const list = [];
    for (let i = 0; i < saved; i++) {
      const f = path.join(P, 'c', `s${String(i).padStart(3, '0')}.jpg`);
      await pic(f, 600, 600, (i * 37) % 255, (i * 91) % 255, (i * 53) % 255); list.push(f);
    }
    const W = path.join(home, '.local/share/fluent-explorer/wallpapers');
    fs.mkdirSync(W, { recursive: true });
    fs.writeFileSync(path.join(W, 'saved.json'), JSON.stringify({ paths: list }), { mode: 0o600 });
  }
})().catch(e => { console.error(e.message); process.exit(1); });
