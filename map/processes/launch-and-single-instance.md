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

A launcher runs `electron main.js` (top-level file), which loads `app/main.js`. A folder or file on the command line (`fluent-explorer ~/Pictures`, a `file://` URI from a menu entry, `--open <path>`) and `--fresh` are read by `app/args.js::launchRequest`. The first copy takes the single-instance lock; later ones pass their arguments to it and quit.

## Why this shape

One app, many entry points (menu, `fluent-explorer --select <file>`, `--photos-reuse <folder> <image>`, other tools): a single owner avoids two copies writing the same settings.

## Steps

1. The launcher runs Electron as "Fluent Explorer" (`install.sh::exec -a`): AT-SPI names the app after the program. `main.js` → `require('./app/main.js')`.
2. `userData` pinned to `~/.config/Electron` (top of `app/main.js`).
3. Arguments read into `app/main.js::launchAsk` (with `open`; `--fresh` sets `app/main.js::sessionFrozen`: the last session is neither restored nor overwritten); lock `app/main.js::gotSingleInstanceLock`; others handled in `app/main.js::second-instance`.
4. On ready: `localthumb://` protocol `app/main.js::localthumb`, then the window for the request (`app/main.js::revealInExplorer`, `app/main.js::openInExplorer` (a folder: `fx:pendingOpen` at startup, `fx:open` = a new tab when running), `app/main.js::showInPhotos`, or `app/main.js::createExplorerWindow`).

## If you change this

- **Hits:** every launcher and outside tool; the settings folder.
- **Does not hit:** what a window does once open.

## Surfaces

| Surface | Role |
|---|---|
| `launch-explorer.sh`, `launch-photos.sh`, `fluent-explorer` | start it |

## See

- Source: `main.js`, `app/main.js` (top and the app-ready block)
