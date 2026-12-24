---
type: process
status: verified 2026-12-23
description: install.sh copies the app into ~/.local/share/win-explorer, keeps main.js on top, never touches user data.
consumes: []
produces: []
---

# install-and-deploy

Put a version of the repo where the launchers run it.

## Input → Movement → Output

`./install.sh` copies the top files and the `app/`, `windows/`, `workers/`, `assets/` folders into `~/.local/share/win-explorer`, installs Electron and sharp, and writes the launchers and menu entries.

## Why this shape

The app runs from that copy, not from the repo: re-run it after every pull. It never writes the user's data folders, and the old loose code files from before the folders are set aside in `.before-folders/`, never deleted.

## Steps

1. Copy: top files `install.sh::for f in package.json`, code folders replaced whole `install.sh::for d in app windows`, old loose copies → `.before-folders/` `install.sh::.before-folders`.
2. `npm install` in the install folder `install.sh::npm install`.
3. Launchers run `electron main.js` `install.sh::launch-explorer.sh`; `~/.local/bin/fluent-explorer` links to the first `install.sh::ln -sf`; menu entries `install.sh::win-explorer.desktop`.
4. Check: `head -1 ~/.cache/winex-debug.log` shows the new version after a restart; walk [docs/TESTING.md](../../docs/TESTING.md).

## If you change this

- **Hits:** what runs on the machine.
- **Does not hit:** user data (caches, settings, wallpapers).

## Surfaces

| Surface | Role |
|---|---|
| a person or agent | runs it |

## See

- Source: `install.sh`, `uninstall.sh` (uninstall DOES delete caches and settings)
