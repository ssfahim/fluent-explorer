#!/usr/bin/env node
// Talk to the running Fluent Explorer from a script, voice control or an agent:
//   fluent-explorer --cmd state                       -> {"path": ..., "items": [...], "selected": [...]}
//   fluent-explorer --cmd open ~/Pictures             (starts Fluent if it is not running)
//   fluent-explorer --cmd select a.jpg b.jpg          names in the open folder, or paths
//   fluent-explorer --cmd select-type pictures|videos|documents
//   fluent-explorer --cmd select-all | select-none | new-folder | rename <old> <new> | copy | cut | paste | refresh
//   fluent-explorer --select-type pictures            the same as --cmd select-type
//   fluent-explorer --select a.jpg b.jpg              several names: the same as --cmd select
// One JSON line out, one JSON line back (printed indented), through a socket only this user can
// open ($XDG_RUNTIME_DIR/fluent-explorer.sock); never a network port. Exit 0 when ok, else 1.
// Plain Node, no Electron: works with no screen (ssh, cron).
const net = require('net'), path = require('path'), os = require('os'), fs = require('fs');
const { spawn } = require('child_process');
const SOCK = path.join(process.env.XDG_RUNTIME_DIR || path.join(os.homedir(), '.cache', 'fluent-explorer'), 'fluent-explorer.sock');

function parse(argv) {
  const i = argv.indexOf('--cmd');
  if (i >= 0) return { cmd: argv[i + 1] || 'help', args: argv.slice(i + 2) };
  const t = argv.indexOf('--select-type');
  if (t >= 0) return { cmd: 'select-type', args: [argv[t + 1] || ''] };
  const s = argv.indexOf('--select');
  if (s >= 0) { const vals = []; for (const a of argv.slice(s + 1)) { if (a.startsWith('--')) break; vals.push(a); } return { cmd: 'select', args: vals }; }
  return null;
}

function send(req) {
  return new Promise((res, rej) => {
    const c = net.createConnection(SOCK); let buf = '';
    c.setEncoding('utf8'); c.setTimeout(60000, () => { c.destroy(); rej(new Error('no answer in 60 s')); });
    c.on('connect', () => c.write(JSON.stringify(req) + '\n'));
    c.on('data', d => { buf += d; });
    c.on('end', () => { try { res(JSON.parse(buf)); } catch { rej(new Error('bad answer')); } });
    c.on('error', rej);
  });
}

// Not running: start it (as the launcher would) and wait for its socket. `state` never starts it.
function start() {
  const app = path.join(__dirname, '..'), bin = path.join(app, 'node_modules', 'electron', 'dist', 'electron');
  const p = spawn(bin, ['main.js'], { cwd: app, detached: true, stdio: 'ignore', argv0: path.join(app, 'Fluent Explorer') });
  p.on('error', () => {}); // reported below as "did not start"
  p.unref();
}

async function main() {
  const req = parse(process.argv.slice(2));
  if (!req || req.cmd === 'help') { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 12).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); return 0; }
  req.cwd = process.env.FX_CWD || process.cwd();
  let r;
  try { r = await send(req); }
  catch (e) {
    // Only "nothing is listening" means start it. A timeout or a bad answer means it got the
    // command: sending it again could paste twice or make a second folder.
    if (!['ENOENT', 'ECONNREFUSED'].includes(e.code)) { console.log(JSON.stringify({ ok: 0, error: e.message })); return 1; }
    if (req.cmd === 'state') { console.log(JSON.stringify({ ok: 0, error: 'Fluent Explorer is not running' })); return 1; }
    start();
    for (let k = 0; k < 75 && !r; k++) { await new Promise(z => setTimeout(z, 200)); try { r = await send(req); } catch {} }
    if (!r) { console.log(JSON.stringify({ ok: 0, error: 'Fluent Explorer did not start' })); return 1; }
  }
  console.log(JSON.stringify(r, null, 2));
  return r && r.ok ? 0 : 1;
}

// exitCode, not exit(): a long answer piped to another program must be written out in full first.
main().then(code => { process.exitCode = code; }, e => { console.log(JSON.stringify({ ok: 0, error: e.message })); process.exitCode = 1; });
