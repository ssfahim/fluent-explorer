'use strict';
// "Edit in <app>": the video editors installed here, for a direct item in a video's right-click
// menu. An editor is a program whose menu entry says so (category AudioVideoEditing) and that opens
// video files; no program is named in this code.
const fs = require('fs'), path = require('path');

// dirs: applications folders, the user's first. An entry there replaces a system one of the same name.
async function videoEditors(dirs) {
  const seen = new Set(), out = [];
  for (const d of dirs) {
    let names; try { names = (await fs.promises.readdir(d)).filter(n => n.endsWith('.desktop')).sort(); } catch { continue; }
    for (const desktop of names) {
      if (seen.has(desktop)) continue;
      seen.add(desktop);
      let text; try { text = await fs.promises.readFile(path.join(d, desktop), 'utf8'); } catch { continue; }
      // the main group only: the groups after it are the entry's extra actions
      const main = text.split(/^\[(?!Desktop Entry\])/m)[0], get = k => (main.match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1] || '';
      if (/^true$/i.test(get('Hidden')) || /^true$/i.test(get('NoDisplay')) || !get('Name')) continue;
      if (get('Categories').split(';').includes('AudioVideoEditing') && /(^|;)video\//.test(get('MimeType'))) out.push({ name: get('Name'), desktop });
    }
  }
  return out;
}

module.exports = { videoEditors };
