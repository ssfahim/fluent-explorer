// Bigger libuv threadpool → many fs.stat() calls run in parallel instead of 4-at-a-time.
// This is the single biggest win for browsing slow SMB/network folders (stat = network round-trip).
process.env.UV_THREADPOOL_SIZE = process.env.UV_THREADPOOL_SIZE || '64';
// Join the desktop's accessibility bus (AT-SPI) from the start, as if a screen reader were on:
// Chromium otherwise only does when one is, so agents and voice control would see a bare window.
process.env.ACCESSIBILITY_ENABLED = process.env.ACCESSIBILITY_ENABLED || '1';

const { app, BrowserWindow, ipcMain, shell, dialog, protocol, net, nativeImage, clipboard, Menu, crashReporter, screen } = require('electron');

// The app's own folder (package.json, windows/, workers/, assets/); this file lives in app/.
const ROOT = require('path').join(__dirname, '..');
// SETTINGS FOLDER, PINNED for the installed copy. Its launchers start `electron main.js`, which
// names the app "Electron", so everything its windows keep (localStorage, the single-instance
// lock, crash dumps) has always lived in ~/.config/Electron. Started another way (`electron .`) it
// would get a new, empty folder and look as if its settings were gone. A copy run from a checkout
// (`npm start`) keeps its own folder and lock, so it never hands off to the installed one.
if (ROOT === require('path').join(require('os').homedir(), '.local/share/win-explorer'))
  app.setPath('userData', require('path').join(app.getPath('appData'), 'Electron'));
// The name screen readers, voice control and agents see over AT-SPI comes from the PROGRAM
// name: the launchers start Electron as "Fluent Explorer" (exec -a). Not app.setName: that
// would also move a source checkout's settings folder.

// Capture native crashes (renderer/GPU/utility) as local minidumps. NOTE: a Linux OOM-killer
// SIGKILL of the whole process is uncatchable and produces no dump — that's why "force-quit, no
// log". We detect that case separately by scanning the kernel log on next launch (see below).
try { crashReporter.start({ uploadToServer: false }); } catch {}

// GPU policy. EVIDENCE: Crashpad dumps (~/.config/Electron/Crashpad) are full of NVIDIA GL symbols and
// the app died at random image counts (1475/1988/4938/8986) with ~9GB RAM free and ~230MB used — i.e.
// the *GPU process* crashes inside NVIDIA's GL driver while paging many images, not OOM. A file/photo
// viewer doesn't need a GPU process, so default to software compositing: no GPU process = no crash.
// Opt back in with FLUENT_GPU=1 (Chromium default accel) or FLUENT_GPU_RASTER=1 (also force raster).
if (process.env.FLUENT_GPU_RASTER) {
  app.commandLine.appendSwitch('enable-gpu-rasterization');
  app.commandLine.appendSwitch('enable-zero-copy');
} else if (!process.env.FLUENT_GPU) {
  app.disableHardwareAcceleration();
  app.commandLine.appendSwitch('disable-gpu');            // keep the crashy NVIDIA GL driver out of the GPU process entirely
  app.commandLine.appendSwitch('disable-gpu-compositing');
}
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { pathToFileURL, fileURLToPath } = require('url');
const { exec, execFile, spawn, execSync, execFileSync } = require('child_process');

// ── Linux desktop clipboard interop helpers (Nemo/Nautilus/Thunar) ──
const IS_WAYLAND = process.env.XDG_SESSION_TYPE === 'wayland' || !!process.env.WAYLAND_DISPLAY;
const _cmdCache = {};
function hasCmd(c) { if (c in _cmdCache) return _cmdCache[c]; try { execSync('which ' + c, { stdio: 'ignore' }); return _cmdCache[c] = true; } catch { return _cmdCache[c] = false; } }
const GNOME_TARGET = 'x-special/gnome-copied-files';

// Write file list to the SYSTEM clipboard in the GNOME format other file managers understand.
// Payload: "copy\nfile:///a\nfile:///b" with NO trailing newline. Uses xclip (X11) / wl-copy (Wayland).
function writeSystemClipboard(action, paths) {
  if (!paths || !paths.length) return false;
  const verb = action === 'cut' ? 'cut' : 'copy';
  const uris = paths.map(p => pathToFileURL(p).href); // correct file:/// + UTF-8 %-encoding
  const payload = [verb, ...uris].join('\n');         // no trailing newline (spurious empty URI otherwise)
  try {
    if (IS_WAYLAND && hasCmd('wl-copy')) {
      const p = spawn('wl-copy', ['-n', '--type', GNOME_TARGET], { stdio: ['pipe', 'ignore', 'ignore'] });
      p.stdin.end(payload);
      // Also expose readable paths to text fields/terminals
      try { const t = spawn('wl-copy', ['-n', '--type', 'text/uri-list'], { stdio: ['pipe', 'ignore', 'ignore'] }); t.stdin.end(uris.join('\n')); } catch {}
      return true;
    }
    if (hasCmd('xclip')) {
      const p = spawn('xclip', ['-selection', 'clipboard', '-t', GNOME_TARGET, '-i'], { stdio: ['pipe', 'ignore', 'ignore'] });
      p.stdin.end(payload);
      return true;
    }
  } catch {}
  return false;
}

// Read a file list copied from another file manager. Returns {paths, action} or null.
function readSystemClipboard() {
  let out = '';
  try {
    if (IS_WAYLAND && hasCmd('wl-paste')) out = execSync(`wl-paste --type ${GNOME_TARGET} 2>/dev/null`, { encoding: 'utf8' });
    else if (hasCmd('xclip')) out = execSync(`xclip -selection clipboard -o -t ${GNOME_TARGET} 2>/dev/null`, { encoding: 'utf8' });
  } catch { return null; }
  if (!out) return null;
  const lines = out.replace(/\r/g, '').split('\n').filter(Boolean);
  let action = 'copy';
  const paths = [];
  for (const line of lines) {
    if (line === 'copy' || line === 'cut') { action = line; continue; }
    if (line.startsWith('file://')) { try { paths.push(fileURLToPath(line)); } catch {} }
  }
  return paths.length ? { paths, action } : null;
}

// stat() that can't hang forever on a dead network mount.
function statWithTimeout(full, ms) {
  return Promise.race([
    fs.promises.stat(full),
    new Promise((_, rej) => setTimeout(() => rej(new Error('stat timeout')), ms)),
  ]);
}

// Build a directory entry. Falls back to dirent type (no size/date) if stat times out,
// so a single unreachable file over SMB never drops the file or freezes the listing.
async function buildEntry(dirPath, d) {
  const full = path.join(dirPath, d.name);
  const ext = path.extname(d.name).toLowerCase().slice(1);
  const base = { name: d.name, path: full, ext, isImage: IMG_EXT.has(ext), isVideo: VID_EXT.has(ext) };
  try {
    const st = await statWithTimeout(full, 5000);
    return { ...base, isDirectory: st.isDirectory(), size: st.size, modified: st.mtime.toISOString().split('T')[0], modifiedMs: st.mtime.getTime(), createdMs: st.birthtime.getTime(), permissions: (st.mode & 0o777).toString(8) };
  } catch {
    return { ...base, isDirectory: d.isDirectory(), size: 0, modified: '', modifiedMs: 0, createdMs: 0, permissions: '', stale: true };
  }
}
let sharp;
let SHARP_JPEG_OK = false; // does this sharp/libvips build actually decode JPEG?
try {
  sharp = require('sharp');
  sharp.cache({ memory: 100, files: 20 });
  sharp.concurrency(2); // Limit sharp to 2 threads and 100MB cache
  // Some Linux sharp/libvips builds ship without a JPEG decoder → "Input file contains
  // unsupported image format" on ordinary .jpg. Probe it so we can skip straight to nativeImage.
  try { SHARP_JPEG_OK = !!(sharp.format && sharp.format.jpeg && sharp.format.jpeg.input && sharp.format.jpeg.input.file); } catch { SHARP_JPEG_OK = false; }
} catch { console.error('sharp not found, falling back to nativeImage'); }

// ═══ THUMBNAIL HELPER PROCESS ═══
// All image resizing runs in thumb-worker.js on the SYSTEM Node, not in this process. Measured:
// libvips memory freed inside Electron is never returned, so main grew ~1.4 MB per thumbnail
// (and ~5 MB per Photos picture), passed 1 GB, and the resource gate then throttled thumbnails
// to one per second (1150 pictures: minutes). Plain Node stayed ~160 MB for the same work.
// If the helper cannot start (no `node`), the old in-process path is used unchanged.
const HELPER = { proc: null, seq: 0, pending: new Map(), done: 0, broken: false };
const HELPER_RECYCLE = 1500; // fresh helper after this many jobs: bounded memory, always
// The system `node`, resolved up front: whether the helper can exist must be known BEFORE work
// is shared out (a failed spawn is only reported later, by which time three jobs had already
// been handed to it and then fell back into this process at the same moment).
function findNode() {
  const want = process.env.FX_NODE || 'node';
  const cands = want.includes('/') ? [want] : (process.env.PATH || '').split(':').filter(Boolean).map(d => path.join(d, want));
  for (const c of cands) { try { fs.accessSync(c, fs.constants.X_OK); return c; } catch {} }
  return null;
}
// In-process decoding (the fallback) runs ONE AT A TIME, whoever asks: concurrent decodes inside
// Electron crashed it (SIGTRAP) in testing.
let inProcChain = Promise.resolve();
function inProcess(fn) {
  const run = inProcChain.then(fn, fn);
  inProcChain = run.catch(() => {});
  return run;
}
function helperStart() {
  if (HELPER.broken) return null;
  if (HELPER.proc) return HELPER.proc;
  const nodeBin = findNode();
  if (!nodeBin) { HELPER.broken = true; dbg({ event: 'helper_unavailable', error: 'no node on PATH' }); return null; }
  let proc;
  try {
    proc = spawn(nodeBin, [path.join(ROOT, 'workers', 'thumb-worker.js')], {
      stdio: ['pipe', 'pipe', 'ignore'],
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '' },
    });
  } catch (e) { HELPER.broken = true; dbg({ event: 'helper_unavailable', error: e.message }); return null; }
  let buf = '';
  proc.stdout.on('data', chunk => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      let r; try { r = JSON.parse(line); } catch { continue; }
      if (r.ready) { proc.ready = true; continue; }
      if (r.fatal) { HELPER.broken = true; dbg({ event: 'helper_unavailable', error: r.fatal }); continue; }
      const cb = HELPER.pending.get(r.id);
      if (cb) { HELPER.pending.delete(r.id); cb(r); }
    }
  });
  // Jobs waiting when the helper goes: if it never said "ready" (no node, no sharp) it cannot
  // start here -- stop trying, and they get null -> the caller's own in-process path. If it
  // died mid-job, that job fails alone (re-decoding the file in THIS process could take the
  // app down with it) and the next job starts a fresh helper.
  const gone = (why) => {
    if (HELPER.proc !== proc) return;
    HELPER.proc = null;
    if (!proc.ready && !HELPER.broken) { HELPER.broken = true; dbg({ event: 'helper_unavailable', error: why }); }
    for (const cb of HELPER.pending.values()) cb(proc.ready ? { ok: false, error: why } : null);
    HELPER.pending.clear();
  };
  // A write to a helper that is gone raises 'error' on the pipe, not in the write call.
  proc.stdin.on('error', () => gone('helper pipe closed'));
  proc.on('error', e => { HELPER.broken = true; dbg({ event: 'helper_unavailable', error: e.message }); gone('helper failed to start'); });
  proc.on('exit', (code, sig) => { if (code || sig) dbg({ event: 'helper_exit', code, sig }); gone('helper exited'); });
  HELPER.proc = proc; HELPER.done = 0;
  return proc;
}
// Resolves to the helper's reply, or null when there is no helper (caller uses its own path).
function helperCall(msg, timeoutMs = 30000) {
  const proc = helperStart();
  if (!proc) return Promise.resolve(null);
  return new Promise(resolve => {
    const id = ++HELPER.seq;
    const t = setTimeout(() => { if (HELPER.pending.delete(id)) resolve({ ok: false, error: 'timeout' }); }, timeoutMs);
    HELPER.pending.set(id, r => {
      clearTimeout(t);
      resolve(r);
      if (++HELPER.done >= HELPER_RECYCLE && HELPER.pending.size === 0 && HELPER.proc === proc) {
        HELPER.proc = null; try { proc.stdin.end(); } catch {}
      }
    });
    try { proc.stdin.write(JSON.stringify({ ...msg, id }) + '\n'); }
    catch { HELPER.pending.delete(id); clearTimeout(t); resolve({ ok: false, error: 'write failed' }); }
  });
}
app.on('will-quit', () => { try { HELPER.proc && HELPER.proc.stdin.end(); } catch {} });

const HOME = os.homedir();
const CACHE = path.join(HOME, '.cache', 'winex-thumbs');
const CFG = path.join(HOME, '.config');
try { fs.mkdirSync(CACHE, { recursive: true }); } catch {}

// Thumb/display cache grows forever (a thumb + a display copy per image, plus fresh entries for every
// copied file) → "duplicates in the cache" + slow loading. Prune oldest to a size cap on startup.
// ponytail: sync stat sweep at startup; fine for a disposable regenerable cache, revisit if it lags.
function pruneCache(maxMB = 600) {
  try {
    const files = fs.readdirSync(CACHE).filter(f => f.endsWith('.jpg')).map(f => {
      const p = path.join(CACHE, f); const s = fs.statSync(p); return { p, size: s.size, mtime: s.mtimeMs };
    });
    let total = files.reduce((a, f) => a + f.size, 0);
    const cap = maxMB * 1048576;
    if (total <= cap) return;
    files.sort((a, b) => a.mtime - b.mtime); // oldest first
    for (const f of files) { if (total <= cap) break; try { fs.unlinkSync(f.p); total -= f.size; } catch {} }
  } catch {}
}

const IMG_EXT = new Set(['jpg','jpeg','png','gif','bmp','webp','svg','ico','tiff','avif','heic']);
const VID_EXT = new Set(['mp4','avi','mkv','mov','webm','flv','wmv','m4v','mpg','mpeg','3gp']);

let explorerWin = null;
let photosWins = new Set();
const isPhotosOnly = process.argv.includes('--photos');

// ══════════════ GLOBAL STATE ══════════════
let globalClipboard = { paths: [], action: '' };
// Stored sorted image list for Photos to pick up, keyed by the target BrowserWindow's id.
// Keying per-window (instead of one shared slot) is what lets multiple Photos windows open
// back-to-back without racing each other for the same pending data.
const pendingPhotosDataByWin = new Map(); // winId -> { sortedPaths:[], startImage:'' }
// A file another app asked us to show (`--select <file>`) before the Explorer window existed:
// the renderer collects it once its own startup (session restore) is done.
let pendingReveal = null;
ipcMain.handle('fx:pendingReveal', () => { const p = pendingReveal; pendingReveal = null; return p; });
// A folder named at launch (`fluent-explorer ~/Pictures`), the same way: collected once.
// Requests that arrive before the page is ready wait here (a message sent while it loads is lost).
let pendingOpen = [], explorerReady = false;
ipcMain.handle('fx:pendingOpen', () => { const p = pendingOpen; pendingOpen = []; return p; });
ipcMain.handle('fx:ready', ev => {
  if (!explorerWin || ev.sender !== explorerWin.webContents) return 0;
  explorerReady = true; // anything that came in while it finished starting, now
  for (const d of pendingOpen.splice(0)) ev.sender.send('fx:open', d);
  if (pendingReveal) { ev.sender.send('fx:reveal', pendingReveal); pendingReveal = null; }
  return 1;
});

const argAfter = (argv, flag, n = 1) => {
  const i = argv.indexOf(flag);
  return i < 0 ? null : argv.slice(i + 1, i + 1 + n).map(a => a || '');
};
function surface(win) {
  try { if (win.isMinimized()) win.restore(); win.show(); win.focus(); if (win.moveTop) win.moveTop(); } catch {}
}

// SHOW THIS FILE, IN THE ONE WINDOW. Another app (an image locator, a download manager) asks
// to show a file: the running Explorer jumps to its folder and highlights it. Same folder as
// now -> only the highlight moves (no reload); no Explorer window yet -> one opens and does it.
// Never a new window per request.
function revealInExplorer(file) {
  if (!file || !path.isAbsolute(file)) return;
  if (explorerWin && !explorerWin.isDestroyed()) {
    surface(explorerWin);
    if (explorerReady) explorerWin.webContents.send('fx:reveal', file); else pendingReveal = file;
    return;
  }
  pendingReveal = file;
  createExplorerWindow();
}

// OPEN THIS FOLDER: in a new tab of the running Explorer, or in the window that opens now.
function openInExplorer(dir) {
  if (!dir || !path.isAbsolute(dir)) return;
  if (explorerWin && !explorerWin.isDestroyed()) {
    surface(explorerWin);
    if (explorerReady) explorerWin.webContents.send('fx:open', dir); else pendingOpen.push(dir);
    return;
  }
  pendingOpen.push(dir);
  createExplorerWindow();
}

