// node check-scripts.js — syntax-checks the inline <script> blocks of the HTML pages (a
// SyntaxError there blanks a whole window, and nothing else would notice before a launch).
const fs = require('fs');
let bad = 0;
for (const f of ['explorer.html', 'photos.html']) {
  const html = fs.readFileSync(f, 'utf8');
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
  let m, i = 0;
  while ((m = re.exec(html))) {
    i++;
    try { new Function(m[1]); } catch (e) { bad++; console.error(`${f} script ${i}: ${e.message}`); }
  }
}
for (const f of ['main.js', 'preload.js', 'wallpaper-ui.js', 'wall-layout.js', 'wall-worker.js', 'thumb-worker.js']) {
  try { new Function(fs.readFileSync(f, 'utf8').replace(/^#!.*/, '')); } catch (e) { if (!/import|await|return/.test(e.message)) { bad++; console.error(`${f}: ${e.message}`); } }
}
if (bad) process.exit(1); else console.log('scripts parse');
