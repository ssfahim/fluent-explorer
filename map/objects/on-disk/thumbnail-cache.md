---
type: object
cluster: on-disk
universe: live
status: verified 2026-12-23
entity: `app/main.js`
description: ~/.cache/winex-thumbs: thumbnails, video frames and display copies. A version change wipes it.
---

# Thumbnail cache

Every thumbnail and display copy, in `~/.cache/winex-thumbs` (`CACHE` `app/main.js:211`).

## Why this shape

Named by a hash of the picture's path, so the same picture is never made twice; kept under 600 MB by `pruneCache` `app/main.js:218` (oldest first).

## Shape

- `<hash>.jpg` thumbnails, `v_<hash>.jpg` video frames, `d_<hash>.jpg` display copies (`resolveDisplayPath` `app/main.js:888`)
- `.cache_version` `app/main.js:717`: **if it is not `4`, every `.jpg` here is deleted on start** `app/main.js:719`

## Connected to

- **owned-by:** [thumbnail-helper](../main-process/thumbnail-helper.md)
- **joins:** [explorer-window](../windows/explorer-window.md), [photos-window](../windows/photos-window.md)

## If you change this

- **Hits:** changing the cache version, the hash or the file names re-makes (or deletes) the whole cache.
- **Does not hit:** the user's pictures (never written).

## Surfaces

| Surface | Role |
|---|---|
| main process | writes, prunes |
| `uninstall.sh` | deletes it |

## See

- Source: `app/main.js` (search `CACHE`)
