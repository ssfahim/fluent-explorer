---
type: object
cluster: windows
universe: live
status: verified 2026-12-23
entity: `windows/photos.html`
description: The picture viewer: gallery, viewer, quick edits (E), rotate, set as wallpaper (W).
---

# Photos window

The photo viewer. Opened from Explorer, the menu, or `--photos-reuse` (reuses an open one).

## Why this shape

Shows a screen-sized display copy instead of the full picture: decoding full pictures while scrubbing ran out of memory.

## Shape

- Created by `app/main.js::createPhotosWindow`; reused by `app/main.js::showInPhotos`
- Gets its sorted list from `app/main.js::photos:getSortedList`
- Display copies `app/main.js::resolveDisplayPath`

## Connected to

- **owns:** the viewer, quick edits (saved as copies, never over the original)
- **joins:** [thumbnail-cache](../on-disk/thumbnail-cache.md) (display copies), [wallpaper-window](wallpaper-window.md)
- **looks-like-but-is-not:** [explorer-window](explorer-window.md)

## If you change this

- **Hits:** `fs:getDisplayImage`, `photos:getSortedList`; the display-copy size (`DISPLAY_MAX`) changes every cached copy's name.
- **Does not hit:** Explorer's tiles (they use thumbnails, not display copies).

## Surfaces

| Surface | Role |
|---|---|
| the user | views, edits copies |

## See

- Source: `windows/photos.html`
