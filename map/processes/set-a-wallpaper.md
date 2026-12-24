---
type: process
status: verified 2026-12-23
description: From "Set as wallpaper" to the desktop: ask, edit in the wallpaper window, compose, set, record.
consumes: [../objects/on-disk/wallpaper-store.md]
produces: [../objects/on-disk/wallpaper-store.md]
---

# set-a-wallpaper

Make one screen-sized picture from up to 10 pictures and put it on the desktop.

## Input → Movement → Output

A picture is chosen; the user is asked (alone / with others); the wallpaper window edits a preview composed by the worker; Set renames the preview into a `wall-<ms>.jpg`, points the desktop at it and records it.

## Why this shape

Preview first, desktop second: nothing on the desktop changes until Set. One composed file the size of the screen looks the same under every desktop fit setting.

## Steps

1. Ask: `windows/wallpaper-ui.js::set`, `windows/wallpaper-ui.js::ask`.
2. Edit: `app/main.js::wall:preview` opens the window; `app/main.js::wallPreview` composes with `workers/wall-worker.js` (`workers/wall-worker.js::compose`, layout `workers/wall-layout.js::wallLayout`).
3. Set: `app/main.js::wall:previewSet` → `app/main.js::wallApply` (gsettings) → `history.json`.

## If you change this

- **Hits:** what the desktop shows; Recent and Older/Newer.
- **Does not hit:** the saved list order (sorting never re-composes).

## Surfaces

| Surface | Role |
|---|---|
| the user | chooses, edits, sets |
| the desktop | shows the file |

## See

- Objects: [wallpaper-window](../objects/windows/wallpaper-window.md), [wallpaper-editor-state](../objects/main-process/wallpaper-editor-state.md), [wallpaper-store](../objects/on-disk/wallpaper-store.md)
