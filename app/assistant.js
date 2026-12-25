// THE ASSISTANT BUTTON: an optional toolbar button that starts a program of the user's own (a voice
// assistant, a script). There is no button until ~/.config/fluent-explorer-assistant.json names one:
//   {"name": "My assistant", "command": ["/home/me/bin/wake-assistant"]}
// The program gets no arguments from here: it can ask `fluent-explorer --cmd state` for the open
// folder. Only this process reads the file; a page can press the button but not say what it runs.
const fs = require('fs'), path = require('path');

function parse(text) {
  let d; try { d = JSON.parse(text); } catch { return null; }
  const c = d && d.command;
  if (!Array.isArray(c) || !c.length || !c.every(x => typeof x === 'string' && !x.includes('\0')) || !path.isAbsolute(c[0])) return null;
  const name = typeof d.name === 'string' && d.name.trim() ? d.name.trim().slice(0, 24) : 'Assistant';
  return { name, command: c };
}
function load(file) { try { return parse(fs.readFileSync(file, 'utf8')); } catch { return null; } }

module.exports = { parse, load };
