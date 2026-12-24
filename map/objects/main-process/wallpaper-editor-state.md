---
type: object
cluster: main-process
universe: live
status: verified 2026-12-23
entity: `app/main.js`
description: The one wallpaper being edited (wallPending) and its queue, owner window and generation.
---

# Wallpaper editor state

The main process holds the wallpaper being edited: `wallPending` `app/main.js:1298` (`{file, paths, pool, focus, made}`).

## Why this shape

Two windows can add at once; every change runs through one queue (`wallOp` `app/main.js:1417`) and reads the state as it is then. Cancel and Set bump `wallGen` so a picture still being made for an ended edit is thrown away.

## Shape

- State `app/main.js:1415`; start/end `wallStart` `app/main.js:1487`, `wallEnd` `app/main.js:1488`
- What every window is told: `wallState` `app/main.js:1465`
- Making a preview: `wallPreview` `app/main.js:1419`; handlers `wall:preview` `app/main.js:1495`, `wall:claim` `app/main.js:1504`, `wall:addPaths` `app/main.js:1519`, `wall:arrange` `app/main.js:1541`, `wall:previewSet` `app/main.js:1586`

## Connected to

- **owns:** the preview file, the editor window ([wallpaper-window](../windows/wallpaper-window.md))
- **joins:** [wallpaper-store](../on-disk/wallpaper-store.md) (saved list, history), [set-a-wallpaper](../../processes/set-a-wallpaper.md)

## If you change this

- **Hits:** every `wall:*` handler; the editor window's close (it cancels).
- **Does not hit:** Explorer's file operations.

## Surfaces

| Surface | Role |
|---|---|
| all windows | read state, add pictures |

## See

- Source: `app/main.js` (WALLPAPER section)
