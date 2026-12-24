// node --test tests/icons.test.js
const test = require('node:test');
const assert = require('node:assert');
const { FxIcon, FxFileIcon } = require('../windows/icons');

test('file icons: folders, known types labelled, unknown ones show their extension', () => {
  assert.match(FxFileIcon({ isDirectory: true }), /#F4C542/);
  assert.match(FxFileIcon({ ext: 'pdf' }), />PDF</);
  assert.match(FxFileIcon({ ext: 'xlsx' }), />XLS</);
  assert.match(FxFileIcon({ ext: 'abc' }), />ABC</);
  assert.match(FxFileIcon({ ext: 'mp4', isVideo: true }), />VID</);
});

test('names that are JavaScript\'s own words are just unknown types, never a crash', () => {
  for (const ext of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
    assert.doesNotThrow(() => FxFileIcon({ ext }), ext);
    assert.match(FxFileIcon({ ext }), /<svg/);
  }
  assert.match(FxIcon('constructor'), /<svg/);
});

test('an extension that looks like markup stays text', () => {
  assert.ok(!FxFileIcon({ ext: '<x>' }).includes('<x>'));
});
