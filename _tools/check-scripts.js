// node _tools/check-scripts.js: syntax-checks the inline <script> blocks of the window pages (a
// SyntaxError there blanks a whole window, and nothing else would notice before a launch) and
// every script file. Run from anywhere.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let bad = 0;
for (const f of ['windows/explorer.html', 'windows/photos.html', 'windows/wallpaper.html']) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
  let m, i = 0;
  while ((m = re.exec(html))) {
    i++;
    try { new Function(m[1]); } catch (e) { bad++; console.error(`${f} script ${i}: ${e.message}`); }
  }
}
for (const f of ['main.js', 'app/main.js', 'app/preload.js', 'app/mounts.js', 'windows/wallpaper-ui.js', 'windows/dialog.js', 'windows/vlist.js', 'windows/icons.js', 'app/args.js', 'app/cmd.js', 'workers/wall-layout.js', 'workers/wall-worker.js', 'workers/thumb-worker.js']) {
  try { new Function(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^#!.*/, '')); } catch (e) { if (!/import|await|return/.test(e.message)) { bad++; console.error(`${f}: ${e.message}`); } }
}
if (bad) process.exit(1); else console.log('scripts parse');
