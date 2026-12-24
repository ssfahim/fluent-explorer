---
type: process
status: verified 2026-12-23
description: A picture scrolls into view and gets a cached thumbnail.
consumes: []
produces: [../objects/on-disk/thumbnail-cache.md]
---

# make-a-thumbnail

Turn a visible picture into a small cached JPEG, once.

## Input → Movement → Output

A tile scrolls into view; the page asks `api.getThumb(path)`; the main process returns the cached file or has the helper make it.

## Why this shape

Only visible tiles ask, and each answer is cached by path hash, so big folders stay fast and nothing is made twice.

## Steps

1. Explorer observes tiles `windows/explorer.html::THUMBNAIL PIPELINE`.
2. `app/main.js::fs:getThumb`: memory cache, then `~/.cache/winex-thumbs/<hash>.jpg`.
3. Missing: `app/main.js::generateThumbFile` → helper `workers/thumb-worker.js::thumb`.

## If you change this

- **Hits:** thumbnail speed and the cache.
- **Does not hit:** the pictures themselves.

## Surfaces

| Surface | Role |
|---|---|
| Explorer, Photos, wallpaper window | ask |

## See

- Objects: [thumbnail-helper](../objects/main-process/thumbnail-helper.md), [thumbnail-cache](../objects/on-disk/thumbnail-cache.md)
