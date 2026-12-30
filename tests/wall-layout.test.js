// node --test tests/wall-layout.test.js
const test = require('node:test');
const assert = require('node:assert');
const { wallLayout } = require('../workers/wall-layout');

const W = 2112, H = 1188, P = 2 / 3, L = 3 / 2;
const rows = cells => new Set(cells.map(c => c.y)).size;
function tiles(cells) { // covers the screen exactly, nothing overlaps
  assert.strictEqual(cells.reduce((s, c) => s + c.w * c.h, 0), W * H);
  for (const c of cells) assert.ok(c.w > 0 && c.h > 0 && c.x + c.w <= W && c.y + c.h <= H);
}

test('two portraits share one row, as before', () => {
  const c = wallLayout([P, P], W, H); tiles(c);
  assert.strictEqual(rows(c), 1); assert.deepStrictEqual(c.map(x => x.x), [0, 1056]);
});
test('three portraits fill a wide screen in one row', () => {
  const c = wallLayout([P, P, P], W, H); tiles(c); assert.strictEqual(rows(c), 1);
});
test('four landscapes go two by two', () => {
  const c = wallLayout([L, L, L, L], W, H); tiles(c); assert.strictEqual(rows(c), 2);
  assert.deepStrictEqual(c.map(x => [x.x > 0 ? 1 : 0, x.y > 0 ? 1 : 0]), [[0, 0], [1, 0], [0, 1], [1, 1]]);
});
test('a wide picture gets more room than a tall one in the same row', () => {
  const c = wallLayout([L, P], W, H); tiles(c); assert.ok(c[0].w > c[1].w);
});
test('order is kept: left to right, top to bottom', () => {
  for (const n of [2, 3, 4, 5, 6]) {
    const c = wallLayout(Array(n).fill(P), W, H); tiles(c);
    for (let i = 1; i < n; i++) assert.ok(c[i].y > c[i - 1].y || (c[i].y === c[i - 1].y && c[i].x > c[i - 1].x));
  }
});
test('six portraits are not squeezed into one row of slivers', () => {
  assert.ok(rows(wallLayout(Array(6).fill(P), W, H)) >= 2);
});
test('ten portraits go five over five', () => {
  const c = wallLayout(Array(10).fill(P), W, H); tiles(c);
  assert.deepStrictEqual([...new Set(c.map(x => x.y))].map(y => c.filter(x => x.y === y).length), [5, 5]);
});
const { wallOrder } = require('../workers/wall-layout');
test('a new order or a smaller selection of the same pictures is accepted', () => {
  assert.deepStrictEqual(wallOrder(['/a', '/b', '/c'], ['/c', '/a', '/b']), ['/c', '/a', '/b']);
  assert.deepStrictEqual(wallOrder(['/a', '/b', '/c'], ['/b']), ['/b']);
});
test('anything else is refused: new or repeated pictures, nothing left, junk', () => {
  const cur = ['/a', '/b'];
  for (const bad of [['/a', '/x'], ['/a', '/a'], [], null, '/a', [1], [{}], ['/a', null]]) assert.strictEqual(wallOrder(cur, bad), null);
});
const { wallHomeDir, wallAdd } = require('../workers/wall-layout');
test('the folder most of the pictures came from (the first one on a tie)', () => {
  assert.strictEqual(wallHomeDir(['/x/a.jpg', '/y/b.jpg', '/y/c.jpg']), '/y');
  assert.strictEqual(wallHomeDir(['/x/a.jpg', '/y/b.jpg']), '/x');
  assert.strictEqual(wallHomeDir([]), '');
});
test('added pictures fill the wallpaper up to the most, the rest are set aside', () => {
  const r = wallAdd(['/a', '/b'], ['/a', '/b', '/c'], ['/d', '/a', '/e', '/f'], 3, 5);
  assert.deepStrictEqual(r, { paths: ['/a', '/b', '/d'], pool: ['/a', '/b', '/c', '/d', '/e'], added: 2, skipped: 1, dup: 1 });
});
const { wallSavedMerge } = require('../workers/wall-layout');
test('set-aside pictures join the saved list at the front, once each, and stay', () => {
  assert.deepStrictEqual(wallSavedMerge(['/a', '/b'], ['/c', '/a'], [], 10), ['/c', '/a', '/b']);
  assert.deepStrictEqual(wallSavedMerge(['/a', '/b'], [], [], 10), ['/a', '/b']); // putting one on never removes it
});
test('only an explicit remove takes a picture off the saved list; the list has a ceiling', () => {
  assert.deepStrictEqual(wallSavedMerge(['/a', '/b', '/c'], [], ['/b'], 10), ['/a', '/c']);
  assert.deepStrictEqual(wallSavedMerge(['/a', '/b'], ['/x', '/y'], [], 3), ['/x', '/y', '/a']);
  assert.deepStrictEqual(wallSavedMerge(null, ['/a', 3, null], [], 10), ['/a']); // junk in, nothing odd out
});
test('adding a saved picture puts it on the wallpaper when there is room', () => {
  const r = wallAdd(['/a'], ['/a', '/s'], ['/s'], 3, 10);
  assert.deepStrictEqual([r.paths, r.pool, r.added, r.dup], [['/a', '/s'], ['/a', '/s'], 1, 0]);
  const full = wallAdd(['/a'], ['/a', '/s'], ['/s'], 1, 10);
  assert.deepStrictEqual([full.paths, full.added, full.dup], [['/a'], 0, 1]);
});
const { wallMove } = require('../workers/wall-layout');
test('a saved picture dragged in the list goes just before the one it was dropped on, or to the end', () => {
  assert.deepStrictEqual(wallMove(['/a', '/b', '/c', '/d'], '/d', '/b'), ['/a', '/d', '/b', '/c']);
  assert.deepStrictEqual(wallMove(['/a', '/b', '/c'], '/a', '/c'), ['/b', '/a', '/c']);
  assert.deepStrictEqual(wallMove(['/a', '/b', '/c'], '/a', null), ['/b', '/c', '/a']);
  assert.deepStrictEqual(wallMove(['/a', '/b'], '/a', '/a'), ['/a', '/b']);
  assert.deepStrictEqual(wallMove(['/a', '/b'], '/x', '/a'), ['/a', '/b']); // not in it: nothing changes, nothing added
  assert.deepStrictEqual(wallMove(['/a', '/b'], '/a', '/x'), ['/b', '/a']);
});
test('pictures already saved keep the place they were sorted to when set aside again', () => {
  assert.deepStrictEqual(wallSavedMerge(['/a', '/b', '/c'], ['/c', '/b', '/n'], [], 10), ['/n', '/a', '/b', '/c']);
});
const { wallMoveMany } = require('../workers/wall-layout');
test('a staged batch moves together, in its own order, before the one it is dropped on', () => {
  const L = ['/a', '/b', '/c', '/d', '/e', '/f'];
  assert.deepStrictEqual(wallMoveMany(L, ['/e', '/b'], '/a'), ['/e', '/b', '/a', '/c', '/d', '/f']);
  assert.deepStrictEqual(wallMoveMany(L, ['/a', '/c'], '/f'), ['/b', '/d', '/e', '/a', '/c', '/f']);
  assert.deepStrictEqual(wallMoveMany(L, ['/b', '/d'], null), ['/a', '/c', '/e', '/f', '/b', '/d']); // to the end
});
test('dropped onto one of its own: lands before the next picture that is not staged', () => {
  const L = ['/a', '/b', '/c', '/d'];
  assert.deepStrictEqual(wallMoveMany(L, ['/b', '/c'], '/b'), ['/a', '/b', '/c', '/d']);
  assert.deepStrictEqual(wallMoveMany(L, ['/d', '/a'], '/d'), ['/b', '/c', '/d', '/a']);
});
test('unknown or repeated pictures are ignored; nothing is added or lost', () => {
  const L = ['/a', '/b', '/c'];
  assert.deepStrictEqual(wallMoveMany(L, ['/x', '/c', '/c'], '/a'), ['/c', '/a', '/b']);
  assert.deepStrictEqual(wallMoveMany(L, [], '/a'), L);
  assert.deepStrictEqual(wallMoveMany(L, ['/b'], '/zz'), ['/a', '/c', '/b']);
});

