# windows - the pages the user sees

One job: the three windows' pages. They call the main process only through `api.*` (from
`../app/preload.js`).

## Inputs
- Working (this run): the page you are changing: `explorer.html`, `photos.html`, `wallpaper.html`
- Reference (every run): `wallpaper-ui.js` when the change touches wallpapers (it is loaded by all three pages)
- Reference (every run): `icons.js` for any icon: `FxIcon(name)` / `FxFileIcon(entry)` (SVG), never emoji in controls or file icons (a system without an emoji font shows empty boxes)
- Reference (every run): `dialog.js` for any question or notice: `fxDialog`, never `prompt()` (Electron has none) or `alert()`/`confirm()` (separate windows agents can't see)
- Reference (every run): `../map/objects/windows/_index.md`

Do NOT load: `../app/main.js` in full; grep for the `ipcMain.handle` of the call you need.

## Process
1. The pages are plain HTML with inline scripts; `wallpaper-ui.js` is shared and decides its mode
   from `<html data-wall-editor="1">` (only `wallpaper.html` has it).
2. Script and image sources stay relative to this folder; local files load through the
   `localthumb://` protocol (CSP allows only that and `data:`).

## Outputs
- the changed page or `wallpaper-ui.js`

## Check
`node _tools/check-scripts.js` (an inline-script syntax error blanks a whole window), then open
the window and use the changed thing.
