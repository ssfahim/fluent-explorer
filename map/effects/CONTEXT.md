# Change-impact index

"I am changing X": open these first. First order only; the card says what moves.

| If you are changing | Open |
|---|---|
| `--cmd` and what scripts / agents can ask | [command-socket](../objects/main-process/command-socket.md) |
| how the app starts, its arguments, `main.js`, the launchers | [launch-and-single-instance](../processes/launch-and-single-instance.md), [user-data-folder](../objects/on-disk/user-data-folder.md) |
| a call between a page and the main process | [ipc-bridge](../objects/main-process/ipc-bridge.md), then the window card |
| Explorer: listing, scrolling, tabs, drag and drop, right-click (never assume every tile exists: use `showItem`) | [explorer-window](../objects/windows/explorer-window.md), [settings-and-memory](../objects/on-disk/settings-and-memory.md) (session shape) |
| the photo viewer or its quick edits | [photos-window](../objects/windows/photos-window.md), [thumbnail-cache](../objects/on-disk/thumbnail-cache.md) (display copies) |
| thumbnails, their size, the cache | [make-a-thumbnail](../processes/make-a-thumbnail.md), [thumbnail-cache](../objects/on-disk/thumbnail-cache.md): a cache-version change deletes every thumbnail |
| anything wallpaper | [set-a-wallpaper](../processes/set-a-wallpaper.md), [wallpaper-editor-state](../objects/main-process/wallpaper-editor-state.md), [wallpaper-store](../objects/on-disk/wallpaper-store.md) |
| the saved list or its order | [wallpaper-store](../objects/on-disk/wallpaper-store.md); the rules are `workers/wall-layout.js` (`wallSavedMerge`, `wallMove`), each with a test in `tests/wall-layout.test.js` |
| settings, favourites, network locations | [settings-and-memory](../objects/on-disk/settings-and-memory.md), [network-shares](../objects/main-process/network-shares.md) |
| install, uninstall, a release | [install-and-deploy](../processes/install-and-deploy.md) |

## Pointing in from outside

Nothing in this tree shows these; they break silently if a path moves:
- the menu launchers and `~/.local/bin/fluent-explorer`, written by `install.sh`;
- any script that runs `electron main.js` inside `~/.local/share/win-explorer` (keep `main.js` there);
- the data paths in [on-disk](../objects/on-disk/_index.md): already-installed versions read them.