// Worker jobs go on one command-line argument, and Linux refuses one over 128 KB: Explorer's
// size lookups are split by bytes, never sent as one oversized job.
test('byteBatches: every batch fits, nothing is lost, order is kept', () => {
  const { byteBatches } = require('../workers/wall-layout');
  const paths = Array.from({ length: 500 }, (_, i) => '/x/' + 'a'.repeat(240) + i + '.jpg');
  const batches = byteBatches(paths, 100000);
  assert.ok(batches.length > 1, 'split');
  for (const b of batches) assert.ok(Buffer.byteLength(JSON.stringify(b)) <= 100000, 'fits');
  assert.deepStrictEqual(batches.flat(), paths);
});

test('byteBatches: one item bigger than the limit still goes, alone', () => {
  const { byteBatches } = require('../workers/wall-layout');
  assert.deepStrictEqual(byteBatches(['a'.repeat(50), 'b'], 10), [['a'.repeat(50)], ['b']]);
  assert.deepStrictEqual(byteBatches([], 10), []);
});

// The Layout choice in the editor: Auto (above), Side by side, Top to bottom.
test('side by side: five portraits in one row, even where Auto would make two rows', () => {
  assert.ok(rows(wallLayout(Array(5).fill(P), W, H)) >= 2, 'auto splits them');
  const c = wallLayout(Array(5).fill(P), W, H, 'row'); tiles(c);
  assert.strictEqual(rows(c), 1);
  for (let i = 1; i < 5; i++) assert.ok(c[i].x > c[i - 1].x);
});
test('side by side: a landscape gets the same width as the portraits (cropped or squeezed to fit)', () => {
  const c = wallLayout([L, P, P, P, P], W, H, 'row'); tiles(c);
  assert.strictEqual(rows(c), 1);
  assert.ok(Math.max(...c.map(x => x.w)) - Math.min(...c.map(x => x.w)) <= 1);
});
test('side by side holds all ten', () => {
  const c = wallLayout(Array(10).fill(L), W, H, 'row'); tiles(c); assert.strictEqual(rows(c), 1);
});
test('top to bottom: one picture per row, in order, full width, same height', () => {
  const c = wallLayout([L, P, L], W, H, 'col'); tiles(c);
  assert.strictEqual(rows(c), 3);
  for (const x of c) assert.strictEqual(x.w, W);
  assert.ok(c[1].y > c[0].y && c[2].y > c[1].y);
  assert.ok(Math.max(...c.map(x => x.h)) - Math.min(...c.map(x => x.h)) <= 1);
});
test('an unknown layout is Auto', () => {
  assert.deepStrictEqual(wallLayout(Array(5).fill(P), W, H, 'junk'), wallLayout(Array(5).fill(P), W, H));
});
