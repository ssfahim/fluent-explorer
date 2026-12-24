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

1. Ask: `set` `windows/wallpaper-ui.js:105`, `ask` `windows/wallpaper-ui.js:92`.
2. Edit: `wall:preview` `app/main.js:1495` opens the window; `wallPreview` `app/main.js:1419` composes with `workers/wall-worker.js` (`compose` `workers/wall-worker.js:65`, layout `wallLayout` `workers/wall-layout.js:13`).
3. Set: `wall:previewSet` `app/main.js:1586` → `wallApply` `app/main.js:1170` (gsettings) → `history.json`.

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
