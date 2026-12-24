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

1. Explorer observes tiles `windows/explorer.html:609`.
2. `fs:getThumb` `app/main.js:849`: memory cache, then `~/.cache/winex-thumbs/<hash>.jpg`.
3. Missing: `generateThumbFile` `app/main.js:733` → helper `workers/thumb-worker.js:26`.

## If you change this

- **Hits:** thumbnail speed and the cache.
- **Does not hit:** the pictures themselves.

## Surfaces

| Surface | Role |
|---|---|
| Explorer, Photos, wallpaper window | ask |

## See

- Objects: [thumbnail-helper](../objects/main-process/thumbnail-helper.md), [thumbnail-cache](../objects/on-disk/thumbnail-cache.md)
