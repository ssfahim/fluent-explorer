// node --test tests/wall-worker.test.js   (needs sharp: run where the app is installed, e.g.
// NODE_PATH=~/.local/share/win-explorer/node_modules node --test tests/wall-worker.test.js)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const sharp = require('sharp');
const { compose } = require('../workers/wall-worker');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wall-test-'));
const open = async fp => sharp(fp).rotate();
const W = 400, H = 200;
// A tall picture: red on top, blue at the bottom. In a 200x200 space only half of it shows.
async function tall(name) {
  const fp = path.join(dir, name);
  await sharp({ create: { width: 100, height: 400, channels: 3, background: { r: 255, g: 0, b: 0 } } })
    .composite([{ input: { create: { width: 100, height: 200, channels: 3, background: { r: 0, g: 0, b: 255 } } }, left: 0, top: 200 }])
    .png().toFile(fp);
  return fp;
}
async function px(fp, x, y) {
  const { data, info } = await sharp(fp).raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
}
const red = c => c[0] > 200 && c[2] < 60, blue = c => c[2] > 200 && c[0] < 60;

test('a dragged picture shows the part it was dragged to', async () => {
  const a = await tall('a.png'), b = await tall('b.png'), out = path.join(dir, 'o.jpg');
  const r = await compose(sharp, open, { paths: [a, b], W, H, out, focus: [{ fx: 0, fy: 0 }, { fx: 0, fy: 1 }] });
  assert.strictEqual(r.cells.length, 2);
  assert.deepStrictEqual(r.cells.map(c => [c.sh - c.h, c.top]), [[600, 0], [600, 600]]);
  assert.ok(red(await px(out, 100, 100)), 'top of the first picture');
  assert.ok(blue(await px(out, 300, 100)), 'bottom of the second picture');
});

test('without a drag every picture reports where it was cut, inside what was cut off', async () => {
  const a = await tall('c.png'), b = await tall('d.png'), out = path.join(dir, 'p.jpg');
  const r = await compose(sharp, open, { paths: [a, b], W, H, out });
  for (const c of r.cells) {
    assert.ok(c.left >= 0 && c.left <= c.sw - c.w && c.top >= 0 && c.top <= c.sh - c.h);
    assert.ok(c.sw >= c.w && c.sh >= c.h);
  }
});

test('out-of-range or junk positions stay inside the picture', async () => {
  const a = await tall('e.png'), b = await tall('f.png'), out = path.join(dir, 'q.jpg');
  const r = await compose(sharp, open, { paths: [a, b], W, H, out, focus: [{ fx: -5, fy: 9 }, { fx: 'x', fy: null }] });
  assert.deepStrictEqual(r.cells.map(c => c.top), [600, 0]);
});

test('one narrow picture alone has nothing to drag', async () => {
  const a = await tall('g.png'), out = path.join(dir, 'r.jpg');
  const r = await compose(sharp, open, { paths: [a], W, H, out });
  assert.deepStrictEqual(r.cells, []);
});

test('one wide picture fills the screen from the middle, and can be dragged', async () => {
  const fp = path.join(dir, 'wide.png'), out = path.join(dir, 's.jpg');
  await sharp({ create: { width: 800, height: 200, channels: 3, background: { r: 255, g: 0, b: 0 } } })
    .composite([{ input: { create: { width: 400, height: 200, channels: 3, background: { r: 0, g: 0, b: 255 } } }, left: 400, top: 0 }])
    .png().toFile(fp);
  let r = await compose(sharp, open, { paths: [fp], W, H, out });
  assert.deepStrictEqual(r.cells.map(c => [c.sw, c.sh, c.left, c.top]), [[800, 200, 200, 0]]);
  r = await compose(sharp, open, { paths: [fp], W, H, out, focus: [{ fx: 1, fy: 0 }] });
  assert.ok(blue(await px(out, 10, 100)) && blue(await px(out, 390, 100)), 'the right half');
});

