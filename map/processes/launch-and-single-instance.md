---
type: process
status: verified 2026-12-23
description: From a launcher to an open window; a second launch hands its request to the first.
consumes: []
produces: [../objects/windows/explorer-window.md, ../objects/windows/photos-window.md]
---

# launch-and-single-instance

Start the app, or pass a request to the one already running.

## Input → Movement → Output

A launcher runs `electron main.js` (top-level file), which loads `app/main.js`. The first copy takes the single-instance lock; later ones pass their arguments to it and quit.

## Why this shape

One app, many entry points (menu, `fluent-explorer --select <file>`, `--photos-reuse <folder> <image>`, other tools): a single owner avoids two copies writing the same settings.

## Steps

1. `main.js` → `require('./app/main.js')`.
2. `userData` pinned to `~/.config/Electron` (top of `app/main.js`).
3. Arguments read into `launchAsk` `app/main.js:443`; lock `app/main.js:447`; others handled in `second-instance` `app/main.js:451`.
4. On ready: `localthumb://` protocol `app/main.js:470`, then the window for the request (`revealInExplorer` `app/main.js:261`, `showInPhotos` `app/main.js:275`, or `createExplorerWindow` `app/main.js:393`).

## If you change this

- **Hits:** every launcher and outside tool; the settings folder.
- **Does not hit:** what a window does once open.

## Surfaces

| Surface | Role |
|---|---|
| `launch-explorer.sh`, `launch-photos.sh`, `fluent-explorer` | start it |

## See

- Source: `main.js`, `app/main.js` (top and the app-ready block)
