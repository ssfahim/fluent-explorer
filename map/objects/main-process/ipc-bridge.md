---
type: object
cluster: main-process
universe: live
status: verified 2026-12-23
entity: `app/preload.js`
description: preload.js: the only door from a page to the main process (window.api).
---

# IPC bridge

Every page calls the main process through `window.api`, defined once in `app/preload.js`.

## Why this shape

Pages run without Node (`contextIsolation`); a call is one `ipcRenderer.invoke` here and one `ipcMain.handle` in `app/main.js`, so both sides are easy to find by name.

## Shape

- `contextBridge.exposeInMainWorld('api', …)` `app/preload.js::exposeInMainWorld`
- Handlers: `grep -nE "ipcMain\.(handle|on)\('" app/main.js` (`on` = one-way or synchronous, e.g. `session:saveSync`, `native-drag`). Prefixes: `fs:` files, `cfg:` `session:` `memory:` settings, `wall:` wallpaper, `photos:` viewer list, `net:` shares, `clip:` clipboard, `win:` `fx:` window, `dialog:`, `app:`, `src:` go to source, `search:`, `diag:`

## Connected to

- **joins:** every window; every handler
- **looks-like-but-is-not:** the workers (they talk JSON over stdin, not IPC)

## If you change this

- **Hits:** every page that calls the renamed entry; rename both sides together.
- **Does not hit:** the workers.

## Surfaces

| Surface | Role |
|---|---|
| all pages | call |

## See

- Source: `app/preload.js`
