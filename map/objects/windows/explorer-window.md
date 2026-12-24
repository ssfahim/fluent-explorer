---
type: object
cluster: windows
universe: live
status: verified 2026-12-23
entity: `windows/explorer.html`
description: The file manager: tabs, split view, thumbnails, drag and drop, the wallpaper toolbar button.
---

# Explorer window

The file manager window (page title "WinExplorer"). One per app; a second launch reuses it.

## Why this shape

Builds a folder's tiles once, then fills thumbnails into them as they scroll into view, so a folder of thousands stays fast. Everything outside the page goes through `api.*`.

## Shape

- Start: `init()` `windows/explorer.html::init`
- Tabs and panes `windows/explorer.html::TABS + PANES`; listing a folder `windows/explorer.html::loadDirInto`
- Address bar with the folder arrows `windows/explorer.html::renderABar`
- Thumbnails `windows/explorer.html::THUMBNAIL PIPELINE`; drag and drop `windows/explorer.html::DRAG & DROP`; right-click menu `windows/explorer.html::CONTEXT MENU`; keys `windows/explorer.html::═══ KEYBOARD`
- Created by `app/main.js::createExplorerWindow`

## Connected to

- **owns:** tabs, selection, the session it saves (see [settings-and-memory](../on-disk/settings-and-memory.md))
- **owned-by:** [launch](../../processes/launch-and-single-instance.md)
- **joins:** [ipc-bridge](../main-process/ipc-bridge.md), [thumbnail-helper](../main-process/thumbnail-helper.md), [wallpaper-window](wallpaper-window.md) (adds pictures to it)
- **looks-like-but-is-not:** [photos-window](photos-window.md) (its own page, not a mode of this one)

## If you change this

- **Hits:** its handlers in `app/main.js` (`fs:*`, `cfg:*`, `session:*`, `memory:*`, `net:*`); the session file's shape (an old session must still load).
- **Does not hit:** the Photos page (separate script); the workers.

## Surfaces

| Surface | Role |
|---|---|
| the user | reads, moves, deletes files |
| `session:saveSync` | writes open tabs on close |

## See

- Source: `windows/explorer.html`
