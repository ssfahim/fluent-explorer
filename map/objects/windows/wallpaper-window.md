---
type: object
cluster: windows
universe: live
status: verified 2026-12-23
entity: `windows/wallpaper.html`
description: The wallpaper editor in its own window: preview, numbered pictures, Saved for later, sorting, full size.
---

# Wallpaper window

The wallpaper editor (`windows/wallpaper.html`, drawn by `windows/wallpaper-ui.js`). Explorer and Photos load the same script for the questions, the adding bar and Recent wallpapers.

## Why this shape

A window of its own so a long saved list has room; closing it cancels the edit. One edit at a time, held by the main process, so any window can add to it.

## Shape

- Mode from `<html data-wall-editor="1">`; editor drawn by `showPreview` `windows/wallpaper-ui.js:170`, pictures by `strip` `windows/wallpaper-ui.js:301`
- Full-page sorting `setPage` `windows/wallpaper-ui.js:225`; full size `lightbox` `windows/wallpaper-ui.js:498`; Recent / Older-Newer `recent` `windows/wallpaper-ui.js:576`
- Window: `wallEditorWin` `app/main.js:1379` (bounds in [wallpaper-store](../on-disk/wallpaper-store.md))

## Connected to

- **owns:** nothing on disk directly; every change is an `api.wall*` call
- **owned-by:** [wallpaper-editor-state](../main-process/wallpaper-editor-state.md)
- **joins:** [explorer-window](explorer-window.md), [photos-window](photos-window.md)

## If you change this

- **Hits:** `wall:*` handlers in `app/main.js`; `window.Wall` (`windows/wallpaper-ui.js:649`), which Explorer and Photos call.
- **Does not hit:** the composing worker (it only sees paths and focus).

## Surfaces

| Surface | Role |
|---|---|
| the user | edits, sorts, sets |

## See

- Source: `windows/wallpaper-ui.js`, `windows/wallpaper.html`
