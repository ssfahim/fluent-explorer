// node --test tests/orient.test.js
// Explorer's Portrait / Landscape filter.
const test = require('node:test');
const assert = require('node:assert');
const { fxOrientOk } = require('../windows/orient');

const pic = dims => ({ isImage: true, dims });
const tall = pic([800, 1200]), wide = pic([1920, 1080]), square = pic([1000, 1000]);

test('Portrait keeps pictures taller than wide', () => {
  assert.deepStrictEqual([tall, wide, square].map(e => fxOrientOk(e, 'portrait')), [true, false, false]);
});

test('Landscape keeps pictures wider than tall, and squares (they fit a screen the same way round)', () => {
  assert.deepStrictEqual([tall, wide, square].map(e => fxOrientOk(e, 'landscape')), [false, true, true]);
});

test('a picture not measured yet stays: hiding what was not measured is worse than a stray', () => {
  assert.strictEqual(fxOrientOk(pic(null), 'portrait'), true);
  assert.strictEqual(fxOrientOk(pic(undefined), 'landscape'), true);
});

test('NEGATIVE: a file that is not a picture is not shown under Portrait or Landscape', () => {
  assert.strictEqual(fxOrientOk({ isVideo: true }, 'portrait'), false);
  assert.strictEqual(fxOrientOk({ name: 'notes.txt' }, 'landscape'), false);
});

test('NEGATIVE: any other choice filters nothing here', () => {
  for (const tf of ['all', 'pictures', 'videos', 'documents', undefined]) {
    assert.strictEqual(fxOrientOk({ name: 'notes.txt' }, tf), true);
  }
});
