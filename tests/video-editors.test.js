'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { videoEditors } = require('../app/video-editors.js');

function apps(files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fx-apps-'));
  for (const [n, t] of Object.entries(files)) fs.writeFileSync(path.join(d, n), t);
  return d;
}
const entry = (name, cats, mime, more = '') => `[Desktop Entry]\nName=${name}\nCategories=${cats}\nMimeType=${mime}\n${more}`;
const EDIT = 'AudioVideo;AudioVideoEditing;';

test('only programs that edit, and open videos', async () => {
  const d = apps({
    'cut.desktop': entry('Cutter', EDIT, 'audio/ogg;video/mp4;'),
    'play.desktop': entry('Player', 'AudioVideo;Player;', 'video/mp4;'),
    'sound.desktop': entry('Sound', EDIT, 'audio/ogg;'),
    'none.desktop': entry('Nothing', EDIT, ''),
    'readme.txt': entry('Text', EDIT, 'video/mp4;'),
  });
  assert.deepEqual(await videoEditors([d, '/no/such/folder']), [{ name: 'Cutter', desktop: 'cut.desktop' }]);
});

test("the user's own entry replaces the system one, and can hide it", async () => {
  const sys = apps({ 'a.desktop': entry('A', EDIT, 'video/mp4;'), 'b.desktop': entry('B', EDIT, 'video/mp4;'), 'c.desktop': entry('C', EDIT, 'video/mp4;', 'NoDisplay=true\n') });
  const mine = apps({ 'a.desktop': entry('My A', EDIT, 'video/mp4;'), 'b.desktop': '[Desktop Entry]\nName=B\nHidden=true\n' });
  assert.deepEqual(await videoEditors([mine, sys]), [{ name: 'My A', desktop: 'a.desktop' }]);
});

test("an entry's extra actions do not stand in for the program", async () => {
  const d = apps({ 'x.desktop': '[Desktop Entry]\nCategories=AudioVideoEditing;\nMimeType=video/mp4;\n[Desktop Action new]\nName=New window\nNoDisplay=true\n' });
  assert.deepEqual(await videoEditors([d]), []);
});
