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

- `contextBridge.exposeInMainWorld('api', …)` `app/preload.js:2`
- Handlers: `grep -n "ipcMain.handle('" app/main.js`, grouped by prefix (`fs:`, `cfg:`, `session:`, `memory:`, `wall:`, `net:`, `clip:`, `win:`)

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
