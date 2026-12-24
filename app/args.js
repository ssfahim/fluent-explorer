// What a launch asks for, read from its command line (no Electron here, so it is unit-tested).
//   fluent-explorer ~/Pictures            open that folder (in a new tab when already running)
//   fluent-explorer --open <path>         the same, explicitly
//   fluent-explorer file:///a/b.jpg       a file: shown highlighted in its folder (menu entries pass URIs)
//   --fresh                               start without restoring (or saving) the last session
// Flags and their values are skipped; so are Chromium's own switches.
const fs = require('fs');
const path = require('path');
const { fileURLToPath } = require('url');

const TAKES = { '--select': 1, '--photos-reuse': 2, '--open': 1, '--photos': 2 }; // flags main.js reads, with their value count

function positional(args) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    const a = String(args[i] || '');
    if (Object.prototype.hasOwnProperty.call(TAKES, a)) { i += TAKES[a]; continue; }
    if (!a || a.startsWith('-')) continue;
    out.push(a);
  }
  return out;
}

// `args`: the command line after the program and its script (process.argv.slice(2)).
// Returns { open: '/abs/dir' | null, reveal: '/abs/file' | null, fresh: bool }.
// `cwd`: the caller's folder (the launcher passes it as FX_CWD before it changes folder).
function launchRequest(args, cwd = process.env.FX_CWD || process.cwd(), statSync = fs.statSync) {
  const toPath = a => {
    if (/^file:\/\//i.test(a)) { try { return fileURLToPath(a); } catch { return null; } }
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(a)) return null; // smb://, http://: not a local path
    return path.resolve(cwd, a.replace(/^~(?=\/|$)/, require('os').homedir()));
  };
  const i = args.indexOf('--open');
  const asked = i >= 0 && args[i + 1] ? [args[i + 1]] : positional(args);
  const out = { open: null, reveal: null, fresh: args.includes('--fresh') };
  for (const a of asked) {
    const p = toPath(a); if (!p) continue;
    let st; try { st = statSync(p); } catch { continue; } // missing: ignored, like any bad argument
    if (st.isDirectory()) { out.open = p; break; }
    if (st.isFile()) { out.reveal = p; break; }
  }
  return out;
}

module.exports = { positional, launchRequest };