// COMMANDS FOR SCRIPTS, VOICE CONTROL AND AGENTS: `fluent-explorer --cmd <command> [args]`
// (app/cmd.js) sends one JSON line to this socket and prints the JSON reply. The socket is a
// file only this user can open ($XDG_RUNTIME_DIR, 0600); never a network port. The page runs
// the command (fxCmd in windows/explorer.html) with its arguments as data, never as code.
const CMD_SOCK = path.join(process.env.XDG_RUNTIME_DIR || path.join(HOME, '.cache', 'fluent-explorer'), 'fluent-explorer.sock'); // a private (0700) folder either way
function waitExplorerReady(ms = 15000) {
  if (!explorerWin || explorerWin.isDestroyed()) createExplorerWindow();
  const t0 = Date.now();
  return new Promise((res, rej) => { const tick = () => explorerReady ? res() : Date.now() - t0 > ms ? rej(new Error('the window did not start')) : setTimeout(tick, 100); tick(); });
}
async function runCmd(req) {
  const cmd = String(req && req.cmd || ''), args = Array.isArray(req && req.args) ? req.args.map(String).slice(0, 5000) : [];
  const cwd = typeof (req && req.cwd) === 'string' && path.isAbsolute(req.cwd) ? req.cwd : HOME;
  if (cmd === 'open') {
    const p = args[0] ? path.resolve(cwd, args[0].replace(/^~(?=\/|$)/, HOME)) : '';
    try { if (!fs.statSync(p).isDirectory()) return { ok: 0, error: 'not a folder: ' + p }; } catch { return { ok: 0, error: 'no such folder: ' + p }; }
    if (explorerWin && !explorerWin.isDestroyed() && explorerReady) return explorerWin.webContents.executeJavaScript(`fxCmd("open",${JSON.stringify([p])})`);
    openInExplorer(p); await waitExplorerReady();
    return explorerWin.webContents.executeJavaScript(`fxCmd("wait-loaded",${JSON.stringify([p])})`);
  }
  await waitExplorerReady();
  // Paths given relative to the caller's folder become absolute; plain names stay names.
  const a = cmd === 'select' ? args.map(x => x.includes('/') ? path.resolve(cwd, x) : x) : args;
  return explorerWin.webContents.executeJavaScript(`fxCmd(${JSON.stringify(cmd)},${JSON.stringify(a)})`);
}
async function startCmdServer() {
  if (!process.env.XDG_RUNTIME_DIR) { try { fs.mkdirSync(path.dirname(CMD_SOCK), { recursive: true, mode: 0o700 }); fs.chmodSync(path.dirname(CMD_SOCK), 0o700); } catch {} }
  // A socket left by a copy that died is ours to replace; a live one, or anything else, is not touched.
  try {
    const st = fs.lstatSync(CMD_SOCK);
    if (!(st.isSocket() && st.uid === process.getuid())) { dbg({ event: 'cmd_socket_refused' }); return; }
    const live = await new Promise(r => { const c = require('net').connect(CMD_SOCK); c.on('connect', () => { c.destroy(); r(true); }); c.on('error', () => r(false)); });
    if (live) { dbg({ event: 'cmd_socket_in_use' }); return; }
    fs.unlinkSync(CMD_SOCK);
  } catch {}
  const srv = require('net').createServer(c => {
    let buf = '', taken = false; c.setEncoding('utf8'); c.setTimeout(60000, () => c.destroy());
    c.on('data', d => {
      if (taken) return; // one request per connection
      buf += d; if (buf.length > 1 << 20) return c.destroy();
      const i = buf.indexOf('\n'); if (i < 0) return;
      taken = true;
      let req; try { req = JSON.parse(buf.slice(0, i)); } catch { return c.end(JSON.stringify({ ok: 0, error: 'bad request' }) + '\n'); }
      runCmd(req).then(r => c.end(JSON.stringify(r) + '\n'), e => c.end(JSON.stringify({ ok: 0, error: e.message }) + '\n'));
    });
    c.on('error', () => {});
  });
  // In a folder only this user can open; made 0600 as soon as it exists.
  srv.listen(CMD_SOCK, () => { try { fs.chmodSync(CMD_SOCK, 0o600); } catch {} });
  srv.on('error', e => dbg({ event: 'cmd_socket_fail', error: e.message }));
  app.on('will-quit', () => { try { srv.close(); fs.unlinkSync(CMD_SOCK); } catch {} });
}

// OPEN THIS PICTURE, IN THE ONE PHOTOS WINDOW (`--photos-reuse <folder> <image>`): the newest
// Photos window switches to it instead of a new window opening per request. Plain `--photos`
// keeps opening its own window, as before.
function showInPhotos(folder, image) {
  const win = [...photosWins].filter(w => !w.isDestroyed()).pop();
  if (win) {
    surface(win);
    win.webContents.send('photos:show', { folder: folder || path.dirname(image || ''), image: image || '' });
    return;
  }
  createPhotosWindow(folder || path.dirname(image || ''), image || '');
}

ipcMain.handle('clip:set', (_, d) => {
  globalClipboard = d;
  // Mirror to the system clipboard so Nautilus/Nemo/Thunar can paste our files.
  // Primary: xclip/wl-copy (reliable cross-app). Fallback: Electron writeBuffer.
  if (d.paths && d.paths.length) {
    const ok = writeSystemClipboard(d.action, d.paths);
    if (!ok) {
      try {
        const action = d.action === 'cut' ? 'cut' : 'copy';
        const uris = d.paths.map(p => pathToFileURL(p).href).join('\n');
        clipboard.writeBuffer(GNOME_TARGET, Buffer.from(action + '\n' + uris, 'utf8'));
        clipboard.writeText(uris);
      } catch {}
    }
  }
});
ipcMain.handle('clip:get', () => {
  // The system clipboard is the source of truth so we also see files copied in Nemo/Nautilus
  // AFTER we last copied in-app. Fall back to the internal clipboard if the tools aren't present.
  const sys = readSystemClipboard();
  if (sys && sys.paths.length) return sys;

  // Electron buffer fallback (works within our own app even without xclip/wl-clipboard)
  try {
    const buf = clipboard.readBuffer(GNOME_TARGET);
    if (buf && buf.length > 2) {
      const lines = buf.toString('utf8').replace(/\r/g, '').split('\n').filter(Boolean);
      let action = 'copy';
      const paths = [];
      for (const line of lines) {
        if (line === 'copy' || line === 'cut') { action = line; continue; }
        if (line.startsWith('file://')) { try { paths.push(fileURLToPath(line)); } catch {} }
      }
      if (paths.length) return { paths, action };
    }
  } catch {}
  try {
    const text = clipboard.readText();
    if (text && text.includes('file:///')) {
      const paths = text.split('\n').filter(l => l.startsWith('file://')).map(l => { try { return fileURLToPath(l.trim()); } catch { return null; } }).filter(Boolean);
      if (paths.length) return { paths, action: 'copy' };
    }
  } catch {}
  return globalClipboard;
});

// Photos requests the sorted list — keyed per-window, so it's a one-shot per Photos window
// instead of a single shared slot that a second window could steal or clobber.
// When nothing was pre-staged for this window (e.g. it was opened via the single-instance
// second-instance handler, which only has a folder + image path, no sorted list), fall back
// to scanning that window's own folder so it still gets a navigable, sorted image list.
ipcMain.handle('photos:getSortedList', async (event, folder) => {
  const winId = BrowserWindow.fromWebContents(event.sender)?.id;
  const data = winId != null ? pendingPhotosDataByWin.get(winId) : null;
  if (winId != null) pendingPhotosDataByWin.delete(winId); // consume it
  if (data) return data;
  if (!folder) return null;
  try {
    const dirents = await fs.promises.readdir(folder, { withFileTypes: true });
    const sortedPaths = dirents
      .filter(d => !d.isDirectory() && !d.name.startsWith('.') && IMG_EXT.has(path.extname(d.name).toLowerCase().slice(1)))
      .map(d => d.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
      .map(name => path.join(folder, name));
    return sortedPaths.length ? { sortedPaths, startImage: '' } : null;
  } catch { return null; }
});

// Turn the built-in Ctrl/Cmd+R "reload whole renderer" into an in-app folder refresh.
// A full reload re-runs init() and restores a stale/last-saved session (→ "jumps to Home").
// preventDefault() here also suppresses the default menu's reload accelerator.
function guardReload(win) {
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && (input.control || input.meta) && (input.key === 'r' || input.key === 'R')) {
      event.preventDefault();
      win.webContents.send('fx:refresh');
    }
  });
}

// Keep the renderer's chrome in sync with real OS fullscreen state, however it was triggered
// (our button, F11 in-app, or the window manager).
function wireFullScreen(win) {
  const send = on => { try { win.webContents.send('fx:fullscreen', on); } catch {} };
  win.on('enter-full-screen', () => send(true));
  win.on('leave-full-screen', () => send(false));
}

// ONE PROGRAM, TWO APPS. Every window used to carry the class "electron", and the panel
// matches a class to ONE menu entry -- so Explorer showed the Photos logo whenever Photos had
// started the program. Each window gets its own X11 class before it is shown (the window
// manager reads it at map time); the menu entries name theirs in StartupWMClass.
function setWindowClass(win, cls) {
  if (process.platform !== 'linux') return;
  try {
    const id = win.getNativeWindowHandle().readUInt32LE(0);
    execFileSync('xdotool', ['set_window', '--classname', cls.toLowerCase(), '--class', cls, String(id)], { stdio: 'ignore', timeout: 3000 });
  } catch {} // no xdotool / not X11: the shared class, as before
}

// Created hidden (for the class); shown when its page is ready -- or after 3 s regardless, so
// a page that fails to load still gives a window instead of nothing at all.
function showWhenReady(win) {
  const show = () => { try { if (!win.isDestroyed() && !win.isVisible()) win.show(); } catch {} };
  win.once('ready-to-show', show);
  setTimeout(show, 3000);
}

function createExplorerWindow() {
  explorerReady = false;
  explorerWin = new BrowserWindow({
    width: 1280, height: 820, minWidth: 800, minHeight: 500, frame: false, show: false,
    webPreferences: { nodeIntegration: false, contextIsolation: true, preload: path.join(__dirname, 'preload.js') },
    icon: path.join(ROOT, 'assets', 'icon-explorer.png'), backgroundColor: '#f3f3f3' // PNG: an SVG gives no panel icon on Linux
  });
  setWindowClass(explorerWin, 'Fluent-Explorer');
  showWhenReady(explorerWin);
  explorerWin.loadFile(path.join(ROOT, 'windows', 'explorer.html'));
  guardReload(explorerWin);
  wireFullScreen(explorerWin);
  explorerWin.on('closed', () => { explorerWin = null; });
}

function createPhotosWindow(folder, imagePath, sortedImagePaths) {
  const win = new BrowserWindow({
    width: 1100, height: 750, minWidth: 700, minHeight: 500, frame: false, show: false,
    webPreferences: { nodeIntegration: false, contextIsolation: true, preload: path.join(__dirname, 'preload.js') },
    icon: path.join(ROOT, 'assets', 'icon-photos.png'), backgroundColor: '#111111'
  });
  // Store the sorted list BEFORE loading — Photos will request it on init, keyed to THIS
  // window's id so a second Photos window opening around the same time can't steal/clobber it.
  if (sortedImagePaths && sortedImagePaths.length) {
    pendingPhotosDataByWin.set(win.id, { sortedPaths: sortedImagePaths, startImage: imagePath });
  }
  setWindowClass(win, 'Fluent-Photos');
  showWhenReady(win);
  win.loadFile(path.join(ROOT, 'windows', 'photos.html'), { query: { folder: folder || '', image: imagePath || '' } });
  guardReload(win);
  wireFullScreen(win);
  photosWins.add(win);
  win.on('closed', () => { photosWins.delete(win); pendingPhotosDataByWin.delete(win.id); });
  // Make sure a newly opened Photos window actually surfaces — without this a second window
  // can load behind the first (or behind the Explorer window) instead of becoming usable.
  win.once('ready-to-show', () => {
    try { win.show(); win.focus(); if (win.moveTop) win.moveTop(); } catch {}
  });
}

// Single instance: a 2nd launch (e.g. the dashboard opening an image via `--photos folder
// image`) is routed INTO the already-running app instead of spawning another Electron —
// instant, and no process pileup. If no instance is running, this one becomes it.
// What THIS launch asks for, read from its own argv: Chromium reorders a second instance's
// command line before 'second-instance' sees it (a switch's value can land after the script
// path), so `--select <file>` arrives intact only as additionalData.
// Paths are resolved HERE, against this launch's own working folder, so
// `fluent-explorer --select pic.jpg` works from a terminal.
const abs = p => (p ? path.resolve(process.env.FX_CWD || process.cwd(), p) : p); // the caller's folder: the launcher passes it
const sel0 = (argAfter(process.argv, '--select') || [null])[0];
const reuse0 = argAfter(process.argv, '--photos-reuse', 2);
// A folder or file named at launch (`fluent-explorer ~/Pictures [--fresh]`): app/args.js.
const launchReq = isPhotosOnly ? { open: null, reveal: null, fresh: false } : require('./args').launchRequest(process.argv.slice(2));
const launchAsk = {
  select: abs(sel0) || launchReq.reveal,
  photosReuse: reuse0 ? reuse0.map(abs) : null,
  open: launchReq.open,
};
// --fresh (tests, scripts): start without the last session, and leave the saved one untouched.
const sessionFrozen = launchReq.fresh;
const gotSingleInstanceLock = app.requestSingleInstanceLock(launchAsk);
if (!gotSingleInstanceLock) {
  app.quit();
} else {
app.on('second-instance', (event, argv, _cwd, ask) => {
  if (ask && ask.select) return revealInExplorer(ask.select);
  if (ask && ask.open) return openInExplorer(ask.open);
  if (ask && Array.isArray(ask.photosReuse)) return showInPhotos(ask.photosReuse[0], ask.photosReuse[1]);
  const i = argv.indexOf('--photos');
  if (i >= 0) {
    createPhotosWindow(argv[i + 1] || path.join(HOME, 'Pictures'), argv[i + 2] || '');
  } else if (explorerWin) {
    try { if (explorerWin.isMinimized()) explorerWin.restore(); explorerWin.focus(); } catch {}
  } else {
    createExplorerWindow();
  }
});
app.whenReady().then(() => {
  // Remove the default application menu — it's what provides the Ctrl/Cmd+R "reload" accelerator
  // that was blowing away the renderer and dumping the user back on Home. The app drives all of
  // its own shortcuts from the renderer; the only menu-provided one we want (refresh) is handled
  // via guardReload → 'fx:refresh'.
  Menu.setApplicationMenu(null);
  // Always build the accessibility tree (roles and names of every control and file), not only
  // when Chromium happens to notice a screen reader: agents and voice control read it too.
  app.setAccessibilitySupportEnabled(true);
  // Chromium reads ACCESSIBILITY_ENABLED when its first window joins the bus; after that,
  // programs started from here (terminal, Open with) must not inherit it.
  app.once('browser-window-created', (_, w) => w.once('show', () => setTimeout(() => {
    if (process.env.ACCESSIBILITY_ENABLED === '1') delete process.env.ACCESSIBILITY_ENABLED;
  }, 3000)));
  // Register protocol to serve local files — more reliable than file:// which gets blocked by CSP
  protocol.registerFileProtocol('localthumb', (request, callback) => {
    // URL format: localthumb://FILEPATH
    let fp = request.url.slice('localthumb://'.length);
    fp = decodeURIComponent(fp);
    // Handle Windows-style double-slash or leading slash
    if (fp.startsWith('/')) callback({ path: fp });
    else callback({ path: '/' + fp });
  });
  if (launchAsk.select) revealInExplorer(launchAsk.select);
  else if (launchAsk.open) openInExplorer(launchAsk.open);
  else if (launchAsk.photosReuse) showInPhotos(launchAsk.photosReuse[0], launchAsk.photosReuse[1]);
  else if (isPhotosOnly) createPhotosWindow(process.argv[3] || path.join(HOME, 'Pictures'), process.argv[4] || '');
  else createExplorerWindow();
  startCmdServer().catch(() => {}); // fluent-explorer --cmd ... (scripts, voice control, agents)
  detectPriorUncleanExit(); // did the LAST session die without a clean shutdown? (OOM-kill etc.)
  checkPriorOOM();          // also try the kernel log for the *reason* (best-effort; needs journal perms)
  startMemorySampler();     // log the per-process memory curve + heartbeat the liveness marker
  pruneCache();             // keep the thumb/display cache bounded
});
}  // end single-instance guard
// Clean-exit path: clear the liveness marker so the NEXT launch knows we shut down properly.
app.on('window-all-closed', () => { markCleanExit(); app.quit(); });
app.on('before-quit', () => markCleanExit());

// Crash diagnostics → ~/.cache/winex-crash.log. A renderer/GPU OOM kills the process before any
// in-app log flushes, so these OS-level events are the only record of *why* it died.
const CRASHLOG = path.join(HOME, '.cache', 'winex-crash.log');
function logCrash(obj){ try { fs.appendFileSync(CRASHLOG, JSON.stringify({ ...obj, date: new Date().toISOString() }) + '\n'); } catch {} }
app.on('render-process-gone', (_e, wc, d) => logCrash({ event: 'render-process-gone', reason: d.reason, exitCode: d.exitCode, mem: getResUsage(), viewer: lastViewerState }));
app.on('child-process-gone', (_e, d) => logCrash({ event: 'child-process-gone', type: d.type, name: d.name, reason: d.reason, exitCode: d.exitCode, mem: getResUsage(), viewer: lastViewerState }));
// A GPU-process death (common on weak/integrated drivers) shows up as child-process-gone type 'GPU'.
// Catch main-process JS faults too — not a native segfault, but records the reason before we die.
process.on('uncaughtException', err => { try { logCrash({ event: 'main_uncaught', error: err && (err.stack || err.message || String(err)), mem: getResUsage(), viewer: lastViewerState }); } catch {} });
process.on('unhandledRejection', reason => { try { logCrash({ event: 'main_unhandled_rejection', reason: String((reason && (reason.stack || reason.message)) || reason) }); } catch {} });

