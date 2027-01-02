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

A virtual list: only the rows near the screen exist (`windows/explorer.html::vRender`), laid out by arithmetic (`windows/vlist.js::buildRows`, `windows/vlist.js::rowRange`) inside a spacer as tall as the folder, so drawing, the accessibility tree and every selection change cost one screenful. Code that needs a tile that may be off screen calls `windows/explorer.html::showItem` (scrolls there first); the rubber band picks by position (`windows/vlist.js::itemsInRect`). Thumbnails fill in as rows appear. Everything outside the page goes through `api.*`.

## Shape

- Start: `init()` `windows/explorer.html::init`
- Tabs and panes `windows/explorer.html::TABS + PANES`; listing a folder `windows/explorer.html::loadDirInto`
- Accessibility: every control named in plain text (`aria-label`), files are `role=option` named "<name>, <kind>" (`windows/explorer.html::kindOf`) in a `listbox` "Files in <folder>", `aria-selected` kept by `windows/explorer.html::syncSelectionCSS` (and the rubber band); `app/main.js::setAccessibilitySupportEnabled` and `ACCESSIBILITY_ENABLED` put it on AT-SPI; the launcher's `exec -a` names the app "Fluent Explorer"
- Picking without held keys: Select mode and item check boxes (`windows/explorer.html::toggleSelMode`), select commands (`windows/explorer.html::selectBy`, toolbar ▾ and right-click), Ctrl+arrows / Ctrl+Space (`windows/explorer.html::toggleAtCursor`), the type filter `windows/explorer.html::typeFilter`
- New folder `windows/explorer.html::newFolder` (via `app/main.js::fs:newFolder`, first free "New folder (n)" on disk) then in-place rename `windows/explorer.html::startRename`; names are checked by `app/main.js::badName` (no `/`, `..`)
- Dialogs: `windows/dialog.js::fxDialog` (in the page, role=dialog; Electron has no `prompt()`); empty-space menu `windows/explorer.html::showBgCtx`
- Address bar with the folder arrows `windows/explorer.html::renderABar`
- Portrait / Landscape in the type filter: `windows/orient.js::fxOrientOk` (a square is landscape, an unmeasured picture stays), sizes measured as the folder shows by `windows/explorer.html::measureOrient` through `app/main.js::fs:dims` (header reads in `workers/wall-worker.js::dimsMany`, orientation tag applied, cached by path, size and time)
- Portrait / Landscape toolbar buttons `windows/explorer.html::toggleOrient` (both they and the Show list go through `windows/explorer.html::setTypeFilter`)
- Merge pictures into one `windows/explorer.html::mergeSel` → `windows/merge-ui.js::fxMerge` (preview and size line from `windows/join-layout.js::joinLayout`) → `app/main.js::fs:merge` (new "<name> merged.jpg", never an overwrite) → `workers/wall-worker.js::join`
- Thumbnails `windows/explorer.html::THUMBNAIL PIPELINE`; drag and drop `windows/explorer.html::DRAG & DROP`; right-click menu `windows/explorer.html::CONTEXT MENU`; "Edit in ..." on a video `app/video-editors.js::videoEditors`; playing several videos `windows/explorer.html::playVideos` (`app/play-videos.js::playVideos`); keys `windows/explorer.html::═══ KEYBOARD`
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
