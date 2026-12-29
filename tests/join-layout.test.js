// node --test tests/join-layout.test.js
// Merge pictures into one: where each picture goes, and how big the result is.
const test = require('node:test');
const assert = require('node:assert');
const { joinLayout, JOIN_MAX } = require('../windows/join-layout');

test('side by side: every picture as tall as the smallest one, widths kept in proportion', () => {
  const r = joinLayout([[1000, 2000], [600, 800], [1600, 900]], 'h', 'smallest');
  assert.strictEqual(r.H, 800);
  assert.deepStrictEqual(r.cells.map(c => [c.x, c.y, c.w, c.h]), [[0, 0, 400, 800], [400, 0, 600, 800], [1000, 0, 1422, 800]]);
  assert.strictEqual(r.W, 2422);
});

test('side by side, match the largest: smaller pictures are scaled up to the tallest', () => {
  const r = joinLayout([[1000, 2000], [600, 800]], 'h', 'largest');
  assert.strictEqual(r.H, 2000);
  assert.deepStrictEqual(r.cells.map(c => c.w), [1000, 1500]);
  assert.strictEqual(r.W, 2500);
});

test('top to bottom: every picture as wide as the narrowest, stacked in order', () => {
  const r = joinLayout([[1200, 600], [800, 1000]], 'v', 'smallest');
  assert.strictEqual(r.W, 800);
  assert.deepStrictEqual(r.cells.map(c => [c.x, c.y, c.w, c.h]), [[0, 0, 800, 400], [0, 400, 800, 1000]]);
  assert.strictEqual(r.H, 1400);
});

test('a result longer than JPEG allows is scaled down whole, still in proportion', () => {
  const r = joinLayout(Array.from({ length: 8 }, () => [4000, 3000]), 'h', 'largest'); // 32000 x 3000
  assert.ok(r.W <= JOIN_MAX && r.H <= JOIN_MAX, `${r.W}x${r.H}`);
  assert.strictEqual(r.W, r.cells.reduce((s, c) => s + c.w, 0));
  assert.ok(Math.abs(r.W / r.H - 32000 / 3000) < 0.02);
});

test('a single pixel never rounds to nothing', () => {
  const r = joinLayout([[5000, 5000], [1, 5000]], 'h', 'smallest');
  assert.ok(r.cells.every(c => c.w >= 1 && c.h >= 1));
});

test('unknown size or fewer than two pictures: nothing to merge', () => {
  assert.strictEqual(joinLayout([[100, 100]], 'h', 'smallest'), null);
  assert.strictEqual(joinLayout([[100, 100], null], 'h', 'smallest'), null);
  assert.strictEqual(joinLayout([[100, 100], [0, 10]], 'v', 'smallest'), null);
});

test('a result with too many pixels for memory is scaled down too', () => {
  const { JOIN_AREA } = require('../windows/join-layout');
  const r = joinLayout([[12000, 12000], [12000, 12000]], 'h', 'smallest'); // 288 MP
  assert.ok(r.W * r.H <= JOIN_AREA * 1.01, `${r.W}x${r.H}`);
});