test('zooming in shows a smaller part of the picture, bigger', async () => {
  const a = await tall('z1.png'), b = await tall('z2.png'), out = path.join(dir, 'z.jpg');
  // z 2: the picture is 400x1600 in its 200x200 space. fx 0.5, fy 0.25 -> the window over y 350-550, all red.
  const r = await compose(sharp, open, { paths: [a, b], W, H, out, focus: [{ fx: 0.5, fy: 0.25, z: 2 }, null] });
  const c = r.cells[0];
  assert.deepStrictEqual([c.sw, c.sh, c.z, c.left, c.top], [200, 800, 2, 100, 350]);
  assert.ok(red(await px(out, 100, 190)), 'still red near the bottom of the space: zoomed in');
});

test('zooming out shows the whole picture on black, and stops there', async () => {
  const a = await tall('z3.png'), b = await tall('z4.png'), out = path.join(dir, 'zo.jpg');
  // z 0.01 is past "whole picture": it stops at 0.25 (50x200, the whole picture), in the middle.
  const r = await compose(sharp, open, { paths: [a, b], W, H, out, focus: [{ fx: 0.5, fy: 0.5, z: 0.01 }, null] });
  const c = r.cells[0];
  assert.deepStrictEqual([c.z, c.left, c.top], [0.25, -75, 0]);
  assert.ok(red(await px(out, 100, 50)) && blue(await px(out, 100, 150)), 'top and bottom both show');
  const k = await px(out, 20, 100); assert.ok(k[0] < 40 && k[1] < 40 && k[2] < 40, 'black beside it');
});

test('junk zoom is treated as no zoom', async () => {
  const a = await tall('z5.png'), b = await tall('z6.png'), out = path.join(dir, 'zj.jpg');
  const r = await compose(sharp, open, { paths: [a, b], W, H, out, focus: [{ fx: 0, fy: 0, z: 'x' }, { fx: 0, fy: 0, z: 99 }] });
  assert.deepStrictEqual(r.cells.map(c => c.z), [1, 4]);
});

test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

// Portrait / Landscape in Explorer: sizes as the picture is SHOWN, from the header only.
test('dimsMany: width and height as shown; a phone photo stored sideways counts upright', async () => {
  const { dimsMany } = require('../workers/wall-worker');
  const wide = path.join(dir, 'wide.jpg'), side = path.join(dir, 'side.jpg'), bad = path.join(dir, 'bad.jpg');
  const px = { width: 300, height: 100, channels: 3, background: { r: 9, g: 9, b: 9 } };
  await sharp({ create: px }).jpeg().toFile(wide);
  // Stored 300x100 with EXIF orientation 6 (a quarter turn): a viewer shows it 100x300.
  await sharp({ create: px }).jpeg().withMetadata({ orientation: 6 }).toFile(side);
  fs.writeFileSync(bad, 'not a picture');
  const d = await dimsMany(sharp, [wide, side, bad, path.join(dir, 'gone.jpg')]);
  assert.deepStrictEqual(d, [[300, 100], [100, 300], null, null]);
});

// Turn, mirror, straighten and squeeze, set per picture in the editor; Layout for the wallpaper.
async function halves(name, w, h, a, b) { // left half colour a, right half colour b
  const fp = path.join(dir, name);
  await sharp({ create: { width: w, height: h, channels: 3, background: a } })
    .composite([{ input: { create: { width: w / 2, height: h, channels: 3, background: b } }, left: w / 2, top: 0 }])
    .png().toFile(fp);
  return fp;
}
const RED = { r: 255, g: 0, b: 0 }, BLUE = { r: 0, g: 0, b: 255 }, GREEN = { r: 0, g: 200, b: 0 };
const green = c => c[1] > 150 && c[0] < 60 && c[2] < 60;

test('a quarter turn: a tall picture turned right fills the screen, its top on the right', async () => {
  const a = await tall('t1.png'), out = path.join(dir, 't1.jpg');
  const r = await compose(sharp, open, { paths: [a], W, H, out, focus: [{ r: 90 }] });
  assert.strictEqual(r.cells.length, 1, 'now wide: it fills and can be dragged');
  assert.ok(blue(await px(out, 20, 100)) && red(await px(out, 380, 100)));
  assert.ok(r.cells[0].copy && fs.existsSync(r.cells[0].copy), 'a turned copy for the editor to show');
  const m = await sharp(r.cells[0].copy).metadata();
  assert.ok(m.width > m.height, 'the copy is turned too');
});

