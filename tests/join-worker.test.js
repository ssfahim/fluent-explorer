// Merge pictures into one, drawn by the wall worker. Needs sharp: run where the app is installed,
// NODE_PATH=~/.local/share/win-explorer/node_modules node --test tests/join-worker.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const sharp = require('sharp');
const { join } = require('../workers/wall-worker');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'join-test-'));
const open = async fp => sharp(fp, { failOn: 'none' }).rotate();
async function solid(name, w, h, background, extra = s => s.png()) {
  const fp = path.join(dir, name);
  await extra(sharp({ create: { width: w, height: h, channels: background.alpha !== undefined ? 4 : 3, background } })).toFile(fp);
  return fp;
}
async function px(fp, x, y) {
  const { data, info } = await sharp(fp).raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
}
const near = (c, want) => c.every((v, i) => Math.abs(v - want[i]) < 40);

test('side by side: the pictures sit next to each other, in order, nothing cropped', async () => {
  const a = await solid('a.png', 100, 200, { r: 255, g: 0, b: 0 }), b = await solid('b.png', 300, 400, { r: 0, g: 0, b: 255 });
  const out = path.join(dir, 'h.jpg');
  const r = await join(sharp, open, { paths: [a, b], dir: 'h', size: 'smallest', out });
  assert.deepStrictEqual([r.ok, r.w, r.h], [1, 250, 200]); // b scaled to 150 x 200
  const m = await sharp(out).metadata();
  assert.deepStrictEqual([m.width, m.height, m.format], [250, 200, 'jpeg']);
  assert.ok(near(await px(out, 50, 100), [255, 0, 0]));
  assert.ok(near(await px(out, 200, 100), [0, 0, 255]));
});

test('top to bottom, and a picture turned by its orientation tag goes in upright', async () => {
  // stored 200 x 100 but tagged "turn a quarter": shown 100 x 200
  const a = await solid('turned.jpg', 200, 100, { r: 0, g: 255, b: 0 }, s => s.jpeg().withMetadata({ orientation: 6 }));
  const b = await solid('wide.png', 100, 50, { r: 255, g: 0, b: 0 });
  const out = path.join(dir, 'v.jpg');
  const r = await join(sharp, open, { paths: [a, b], dir: 'v', size: 'smallest', out });
  assert.deepStrictEqual([r.w, r.h], [100, 250]);
  assert.ok(near(await px(out, 50, 100), [0, 255, 0]));
  assert.ok(near(await px(out, 50, 225), [255, 0, 0]));
});

test('see-through parts come out white, not black', async () => {
  const a = await solid('clear.png', 100, 100, { r: 0, g: 0, b: 0, alpha: 0 }), b = await solid('c.png', 100, 100, { r: 0, g: 0, b: 255 });
  const out = path.join(dir, 't.jpg');
  await join(sharp, open, { paths: [a, b], dir: 'h', size: 'smallest', out });
  assert.ok(near(await px(out, 50, 50), [255, 255, 255]));
});

test('a file that is not a picture fails the merge and writes nothing', async () => {
  const bad = path.join(dir, 'bad.png'); fs.writeFileSync(bad, 'not a picture');
  const a = await solid('ok.png', 10, 10, { r: 1, g: 2, b: 3 }), out = path.join(dir, 'never.jpg');
  await assert.rejects(join(sharp, open, { paths: [a, bad], dir: 'h', size: 'smallest', out }));
  assert.strictEqual(fs.existsSync(out), false);
});
