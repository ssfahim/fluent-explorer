---
type: object
cluster: on-disk
universe: live
status: verified 2026-12-23
entity: `app/main.js`
description: ~/.config/winex-*.json and fluent-explorer-memory.json: settings, session, favourites, networks.
---

# Settings and memory

The app's settings: `~/.config/winex-<name>.json` (`app/main.js::cfgFile`) and `~/.config/fluent-explorer-memory.json` (`app/main.js::MEMORY_FILE`).

## Why this shape

Plain JSON next to other apps' config. Older names are still read and copied to the new name (`app/main.js::LEGACY_CONFIG_NAMES`), so no version loses them.

## Shape

- `winex-settings`, `winex-sortprefs`, `winex-bookmarks`, `winex-networks`, `winex-session` (open tabs and history: `app/main.js::session:save`, synchronous on close `app/main.js::session:saveSync`)
- `fluent-explorer-assistant.json`: the optional assistant button's name and program (`app/assistant.js::load`). Written by the user only; pages cannot write it (`app/main.js::cfgFile` takes plain names)
- `fluent-explorer-memory.json`: favourites, bookmarks, pinned and recent folders; "version-agnostic" `app/main.js::This file is version-agnostic`

## Connected to

- **joins:** [explorer-window](../windows/explorer-window.md), [network-shares](../main-process/network-shares.md)
- **looks-like-but-is-not:** [user-data-folder](user-data-folder.md) (the browser's own storage)

## If you change this

- **Hits:** every start: a shape change must still read old files.
- **Does not hit:** the wallpaper store.

## Surfaces

| Surface | Role |
|---|---|
| main process | reads, writes |
| `uninstall.sh` | deletes them |

## See

- Source: `app/main.js` (search `cfgFile`, `MEMORY_FILE`)