// ── Session liveness marker ── The whole point: a Linux OOM-kill SIGKILLs us with NO catchable event
// and NO journal permission on most desktops, so winex-crash.log stayed empty. We instead write a
// marker every heartbeat while running and clear it on a clean quit. If it's still present (and not
// ours) at the NEXT launch, the previous session died uncleanly → we log it, with the last memory
// sample + the image the viewer was on. This produces a crash record WITHOUT needing kernel logs.
const SESSION_LIVE = path.join(HOME, '.cache', 'winex-session-live.json');
const APP_VERSION = (() => { try { return require('../package.json').version; } catch { return '?'; } })();
let lastViewerState = null;     // {i,total,name} most recent image shown in any Photos window
let cleanExit = false;
function writeLiveMarker() {
  try {
    const rows = app.getAppMetrics().map(m => ({ type: m.type, ws: Math.round(m.memory.workingSetSize / 1024) }));
    const peakRss = Math.max(0, ...rows.map(r => r.ws));
    fs.writeFileSync(SESSION_LIVE, JSON.stringify({
      pid: process.pid, version: APP_VERSION, running: true,
      ts: Date.now(), freeMB: Math.round(os.freemem() / 1048576),
      peakProcMB: peakRss, procs: rows, viewer: lastViewerState,
    }));
  } catch {}
}
function markCleanExit() { if (cleanExit) return; cleanExit = true; try { fs.unlinkSync(SESSION_LIVE); } catch {} }
function detectPriorUncleanExit() {
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(SESSION_LIVE, 'utf8')); } catch { prev = null; }
  // Stale marker present from a DIFFERENT pid that never cleaned up → previous session died hard.
  if (prev && prev.running && prev.pid !== process.pid) {
    logCrash({
      event: 'unclean_shutdown', note: 'previous session ended without a clean quit (likely OOM-kill / force-quit)',
      prevVersion: prev.version, lastSeenTs: prev.ts, lastFreeMB: prev.freeMB,
      peakProcMB: prev.peakProcMB, lastProcs: prev.procs, diedAt: prev.viewer,
    });
  }
  writeLiveMarker();
}

// A kernel OOM-kill can't be caught in-process (SIGKILL). Detect the PREVIOUS session's OOM-kill by
// scanning the kernel log on launch (best-effort — many desktops deny journal access to non-root).
function checkPriorOOM() {
  exec('journalctl -k -b -1 --no-pager 2>/dev/null | grep -iE "killed process.*(electron|fluent|win-explorer)" | tail -3', { timeout: 4000 }, (e, out) => {
    if (!e && out && out.trim()) logCrash({ event: 'prior_oom_kill', detail: out.trim().split('\n') });
  });
  // dmesg fallback (also commonly restricted, but free to try).
  exec('dmesg 2>/dev/null | grep -iE "killed process.*(electron|fluent|win-explorer)" | tail -3', { timeout: 4000 }, (e, out) => {
    if (!e && out && out.trim()) logCrash({ event: 'prior_oom_kill_dmesg', detail: out.trim().split('\n') });
  });
}
// Sample per-process memory (incl. GPU) every 5s into the debug log so a reproduction produces the
// climbing curve — direct evidence of accumulation. Also heartbeats the liveness marker, and warns
// to the crash log when free memory gets dangerously low (early evidence before a possible OOM-kill).
let _lowMemWarned = false;
function startMemorySampler() {
  setInterval(() => {
    try {
      const rows = app.getAppMetrics().map(m => ({ type: m.type, ws: Math.round(m.memory.workingSetSize / 1024) /*MB*/ }));
      const freeMB = Math.round(os.freemem() / 1048576);
      dbg({ event: 'mem', procs: rows, freeMB, viewer: lastViewerState });
      writeLiveMarker();
      if (freeMB < 350 && !_lowMemWarned) { _lowMemWarned = true; logCrash({ event: 'low_memory_warning', freeMB, procs: rows, viewer: lastViewerState }); }
      else if (freeMB > 700) { _lowMemWarned = false; }
    } catch {}
  }, 5000);
}

// Renderer diagnostics → debug log (decode failures etc.) and the viewer's current image → memory.
ipcMain.on('diag:client', (_e, o) => { try { dbg({ event: 'client', ...o }); } catch {} });
ipcMain.on('diag:viewer', (_e, s) => { lastViewerState = s; });

ipcMain.handle('app:openPhotos', (_, folder, imagePath, sortedImagePaths) => {
  createPhotosWindow(folder, imagePath, sortedImagePaths);
  return { ok: 1 };
});

// ══════════════ FILESYSTEM ══════════════
ipcMain.handle('fs:readdir', async (_, dirPath) => {
  try {
    const dirents = (await fs.promises.readdir(dirPath, { withFileTypes: true })).filter(d => !d.name.startsWith('.'));
    const results = await Promise.all(dirents.map(d => buildEntry(dirPath, d)));
    return { ok: 1, entries: results };
  } catch (e) { return { ok: 0, error: e.message }; }
});

// The folders inside a folder, names only, for the address bar's › menus. No stat per file
// (a folder of thousands of pictures must open its menu at once); a link is followed only to
// see whether it leads to a folder.
ipcMain.handle('fs:subdirs', async (_, dirPath) => {
  try {
    const out = [];
    for (const d of await fs.promises.readdir(dirPath, { withFileTypes: true })) {
      if (d.name.startsWith('.')) continue;
      if (d.isDirectory() || (d.isSymbolicLink() && await fs.promises.stat(path.join(dirPath, d.name)).then(s => s.isDirectory(), () => false))) out.push(d.name);
    }
    return { ok: 1, names: out.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })) };
  } catch (e) { return { ok: 0, error: e.code === 'EACCES' ? 'no permission to open it' : e.message }; }
});

ipcMain.handle('fs:listImages', async (_, dirPath) => {
  try {
    const dirents = await fs.promises.readdir(dirPath, { withFileTypes: true });
    const images = [];
    for (const d of dirents) {
      if (d.name.startsWith('.') || d.isDirectory()) continue;
      const ext = path.extname(d.name).toLowerCase().slice(1);
      if (!IMG_EXT.has(ext)) continue;
      const full = path.join(dirPath, d.name);
      try { const st = await fs.promises.stat(full); images.push({ name: d.name, path: full, ext, size: st.size, modified: st.mtime.toISOString(), modifiedDate: st.mtime.toISOString().split('T')[0] }); } catch {}
    }
    images.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    return images;
  } catch { return []; }
});

