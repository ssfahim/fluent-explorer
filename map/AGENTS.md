# Fluent Explorer map - catalog

The system map: what the parts are, how they move, what a change hits. The code is the source of
truth; every card cites it as `path::name` (grep the name; `_tools/cites.py` checks they all exist).
Open one card, not the folder.

## Where things live

| Folder | What it holds |
|---|---|
| [objects/windows/](objects/windows/_index.md) | the three windows |
| [objects/main-process/](objects/main-process/_index.md) | parts of `app/main.js` and the bridge |
| [objects/on-disk/](objects/on-disk/_index.md) | everything the app keeps under the user's home |
| [processes/](processes/_index.md) | the movements: launch, thumbnail, wallpaper, install |
| [effects/CONTEXT.md](effects/CONTEXT.md) | "I am changing X": which cards to open |
| [CONTEXT.md](CONTEXT.md) | how to walk the map; what live / leftover / ghost mean |
| [_meta/schema.md](_meta/schema.md) | the card types; [_templates/](_templates/object.md) to start one |

## Names that collide

| You will see | It means |
|---|---|
| Fluent Explorer, WinExplorer (page title), `win-explorer` (install folder, menu files), `fluent-explorer` (package, command, data folder) | one app |
| "Electron" (settings folder) | the app's own browser storage: the launchers run `electron main.js`, so it was always named that; now pinned |
| wallpaper editor, wallpaper window, `wallPending` | one wallpaper being edited, shown in `windows/wallpaper.html` |
| Saved for later, `saved.json`, `pool` | the shared list of pictures to build wallpapers from; `pool` is the editor's copy |
| display copy, `d_*.jpg` | a picture shrunk to 2048 px for viewing, in the thumbnail cache |
