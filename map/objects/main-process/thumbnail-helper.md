---
type: object
cluster: main-process
universe: live
status: verified 2026-12-23
entity: `workers/thumb-worker.js`
description: One long-lived Node process making thumbnails and display copies (workers/thumb-worker.js).
---

# Thumbnail helper

The helper process that makes thumbnails and display copies, started by `app/main.js::helperCall`.

## Why this shape

Decoding pictures inside Electron crashed the app; a system Node process with `sharp` does it and can die without taking the app down.

## Shape

- Spawned at `app/main.js::proc = spawn(nodeBin` with `workers/thumb-worker.js`; ops `workers/thumb-worker.js::thumb`, `workers/thumb-worker.js::display`
- Callers: `app/main.js::generateThumbFile`, `app/main.js::resolveDisplayPath`

## Connected to

- **produces:** files in [thumbnail-cache](../on-disk/thumbnail-cache.md)
- **looks-like-but-is-not:** `workers/wall-worker.js` (one process per wallpaper, not long-lived)

## If you change this

- **Hits:** thumbnail and display-copy making for every window.
- **Does not hit:** the wallpaper worker.

## Surfaces

| Surface | Role |
|---|---|
| main process | sends jobs |

## See

- Source: `workers/thumb-worker.js`