ipcMain.handle('fs:scanImages', async (_, dirPath, maxDepth) => {
  const images = [];
  async function walk(dir, depth) {
    if (depth > (maxDepth || 4)) return;
    try { for (const e of await fs.promises.readdir(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.')) continue; const full = path.join(dir, e.name);
      if (e.isDirectory()) await walk(full, depth + 1);
      else { const ext = path.extname(e.name).toLowerCase().slice(1); if (IMG_EXT.has(ext)) { try { const st = await fs.promises.stat(full); images.push({ name: e.name, path: full, ext, size: st.size, modified: st.mtime.toISOString(), modifiedDate: st.mtime.toISOString().split('T')[0] }); } catch {} } }
    }} catch {}
  }
  await walk(dirPath, 0); return images;
});

// ══════════════ RECURSIVE STREAMING SEARCH ══════════════
// Windows Explorer searches the current folder + all subfolders and streams matches into the view as
// it finds them (with a progress bar), rather than blocking until the whole tree is walked. We mirror
// that: a breadth-first walk (shallow = more-relevant results first), matches pushed back over IPC in
// small throttled batches, cancellable at any time, and bounded so a huge tree can't run away.
const activeSearches = new Set();
ipcMain.on('search:cancel', (_e, { id }) => activeSearches.delete(id));
ipcMain.on('search:start', async (e, { id, root, query, opts }) => {
  const wc = e.sender;
  const send = (ch, payload) => { try { if (!wc.isDestroyed()) wc.send(ch, { id, ...payload }); } catch {} };
  const q = (query || '').trim();
  if (!q || !root) { send('search:done', { count: 0, scanned: 0, capped: false }); return; }
  activeSearches.add(id);

  // `*`/`?` → glob on the whole name; otherwise case-insensitive substring (the common case).
  const useGlob = /[*?]/.test(q);
  const rx = useGlob ? new RegExp('^' + q.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i') : null;
  const ql = q.toLowerCase();
  const match = name => useGlob ? rx.test(name) : name.toLowerCase().includes(ql);

  const MAX_RESULTS = (opts && opts.maxResults) || 5000;
  const MAX_DEPTH   = (opts && opts.maxDepth)   || 16;
  let count = 0, scanned = 0, capped = false, lastFlush = 0;
  let batch = [];
  const flush = force => {
    if (!batch.length) return;
    if (force || batch.length >= 40 || (lastFlush && Date.now() - lastFlush > 120)) {
      send('search:result', { items: batch }); batch = []; lastFlush = Date.now();
    }
  };

  const queue = [{ dir: root, depth: 0 }];
  try {
    while (queue.length) {
      if (!activeSearches.has(id)) return; // cancelled
      const { dir, depth } = queue.shift();
      let dirents;
      try {
        // Per-directory timeout so one dead SMB handle can't stall the whole search.
        dirents = await Promise.race([
          fs.promises.readdir(dir, { withFileTypes: true }),
          new Promise((_, r) => setTimeout(() => r(new Error('readdir timeout')), 8000)),
        ]);
      } catch { continue; }
      for (const d of dirents) {
        if (!activeSearches.has(id)) return;
        if (d.name.startsWith('.')) continue;
        scanned++;
        const full = path.join(dir, d.name);
        const isDir = d.isDirectory();
        if (match(d.name)) {
          const ext = path.extname(d.name).toLowerCase().slice(1);
          batch.push({ name: d.name, path: full, dir, isDirectory: isDir, isImage: IMG_EXT.has(ext), isVideo: VID_EXT.has(ext), ext });
          if (++count >= MAX_RESULTS) { capped = true; break; }
        }
        if (isDir && depth < MAX_DEPTH) queue.push({ dir: full, depth: depth + 1 });
      }
      flush(false);
      send('search:progress', { scanned, count, current: dir });
      if (capped) break;
      await new Promise(r => setImmediate(r)); // yield so cancel messages are processed promptly
    }
  } finally {
    flush(true);
    activeSearches.delete(id);
    send('search:done', { count, scanned, capped });
  }
});

// ══════════════ THUMBNAILS v2 — SHARP-BASED, NON-BLOCKING ══════════════
// sharp uses libvips: processes in worker threads, constant memory (~50MB),
// never loads full image into RAM. 10-50x faster than nativeImage.
const thumbMemCache = new Map();
const DEBUG_LOG = path.join(HOME, '.cache', 'winex-debug.log');
const PERF_LOG = path.join(HOME, '.cache', 'winex-performance.log');
let debugLogStream = null, perfLogStream = null;

function dbg(obj) {
  if (!debugLogStream) { try { debugLogStream = fs.createWriteStream(DEBUG_LOG, { flags: 'a' }); } catch { return; } let ver='?'; try { ver = require('../package.json').version; } catch {} debugLogStream.write(JSON.stringify({ event: 'app_start', version: ver, gpu: !!(process.env.FLUENT_GPU || process.env.FLUENT_GPU_RASTER), ts: Date.now() }) + '\n'); }
  debugLogStream.write(JSON.stringify({ ...obj, ts: Date.now() }) + '\n');
}
function perfLog(obj) {
  if (!perfLogStream) { try { perfLogStream = fs.createWriteStream(PERF_LOG, { flags: 'a' }); } catch { return; } }
  perfLogStream.write(JSON.stringify({ ...obj, ts: Date.now() }) + '\n');
}

function normPath(p) { return path.resolve(p); }
function hashPath(p) { return crypto.createHash('sha256').update(p).digest('hex'); }

// Cache version
const CVF = path.join(CACHE, '.cache_version');
try { if (fs.readFileSync(CVF, 'utf8').trim() !== '4') throw 0; }
catch { try { for (const f of fs.readdirSync(CACHE)) { if (f.endsWith('.jpg')) fs.unlinkSync(path.join(CACHE, f)); } } catch {} fs.writeFileSync(CVF, '4'); }

// Resource monitor
function getResUsage() {
  const m = process.memoryUsage();
  return { rssMB: Math.round(m.rss / 1048576), heapMB: Math.round(m.heapUsed / 1048576), loadPct: Math.round(os.loadavg()[0] / os.cpus().length * 100), freeMB: Math.round(os.freemem() / 1048576), totalMB: Math.round(os.totalmem() / 1048576), cached: thumbMemCache.size };
}

// ═══ BATCH THUMBNAIL GENERATOR ═══
// Instead of 13,000 individual IPC calls, the renderer sends a batch of
// visible paths (max 30). This runs them sequentially with sharp.
let batchAbortId = 0;

// Generate a 200px JPEG thumbnail at `cp`. sharp first (fast) when its JPEG decoder works,
// otherwise Electron's nativeImage (Chromium codecs) — the fix for libvips builds that throw
// "Input file contains unsupported image format" on ordinary JPEGs. Returns true on success.
async function generateThumbFile(fp, cp) {
  // The helper first: no decode in this process, and one unreadable file costs that file only.
  const h = await helperCall({ op: 'thumb', src: fp, dst: cp });
  if (h && h.ok) return true;
  if (h) dbg({ event: 'helper_thumb_fail', path: fp, error: h.error });
  return inProcess(() => generateThumbInProcess(fp, cp, !h));
}
async function generateThumbInProcess(fp, cp, sharpOk) {
  if (sharpOk && sharp && SHARP_JPEG_OK) {
    try {
      await sharp(fp, { failOn: 'none', limitInputPixels: 300000000 })
        .rotate() // honor EXIF orientation
        .resize(200, 200, { fit: 'cover', withoutEnlargement: true })
        .jpeg({ quality: 72, mozjpeg: true })
        .toFile(cp);
      return true;
    } catch (e) {
      // This libvips build's JPEG decoder is broken (the probe lied). sharp failing repeatedly in
      // the main process is a native-crash liability during a fast scrub, so once it fails we STOP
      // using sharp entirely and rely on Electron's nativeImage (Chromium codecs) from here on.
      if (SHARP_JPEG_OK) { SHARP_JPEG_OK = false; dbg({ event: 'sharp_disabled', reason: e.message }); }
      else dbg({ event: 'sharp_fail_fallback', path: fp, error: e.message });
    }
  }
  try {
    const img = nativeImage.createFromPath(fp);
    if (!img.isEmpty()) {
      await fs.promises.writeFile(cp, img.resize({ width: 200, quality: 'good' }).toJPEG(72));
      return true;
    }
  } catch (e) { dbg({ event: 'nativeimage_fail', path: fp, error: e.message }); }
  return false;
}

ipcMain.handle('fs:generateThumbBatch', async (_, paths, batchId) => {
  // NOTE: no global batchAbortId abort here. The renderer self-throttles (IntersectionObserver
  // only requests near-viewport items) and serializes flushes, so the old abort check just made
  // overlapping batches cancel each other — which broke thumbnails in large image/video folders.
  const results = {};
  const one = async (rawPath) => {
    const fp = normPath(rawPath);
    // Already cached?
    if (thumbMemCache.has(fp)) { results[rawPath] = thumbMemCache.get(fp); return; }
    const hash = hashPath(fp);
    const cp = path.join(CACHE, hash + '.jpg');
    // On disk?
    try { await fs.promises.access(cp); const url = 'localthumb://' + cp; thumbMemCache.set(fp, url); results[rawPath] = url; return; } catch {}
    // Check resources
    // Pause only under REAL memory pressure on the machine. This also paused whenever the app
    // itself passed 1 GB -- which the in-process decoding guaranteed -- so every thumbnail then
    // waited a second, one at a time, with 8 GB free.
    const res = getResUsage();
    if (res.freeMB < 300) {
      perfLog({ event: 'batch_paused_resources', ...res });
      await new Promise(r => setTimeout(r, 1000)); // Wait 1 second for resources to free
      const res2 = getResUsage();
      if (res2.freeMB < 200) { results[rawPath] = null; return; } // Still low, skip this one
    }
    // Generate thumbnail
    try {
      const ext = path.extname(fp).toLowerCase().slice(1);
      const isVideo = VID_EXT.has(ext);

      if (isVideo) {
        // Video files: use ffmpeg to extract a frame
        let ffmpegOk = false;
        try { execSync('which ffmpeg', { stdio: 'ignore' }); ffmpegOk = true; } catch {}
        if (ffmpegOk) {
          await new Promise((resolve) => {
            const proc = spawn('ffmpeg', ['-i', fp, '-ss', '2', '-vframes', '1', '-vf', 'scale=200:-1', '-q:v', '8', '-y', cp], { stdio: 'ignore', timeout: 8000 });
            proc.on('close', code => resolve(code));
            proc.on('error', () => resolve(1));
            setTimeout(() => { try { proc.kill(); } catch {} resolve(1); }, 8000);
          });
          try { await fs.promises.access(cp); } catch { thumbMemCache.set(fp, null); results[rawPath] = null; return; }
        } else {
          thumbMemCache.set(fp, null); results[rawPath] = null; return;
        }
      } else {
        // Image files: sharp if healthy, else Electron nativeImage (robust JPEG/PNG decode)
        const ok = await generateThumbFile(fp, cp);
        if (!ok) { thumbMemCache.set(fp, null); results[rawPath] = null; dbg({ event: 'thumb_error', path: fp, error: 'decode failed (sharp+nativeImage)' }); return; }
      }
      const url = 'localthumb://' + cp;
      thumbMemCache.set(fp, url);
      results[rawPath] = url;
    } catch (e) {
      thumbMemCache.set(fp, null);
      results[rawPath] = null;
      dbg({ event: 'thumb_error', path: fp, error: e.message });
    }
  };
  // THREE AT A TIME, in the helper only (measured, 1150 pictures cold: 62 s -> 19 s). The
  // in-process fallback stays one at a time: concurrent decodes inside Electron crashed it
  // (SIGTRAP) in testing, and one at a time is what that path always did.
  const queue = paths.slice();
  const lanes = helperStart() ? 3 : 1;
  await Promise.all(Array.from({ length: Math.min(lanes, queue.length) }, async () => {
    while (queue.length) await one(queue.shift());
  }));
  return results;
});

// Cancel current batch (called when user navigates to different folder)
ipcMain.handle('fs:cancelThumbBatch', () => {
  batchAbortId++;
  return batchAbortId;
});

// Get new batch ID (renderer calls this before each batch request)
ipcMain.handle('fs:newBatchId', () => {
  batchAbortId++;
  return batchAbortId;
});

// Single thumb (for filmstrip etc)
ipcMain.handle('fs:getThumb', async (_, filePath) => {
  const fp = normPath(filePath);
  if (thumbMemCache.has(fp)) return thumbMemCache.get(fp);
  const hash = hashPath(fp);
  const cp = path.join(CACHE, hash + '.jpg');
  try { await fs.promises.access(cp); const url = 'localthumb://' + cp; thumbMemCache.set(fp, url); return url; } catch {}
  const ok = await generateThumbFile(fp, cp);
  if (!ok) { thumbMemCache.set(fp, null); return null; }
  const url = 'localthumb://' + cp;
  thumbMemCache.set(fp, url);
  return url;
});

ipcMain.handle('fs:getVideoThumb', async (_, vp) => {
  const fp = normPath(vp);
  if (thumbMemCache.has(fp)) return thumbMemCache.get(fp);
  const hash = hashPath(fp);
  const cp = path.join(CACHE, 'v_' + hash + '.jpg');
  try { await fs.promises.access(cp); const url = 'localthumb://' + cp; thumbMemCache.set(fp, url); return url; } catch {}
  try { execSync('which ffmpeg', { stdio: 'ignore' }); } catch { return null; }
  return new Promise(resolve => {
    const p = spawn('ffmpeg', ['-i', fp, '-ss', '2', '-vframes', '1', '-vf', 'scale=200:-1', '-q:v', '8', '-y', cp], { stdio: 'ignore', timeout: 6000 });
    p.on('close', code => { const url = code === 0 ? 'localthumb://' + cp : null; thumbMemCache.set(fp, url); resolve(url); });
    p.on('error', () => resolve(null));
    setTimeout(() => { try { p.kill(); } catch {} }, 6000);
  });
});

ipcMain.handle('fs:imageUrl', (_, p) => 'localthumb://' + normPath(p));

// Display-sized image for the viewer. Decoding the FULL-resolution original for every photo is what
// exhausted memory when scrubbing (a 12MP photo = ~48MB decoded; a few hundred of those = OOM crash).
// We make a screen-sized (<=2048px) cached JPEG and show that instead — ~8MB decoded, bounded RAM.
// Small images pass through untouched. Falls back to the original on any failure.
const DISPLAY_MAX = 2048;
// Resolve the on-disk file to *show* for `filePath`: the cached <=2048px JPEG (generated on demand),
// or the original when it's already small / a GIF / can't be re-encoded. Returns an absolute path.
async function resolveDisplayPath(filePath) {
  const fp = normPath(filePath);
  const ext = path.extname(fp).toLowerCase().slice(1);
  if (ext === 'gif') return fp; // keep animation
  const cp = path.join(CACHE, 'd_' + hashPath(fp + '@' + DISPLAY_MAX) + '.jpg');
  try { await fs.promises.access(cp); return cp; } catch {}
  const h = await helperCall({ op: 'display', src: fp, dst: cp, max: DISPLAY_MAX });
  if (h && h.ok) return h.small ? fp : cp;
  if (h) { dbg({ event: 'helper_display_fail', path: fp, error: h.error }); return fp; } // show the original
  return inProcess(() => displayInProcess(fp, cp));
}
async function displayInProcess(fp, cp) {
  if (sharp && SHARP_JPEG_OK) {
    try {
      const meta = await sharp(fp).metadata();
      if (meta && Math.max(meta.width || 0, meta.height || 0) <= DISPLAY_MAX) return fp; // already small
      await sharp(fp, { failOn: 'none', limitInputPixels: 1000000000 })
        .rotate()
        .resize(DISPLAY_MAX, DISPLAY_MAX, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 86 })
        .toFile(cp);
      return cp;
    } catch (e) { dbg({ event: 'display_sharp_fail', path: fp, error: e.message }); }
  }
  try {
    const img = nativeImage.createFromPath(fp);
    if (!img.isEmpty()) {
      const sz = img.getSize();
      if (Math.max(sz.width, sz.height) <= DISPLAY_MAX) return fp;
      const scaled = sz.width >= sz.height ? img.resize({ width: DISPLAY_MAX, quality: 'better' }) : img.resize({ height: DISPLAY_MAX, quality: 'better' });
      await fs.promises.writeFile(cp, scaled.toJPEG(86));
      return cp;
    }
  } catch (e) { dbg({ event: 'display_native_fail', path: fp, error: e.message }); }
  return fp;
}

ipcMain.handle('fs:getDisplayImage', async (_, filePath) => 'localthumb://' + await resolveDisplayPath(filePath));

// Return image BYTES for the viewer to decode in the RENDERER (Chromium codecs) via
// createImageBitmap()+close(). Two wins over the old approach:
//   1) No decoded pixels pile up in Chromium's <img> cache → flat renderer memory.
//   2) NO image decode in the MAIN process — sharp/nativeImage are never touched here, so a native
//      decoder fault can't take down the whole app (that crashed BOTH windows at ~200 images).
// We send an existing display-sized copy if one is already on disk (smaller IPC), else the original.
// We never GENERATE one here (that would mean a main-process decode again).
ipcMain.handle('fs:getDisplayBytes', async (_, filePath) => {
  try {
    const fp = normPath(filePath);
    const ext = path.extname(fp).toLowerCase().slice(1);
    if (ext !== 'gif') {
      const cp = path.join(CACHE, 'd_' + hashPath(fp + '@' + DISPLAY_MAX) + '.jpg');
      try { await fs.promises.access(cp); const buf = await fs.promises.readFile(cp); return { ok: 1, buf, sized: true }; } catch {}
    }
    const buf = await fs.promises.readFile(fp);
    return { ok: 1, buf, sized: false };
  } catch (e) { dbg({ event: 'display_bytes_fail', path: filePath, error: e.message }); return { ok: 0, error: e.message }; }
});
// EDIT MODE (Photos). The editor works on the ORIGINAL picture, never the display-sized copy, so a
// saved copy keeps full resolution. Only picture files, and nothing absurdly large.
const EDIT_MAX_BYTES = 200 * 1024 * 1024;
ipcMain.handle('fs:readOriginal', async (_, filePath) => {
  try {
    const fp = normPath(filePath);
    if (!path.isAbsolute(fp) || !IMG_EXT.has(path.extname(fp).toLowerCase().slice(1))) return { ok: 0, error: 'not a picture' };
    const st = await fs.promises.stat(fp);
    if (!st.isFile() || st.size > EDIT_MAX_BYTES) return { ok: 0, error: 'too large to edit' };
    return { ok: 1, buf: await fs.promises.readFile(fp) };
  } catch (e) { return { ok: 0, error: e.message }; }
});
// Save an edited picture as a NEW file next to the original: "<name>-edited.<ext>", then -2, -3…
// It never overwrites anything ('wx' refuses an existing file), so the original is always kept.
const EDIT_OUT = { jpg: 'jpg', png: 'png', webp: 'webp' };
ipcMain.handle('fs:saveEditedCopy', async (_, srcPath, outExt, bytes) => {
  try {
    const src = normPath(srcPath), ext = EDIT_OUT[outExt];
    if (!ext || !path.isAbsolute(src) || !bytes || !bytes.byteLength) return { ok: 0, error: 'bad request' };
    await fs.promises.access(src);
    const dir = path.dirname(src), stem = path.basename(src, path.extname(src));
    const buf = Buffer.from(bytes);
    for (let n = 1; n < 1000; n++) {
      const dest = path.join(dir, `${stem}-edited${n > 1 ? '-' + n : ''}.${ext}`);
      try { await fs.promises.writeFile(dest, buf, { flag: 'wx' }); return { ok: 1, path: dest }; }
      catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    return { ok: 0, error: 'too many edited copies' };
  } catch (e) { dbg({ event: 'save_edit_fail', path: srcPath, error: e.message }); return { ok: 0, error: e.message }; }
});
ipcMain.handle('fs:getCachedThumbs', (_, paths) => { const r = {}; for (const p of paths) { const np = normPath(p); if (thumbMemCache.has(np)) r[p] = thumbMemCache.get(np); } return r; });
ipcMain.handle('fs:getResourceUsage', () => getResUsage());
ipcMain.handle('fs:clearThumbQueue', () => { batchAbortId++; return { cleared: 0 }; });

// ══════════════ STANDARD FS OPS ══════════════
ipcMain.handle('fs:homedir', () => HOME);
ipcMain.handle('fs:quickPaths', () => ({ home: HOME, desktop: path.join(HOME,'Desktop'), documents: path.join(HOME,'Documents'), downloads: path.join(HOME,'Downloads'), music: path.join(HOME,'Music'), pictures: path.join(HOME,'Pictures'), videos: path.join(HOME,'Videos'), trash: path.join(HOME,'.local/share/Trash/files') }));
ipcMain.handle('fs:openFile', async (_,p) => { try{await shell.openPath(p);return{ok:1}}catch(e){return{ok:0,error:e.message}} });
ipcMain.handle('fs:trash', async (_,p) => { try{await shell.trashItem(p);return{ok:1}}catch(e){return{ok:0,error:e.message}} });
ipcMain.handle('fs:rename', async (_,o,n) => {
  try {
    await fs.promises.rename(o, path.join(path.dirname(o), n));
    return { ok: 1 };
  } catch (e) {
    if (e.code === 'EXDEV') {
      // Cross-device rename — copy then delete
      try {
        const dest = path.join(path.dirname(o), n);
        await universalCopyFile(o, dest);
        await fs.promises.unlink(o);
        return { ok: 1 };
      } catch (e2) { return { ok: 0, error: e2.message }; }
    }
    return { ok: 0, error: e.message };
  }
});

// ═══ UNIVERSAL FILE COPY — works on local, GVFS, NFS, CIFS, FUSE ═══
// fs.copyFile uses copy_file_range syscall which fails on GVFS socket mounts.
// This falls back to stream copy (read→write pipe) which works everywhere.
async function universalCopyFile(src, dest) {
  try {
    // Try native copyFile first (fastest for local→local)
    await fs.promises.copyFile(src, dest);
  } catch (e) {
    if (e.code === 'ENOTSUP' || e.code === 'ENOSYS' || e.code === 'EXDEV') {
      // Fallback: stream copy (works on GVFS, FUSE, NFS, CIFS, any filesystem)
      await new Promise((resolve, reject) => {
        const rs = fs.createReadStream(src);
        const ws = fs.createWriteStream(dest);
        rs.on('error', reject);
        ws.on('error', reject);
        ws.on('finish', resolve);
        rs.pipe(ws);
      });
      // Preserve modification time
      try {
        const st = await fs.promises.stat(src);
        await fs.promises.utimes(dest, st.atime, st.mtime);
      } catch {}
    } else {
      throw e; // Re-throw other errors (permission denied, etc.)
    }
  }
}

async function cpR(s, d) {
  await fs.promises.mkdir(d, { recursive: true });
  for (const e of await fs.promises.readdir(s, { withFileTypes: true })) {
    const sp = path.join(s, e.name), dp = path.join(d, e.name);
    if (e.isDirectory()) await cpR(sp, dp);
    else await universalCopyFile(sp, dp);
  }
}

ipcMain.handle('fs:copy', async (_, s, d) => {
  try {
    const dest = path.join(d, path.basename(s));
    const st = await fs.promises.stat(s);
    if (st.isDirectory()) await cpR(s, dest);
    else await universalCopyFile(s, dest);
    return { ok: 1 };
  } catch (e) { return { ok: 0, error: e.message }; }
});
ipcMain.handle('fs:copyFile', async (_, s, d) => {
  try { await universalCopyFile(s, path.join(d, path.basename(s))); return { ok: 1 }; }
  catch (e) { return { ok: 0, error: e.message }; }
});
// NEW FOLDER: "New folder", or "New folder (2)", (3)... -- the first name free ON DISK (hidden
// or filtered-out names count too). Made without `recursive`, so it never reuses one that exists.
ipcMain.handle('fs:newFolder', async (_, dir) => {
  if (typeof dir !== 'string' || !path.isAbsolute(dir)) return { ok: 0, error: 'not a folder' };
  for (let k = 1; k < 1000; k++) {
    const name = k === 1 ? 'New folder' : `New folder (${k})`;
    try { await fs.promises.mkdir(path.join(dir, name)); return { ok: 1, name, path: path.join(dir, name) }; }
    catch (e) { if (e.code !== 'EEXIST') return { ok: 0, error: e.message }; }
  }
  return { ok: 0, error: 'too many folders named "New folder"' };
});
ipcMain.handle('fs:mkdir', async (_,p) => { try{await fs.promises.mkdir(p,{recursive:true});return{ok:1}}catch(e){return{ok:0,error:e.message}} });
ipcMain.handle('fs:stat', async (_,p) => { try{const s=await fs.promises.stat(p);return{ok:1,stats:{size:s.size,created:s.birthtime.toISOString(),modified:s.mtime.toISOString(),permissions:(s.mode&0o777).toString(8),isDirectory:s.isDirectory()}}}catch(e){return{ok:0,error:e.message}} });
ipcMain.handle('fs:permanentDelete', async (event, filePaths) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const r = await dialog.showMessageBox(win, { type:'warning', buttons:['Cancel','Delete Permanently'], defaultId:0, title:'Permanent Delete', message:`Permanently delete ${filePaths.length} item(s)?\n\nThis cannot be undone.` });
  if (r.response !== 1) return { ok: 0 };
  for (const p of filePaths) { try { await fs.promises.rm(p, { recursive: true, force: true }); } catch {} }
  return { ok: 1 };
});

// Terminal
ipcMain.handle('fs:openTerminal', (_,dir) => {
  for(const t of ['gnome-terminal','mate-terminal','xfce4-terminal','konsole']){try{execSync(`which ${t}`,{stdio:'ignore'});if(t==='konsole')spawn(t,['--workdir',dir],{detached:true,stdio:'ignore'}).unref();else spawn(t,['--working-directory='+dir],{detached:true,stdio:'ignore'}).unref();return{ok:1}}catch{}}
  spawn('x-terminal-emulator',[],{cwd:dir,detached:true,stdio:'ignore'}).unref();return{ok:1};
});

// Config
function cfgFile(n){return path.join(CFG,'winex-'+n+'.json')}

// Legacy config file names from older versions
const LEGACY_CONFIG_NAMES = {
  'bookmarks': ['win-explorer-bookmarks.json', 'winex-bookmarks.json'],
  'settings': ['win-explorer-settings.json', 'winex-settings.json'],
  'sortprefs': ['win-explorer-sortprefs.json', 'winex-sortprefs.json'],
  'networks': ['win-explorer-networks.json', 'winex-networks.json'],
  'session': ['win-explorer-session.json', 'winex-session.json'],
};

ipcMain.handle('cfg:load', async (_,n,def) => {
  // Try current filename first
  try { return JSON.parse(await fs.promises.readFile(cfgFile(n),'utf8')); } catch {}
  // Try legacy filenames
  const legacyNames = LEGACY_CONFIG_NAMES[n] || [];
  for (const legacyName of legacyNames) {
    const legacyPath = path.join(CFG, legacyName);
    try {
      const data = JSON.parse(await fs.promises.readFile(legacyPath, 'utf8'));
      // Found legacy data — migrate it to current filename
      await fs.promises.writeFile(cfgFile(n), JSON.stringify(data, null, 2));
      dbg({ event: 'config_migrated', from: legacyName, to: 'winex-'+n+'.json' });
      return data;
    } catch {}
  }
  return def;
});
ipcMain.handle('cfg:save', async (_,n,d) => { try{await fs.promises.writeFile(cfgFile(n),JSON.stringify(d,null,2));return{ok:1}}catch{return{ok:0}} });

// ══════════════ SESSION SAVE/RESTORE ══════════════
ipcMain.handle('session:save', async (_, data) => {
  if (sessionFrozen) return { ok: 1 };
  try { await fs.promises.writeFile(cfgFile('session'), JSON.stringify(data, null, 2)); return { ok: 1 }; } catch { return { ok: 0 }; }
});
// SYNCHRONOUS save — called from the renderer's beforeunload/pagehide so the session is
// flushed to disk before the window is destroyed (WM close / quit / reload). This is the
// safety net that stops open tabs + history being lost on an unclean close.
ipcMain.on('session:saveSync', (e, data) => {
  if (sessionFrozen) { e.returnValue = 1; return; }
  try { fs.writeFileSync(cfgFile('session'), JSON.stringify(data, null, 2)); } catch {}
  e.returnValue = 1;
});
ipcMain.handle('session:load', async () => {
  if (sessionFrozen) return null;
  try { return JSON.parse(await fs.promises.readFile(cfgFile('session'), 'utf8')); } catch { return null; }
});

// ══════════════ WALLPAPER ══════════════
// The desktop gets ONE picture the size of the screen, composed here: a wide picture cropped
// to fill, a narrow one alone in the middle on black, or two side by side. The desktop's own
// fit setting is left alone (an exact-size picture looks the same under every one of them).
const WALL_DIR = path.join(HOME, '.local/share/fluent-explorer/wallpapers');
const WALL_RE = /^wall-\d+\.jpg$/;
const WALL_MAX = 10;            // pictures on one wallpaper
const WALL_POOL = 2000;         // pictures saved for later (shared by every wallpaper), the ceiling

function wallPath(p) {
  const fp = typeof p === 'string' ? normPath(p) : '';
  if (!fp || !path.isAbsolute(fp) || !IMG_EXT.has(path.extname(fp).toLowerCase().slice(1))) throw new Error('not a picture');
  return fp;
}
// The picture upright (EXIF honoured) as a sharp pipeline; nativeImage when sharp can't read it.
async function wallInput(fp) {
  await fs.promises.access(fp);
  if (sharp) { try { const m = await sharp(fp).metadata(); if (m.width) return sharp(fp, { failOn: 'none', limitInputPixels: 1e9 }).rotate(); } catch {} }
  const ni = nativeImage.createFromPath(fp);
  if (ni.isEmpty() || !sharp) throw new Error('this picture can’t be read');
  return sharp(ni.toPNG());
}
// The picture work runs in a system Node process (wall-worker.js): decoding pictures inside
// Electron crashed the whole app (SIGTRAP). With no `node`, it runs here one job at a time.
const WW = require('../workers/wall-worker');
const { wallOrder, wallHomeDir, wallAdd, wallSavedMerge, wallMove, wallMoveMany, byteBatches } = require('../workers/wall-layout');
const { shapeOf } = require('../windows/turn');
async function wallRun(req) {
  const nodeBin = findNode();
  if (nodeBin) {
    try {
      const r = await new Promise((res, rej) => execFile(nodeBin, [path.join(ROOT, 'workers', 'wall-worker.js'), JSON.stringify(req)],
        { timeout: 120000, maxBuffer: 1 << 20, env: { ...process.env, ELECTRON_RUN_AS_NODE: '' } },
        (e, out) => { if (e) return rej(e); try { res(JSON.parse(out)); } catch (x) { rej(x); } }));
      if (r && r.ok) return r;
      dbg({ event: 'wall_worker_fail', error: r && r.error }); // e.g. a format this libvips can't read: try below
    } catch (e) { dbg({ event: 'wall_worker_fail', error: e.message }); }
    // Sizes for the Show filter come from any file in a folder: one that broke the worker must
    // not be read again inside Electron (decoding here crashes the whole app). It stays unmeasured.
    if (req.op === 'dimsMany') return { ok: 1, dims: [] };
    // A merge decodes several full pictures at once: retried here it could take the app down
    // (SIGTRAP), so it fails with a message instead.
    if (req.op === 'join') throw new Error('the pictures could not be merged');
  }
  if (!sharp) throw new Error('no image library');
  return inProcess(() => req.op === 'dims'
    ? WW.dims(wallInput, req.path).then(d => ({ ok: 1, ...d }))
    : req.op === 'dimsMany' ? WW.dimsMany(sharp, req.paths || []).then(d => ({ ok: 1, dims: d }))
    : req.op === 'join' ? WW.join(sharp, wallInput, req)
    : WW.compose(sharp, wallInput, req));
}
// Picture sizes for Explorer's Portrait / Landscape filter, as shown. Header reads in the wall
// worker, 500 at a time; remembered by path, size and time, so a folder is measured once.
const dimsCache = new Map();
ipcMain.handle('fs:dims', async (_, paths) => {
  const list = (Array.isArray(paths) ? paths : []).filter(p => typeof p === 'string' && path.isAbsolute(p)
    && IMG_EXT.has(path.extname(p).toLowerCase().slice(1))).slice(0, 500);
  const out = {}, todo = [], key = {};
  for (const p of list) {
    try { const s = await fs.promises.stat(p); key[p] = p + '|' + s.size + '|' + s.mtimeMs; } catch { continue; }
    if (dimsCache.has(key[p])) out[p] = dimsCache.get(key[p]); else todo.push(p);
  }
  // ponytail: a plain size cap, cleared whole; an LRU if folders this big get common
  if (dimsCache.size > 100000) dimsCache.clear();
  for (const batch of byteBatches(todo, 100000)) {
    let dims = [];
    try { dims = (await wallRun({ op: 'dimsMany', paths: batch })).dims || []; } catch {}
    batch.forEach((p, i) => { if (dims[i]) { dimsCache.set(key[p], dims[i]); out[p] = dims[i]; } });
  }
  return out;
});
// MERGE: several pictures made into ONE new picture for good (side by side or top to bottom),
// saved next to the first as "<name> merged.jpg". The originals are never touched, and the new
// file never replaces one already there: it is drawn in a private hidden folder, then linked (or
// copied) to the first free name, which fails rather than overwrite.
const MERGE_MAX = 50;
ipcMain.handle('fs:merge', async (_, paths, opts) => {
  let list;
  try { list = (Array.isArray(paths) ? paths : []).map(wallPath); } catch { return { ok: 0, error: 'Only pictures can be merged.' }; }
  if (list.length < 2 || list.length > MERGE_MAX) return { ok: 0, error: `Pick 2 to ${MERGE_MAX} pictures.` };
  const o = opts || {}, dir = o.dir === 'v' ? 'v' : 'h', size = o.size === 'largest' ? 'largest' : 'smallest';
  const folder = path.dirname(list[0]), stem = path.basename(list[0], path.extname(list[0]));
  let priv = null;
  try {
    // Drawn inside a private folder (random name, 0700) on the same drive: nobody can plant a
    // link under a name we will write, and the finished file can still be hard-linked out.
    priv = await fs.promises.mkdtemp(path.join(folder, '.fx-merge-'));
    const tmp = path.join(priv, 'merged.jpg');
    const r = await wallRun({ op: 'join', paths: list, dir, size, out: tmp });
    for (let k = 1; k < 1000; k++) {
      const name = `${stem} merged${k === 1 ? '' : ` (${k})`}.jpg`, dest = path.join(folder, name);
      try { await fs.promises.link(tmp, dest); }
      catch (e) {
        if (e.code === 'EEXIST') continue;
        try { await fs.promises.copyFile(tmp, dest, fs.constants.COPYFILE_EXCL); } // no hard links here
        catch (e2) { if (e2.code === 'EEXIST') continue; throw e2; }
      }
      return { ok: 1, path: dest, name, w: r.w, h: r.h };
    }
    return { ok: 0, error: 'too many merged pictures with this name' };
  } catch (e) { return { ok: 0, error: ['EACCES', 'EPERM', 'EROFS'].includes(e.code) ? 'this folder can’t be written to' : e.message }; }
  finally { if (priv) fs.promises.rm(priv, { recursive: true, force: true }).catch(() => {}); }
});
async function wallDims(fp) { const r = await wallRun({ op: 'dims', path: fp }); return { w: r.w, h: r.h }; }
function wallScreen() {
  const d = screen.getPrimaryDisplay();
  return { W: Math.round(d.size.width * d.scaleFactor), H: Math.round(d.size.height * d.scaleFactor) };
}
async function wallCompose(paths) {
  await fs.promises.mkdir(WALL_DIR, { recursive: true });
  const out = path.join(WALL_DIR, `wall-${Date.now()}.jpg`); // a new name each time: the desktop caches by name
  await wallRun({ op: 'compose', paths, ...wallScreen(), out });
  return out;
}
function gset(args) {
  return new Promise((res, rej) => execFile('gsettings', args, { timeout: 8000 }, (e, out) => e ? rej(e) : res(String(out).trim())));
}
async function wallApply(file) {
  const uri = pathToFileURL(file).href;
  let schema = 'org.cinnamon.desktop.background';
  try { await gset(['get', schema, 'picture-uri']); } catch { schema = 'org.gnome.desktop.background'; }
  await gset(['set', schema, 'picture-uri', uri]);
  if (schema === 'org.gnome.desktop.background') { try { await gset(['set', schema, 'picture-uri-dark', uri]); } catch {} }
  try { if ((await gset(['get', schema, 'picture-options'])).replace(/'/g, '') === 'none') await gset(['set', schema, 'picture-options', 'zoom']); } catch {}
}
// RECENT WALLPAPERS: every wallpaper set is kept (wall-<ms>.jpg) and listed in history.json,
// newest use first, with the pictures, order, drag positions and zooms it was made from, and the
// pictures that were set aside while choosing: [{ file, paths, pool, focus, t }]. Nothing is removed unless the user removes it (to the Trash).
// Wallpapers on disk that the list doesn't name (made before the list existed) are added to it.
const WALL_HIST = path.join(WALL_DIR, 'history.json');
let wallHistQ = Promise.resolve(); // one read-change-write at a time
function wallHistory(change) {
  const run = wallHistQ.then(async () => {
    let list = [];
    try { const a = JSON.parse(await fs.promises.readFile(WALL_HIST, 'utf8')); if (Array.isArray(a)) list = a; } catch {}
    let names = [];
    try { names = (await fs.promises.readdir(WALL_DIR)).filter(n => WALL_RE.test(n)); } catch {}
    const onDisk = new Set(names.map(n => path.join(WALL_DIR, n)));
    const seen = new Set();
    list = list.filter(e => e && typeof e.file === 'string' && onDisk.has(e.file) && !seen.has(e.file) && seen.add(e.file))
      .map(e => {
        const paths = Array.isArray(e.paths) ? e.paths.filter(p => typeof p === 'string') : [];
        const pool = Array.isArray(e.pool) ? e.pool.filter(p => typeof p === 'string') : [];
        return { file: e.file, paths, pool: [...new Set([...paths, ...pool])],
          focus: e.focus && typeof e.focus === 'object' ? e.focus : {}, t: Number(e.t) || 0,
          layout: WALL_LAYOUTS.includes(e.layout) ? e.layout : 'auto' };
      });
    const named = new Set(list.map(e => e.file));
    for (const f of onDisk) if (!named.has(f)) list.push({ file: f, paths: [], pool: [], focus: {}, t: Number(path.basename(f).slice(5, -4)) || 0 });
    const before = JSON.stringify(list);
    const out = change ? change(list) : list;
    list.sort((a, b) => b.t - a.t);
    if (JSON.stringify(list) !== before || change) {
      await fs.promises.mkdir(WALL_DIR, { recursive: true });
      const tmp = WALL_HIST + '.tmp';
      await fs.promises.writeFile(tmp, JSON.stringify(list), { mode: 0o600 });
      await fs.promises.rename(tmp, WALL_HIST);
    }
    return out === undefined ? list : out;
  });
  wallHistQ = run.catch(() => {});
  return run;
}
async function wallCurrentFile() {
  for (const schema of ['org.cinnamon.desktop.background', 'org.gnome.desktop.background']) {
    try { const u = (await gset(['get', schema, 'picture-uri'])).replace(/^'|'$/g, ''); if (u.startsWith('file://')) return fileURLToPath(u); } catch {}
  }
  return '';
}
const wallEntry = (list, id) => list.find(e => path.basename(e.file) === id);
ipcMain.handle('wall:recent', async () => {
  try {
    const [list, cur] = await Promise.all([wallHistory(), wallCurrentFile()]);
    const items = await Promise.all(list.map(async e => ({
      id: path.basename(e.file), url: wallUrl(e.file), t: e.t, count: e.paths.length, current: e.file === cur,
      canEdit: (await Promise.all(e.pool.map(p => fs.promises.access(p).then(() => 1, () => 0)))).some(Boolean), // missing ones are left out
    })));
    // The wallpaper on the desktop now, even one not set from here.
    let now = null;
    if (cur) {
      const it = items.find(x => x.current);
      if (it) now = it;
      else if (await fs.promises.access(cur).then(() => 1, () => 0)) now = { id: null, url: wallUrl(cur), count: 0, canEdit: false };
    }
    const seq = wallSeq(list), at = seq.findIndex(e => e.file === cur);
    return { ok: 1, items, now, seq: { pos: at + 1, total: seq.length } };
  } catch (e) { return { ok: 0, error: e.message }; }
});
// OLDER / NEWER: every wallpaper in the order it was first made (wall-<ms>.jpg), so stepping
// back and forth always walks the same sequence, whatever was set since.
const wallMadeAt = e => Number(path.basename(e.file).slice(5, -4)) || 0;
const wallSeq = list => list.slice().sort((a, b) => wallMadeAt(a) - wallMadeAt(b));
ipcMain.handle('wall:step', async (_, dir) => {
  try {
    const seq = wallSeq(await wallHistory()), cur = await wallCurrentFile();
    if (!seq.length) return { ok: 0, error: 'No wallpapers yet' };
    let i = seq.findIndex(e => e.file === cur);
    if (i < 0) i = dir < 0 ? seq.length : -1; // the desktop shows one not made here: start at an end
    const j = i + (dir < 0 ? -1 : 1);
    if (j < 0) return { ok: 0, error: 'This is the oldest one' };
    if (j >= seq.length) return { ok: 0, error: 'This is the newest one' };
    await wallApply(seq[j].file);
    dbg({ event: 'wallpaper_step', dir: dir < 0 ? -1 : 1 });
    return { ok: 1, pos: j + 1, total: seq.length };
  } catch (e) { return { ok: 0, error: e.message }; }
});
ipcMain.handle('wall:recentSet', async (_, id) => {
  try {
    const e = wallEntry(await wallHistory(), id);
    if (!e) return { ok: 0, error: 'that wallpaper is gone' };
    await wallApply(e.file);
    await wallHistory(list => { const x = wallEntry(list, id); if (x) x.t = Date.now(); }); // to the top once it is set
    dbg({ event: 'wallpaper_set_recent', count: e.paths.length });
    return { ok: 1 };
  } catch (err) { return { ok: 0, error: err.message }; }
});
// Open it again as a preview, from its own pictures and positions, to change and set anew.
ipcMain.handle('wall:recentEdit', async (ev, id) => {
  try {
    const e = wallEntry(await wallHistory(), id);
    if (!e || !e.paths.length) return { ok: 0, error: 'its pictures aren’t known' };
    const there = async l => (await Promise.all(l.map(p => fs.promises.access(p).then(() => p, () => null)))).filter(Boolean);
    const pool = await there(e.pool.length ? e.pool : e.paths);
    let paths = await there(e.paths);
    if (!paths.length) paths = pool.slice(0, WALL_MAX); // only set-aside ones are left: start from those
    if (!paths.length) return { ok: 0, error: 'its pictures were moved or deleted' };
    wallStart(); wallMode = e.layout;
    const r = await wallOp(() => wallPreview(paths, wallFocus(pool, e.focus), pool));
    wallChanged(ev, r);
    if (r.ok) r.missing = new Set([...e.paths, ...e.pool]).size - pool.length;
    return r;
  } catch (err) { return { ok: 0, error: err.message }; }
});
ipcMain.handle('wall:recentRemove', async (_, id) => {
  try {
    const list = await wallHistory(), e = wallEntry(list, id);
    if (!e) return { ok: 1 };
    if (e.file === await wallCurrentFile()) return { ok: 0, error: 'it’s your wallpaper now; set another one first' };
    await shell.trashItem(e.file);
    await wallHistory(l => { const i = l.findIndex(x => x.file === e.file); if (i >= 0) l.splice(i, 1); });
    return { ok: 1 };
  } catch (err) { return { ok: 0, error: err.message }; }
});
// PREVIEW FIRST: the wallpaper is composed and shown before anything on the desktop changes.
// One preview at a time; Set renames it into place, Cancel deletes it.
const WALL_PREV_RE = /^preview-\d+(-p\d+)?\.jpg$/; // a preview, and copies of its turned pictures
let wallPending = null;         // { file, paths, pool, focus } of the preview on screen
async function wallDropPreviews(keep) {
  try {
    for (const n of await fs.promises.readdir(WALL_DIR)) {
      const f = path.join(WALL_DIR, n);
      if (WALL_PREV_RE.test(n) && f !== keep && !(keep && n.startsWith(path.basename(keep, '.jpg') + '-p'))) await fs.promises.unlink(f);
    }
  } catch {}
}
// Where the user dragged and zoomed each picture inside its space: { "<path>": { fx, fy, z } },
// fx/fy 0-1, z the zoom (1 = just covers its space; the worker keeps it in range); and how it
// was turned, straightened, mirrored and squeezed: r, t, m, q (see windows/turn.js).
// Kept by path, so a picture stays where it was put when Shuffle moves it to another space.
function wallFocus(paths, f) {
  const out = {};
  if (f && typeof f === 'object') for (const p of paths) {
    const v = Object.prototype.hasOwnProperty.call(f, p) ? f[p] : null;
    if (!v || typeof v !== 'object') continue;
    const o = {};
    if (Number.isFinite(v.fx) && Number.isFinite(v.fy)) {
      Object.assign(o, { fx: Math.min(1, Math.max(0, v.fx)), fy: Math.min(1, Math.max(0, v.fy)) });
      if (Number.isFinite(v.z)) o.z = Math.min(WW.ZOOM_MAX, Math.max(0.05, v.z));
    }
    const sh = shapeOf(v);
    for (const k of ['r', 't', 'm', 'q']) if (sh[k]) o[k] = sh[k];
    out[p] = o; // even empty: Reset puts the picture back to as it came
  }
  return out;
}
const wallUrl = fp => 'localthumb://' + encodeURI(fp).replace(/#/g, '%23').replace(/\?/g, '%3F');
// SAVED FOR LATER: one list of pictures shared by every wallpaper (saved.json, 0600, newest
// first). Every picture set aside in the editor goes in and stays until it is removed with ×;
// the editor shows them all under the wallpaper, to put on with a click or a drag. Started, the
// first time, from what earlier wallpapers had set aside.
const WALL_SAVED = path.join(WALL_DIR, 'saved.json');
let wallSavedQ = Promise.resolve();
function wallSaved(setAside = [], removed = [], info = null, move = null) {
  const run = wallSavedQ.then(async () => {
    let list = null;
    try { const d = JSON.parse(await fs.promises.readFile(WALL_SAVED, 'utf8')); if (d && Array.isArray(d.paths)) list = d.paths; } catch {}
    const fresh = list === null;
    if (fresh) { list = []; for (const e of await wallHistory()) list.push(...e.pool.filter(p => !e.paths.includes(p))); }
    if (info) info.before = new Set(list); // read and changed in ONE turn of the queue
    let out = wallSavedMerge(list, setAside, removed, WALL_POOL);
    if (move) out = move.batch ? wallMoveMany(out, move.batch, move.before) : wallMove(out, move.p, move.before);
    if (fresh || JSON.stringify(out) !== JSON.stringify(list)) {
      await fs.promises.mkdir(WALL_DIR, { recursive: true });
      await fs.promises.writeFile(WALL_SAVED + '.tmp', JSON.stringify({ paths: out }), { mode: 0o600 });
      await fs.promises.rename(WALL_SAVED + '.tmp', WALL_SAVED);
    }
    return out;
  });
  wallSavedQ = run.catch(() => {});
  return run;
}
// Save pictures for later from anywhere (Explorer's right-click), editing or not.
ipcMain.handle('wall:save', async (ev, list) => {
  const got = [];
  for (const p of (Array.isArray(list) ? list : []).slice(0, WALL_POOL)) { try { const fp = wallPath(p); await fs.promises.access(fp); got.push(fp); } catch {} }
  if (!got.length) return { ok: 0, error: 'not a picture' };
  const info = {};
  const all = await wallSaved(got, [], info);
  if (wallPending) wallOp(() => wallPending ? wallPreview(wallPending.paths, wallPending.focus, wallPending.pool) : null).then(r => wallChanged(null, r));
  return { ok: 1, added: new Set(got.filter(p => !info.before.has(p))).size, total: all.length };
});

// Sorting the saved list by hand (drag one before another): only the list changes, so the
// wallpaper is not made again.
ipcMain.handle('wall:savedMove', (_, p, before) => {
  if (typeof p !== 'string' || (before != null && typeof before !== 'string')) return { ok: 0, error: 'not a picture' };
  return wallSavedReorder({ p, before: before == null ? null : before });
});
// The Stage: a batch picked from anywhere in the list, dropped together before `before`.
ipcMain.handle('wall:savedMoveMany', (_, batch, before) => {
  if (!Array.isArray(batch) || batch.length > WALL_POOL || batch.some(p => typeof p !== 'string') || (before != null && typeof before !== 'string'))
    return { ok: 0, error: 'not a list of pictures' };
  return wallSavedReorder({ batch, before: before == null ? null : before });
});
function wallSavedReorder(move) { return wallOp(async () => {
  const out = await wallSaved([], [], null, move);
  if (wallPending) {
    const on = new Set(wallPending.paths), had = new Set(wallPending.pool);
    wallPending.pool = [...wallPending.paths, ...out.filter(x => had.has(x) && !on.has(x))];
    if (wallLast && wallLast.pics) {
      const by = new Map(wallLast.pics.map(x => [x.path, x]));
      wallLast.pics = wallPending.pool.map(x => by.get(x)).filter(Boolean);
      const shown = new Set(wallPending.pool); wallLast.saved = out.filter(x => shown.has(x));
    }
  }
  return { ok: 1, saved: out };
}); }

// THE EDITOR WINDOW: its own window, big (it opens maximized the first time, then where it was
// left), so a long saved list has room. Closing it cancels the wallpaper being edited.
let wallWin = null;
const WALL_WIN = path.join(WALL_DIR, 'editor-window.json');
function wallEditorWin() {
  if (wallWin && !wallWin.isDestroyed()) {
    try { if (wallWin.isMinimized()) wallWin.restore(); wallWin.show(); wallWin.focus(); } catch {}
    return wallWin;
  }
  let b = null;
  try { b = JSON.parse(fs.readFileSync(WALL_WIN, 'utf8')); } catch {}
  const ok = b && [b.x, b.y, b.width, b.height].every(Number.isFinite) && b.width >= 640 && b.height >= 480
    && screen.getAllDisplays().some(d => { const a = d.workArea; return b.x < a.x + a.width - 100 && b.x + b.width > a.x + 100 && b.y >= a.y - 40 && b.y < a.y + a.height - 100; }); // still on a screen
  const win = wallWin = new BrowserWindow({
    ...(ok ? { x: b.x, y: b.y, width: b.width, height: b.height } : { width: 1280, height: 860 }),
    minWidth: 640, minHeight: 480, show: false, title: 'Wallpaper', autoHideMenuBar: true, backgroundColor: '#1c1c1c',
    webPreferences: { nodeIntegration: false, contextIsolation: true, preload: path.join(__dirname, 'preload.js') },
    icon: path.join(ROOT, 'assets', 'icon-explorer.png'),
  });
  if (!ok || b.max) win.maximize();
  setWindowClass(win, 'Fluent-Explorer');
  showWhenReady(win);
  win.loadFile(path.join(ROOT, 'windows', 'wallpaper.html'));
  guardReload(win);
  win.on('close', () => {
    try { fs.mkdirSync(WALL_DIR, { recursive: true }); fs.writeFileSync(WALL_WIN, JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() }), { mode: 0o600 }); } catch {}
  });
  win.on('closed', () => {
    if (wallWin === win) wallWin = null;
    wallEnd(); wallDropPreviews(null); // closed = Cancel, even while its first picture is still being made (after Set: nothing left to drop)
  });
  return win;
}
ipcMain.handle('wall:editorShow', () => { if (wallPending) wallEditorWin(); return { ok: !!wallPending }; });

// THE EDITOR: one wallpaper being edited at a time, shown in the editor window. Any
// Fluent window can add pictures to it (click while adding, drag onto it, right-click); every
// change runs through wallOp, one after another, each reading wallPending as it is THEN, so two
// quick adds from two windows both land. Cancel and Set bump wallGen: a picture still being
// made for an edit that has ended is thrown away instead of reopening it.
let wallOwner = 0, wallAdding = false, wallGen = 0, wallLast = null;
// The editor's Layout choice for the wallpaper being edited: Auto, side by side or top to bottom.
const WALL_LAYOUTS = ['auto', 'row', 'col'];
let wallMode = 'auto';
let wallQ = Promise.resolve();
function wallOp(fn) { const run = wallQ.then(fn); wallQ = run.catch(() => {}); return run; }
const wallMadeKey = (paths, focus) => JSON.stringify([wallMode, ...paths.map(p => (focus && focus[p]) || null)]);
async function wallPreview(paths, focus = {}, pool = paths) {
  const gen = wallGen;
  // The pictures to choose from: these, then everything saved for later, leaving out files that
  // are gone. The ones on the wallpaper are saved too (new ones at the front; ones already saved
  // keep their place), so taking one off leaves it where it was in the saved order.
  const onSet = new Set(paths);
  const saved = await wallSaved([...paths, ...pool.filter(p => !onSet.has(p))]);
  const there = await Promise.all(saved.map(p => onSet.has(p) ? null : fs.promises.access(p).then(() => p, () => null)));
  pool = [...paths, ...there.filter(Boolean)];
  const keptAt = new Set(pool), savedShown = saved.filter(p => keptAt.has(p)); // the saved order, on ones tagged by the editor
  try {
    const scr = wallScreen();
    let file = null, r = { cells: [] };
    if (paths.length) {
      await fs.promises.mkdir(WALL_DIR, { recursive: true });
      file = path.join(WALL_DIR, `preview-${Date.now()}.jpg`);
      r = await wallRun({ op: 'compose', paths, focus: paths.map(p => focus[p] || null), layout: wallMode, ...scr, out: file });
    }
    const stale = () => { if (gen === wallGen) return false; if (file) fs.promises.unlink(file).catch(() => {}); return true; };
    if (stale()) return { ok: 0, cancelled: 1 };
    await wallDropPreviews(file);
    if (stale()) return { ok: 0, cancelled: 1 }; // Cancel/Set landed meanwhile: never bring it back
    // `made`: the drags and zooms this picture was made with, so Set can tell it is out of date.
    wallPending = { file, paths, pool, focus, layout: wallMode, made: wallMadeKey(paths, focus) };
    // Each picture's space, so the window can let the user drag it (none for one narrow picture).
    // A turned picture shows the worker's turned copy; the others, the picture itself.
    const cells = await Promise.all((r.cells || []).map(async (c, i) => ({ ...c, copy: undefined,
      url: c.copy ? wallUrl(c.copy) : await resolveDisplayPath(paths[i]).then(wallUrl, () => null), path: paths[i] })));
    // On the wallpaper (in its order, with a display copy), then the saved ones: those get no
    // url here (there can be thousands); the editor loads their small thumbnails as they show.
    const pics = [
      ...await Promise.all(paths.map(async p => ({ path: p, name: path.basename(p), on: true, shape: shapeOf(focus[p]), url: await resolveDisplayPath(p).then(wallUrl, () => null) }))),
      ...pool.slice(paths.length).map(p => ({ path: p, name: path.basename(p), on: false, url: null })),
    ];
    wallLast = { ok: 1, url: file ? 'localthumb://' + file : null, count: paths.length, W: scr.W, H: scr.H, cells, pics, saved: savedShown, max: WALL_MAX, poolMax: WALL_POOL, layout: wallMode };
    return { ...wallLast };
  } catch (e) { dbg({ event: 'wallpaper_preview_fail', error: e.message }); return { ok: 0, error: e.message }; }
}
// A different order of the same pictures (never the order already on screen).
function wallShuffled(list) {
  if (list.length < 2) return list.slice();
  for (;;) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.some((p, i) => p !== list[i])) return a;
  }
}
// What every window needs to know: is a wallpaper being edited, is it theirs, are clicks adding.
function wallState(wc) {
  const p = wallPending;
  return p ? { editing: 1, mine: !!wc && wc.id === wallOwner, adding: wallAdding, count: p.paths.length,
    poolCount: p.pool.length, max: WALL_MAX, poolMax: WALL_POOL } : null;
}
function wallBroadcast() {
  for (const w of BrowserWindow.getAllWindows()) { try { w.webContents.send('wall:state', wallState(w.webContents)); } catch {} }
}
// After a change made from ANOTHER window, the owner redraws the editor from the new result.
function wallChanged(ev, r) {
  if (r && r.ok && wallOwner && (!ev || ev.sender.id !== wallOwner)) {
    const w = BrowserWindow.getAllWindows().find(x => x.webContents.id === wallOwner);
    if (w) { try { w.webContents.send('wall:updated', r); } catch {} }
  }
  wallBroadcast();
  return r;
}
// The editor's window: if it closes, the edit stays and every other window offers "Edit it here".
function wallOwn(wc) {
  wallOwner = wc.id;
  if (!wc.__wallWatch) { wc.__wallWatch = 1; wc.once('destroyed', () => { if (wallOwner === wc.id) { wallOwner = 0; wallBroadcast(); } }); }
}
function wallStart() { wallGen++; wallOwn(wallEditorWin().webContents); wallAdding = false; wallMode = 'auto'; }
function wallEnd() { wallGen++; wallPending = null; wallOwner = 0; wallAdding = false; wallLast = null; wallBroadcast(); }
ipcMain.handle('wall:inspect', async (_, p) => {
  try { const { w, h } = await wallDims(wallPath(p)); return { ok: 1, w, h, fills: w / h >= WW.FILLS }; }
  catch (e) { return { ok: 0, error: e.message }; }
});
// A new edit from these pictures (replacing any edit open elsewhere). `adding`: start with
// clicks adding pictures, for "pick more to go beside it".
ipcMain.handle('wall:preview', (ev, list, adding) => {
  let fps;
  try { fps = [...new Set((Array.isArray(list) ? list : [list]).map(wallPath))]; } catch (e) { return { ok: 0, error: e.message }; }
  if (!fps.length || fps.length > WALL_POOL) return { ok: 0, error: `pick 1 to ${WALL_POOL} pictures` };
  wallStart(); wallAdding = !!adding;
  return wallOp(() => wallPreview(fps.slice(0, WALL_MAX), {}, fps)).then(r => wallChanged(ev, r));
});
ipcMain.handle('wall:state', ev => wallState(ev.sender));
// Show the edit in this window instead (the one it was in may be closed or on another screen).
ipcMain.handle('wall:claim', ev => wallOp(async () => {
  if (!wallPending || !wallLast) return { ok: 0, error: 'nothing is being edited' };
  wallOwn(ev.sender); wallBroadcast();
  const p = wallPending; // made again if drags/zooms were kept since the last picture
  return p.file && p.made === wallMadeKey(p.paths, p.focus) ? { ...wallLast } : wallPreview(p.paths, p.focus, p.pool);
}));
ipcMain.handle('wall:adding', (_, on) => { if (wallPending) { wallAdding = !!on; wallBroadcast(); } return { ok: 1 }; });
// Drags and zooms made in the editor, kept as they happen, so a picture added from another
// window (which redraws the editor) doesn't undo them.
ipcMain.handle('wall:focus', (_, f) => {
  if (wallPending) wallPending.focus = { ...wallPending.focus, ...wallFocus(wallPending.pool, f) };
  return { ok: 1 };
});
// Pictures added from any window: clicked while adding, dragged onto the editor, right-click.
// Only pictures that exist are taken; with no edit open, they start one in this window.
ipcMain.handle('wall:addPaths', (ev, list) => { const gen0 = wallGen, had = !!wallPending; return wallOp(async () => {
  if (had && gen0 !== wallGen) return { ok: 0, cancelled: 1 }; // the edit it was for has ended
  const got = [];
  let bad = 0;
  for (const p of (Array.isArray(list) ? list : []).slice(0, 200)) {
    try { const fp = wallPath(p); await fs.promises.access(fp); got.push(fp); } catch { bad++; }
  }
  if (!got.length) return { ok: 0, error: bad ? 'not a picture' : 'nothing to add', bad };
  if (!wallPending) { wallStart(); wallPending = { file: null, paths: [], pool: [], focus: {} }; }
  const pend = wallPending, a = wallAdd(pend.paths, pend.pool, got, WALL_MAX, Infinity); // the saved list trims itself (oldest off the end)
  dbg({ event: 'wallpaper_add', added: a.added, skipped: a.skipped });
  if (!a.added) return { ok: 1, nochange: 1, added: 0, skipped: a.skipped, dup: a.dup, bad, poolMax: WALL_POOL }; // nothing to redraw
  const r = await wallPreview(a.paths, pend.focus, a.pool);
  if (r.ok) Object.assign(r, { added: a.added, skipped: a.skipped, dup: a.dup, bad });
  return wallChanged(ev, r);
}); });
ipcMain.handle('wall:shuffle', (ev, f) => wallOp(() => wallPending && wallPending.paths.length > 1
  ? wallPreview(wallShuffled(wallPending.paths), { ...wallPending.focus, ...wallFocus(wallPending.paths, f) }, wallPending.pool)
  : { ok: 0, error: 'no preview' }).then(r => wallChanged(ev, r)));
// The same pictures in the order the user put them in, minus any they crossed out.
// `list`: the pictures on the wallpaper, in order; `pool` (optional): every picture to choose
// from, when the user dropped some from it. Only pictures already in the preview are accepted.
ipcMain.handle('wall:arrange', (ev, list, f, pool) => wallOp(async () => {
  if (!wallPending) return { ok: 0, error: 'no preview' };
  const keep = pool == null ? wallPending.pool : wallOrder(wallPending.pool, pool);
  const next = keep && wallOrder(keep, list);
  if (!next || next.length > WALL_MAX) return { ok: 0, error: 'those aren’t the pictures in the preview' };
  const dropped = wallPending.pool.filter(p => !keep.includes(p)); // × on a saved one: off the saved list
  if (dropped.length) await wallSaved([], dropped);
  return wallPreview(next, { ...wallPending.focus, ...wallFocus(wallPending.paths, f) }, keep);
}).then(r => wallChanged(ev, r)));
// The Layout choice: made again with the same pictures, drags and zooms.
ipcMain.handle('wall:layout', (ev, mode, f) => wallOp(async () => {
  if (!wallPending) return { ok: 0, error: 'no preview' };
  if (!WALL_LAYOUTS.includes(mode)) return { ok: 0, error: 'unknown layout' };
  const was = wallMode; wallMode = mode;
  const r = await wallPreview(wallPending.paths, { ...wallPending.focus, ...wallFocus(wallPending.paths, f) }, wallPending.pool);
  if (!r.ok) wallMode = was; // not made: the editor still shows the old layout
  return r;
}).then(r => wallChanged(ev, r)));
// Pick pictures from anywhere (a file dialog that opens in the folder most of them came from).
async function wallChoose(ev, from) {
  const w = BrowserWindow.fromWebContents(ev.sender);
  let dir = wallHomeDir(from);
  if (!dir || !(await fs.promises.access(dir).then(() => 1, () => 0))) dir = path.join(HOME, 'Pictures');
  const r = await dialog.showOpenDialog(w, { title: 'Pictures for the wallpaper', defaultPath: dir, buttonLabel: 'Add',
    properties: ['openFile', 'multiSelections'], filters: [{ name: 'Pictures', extensions: [...IMG_EXT] }] });
  const out = [];
  if (!r.canceled) for (const p of r.filePaths) { try { out.push(wallPath(p)); } catch {} }
  return out;
}
// Browse…: the system file dialog, for pictures in a folder no Fluent window shows. It opens in
// the folder most of the pictures came from (or the last wallpaper's).
ipcMain.handle('wall:add', async ev => {
  let from = wallPending ? wallPending.pool : [];
  if (!from.length) { const last = (await wallHistory()).find(e => e.paths.length); from = last ? last.paths : []; }
  const got = await wallChoose(ev, from);
  if (!got.length) return { ok: 0, cancelled: 1 };
  return addFromDialog(ev, got);
});
function addFromDialog(ev, got) {
  return wallOp(async () => {
    if (!wallPending) { wallStart(); wallPending = { file: null, paths: [], pool: [], focus: {} }; }
    const pend = wallPending, a = wallAdd(pend.paths, pend.pool, got, WALL_MAX, Infinity); // the saved list trims itself (oldest off the end)
    if (!a.added) return { ok: 1, nochange: 1, added: 0, skipped: a.skipped, dup: a.dup, poolMax: WALL_POOL };
    const r = await wallPreview(a.paths, pend.focus, a.pool);
    if (r.ok) Object.assign(r, { added: a.added, skipped: a.skipped, dup: a.dup });
    return wallChanged(ev, r);
  });
}
// A new wallpaper: an empty editor in this window, with clicks adding pictures.
ipcMain.handle('wall:new', ev => {
  wallStart(); wallAdding = true;
  return wallOp(() => wallPreview([], {}, [])).then(r => wallChanged(ev, r));
});
// Set what the preview shows. Pictures dragged since it was made are put where they were dragged first.
ipcMain.handle('wall:previewSet', (_, f) => wallOp(async () => {
  let pend = wallPending;
  if (!pend) return { ok: 0, error: 'no preview' };
  if (!pend.paths.length) return { ok: 0, error: 'add a picture first' };
  const moved = wallFocus(pend.paths, f);
  if (Object.keys(moved).length || !pend.file || pend.made !== wallMadeKey(pend.paths, pend.focus)) {
    const r = await wallPreview(pend.paths, { ...pend.focus, ...moved }, pend.pool);
    if (!r.ok) return r;
    pend = wallPending;
  }
  wallEnd();
  try {
    const file = path.join(WALL_DIR, `wall-${Date.now()}.jpg`); // a new name each time: the desktop caches by name
    await fs.promises.rename(pend.file, file);
    await wallApply(file);
    wallDropPreviews(null); // its turned pictures' copies
    await wallHistory(l => { // already on disk, so it may have just been picked up as an unnamed one
      const i = l.findIndex(x => x.file === file); if (i >= 0) l.splice(i, 1);
      l.push({ file, paths: pend.paths, pool: pend.paths, focus: pend.focus || {}, t: Date.now(), layout: pend.layout || 'auto' }); // set-aside ones live in saved.json
    })
      .catch(e => dbg({ event: 'wallpaper_history_fail', error: e.message })); // it is set either way; listed next time
    dbg({ event: 'wallpaper_set', count: pend.paths.length, saved: (pend.pool || []).length - pend.paths.length });
    return { ok: 1, count: pend.paths.length };
  } catch (e) { dbg({ event: 'wallpaper_fail', error: e.message }); return { ok: 0, error: e.message }; }
}));
ipcMain.handle('wall:previewCancel', async () => { wallEnd(); await wallDropPreviews(null); return { ok: 1 }; });

// ══════════════ GO TO SOURCE ══════════════
// Where a picture came from, written by whatever saved it: one JSON object per line in
// ~/.local/share/image-sources/sources.jsonl — {"sha256": "<hex>", "url": "https://..."} (later
// lines win). Keyed by the picture's CONTENT, so a rename or a move does not lose it.
const SRC_INDEX = path.join(HOME, '.local/share/image-sources/sources.jsonl');
function srcSha(fp) {
  return new Promise((res, rej) => {
    const h = crypto.createHash('sha256'), s = fs.createReadStream(fp);
    s.on('data', d => h.update(d)); s.on('error', rej); s.on('end', () => res(h.digest('hex')));
  });
}
async function srcLookup(p) {
  const fp = normPath(String(p || ''));
  if (!path.isAbsolute(fp) || !IMG_EXT.has(path.extname(fp).toLowerCase().slice(1))) return '';
  const want = await srcSha(fp);
  let text; try { text = await fs.promises.readFile(SRC_INDEX, 'utf8'); } catch { return ''; }
  let url = '';
  for (const ln of text.split('\n')) {
    if (!ln.includes(want)) continue;
    try { const d = JSON.parse(ln); if (d && d.sha256 === want && /^https?:\/\/[^\s]+$/i.test(d.url || '')) url = d.url; } catch {}
  }
  return url;
}
ipcMain.handle('src:open', async (_, p) => {
  try {
    const url = await srcLookup(p);
    if (!url) return { ok: 1, found: false };
    await shell.openExternal(url);
    return { ok: 1, found: true };
  } catch (e) { return { ok: 0, error: e.message }; }
});

// ══════════════ SMB / NETWORK SHARES (Windows "Map Network Drive"-style) ══════════════
const nodeNet = require('net');

// Quick TCP reachability — far more reliable than ICMP ping, which is commonly blocked while SMB
// (445) is open. Windows probes 445/139 the same way to decide if a server is online.
function tcpProbe(host, port, ms) {
  return new Promise(resolve => {
    const sock = new nodeNet.Socket();
    let done = false;
    const fin = ok => { if (done) return; done = true; try { sock.destroy(); } catch {} resolve(ok); };
    sock.setTimeout(ms);
    sock.once('connect', () => fin(true));
    sock.once('timeout', () => fin(false));
    sock.once('error', () => fin(false));
    try { sock.connect(port, host); } catch { fin(false); }
  });
}

// Translate smbclient / mount.cifs output into a friendly, actionable message + a stable code, so the
// UI can react like Windows (re-prompt on a bad password, show "offline", etc.) instead of dumping
// raw NT_STATUS / errno strings at the user.
function classifySmbError(text) {
  const t = (text || '').toUpperCase();
  if (/LOGON_FAILURE|WRONG_PASSWORD|NT_STATUS_LOGON/.test(t)) return { code: 'auth', error: 'Wrong username or password.' };
  if (/ACCOUNT_DISABLED|ACCOUNT_LOCKED_OUT|ACCOUNT_RESTRICTION|INVALID_WORKSTATION|INVALID_LOGON_HOURS/.test(t)) return { code: 'account', error: 'The account is disabled, locked, or not permitted to sign in here.' };
  if (/PASSWORD_EXPIRED|PASSWORD_MUST_CHANGE/.test(t)) return { code: 'pwexpired', error: 'The password has expired on the server.' };
  if (/BAD_NETWORK_NAME|NT_STATUS_OBJECT_NAME_NOT_FOUND/.test(t)) return { code: 'noshare', error: 'That share does not exist on the server.' };
  if (/ACCESS_DENIED|MOUNT ERROR\(13\)|PERMISSION DENIED/.test(t)) return { code: 'denied', error: 'Access denied — check the username/password and that your account can open this share.' };
  if (/CONNECTION_REFUSED|HOST_UNREACHABLE|HOST_DOWN|NETWORK_UNREACHABLE|IO_TIMEOUT|TIMED OUT|UNABLE TO CONNECT|CONNECTION_DISCONNECTED|MOUNT ERROR\(112\)|MOUNT ERROR\(115\)/.test(t)) return { code: 'offline', error: 'Could not reach the server (it may be offline, or SMB is blocked).' };
  if (/PROTOCOL|NEGOTIATE|DIALECT|MOUNT ERROR\(95\)|NOT SUPPORTED/.test(t)) return { code: 'proto', error: 'Could not negotiate a compatible SMB version with the server.' };
  return null;
}

// Write a mode-600 temp credentials file (consumed by both smbclient -A and mount.cifs credentials=)
// and guarantee it's deleted. This keeps the password OUT of the process argv/environment (visible
// in /proc to other users) — the previous code passed password=... on the mount command line.
async function withCredsFile(user, pass, domain, fn) {
  const tmp = path.join(os.tmpdir(), `winex-smbcreds-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const body = `username=${user || ''}\npassword=${pass || ''}\ndomain=${domain || ''}\n`;
  await fs.promises.writeFile(tmp, body, { mode: 0o600 });
  try { return await fn(tmp); } finally { try { await fs.promises.unlink(tmp); } catch {} }
}

// Pre-flight authentication with smbclient. Unlike mount.cifs (which collapses everything to errno
// 13/EACCES), smbclient reports the precise NT_STATUS, so we can tell a wrong password apart from a
// permission problem or a missing share — exactly what Windows shows in its re-prompt dialog.
function smbProbe(loc) {
  const guest = !loc.user;
  return withCredsFile(loc.user, loc.pass, loc.domain, authfile => new Promise(resolve => {
    const args = [`//${loc.host}/${loc.share}`,
      '--option=client min protocol=SMB2', '--option=client max protocol=SMB3',
      '-d', '0', '-c', 'quit'];
    if (guest) args.push('-N', '-U', 'guest'); else args.push('-A', authfile);
    const p = spawn('smbclient', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let so = '', se = '';
    p.stdout.on('data', d => so += d); p.stderr.on('data', d => se += d);
    const to = setTimeout(() => { try { p.kill(); } catch {} resolve({ ok: 0, code: 'offline', error: 'Timed out contacting the server.' }); }, 12000);
    p.on('close', code => {
      clearTimeout(to);
      if (code === 0) return resolve({ ok: 1 });
      const cls = classifySmbError(se + so) || { code: 'unknown', error: (se || so || 'Could not connect to the share.').trim() };
      resolve({ ok: 0, ...cls, raw: (se || so).trim() });
    });
    p.on('error', e => { clearTimeout(to); resolve({ ok: 0, code: 'nosmbclient', error: 'smbclient is not installed.', raw: e.message }); });
  }));
}

