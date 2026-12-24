---
type: object
cluster: on-disk
universe: live
status: verified 2026-12-23
entity: `app/main.js`
description: ~/.local/share/fluent-explorer/wallpapers: every wallpaper, history, the saved list, the editor window size.
---

# Wallpaper store

All wallpaper data, in `~/.local/share/fluent-explorer/wallpapers` (`WALL_DIR` `app/main.js:1118`).

## Why this shape

Every wallpaper set is kept as a file of its own (`wall-<ms>.jpg`, a new name each time: the desktop caches by name), so any can be set again or stepped back to.

## Shape

- `wall-<ms>.jpg` the wallpapers; `preview-<ms>.jpg` the one being edited (deleted on Set/Cancel)
- `history.json` `app/main.js:1182`: `[{file, paths, pool, focus, t}]`, read and written one at a time by `wallHistory` `app/main.js:1184`
- `saved.json` `app/main.js:1326`: `{paths}` newest first, up to 2000, by `wallSaved` `app/main.js:1328`; sorting by `wall:savedMove` `app/main.js:1360`
- `editor-window.json` `app/main.js:1378`: the wallpaper window's bounds
- All files 0600

## Connected to

- **owned-by:** [wallpaper-editor-state](../main-process/wallpaper-editor-state.md)
- **joins:** [set-a-wallpaper](../../processes/set-a-wallpaper.md)
- **looks-like-but-is-not:** the desktop's own wallpaper setting (gsettings; only pointed at a file here)

## If you change this

- **Hits:** Recent wallpapers, Older/Newer (`wall:step` `app/main.js:1244`, by the number in `wall-<ms>`), the saved list.
- **Does not hit:** the thumbnail cache.

## Surfaces

| Surface | Role |
|---|---|
| main process | reads, writes |
| the desktop | shows `wall-*.jpg` |

## See

- Source: `app/main.js` (WALLPAPER section)
