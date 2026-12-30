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

- Mode from `<html data-wall-editor="1">`; editor drawn by `windows/wallpaper-ui.js::showPreview`, pictures by `windows/wallpaper-ui.js::strip`
- The Stage (gather pictures from anywhere in the saved list, place them together): `windows/wallpaper-ui.js::placeBatch`, via `app/main.js::wall:savedMoveMany` and `workers/wall-layout.js::wallMoveMany`
- Layout and per-picture turn / mirror / straighten / squeeze: `windows/wallpaper-ui.js::tools` (rules in `windows/turn.js::shapeOf`), via `app/main.js::wall:layout` and `app/main.js::wallFocus`; drawn by `workers/wall-worker.js::turnedOpen` and `workers/wall-layout.js::wallLayout`
- Full-page sorting `windows/wallpaper-ui.js::setPage`; full size `windows/wallpaper-ui.js::lightbox`; Recent / Older-Newer `windows/wallpaper-ui.js::recent`
- Window: `app/main.js::wallEditorWin` (bounds in [wallpaper-store](../on-disk/wallpaper-store.md))

## Connected to

- **owns:** nothing on disk directly; every change is an `api.wall*` call
- **owned-by:** [wallpaper-editor-state](../main-process/wallpaper-editor-state.md)
- **joins:** [explorer-window](explorer-window.md), [photos-window](photos-window.md)

## If you change this

- **Hits:** `wall:*` handlers in `app/main.js`; `window.Wall` (`windows/wallpaper-ui.js::window.Wall`), which Explorer and Photos call.
- **Does not hit:** the composing worker (it only sees paths and focus).

## Surfaces

| Surface | Role |
|---|---|
| the user | edits, sorts, sets |

## See

- Source: `windows/wallpaper-ui.js`, `windows/wallpaper.html`