// Enumerate the (non-admin) shares on a host — what Windows shows when you type just \\server.
ipcMain.handle('net:enumShares', async (_, loc) => {
  if (!hasCmd('smbclient')) return { ok: 0, code: 'nosmbclient', error: 'smbclient is not installed (sudo apt install smbclient).' };
  const reachable = await tcpProbe(loc.host, 445, 3000) || await tcpProbe(loc.host, 139, 2000);
  if (!reachable) return { ok: 0, code: 'offline', error: `Can't reach ${loc.host} (offline or SMB blocked).` };
  const guest = !loc.user;
  return withCredsFile(loc.user, loc.pass, loc.domain, authfile => new Promise(resolve => {
    const args = ['-L', `//${loc.host}`, '-g', '--option=client min protocol=SMB2', '-d', '0'];
    if (guest) args.push('-N'); else args.push('-A', authfile);
    const p = spawn('smbclient', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let so = '', se = '';
    p.stdout.on('data', d => so += d); p.stderr.on('data', d => se += d);
    const to = setTimeout(() => { try { p.kill(); } catch {} resolve({ ok: 0, code: 'offline', error: 'Timed out listing shares.' }); }, 12000);
    p.on('close', () => {
      clearTimeout(to);
      const shares = [];
      for (const line of so.split('\n')) {
        const parts = line.split('|');                       // "Disk|name|comment"
        if (parts[0] === 'Disk' && parts[1] && !parts[1].endsWith('$')) shares.push(parts[1]);
      }
      if (shares.length) return resolve({ ok: 1, shares });
      const cls = classifySmbError(se + so);
      if (cls) return resolve({ ok: 0, ...cls });
      resolve({ ok: 0, code: 'noshares', error: 'No shares found on this host.' });
    });
    p.on('error', e => { clearTimeout(to); resolve({ ok: 0, error: e.message }); });
  }));
});

// Pre-flight check the renderer calls before mounting → precise, Windows-like feedback.
ipcMain.handle('net:probe', async (_, loc) => {
  if (!loc || loc.type !== 'smb') return { ok: 1 };
  const reachable = await tcpProbe(loc.host, 445, 3000) || await tcpProbe(loc.host, 139, 2000);
  if (!reachable) return { ok: 0, code: 'offline', error: `Can't reach ${loc.host}. The server may be offline, or SMB (port 445) is blocked.` };
  if (!loc.share) return { ok: 1, reachable: true };          // host is up; share enumeration is separate
  if (!hasCmd('smbclient')) return { ok: 1, reachable: true, note: 'smbclient not installed — skipping auth pre-check.' };
  return smbProbe(loc);
});

function runProc(cmd, args, ms) {
  return new Promise(resolve => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let so = '', se = '';
    p.stdout.on('data', d => so += d); p.stderr.on('data', d => se += d);
    const to = setTimeout(() => { try { p.kill(); } catch {} resolve({ ok: 0, error: 'mount timed out (server slow or offline)' }); }, ms);
    p.on('close', code => { clearTimeout(to); code === 0 ? resolve({ ok: 1 }) : resolve({ ok: 0, error: (se || so || `${cmd} exited ${code}`).trim() }); });
    p.on('error', e => { clearTimeout(to); resolve({ ok: 0, error: `${cmd} not found: ${e.message}` }); });
  });
}

