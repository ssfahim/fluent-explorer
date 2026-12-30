// node --test tests/turn.test.js
// Turning, straightening and squeezing one picture on the wallpaper.
const test = require('node:test');
const assert = require('node:assert');
const { turnCrop, shapeOf, squeezed } = require('../windows/turn');

const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
// Every corner of the w x h rectangle, turned back by `deg`, lies inside the picture.
function inside(W, H, deg, r) {
  const a = -deg * Math.PI / 180, s = Math.sin(a), c = Math.cos(a);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([sx, sy]) => {
    const x = sx * r.w / 2, y = sy * r.h / 2;
    return Math.abs(x * c - y * s) <= W / 2 + 1e-6 && Math.abs(x * s + y * c) <= H / 2 + 1e-6;
  });
}

test('no turn keeps the whole picture; a quarter turn swaps its sides', () => {
  assert.deepStrictEqual(turnCrop(400, 300, 0), { w: 400, h: 300 });
  assert.deepStrictEqual(turnCrop(400, 300, 180), { w: 400, h: 300 });
  for (const d of [90, 270, -90]) assert.deepStrictEqual(turnCrop(400, 300, d), { w: 300, h: 400 });
});
test('a square turned 45 degrees leaves a square 1/sqrt(2) as big', () => {
  const r = turnCrop(100, 100, 45);
  assert.ok(near(r.w, 70.71) && near(r.h, 70.71), JSON.stringify(r));
});
test('what is left always fits inside the turned picture, and shrinks as the tilt grows', () => {
  for (const [w, h] of [[4000, 3000], [3000, 4000], [1000, 100], [100, 1000], [500, 500]]) {
    let last = w * h + 1;
    for (const d of [0, 0.5, 2, 5, 10, 20, 30, 45]) {
      const r = turnCrop(w, h, d), area = r.w * r.h;
      assert.ok(r.w > 0 && r.h > 0 && inside(w, h, d, r), `${w}x${h} at ${d}`);
      assert.ok(area < last + 1e-6, `${w}x${h} at ${d}: area grew`);
      last = area;
      const m = turnCrop(w, h, -d);
      assert.ok(near(m.w, r.w) && near(m.h, r.h), 'left and right tilts cut the same');
    }
  }
});
test('a quarter turn plus a tilt = the tilt on the turned picture', () => {
  const a = turnCrop(4000, 3000, 90 + 7), b = turnCrop(3000, 4000, 7);
  assert.ok(near(a.w, b.w) && near(a.h, b.h));
});
test('shapeOf keeps only sane values: quarter turns, -45..45 degrees, mirror, squeeze 0..1', () => {
  assert.deepStrictEqual(shapeOf({ r: 90, t: 12.34, m: true, q: 0.33 }), { r: 90, t: 12.3, m: true, q: 0.35 });
  assert.deepStrictEqual(shapeOf({ r: 45, t: 99, m: 'yes', q: 7 }), { r: 0, t: 45, m: false, q: 1 });
  assert.deepStrictEqual(shapeOf({ r: 270, t: -60, q: -1 }), { r: 270, t: -45, m: false, q: 0 });
  assert.deepStrictEqual(shapeOf(null), { r: 0, t: 0, m: false, q: 0 });
  assert.deepStrictEqual(shapeOf({ t: 'x', r: '90', q: 'a' }), { r: 0, t: 0, m: false, q: 0 });
});
test('squeeze: 0 keeps the shape, 1 takes the space’s shape, between is between', () => {
  const pic = 3 / 2, space = 2 / 3;
  assert.ok(near(squeezed(pic, space, 0), pic));
  assert.ok(near(squeezed(pic, space, 1), space));
  const half = squeezed(pic, space, 0.5);
  assert.ok(half < pic && half > space && near(half, 1), String(half)); // geometric middle
});