test('mirror swaps left and right', async () => {
  const a = await halves('m1.png', 800, 200, RED, BLUE), out = path.join(dir, 'm1.jpg');
  await compose(sharp, open, { paths: [a], W, H, out, focus: [{ fx: 0.5, fy: 0.5, m: true }] });
  assert.ok(blue(await px(out, 20, 100)) && red(await px(out, 380, 100)));
});

test('straightened pictures have no black corners', async () => {
  const fp = path.join(dir, 'g.png'), out = path.join(dir, 'g.jpg');
  await sharp({ create: { width: 600, height: 400, channels: 3, background: GREEN } }).png().toFile(fp);
  for (const t of [3, -20, 45]) {
    await compose(sharp, open, { paths: [fp, fp], W, H, out, focus: [{ t }, { t, r: 90 }] });
    for (const [x, y] of [[1, 1], [198, 1], [1, 198], [198, 198], [201, 1], [398, 198]]) assert.ok(green(await px(out, x, y)), `tilt ${t} at ${x},${y}`);
  }
});

test('squeeze all the way fits a wide picture whole into a narrow space; none crops it', async () => {
  const a = await halves('s1.png', 800, 200, RED, BLUE), out = path.join(dir, 'sq.jpg');
  const opts = { paths: [a, a], W, H, out, layout: 'row' };
  const r = await compose(sharp, open, { ...opts, focus: [{ fx: 0.5, fy: 0.5, q: 1 }, { fx: 0.5, fy: 0.5 }] });
  assert.deepStrictEqual(r.cells.map(c => [c.w, c.h]), [[200, 200], [200, 200]], 'side by side: same width');
  assert.ok(red(await px(out, 5, 100)) && blue(await px(out, 194, 100)), 'squeezed: both ends show');
  assert.strictEqual(r.cells[0].sw, 200, 'squeezed exactly to its space');
  assert.ok(r.cells[1].sw > 200, 'not squeezed: cropped');
  const half = await compose(sharp, open, { ...opts, focus: [{ fx: 0.5, fy: 0.5, q: 0.5 }, null] });
  assert.ok(half.cells[0].sw > 200 && half.cells[0].sw < 800, String(half.cells[0].sw));
});

test('layout: side by side keeps two wide pictures in one row; auto stacks them', async () => {
  const a = await halves('l1.png', 800, 200, RED, BLUE), out = path.join(dir, 'l1.jpg');
  const auto = await compose(sharp, open, { paths: [a, a], W, H, out });
  assert.strictEqual(new Set(auto.cells.map(c => c.y)).size, 2);
  const row = await compose(sharp, open, { paths: [a, a], W, H, out, layout: 'row' });
  assert.strictEqual(new Set(row.cells.map(c => c.y)).size, 1);
});

test('a tilt really turns the picture: a straight up-and-down edge comes out slanted', async () => {
  const a = await halves('tl.png', 1200, 400, RED, BLUE), out = path.join(dir, 'tl.jpg');
  await compose(sharp, open, { paths: [a], W, H, out, focus: [{ t: 20 }] });
  // turned right by 20 degrees: the red/blue edge leans right at the top, left at the bottom
  assert.ok(red(await px(out, 220, 5)), 'top: still red right of the middle');
  assert.ok(blue(await px(out, 180, 195)), 'bottom: already blue left of the middle');
});

test('a picture never dragged or zoomed fills its space, even a much narrower one (no black)', async () => {
  const a = await halves('nz.png', 800, 200, RED, BLUE), out = path.join(dir, 'nz.jpg');
  const r = await compose(sharp, open, { paths: [a, a], W, H, out, layout: 'row', focus: [null, undefined] });
  assert.deepStrictEqual(r.cells.map(c => c.z), [1, 1]);
  for (const [x, y] of [[100, 3], [100, 196], [300, 3], [300, 196]]) {
    const c = await px(out, x, y); assert.ok(c[0] > 150 || c[2] > 150, `${x},${y} is black`);
  }
});