// Mount points are made by app/mounts.js: a private 0700 folder of this user's, never /tmp. A share
// that is already mounted (by an earlier session, even at an old /tmp path) is reused as it is.
const { mountDir, privateMountPoint, reusableMounts } = require('./mounts');
const { playVideos } = require('./play-videos');
const { videoEditors } = require('./video-editors');
function readMounts() { try { return fs.readFileSync('/proc/mounts', 'utf8'); } catch { return ''; } }
// access() on a mount whose server has gone can block for good: give up after `ms`.
const accessWithin = (p, ms) => Promise.race([fs.promises.access(p).then(() => true, () => false), new Promise(r => setTimeout(() => r(false), ms))]);
// A mount of this share that this user may reuse (see reusableMounts), if it still answers.
async function mountedAlready(kind, loc) {
  const pts = reusableMounts(readMounts(), { kind, host: loc.host, share: loc.share, uid: process.getuid(), user: loc.user || '', dir: mountDir() });
  for (const mp of pts) if (await accessWithin(mp, 3000)) return mp;
  return null;
}
// The private mount point for a share: { point, mounted } or { error }.
async function mountPointFor(kind, loc) {
  try { return await privateMountPoint(mountDir(), kind, loc.host, loc.share, process.getuid(), readMounts()); }
  catch (e) { return { error: 'Could not make a safe place to mount the share: ' + e.message }; }
}

