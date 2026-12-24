# Fluent Explorer - entry file for agents

A Windows 11 style file manager and photo viewer for Linux (Electron). This file routes; the
content lives in the folders below. Read a folder's `CONTEXT.md` before changing anything in it.

## Where things live

| Path | What it holds |
|---|---|
| `main.js` | the entry point the launchers run (`electron main.js`); one line into `app/` |
| [app/](app/CONTEXT.md) | the main process: windows, files, thumbnails, wallpaper, settings (`main.js`), and the bridge the pages call (`preload.js`) |
| [windows/](windows/CONTEXT.md) | the pages: Explorer, Photos, the wallpaper window, and the shared wallpaper code |
| [workers/](workers/CONTEXT.md) | picture work run outside Electron: thumbnails, wallpaper composing, layout maths |
| [tests/](tests/CONTEXT.md) | unit tests (`node --test tests/`) |
| [assets/](assets/CONTEXT.md) | icons |
| [map/](map/AGENTS.md) | the system map: one card per part, what a change hits |
| [docs/](docs/CONTEXT.md) | the test checklist and design notes |
| [_tools/](_tools/CONTEXT.md) | `check-scripts.js` (syntax of every page and script), `links.py` (every link here resolves), `index.py` (rebuilds the map's indexes) |
| `install.sh`, `uninstall.sh` | install into `~/.local/share/win-explorer`, and remove it |

## Route by task

| If you are | Go to | Then stop at |
|---|---|---|
| changing anything | [map/effects/CONTEXT.md](map/effects/CONTEXT.md) | the cards it names |
| asking "what is X" | [map/AGENTS.md](map/AGENTS.md) | one card |
| fixing a window's look or behaviour | [windows/CONTEXT.md](windows/CONTEXT.md) | the page, then grep its handler in `app/main.js` (2000+ lines: never read it whole) |
| touching saved data (settings, caches, wallpapers) | [map/objects/on-disk/_index.md](map/objects/on-disk/_index.md) | the card: never move or rename these paths |
| releasing | [install-and-deploy](map/processes/install-and-deploy.md) | the checklist in [docs/TESTING.md](docs/TESTING.md) |

## The rules

1. The user's data never moves: every path under `~/.cache/winex-*`, `~/.config/winex-*`,
   `~/.config/fluent-explorer-memory.json`, `~/.config/Electron` and
   `~/.local/share/fluent-explorer` is read by code that is already installed. A change that
   needs a new place copies the old data across and keeps the old file. (`uninstall.sh` is the
   one thing that deletes caches and settings, on purpose. `~/.config/win-explorer` is an old
   leftover, not read: leave it.)
2. `main.js` stays at the top: other tools start `electron main.js` in the install folder.
3. Before a commit: `node _tools/check-scripts.js`, `python3 -I _tools/links.py`, and the tests
   where `sharp` is installed: `NODE_PATH=~/.local/share/win-explorer/node_modules node --test tests/`.
4. This repo is public: nothing personal (hosts, names, private paths) in files, commits or PRs.
