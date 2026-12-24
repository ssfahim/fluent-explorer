---
type: object
cluster: main-process
universe: live
status: verified 2026-12-23
entity: `app/main.js`
description: The one wallpaper being edited (wallPending) and its queue, owner window and generation.
---

# Wallpaper editor state

The main process holds the wallpaper being edited: `app/main.js::wallPending` (`{file, paths, pool, focus, made}`).

## Why this shape

Two windows can add at once; every change runs through one queue (`app/main.js::wallOp`) and reads the state as it is then. Cancel and Set bump `wallGen` so a picture still being made for an ended edit is thrown away.

## Shape

- State `app/main.js::wallOwner`; start/end `app/main.js::wallStart`, `app/main.js::wallEnd`
- What every window is told: `app/main.js::wallState`
- Making a preview: `app/main.js::wallPreview`; handlers `app/main.js::wall:preview`, `app/main.js::wall:claim`, `app/main.js::wall:addPaths`, `app/main.js::wall:arrange`, `app/main.js::wall:previewSet`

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