// PRIMARY backend: kernel mount.cifs (real path, fast, full SMB3/sec control). Credentials go through
// a 600 file (never argv). We try dialects high→low so the server picks what it supports, emulating
// Windows' auto-negotiation (a hardcoded vers=3.0 fails on servers that only accept 3.1.1 or 2.1).
async function mountCifs(loc) {
  const host = loc.host, share = loc.share, guest = !loc.user;
  const was = await mountedAlready('smb', loc);
  if (was) return { ok: 1, mountPath: was, via: 'cifs-existing' };
  if (!hasCmd('mount.cifs')) return { ok: 0, code: 'nocifs', error: 'cifs-utils is not installed (sudo apt install cifs-utils).' };
  const uid = process.getuid(), gid = process.getgid();
  const mp = await mountPointFor('smb', loc);
  if (mp.error) return { ok: 0, code: 'unsafe', error: mp.error };
  if (mp.mounted) return { ok: 1, mountPath: mp.point, via: 'cifs-existing' };
  const mountPoint = mp.point;
  const perf = `uid=${uid},gid=${gid},iocharset=utf8,cache=loose,actimeo=30,rsize=1048576,wsize=1048576`;

  return withCredsFile(loc.user, loc.pass, loc.domain || 'WORKGROUP', async credfile => {
    let lastErr = 'mount failed';
    for (const vers of ['3.1.1', '3.0', '2.1']) {
      const opts = guest
        ? `guest,vers=${vers},${perf}`
        : `credentials=${credfile},vers=${vers},sec=ntlmssp,${perf}`;
      const args = ['-t', 'cifs', `//${host}/${share}`, mountPoint, '-o', opts];
      let r = await runProc('mount', args, 25000);
      if (!r.ok && hasCmd('pkexec') && /only root|permission|must be|not permitted|operation not permitted/i.test(r.error || '')) {
        r = await runProc('pkexec', ['mount', ...args], 60000); // GUI sudo prompt for the privileged step
      }
      if (r.ok) return { ok: 1, mountPath: mountPoint, via: `cifs/${vers}` };
      lastErr = r.error;
      const cls = classifySmbError(r.error);
      // Auth/permission/share errors won't be fixed by trying a different dialect — stop now.
      if (cls && ['auth', 'denied', 'noshare', 'account', 'pwexpired'].includes(cls.code)) return { ok: 0, ...cls, raw: r.error };
    }
    const cls = classifySmbError(lastErr) || { code: 'proto', error: 'Could not mount the share (no compatible SMB dialect / mount.cifs failed).' };
    return { ok: 0, ...cls, raw: lastErr };
  });
}

