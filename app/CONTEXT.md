# app - the main process

One job: everything that needs Node or the desktop. Windows, files, thumbnails, wallpapers,
settings and network shares are all here, answered over IPC.

## Inputs
- Reference (every run): `../map/AGENTS.md` (which card owns the part you are changing)
- Working (this run): `main.js` (one file, in sections headed `// ══════ NAME ══════`), `preload.js`, `mounts.js` (where network shares are mounted; no Electron, unit-tested), `args.js` (what a launch's command line asks for; unit-tested), `cmd.js` (the `--cmd` client: plain Node), `play-videos.js` (several videos in one player window; unit-tested), `video-editors.js` (the installed video editors, for "Edit in ..."; unit-tested)

Do NOT load: `../windows/*.html` in full (find the one handler with grep), `../docs/`.

## Process
1. Find the section: `grep -n "══════" app/main.js` lists them. Every page call is an
   `ipcMain.handle('<area>:<name>'` here and an entry in `preload.js` (`api.<name>`).
2. A new call needs both: the handler here and one line in `preload.js`.
3. Paths to the rest of the app go through `ROOT` (`app/main.js` near the top), never `__dirname`
   alone: this file sits one folder down.
4. Never change a path under the user's home that is already written (see `../AGENTS.md`, rule 1).

## Outputs
- `main.js`, `preload.js`

## Check
`node _tools/check-scripts.js` passes, then a launch: Explorer lists a folder with thumbnails.
