// node --test tests/vlist.test.js
const test = require('node:test');
const assert = require('node:assert');
const { buildRows, layout, rowRange, rowOf, itemsInRect } = require('../windows/vlist');

const items = n => Array.from({ length: n }, (_, i) => ({ name: 'f' + i, i }));
const H = { hdr: 30, lh: 20, row: 100 };

test('items go cols at a time; headers where groups start; the list header per group', () => {
  const rows = buildRows([['', items(7)]], 3, false, it => it.i);
  assert.deepStrictEqual(rows.map(r => r.k === 'row' ? r.idx : r.k), [[0, 1, 2], [3, 4, 5], [6]]);
  const g = buildRows([['A', items(2)], ['B', items(1)]], 4, true, it => it.name);
  assert.deepStrictEqual(g.map(r => r.k), ['hdr', 'lh', 'row', 'hdr', 'lh', 'row']);
});

test('row tops add up; the total is the whole height', () => {
  const rows = buildRows([['A', items(5)]], 2, false, it => it.i); // hdr + 3 rows
  const lay = layout(rows, H);
  assert.deepStrictEqual(lay.tops, [0, 30, 130, 230]);
  assert.strictEqual(lay.total, 330);
});

test('only the rows overlapping the window are drawn', () => {
  const rows = buildRows([['', items(100)]], 1, false, it => it.i), lay = layout(rows, H); // 100 rows x 100px
  assert.deepStrictEqual(rowRange(lay, H, rows, 0, 250), [0, 2]);
  assert.deepStrictEqual(rowRange(lay, H, rows, 950, 1050), [9, 10]);
  assert.deepStrictEqual(rowRange(lay, H, rows, 1000, 1001), [10, 10]); // exactly on a boundary
  assert.deepStrictEqual(rowRange(lay, H, rows, 9950, 20000), [99, 99]);
  assert.deepStrictEqual(rowRange(lay, H, rows, 20000, 30000), [0, -1]);
  assert.deepStrictEqual(rowRange(layout([], H), H, [], 0, 100), [0, -1]);
});

test('10,000 items: the window stays a handful of rows', () => {
  const rows = buildRows([['', items(10000)]], 8, false, it => it.i), lay = layout(rows, H);
  const [a, b] = rowRange(lay, H, rows, 500000, 501000);
  assert.ok(b - a <= 11, `${b - a + 1} rows`);
  assert.strictEqual(rowOf(rows, 9999), rows.length - 1);
  assert.strictEqual(rowOf(rows, 8), 1);
  assert.strictEqual(rowOf(rows, 123456), -1);
});

test('the rubber band picks items by position, also in rows not drawn', () => {
  const rows = buildRows([['', items(12)]], 4, false, it => it.i), lay = layout(rows, H); // 3 rows of 4
  const geo = { width: 400, cols: 4, colW: 0, gap: 0, itemH: 90 };
  const pick = r => itemsInRect(rows, lay, H, geo, r).map(it => it.i);
  assert.deepStrictEqual(pick({ x0: 0, y0: 0, x1: 150, y1: 50 }), [0, 1]);           // first row, two columns
  assert.deepStrictEqual(pick({ x0: 250, y0: 50, x1: 399, y1: 250 }), [2, 3, 6, 7, 10, 11]);
  assert.deepStrictEqual(pick({ x0: 0, y0: 92, x1: 400, y1: 98 }), []);               // in the gap between rows
  const tiles = { width: 1000, cols: 4, colW: 230, gap: 8, itemH: 90 };
  assert.deepStrictEqual(itemsInRect(rows, lay, H, tiles, { x0: 232, y0: 0, x1: 236, y1: 10 }).map(it => it.i), []); // gap between tiles
  assert.deepStrictEqual(itemsInRect(rows, lay, H, tiles, { x0: 240, y0: 0, x1: 250, y1: 10 }).map(it => it.i), [1]);
});