// FALLBACK backend: GVFS (gio) — userspace, no root prompt, but slower with awkward /run/user paths.
function mountGio(loc, gvfsGuesses, uid) {
  const { host, share, domain } = loc, user = loc.user || '', pass = loc.pass || '';
  const smbUrl = `smb://${host}/${share}`;
  return new Promise(resolve => {
    const args = ['mount']; if (!user) args.push('-a'); args.push(smbUrl);
    const proc = spawn('gio', args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let so = '', se = '';
    proc.stdout.on('data', d => so += d); proc.stderr.on('data', d => se += d);
    if (user) { try { proc.stdin.write(`${user}\n${domain || 'WORKGROUP'}\n${pass}\n`); proc.stdin.end(); } catch {} }
    const to = setTimeout(() => { try { proc.kill(); } catch {} resolve({ ok: 0, code: 'offline', error: 'gio mount timed out (15s).' }); }, 15000);
    proc.on('close', code => {
      clearTimeout(to);
      if (code === 0 || /already mounted/i.test(se)) {
        for (const mp of gvfsGuesses) { try { fs.accessSync(mp); return resolve({ ok: 1, mountPath: mp, via: 'gvfs' }); } catch {} }
        try {
          const base = `/run/user/${uid}/gvfs`;
          const m = fs.readdirSync(base).find(e => e.includes(host) || e.includes(host.toLowerCase()));
          if (m) return resolve({ ok: 1, mountPath: path.join(base, m), via: 'gvfs' });
        } catch {}
        return resolve({ ok: 0, code: 'unknown', error: 'gio mounted but the path was not found under /run/user/' + uid + '/gvfs/.' });
      }
      const cls = classifySmbError(se + so) || { code: 'unknown', error: (se || so || `gio mount failed (code ${code})`).trim() };
      resolve({ ok: 0, ...cls });
    });
    proc.on('error', e => { clearTimeout(to); resolve({ ok: 0, code: 'nogio', error: 'gio not found: ' + e.message }); });
  });
}

async function mountSmb(loc) {
  const host = loc.host, share = loc.share, user = loc.user || '';
  const uid = process.getuid();
  if (!host) return { ok: 0, code: 'badinput', error: 'A server host/IP is required.' };
  if (!share) return { ok: 0, code: 'badinput', error: 'A share name is required (try "Show shares").' };

  // Fast offline check up front so we fail in ~3s instead of hanging on mount timeouts.
  const reachable = await tcpProbe(host, 445, 3000) || await tcpProbe(host, 139, 2000);
  if (!reachable) return { ok: 0, code: 'offline', error: `Can't reach ${host}. The server may be offline, or SMB (port 445) is blocked.` };

  // Reuse an existing GVFS mount if one is already there.
  const gvfsGuesses = [
    `/run/user/${uid}/gvfs/smb-share:server=${host},share=${share}`,
    `/run/user/${uid}/gvfs/smb-share:server=${host.toLowerCase()},share=${share}`,
    `/run/user/${uid}/gvfs/smb-share:server=${host},share=${share},user=${user}`,
  ];
  for (const mp of gvfsGuesses) { try { await fs.promises.access(mp); return { ok: 1, mountPath: mp, via: 'gvfs-existing' }; } catch {} }

  // PRIMARY: mount.cifs. FALLBACK: gio/GVFS.
  const cifs = await mountCifs(loc);
  if (cifs.ok) return cifs;
  const gio = await mountGio(loc, gvfsGuesses, uid);
  if (gio.ok) return gio;

  // Prefer the more specific reason for the UI (auth/denied/noshare over a generic gio failure).
  const specific = (cifs.code && !['nocifs', 'proto', 'unknown'].includes(cifs.code)) ? cifs : gio;
  return { ok: 0, code: specific.code || 'unknown', error: specific.error,
    detail: `mount.cifs: ${cifs.error}\nGVFS: ${gio.error}` };
}

// Network
ipcMain.handle('net:mount', async (_, loc) => {
  if (loc.type === 'smb') return mountSmb(loc);

  if (loc.type === 'nfs') {
    if (!loc.host || !loc.share) return { ok: 0, error: 'A server and an export path are required.' };
    // Offline first: touching a mount whose server is gone can hang.
    if (!await tcpProbe(loc.host, 2049, 3000)) return { ok: 0, code: 'offline', error: `Can't reach ${loc.host}. The server may be offline, or NFS (port 2049) is blocked.` };
    const was = await mountedAlready('nfs', loc);
    if (was) return { ok: 1, mountPath: was };
    const mp = await mountPointFor('nfs', loc);
    if (mp.error) return { ok: 0, error: mp.error };
    if (mp.mounted) return { ok: 1, mountPath: mp.point };
    const mountPoint = mp.point;
    return new Promise(resolve => {
      execFile('mount', ['-t', 'nfs', `${loc.host}:${loc.share}`, mountPoint], { timeout: 15000 }, (err) => {
        if (!err) resolve({ ok: 1, mountPath: mountPoint });
        else resolve({ ok: 0, error: err.message + '\n\nTip: Try manually: sudo mount -t nfs ' + loc.host + ':' + loc.share + ' ' + mountPoint });
      });
    });
  }

  return { ok: 0, error: 'Unsupported type: ' + loc.type };
});

// Test connectivity to a host
ipcMain.handle('net:test', async (_, host) => {
  return new Promise(resolve => {
    // spawn with an arg array → no shell, so a hostile "host" string can't inject commands
    const p = spawn('ping', ['-c', '1', '-W', '2', String(host || '')], { stdio: 'ignore' });
    const to = setTimeout(() => { try { p.kill(); } catch {} resolve({ ok: 0, error: 'Host unreachable' }); }, 5000);
    p.on('close', code => { clearTimeout(to); code === 0 ? resolve({ ok: 1, message: 'Host is reachable' }) : resolve({ ok: 0, error: 'Host unreachable' }); });
    p.on('error', () => { clearTimeout(to); resolve({ ok: 0, error: 'ping not available' }); });
  });
});

// List already-mounted gvfs network shares
ipcMain.handle('net:listMounted', async () => {
  const uid = process.getuid();
  const gvfsBase = `/run/user/${uid}/gvfs`;
  try {
    const entries = await fs.promises.readdir(gvfsBase);
    return entries
      .filter(e => e.startsWith('smb-share:') || e.startsWith('nfs:'))
      .map(e => ({ name: e, path: path.join(gvfsBase, e) }));
  } catch { return []; }
});
ipcMain.handle('net:scan', ()=>new Promise(res=>{exec('avahi-browse -t -r _smb._tcp 2>/dev/null | head -40',{timeout:5000},(e,out)=>{if(e)return res([]);const hosts=[];for(const l of out.split('\n')){const h=l.match(/hostname\s*=\s*\[(.+?)\]/);const a=l.match(/address\s*=\s*\[(.+?)\]/);if(h)hosts.push({hostname:h[1].replace(/\.$/,'')});if(a&&hosts.length)hosts[hosts.length-1].address=a[1]}res(hosts)})}));

// Window
ipcMain.handle('win:min', ev => { BrowserWindow.fromWebContents(ev.sender)?.minimize(); });
ipcMain.handle('win:max', ev => { const w=BrowserWindow.fromWebContents(ev.sender); w?.isMaximized()?w.unmaximize():w?.maximize(); });
ipcMain.handle('win:close', ev => { BrowserWindow.fromWebContents(ev.sender)?.close(); });
// True OS-level fullscreen (F11-style). The renderer reacts to the enter/leave-full-screen events
// (wired in wireFullScreen) to hide/show its chrome — so window-manager-triggered F11 works too.
ipcMain.handle('win:setFullScreen', (ev, on) => { const w=BrowserWindow.fromWebContents(ev.sender); if(w) w.setFullScreen(!!on); });
ipcMain.handle('win:toggleFullScreen', ev => { const w=BrowserWindow.fromWebContents(ev.sender); if(w){ const n=!w.isFullScreen(); w.setFullScreen(n); return n; } return false; });
ipcMain.handle('win:isFullScreen', ev => { const w=BrowserWindow.fromWebContents(ev.sender); return w?w.isFullScreen():false; });
ipcMain.handle('dialog:pickFolder', async ev => { const w=BrowserWindow.fromWebContents(ev.sender); const r=await dialog.showOpenDialog(w,{properties:['openDirectory']});return r.canceled?null:r.filePaths[0]; });
// One file, or several (Explorer's selection dragged out of the window).
ipcMain.on('native-drag', (event, p) => { try{const list=(Array.isArray(p)?p:[p]).filter(x=>typeof x==='string'&&x);if(!list.length)return;const img=nativeImage.createFromPath(list[0]);event.sender.startDrag({file:list[0],...(list.length>1?{files:list}:{}),icon:img.isEmpty()?nativeImage.createEmpty():img.resize({width:64})})}catch{} });

// ══════════════ COPY WITH DUPLICATE DETECTION ══════════════
ipcMain.handle('fs:smartCopy', async (event, srcPath, destDir) => {
  const baseName = path.basename(srcPath);
  const destPath = path.join(destDir, baseName);
  try {
    await fs.promises.access(destPath);
    // File exists — ask user
    const win = BrowserWindow.fromWebContents(event.sender);
    const r = await dialog.showMessageBox(win, {
      type: 'question',
      buttons: ['Skip', 'Replace', 'Keep Both'],
      defaultId: 2,
      title: 'File already exists',
      message: `"${baseName}" already exists in this folder.`,
      detail: 'What would you like to do?'
    });
    if (r.response === 0) return { ok: 1, action: 'skipped' }; // Skip
    if (r.response === 1) { // Replace
      const st = await fs.promises.stat(srcPath);
      if (st.isDirectory()) await cpR(srcPath, destPath);
      else await universalCopyFile(srcPath, destPath);
      return { ok: 1, action: 'replaced' };
    }
    // Keep Both — add (1), (2) etc
    const ext = path.extname(baseName);
    const nameNoExt = baseName.slice(0, baseName.length - ext.length);
    let n = 1;
    let newDest;
    do { newDest = path.join(destDir, `${nameNoExt} (${n})${ext}`); n++; }
    while (fs.existsSync(newDest));
    const st = await fs.promises.stat(srcPath);
    if (st.isDirectory()) await cpR(srcPath, newDest);
    else await universalCopyFile(srcPath, newDest);
    return { ok: 1, action: 'kept_both', newName: path.basename(newDest) };
  } catch {
    // Doesn't exist — just copy
    try {
      const st = await fs.promises.stat(srcPath);
      if (st.isDirectory()) await cpR(srcPath, destPath);
      else await universalCopyFile(srcPath, destPath);
      // Verify the copy actually succeeded
      try { await fs.promises.access(destPath); } catch { return { ok: 0, error: 'Copy appeared to succeed but destination file not found. The target drive may be full or read-only.' }; }
      return { ok: 1, action: 'copied' };
    } catch (e) { return { ok: 0, error: e.message }; }
  }
});

// ══════════════ RENAME WITH VALIDATION ══════════════
// A new name is one name, never a path: "a/b" or ".." would move the file somewhere else.
function badName(n) {
  if (typeof n !== 'string' || !n.trim()) return 'A name can\'t be empty.';
  if (n.includes('/') || n.includes('\0')) return 'A name can\'t contain /.';
  if (n === '.' || n === '..') return 'That name is reserved.';
  if (Buffer.byteLength(n) > 255) return 'That name is too long.';
  return '';
}
// The name taken: { ok: 0, exists: true }, and the page asks (in the page, where agents and
// screen readers see it) before calling again with replace = true.
ipcMain.handle('fs:smartRename', async (event, oldPath, newName, replace) => {
  const bad = badName(newName);
  if (bad) return { ok: 0, error: bad };
  const dir = path.dirname(oldPath);
  const newPath = path.join(dir, newName);
  if (oldPath === newPath) return { ok: 1 };
  if (!replace) { try { await fs.promises.lstat(newPath); return { ok: 0, exists: true }; } catch {} }
  try { await fs.promises.rename(oldPath, newPath); return { ok: 1 }; }
  catch (e) { return { ok: 0, error: e.message }; }
});

// ══════════════ OPEN WITH — list available apps ══════════════
ipcMain.handle('fs:getAppsForFile', async (_, filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  const mimeResult = await new Promise(resolve => {
    execFile('xdg-mime', ['query', 'filetype', filePath], { timeout: 3000 }, (e, out) => {
      resolve(e ? '' : out.trim());
    });
  });
  if (!mimeResult) return [];
  // Get default app
  const defaultApp = await new Promise(resolve => {
    execFile('xdg-mime', ['query', 'default', mimeResult], { timeout: 3000 }, (e, out) => {
      resolve(e ? '' : out.trim());
    });
  });
  // Get all apps that can handle this mime type
  const apps = await new Promise(resolve => {
    execFile('gio', ['mime', mimeResult], { timeout: 3000 }, (e, out) => {
      if (e) return resolve([]);
      const matches = [];
      for (const line of out.split('\n')) {
        const m = line.match(/^\s+(.+\.desktop)\s*$/);
        if (m) matches.push(m[1].trim());
      }
      resolve(matches);
    });
  });
  // Get app names from .desktop files
  const result = [];
  const allApps = [defaultApp, ...apps].filter(Boolean);
  const seen = new Set();
  for (const desktop of allApps) {
    if (seen.has(desktop)) continue;
    seen.add(desktop);
    const name = await new Promise(resolve => {
      const paths = [
        `/usr/share/applications/${desktop}`,
        `${HOME}/.local/share/applications/${desktop}`,
        `/var/lib/flatpak/exports/share/applications/${desktop}`,
        `/var/lib/snapd/desktop/applications/${desktop}`
      ];
      for (const p of paths) {
        try {
          const content = fs.readFileSync(p, 'utf8');
          const nameMatch = content.match(/^Name=(.+)$/m);
          const execMatch = content.match(/^Exec=(.+)$/m);
          if (nameMatch) {
            resolve({ name: nameMatch[1], desktop, exec: execMatch ? execMatch[1] : '', isDefault: desktop === defaultApp });
            return;
          }
        } catch {}
      }
      resolve({ name: desktop.replace('.desktop', ''), desktop, exec: '', isDefault: desktop === defaultApp });
    });
    result.push(name);
  }
  return result;
});

// filePath: one path, or several for one launch of the app
ipcMain.handle('fs:openWith', async (_, filePath, desktopFile) => {
  return new Promise(resolve => {
    const files = [].concat(filePath).map(String);
    // execFile, not a shell: a file name with " or $(...) must stay one argument.
    execFile('gtk-launch', [desktopFile, ...files], { timeout: 5000 }, (e) => {
      if (e) execFile('xdg-open', [files[0]], { timeout: 5000 });
      resolve({ ok: 1 });
    });
  });
});

ipcMain.handle('fs:videoEditors', () => videoEditors([`${HOME}/.local/share/applications`, '/usr/local/share/applications',
  '/usr/share/applications', '/var/lib/flatpak/exports/share/applications', '/var/lib/snapd/desktop/applications']));

// Several videos, or the videos of folders, in one player window (app/play-videos.js)
ipcMain.handle('fs:playVideos', (_, paths) => playVideos(Array.isArray(paths) ? paths.map(String) : [], (cmd, args) =>
  new Promise((resolve, reject) => execFile(cmd, args, { timeout: 10000 }, (e, out) => e ? reject(e) : resolve(out)))));

// ══════════════ PAGINATED READDIR (prevents freeze on huge folders) ══════════════
ipcMain.handle('fs:readdirPaged', async (_, dirPath, offset, limit) => {
  try {
    const filtered = (await fs.promises.readdir(dirPath, { withFileTypes: true })).filter(d => !d.name.startsWith('.'));
    const total = filtered.length;
    const page = filtered.slice(offset, offset + limit);
    const results = await Promise.all(page.map(d => buildEntry(dirPath, d)));
    return { ok: 1, entries: results, total, hasMore: offset + limit < total };
  } catch (e) { return { ok: 0, error: e.message }; }
});

// ══════════════ PERSISTENT MEMORY (bookmarks, favourites, pinned folders) ══════════════
// This file is version-agnostic — future versions read the same file
const MEMORY_FILE = path.join(CFG, 'fluent-explorer-memory.json');

ipcMain.handle('memory:load', async () => {
  let memory = { version: 1, favourites: [], bookmarks: [], pinnedFolders: [], cachedFolders: [], recentPaths: [] };
  try { memory = JSON.parse(await fs.promises.readFile(MEMORY_FILE, 'utf8')); } catch {}
  if (!memory.favourites) memory.favourites = [];
  if (!memory.bookmarks) memory.bookmarks = [];

  // If memory is empty, try to recover from ALL legacy bookmark files
  if (!memory.favourites.length && !memory.bookmarks.length) {
    const legacyFiles = [
      'winex-bookmarks.json',
      'win-explorer-bookmarks.json',
    ];
    for (const fname of legacyFiles) {
      try {
        const data = JSON.parse(await fs.promises.readFile(path.join(CFG, fname), 'utf8'));
        if (data.favourites && data.favourites.length) {
          memory.favourites = [...new Set([...memory.favourites, ...data.favourites])];
        }
        if (data.bookmarks && data.bookmarks.length) {
          memory.bookmarks = [...new Set([...memory.bookmarks, ...data.bookmarks])];
        }
      } catch {}
    }
    // Save recovered data
    if (memory.favourites.length || memory.bookmarks.length) {
      try { await fs.promises.writeFile(MEMORY_FILE, JSON.stringify(memory, null, 2)); } catch {}
      dbg({ event: 'bookmarks_recovered', favourites: memory.favourites.length, bookmarks: memory.bookmarks.length });
    }
  }
  return memory;
});

ipcMain.handle('memory:save', async (_, data) => {
  try {
    data.version = 1;
    data.lastSaved = new Date().toISOString();
    await fs.promises.writeFile(MEMORY_FILE, JSON.stringify(data, null, 2));
    return { ok: 1 };
  } catch (e) { return { ok: 0, error: e.message }; }
});

// Mark a folder for persistent thumb caching (pre-generate all thumbs)
ipcMain.handle('memory:cacheFolder', async (_, folderPath) => {
  try {
    const entries = await fs.promises.readdir(folderPath, { withFileTypes: true });
    let count = 0;
    for (const e of entries) {
      if (e.name.startsWith('.') || e.isDirectory()) continue;
      const ext = path.extname(e.name).toLowerCase().slice(1);
      if (!IMG_EXT.has(ext)) continue;
      const full = path.join(folderPath, e.name);
      const fp = normPath(full);
      if (thumbMemCache.has(fp)) { count++; continue; }
      const hash = hashPath(fp);
      const cp = path.join(CACHE, hash + '.jpg');
      try { await fs.promises.access(cp); thumbMemCache.set(fp, 'localthumb://' + cp); count++; continue; } catch {}
      try {
        const img = nativeImage.createFromPath(fp);
        if (!img.isEmpty()) {
          const resized = img.resize({ width: 200, quality: 'good' });
          await fs.promises.writeFile(cp, resized.toJPEG(75));
          thumbMemCache.set(fp, 'localthumb://' + cp);
          count++;
        }
      } catch {}
    }
    return { ok: 1, cached: count };
  } catch (e) { return { ok: 0, error: e.message }; }
});

// Check for new files in a cached folder (incremental update)
ipcMain.handle('memory:syncFolder', async (_, folderPath) => {
  try {
    const entries = await fs.promises.readdir(folderPath, { withFileTypes: true });
    let newFiles = 0;
    for (const e of entries) {
      if (e.name.startsWith('.') || e.isDirectory()) continue;
      const ext = path.extname(e.name).toLowerCase().slice(1);
      if (!IMG_EXT.has(ext)) continue;
      const full = normPath(path.join(folderPath, e.name));
      if (thumbMemCache.has(full)) continue;
      const hash = hashPath(full);
      const cp = path.join(CACHE, hash + '.jpg');
      try { await fs.promises.access(cp); thumbMemCache.set(full, 'localthumb://' + cp); continue; } catch {}
      // New file — generate thumb
      try {
        const img = nativeImage.createFromPath(full);
        if (!img.isEmpty()) {
          const resized = img.resize({ width: 200, quality: 'good' });
          await fs.promises.writeFile(cp, resized.toJPEG(75));
          thumbMemCache.set(full, 'localthumb://' + cp);
          newFiles++;
        }
      } catch {}
    }
    return { ok: 1, newFiles };
  } catch (e) { return { ok: 0, error: e.message }; }
});
