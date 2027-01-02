# Fluent Explorer

**A Windows 11–styled File Manager & Photo Viewer built for Linux Mint (and other Linux distros)**

> Fast thumbnails. Tabbed browsing. Built-in image viewer. Dark mode. Network shares. All in one app.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Platform](https://img.shields.io/badge/platform-Linux-green.svg)
![Built With](https://img.shields.io/badge/built%20with-Electron%2028-purple.svg)

---

## What is this?

Fluent Explorer brings the look and feel of Windows 11 File Explorer to Linux. It's a full file manager with an integrated photo viewer, designed for people who switched from Windows and miss that UI — or anyone who wants a fast, modern file browser with image previews.

It consists of two apps that share a single Electron process:

- **Fluent Explorer** — tabbed file manager with thumbnails, sorting, bookmarks, and network support
- **Fluent Photos** — image viewer with gallery mode, filmstrip navigation, and zoom controls

Both apps appear as separate windows in your taskbar. Closing Photos does not close Explorer.

---

## What's new in v1.9.4 — the real scrub-crash root cause + crash logging + Fit/Fill

**Root cause (evidence-based):** Chromium keeps *every* decoded image in its internal WebKit/Skia
cache even after the `<img>` src changes, and only evicts under late/unreliable OS memory pressure.
So decoded images piled up until the Linux **OOM-killer SIGKILLed the whole app** — which is
uncatchable, hence *no crash log*. (Proven by the crash count scaling with image size: 128 → 161 →
300, and by a documented Electron case where only `webFrame.clearCache()` freed the pile.)

- **Memory stays bounded now.** The viewer calls `webFrame.clearCache()` every ~24 images (and on
  idle) — the documented lever that actually frees Chromium's retained decodes. The two on-screen
  images survive; the off-screen pile is purged. You can now page through tens of thousands of
  images without the climb.
- **Crashes are no longer silent.** Added `crashReporter` (local minidumps), render/GPU
  process-gone logging, a per-process **memory sampler** that logs the climb every 5s to
  `~/.cache/winex-debug.log`, and a startup scan of the kernel log that records if your *previous*
  session was OOM-killed (to `~/.cache/winex-crash.log`).
- **Removed `--ignore-gpu-blocklist`** — it was force-enabling GPU accel on Mint's integrated GPU and
  turning accumulated textures into GPU-process crashes.
- **Fit / Fill button** added beside Fullscreen: **Fit** shows the whole image; **Fill** covers the
  entire screen (cropping). The bottom Fit/Fill buttons now do the same.

## What's new in v1.9.3

- **Viewer no longer decodes full-resolution images** — it now shows a screen-sized (≤2048px) cached
  copy, ~4× less memory per photo. This is the real fix for the scrub-crash: even decoding hundreds
  of images stays within RAM. (Original is untouched on disk; GIFs play as-is.)
- **Fullscreen now also hides the bottom Fit/Fill/100% bar** (and the top bar/filmstrip) — only the
  image shows; move the mouse to bring the controls back.
- **Crash logging added.** A renderer/GPU crash is now recorded to `~/.cache/winex-crash.log` with
  the reason (e.g. `oom`) and memory usage — so if it ever dies again there's a trail. *(The
  thumbnail debug log at `~/.cache/winex-debug.log` was never removed; it just doesn't capture
  hard OS-level crashes.)*

## What's new in v1.9.2

- **Fixed the crash when holding the arrow key to scrub through images.** Every keystroke used to
  kick off a full-resolution image decode (plus pre-decoding neighbours), so holding the arrow piled
  up ~128 concurrent decodes and exhausted memory/GPU until the whole app force-quit. Navigation is
  now **serialized** — only one decode is ever in flight and the images you skip past aren't decoded
  at all — so you can hold the arrow through thousands of images safely.

## What's new in v1.9.0 / v1.9.1

- **True fullscreen in the image viewer.** **Double-click the image**, the **⛶ button**, or **F11**
  now makes the *window* fullscreen like a browser's F11 — the titlebar and the top/bottom panels
  disappear and only the image fills the screen. **Esc** (or double-click / button / F11 again)
  exits and brings everything back. It stays in sync however you trigger it (double-click, button,
  F11, or the window manager), and the Explorer window supports F11 too.
- **Delete in the viewer.** Press **Delete** to send the current photo to Trash (recoverable) and
  automatically move to the next one — like Windows Photos.

## What's new in v1.8.0 — Explorer modernization

> ⚠️ Re-run `./install.sh` after pulling.

Brings Windows-Explorer-grade keyboard & editing behaviour to the file manager:
- **Arrow-key navigation** — ←/→/↑/↓ move a selection cursor through the grid/list (↑/↓ jump by a
  full row in grid view), **Shift+arrows** extend the selection, **Home/End** jump to first/last,
  **Enter** opens the focused item.
- **Editable address bar** — **Ctrl+L** or **Alt+D** (or click the empty part of the breadcrumb)
  turns the path into a text box; type or paste a path and press **Enter** to go, **Esc** to cancel.
- **Inline rename** — **F2** (or context-menu Rename) now edits the name in place with the stem
  pre-selected; **Enter** commits, **Esc** cancels (no more popup dialog).
- **More shortcuts** — **Ctrl+F** focuses search, **Ctrl+Shift+N** makes a new folder. Type-ahead
  (type letters to jump to a file) from v1.7 still applies.

## What's new in v1.7.0

> ⚠️ Re-run `./install.sh` after pulling (the app runs from `~/.local/share/win-explorer/`).

- **Thumbnails now work even when `sharp` can't decode JPEG.** Your debug log showed
  `sharp`/libvips throwing *"Input file contains unsupported image format"* on ordinary `.jpg`
  files — and there was no fallback. Thumbnail generation now falls back to Electron's
  `nativeImage` (Chromium's codecs, always available) whenever sharp fails or is unhealthy, so
  thumbnails generate regardless. *(Optional: to get the faster sharp path back, repair it — see
  "Faster thumbnails" below.)*
- **Immersive image viewer, like Windows Photos.** Double-click the image (or the ⛶ button) hides
  **all** chrome and shows only the photo on black; the toolbar/filmstrip also auto-hide after a
  couple of idle seconds and reappear on mouse move. Navigate with the on-screen ‹ › chevrons or the
  **←/→** keys; **Esc** exits to the gallery. Plus: a blurred instant backdrop + neighbour
  preloading/decoding so paging feels instant, **F** toggles the filmstrip, mouse-wheel / `+` `-`
  zoom, `Ctrl+0` fit, `F11` fullscreen.
- **Quick edits in Fluent Photos.** Press **E** on a picture: crop, filled boxes and ovals in any
  colour, undo/redo, then **Save copy** writes `<name>-edited.<ext>` next to the original (which is
  never touched). Full resolution. **R** turns the picture (in edit mode too); **Ctrl+S** in the
  viewer saves a turned picture as a copy straight away.
- **Set as wallpaper.** Right-click a picture (or 🖥 / **W** in Photos). It asks first: use it
  alone (a wide one fills the screen; a square or portrait one sits in the middle, on black), put
  it with other pictures (picked by clicking them in any Fluent window), or, while a wallpaper is
  being edited, add it to that one. Up to 10 pictures can
  share one wallpaper: keep clicking, or select several in Explorer and right-click → "Set N
  pictures as wallpaper". By default (Layout: Auto) they are laid out in 1–3 rows, each picture's
  width following its shape, so as little as possible is cut off; Layout → Side by side puts them
  all in one row at the same width (wide pictures are cropped or squeezed to fit), Top to bottom
  one per row. The finished wallpaper is shown first: Set it, Shuffle the order, or Cancel.
  Drag a picture in the preview to choose which part of it shows in its space; scroll on it (or
  hover and use + −) to zoom in, or out until the whole picture shows on black. Click a picture
  for its tools under the preview: turn it a quarter left or right, mirror it, Straighten it (up to 45°, cut so no
  black corners show) and Squeeze it (stretched toward its space's shape so less is cut off).
  The pictures are also listed small under the preview: drag one along the row to change the
  order, or × to set it aside. Up to 24 pictures can be chosen at once: 10 go on the wallpaper,
  the rest wait under "Set aside" (click one to put it on, × to drop it). ＋ adds pictures from
  anywhere, starting in the folder most of them came from.
- **The wallpaper editor has its own window.** It opens maximized the first time, then where
  you left it; closing it (or Cancel, or Ctrl+W) drops the edit. ＋ or Add more turns on *adding*:
  click pictures in Explorer or Photos to add them, or drag them onto the wallpaper window (from
  Explorer, a whole selection at once, or Nemo or the desktop), or right-click → "Add to the
  wallpaper being edited". Browse… opens the system file dialog for a folder no Fluent window
  shows. Esc or Done adding stops. **Ctrl+click** any picture in the window to see the picture
  itself full size (click it for actual size, ← → for the others, Esc to close).
- **Saved for later.** One list of pictures shared by every wallpaper (up to 2000), kept in
  `~/.local/share/fluent-explorer/wallpapers/saved.json`. Anything taken off a wallpaper (× or
  drag it down), anything past the first 10 you pick, and anything you right-click → "Save for a
  wallpaper later" in Explorer goes in, and stays until you remove it with ×. The editor lists
  them in a grid under the wallpaper (Size sets how big): click one, or drag it up to the place
  you want, to put it on; drag one among the others to sort the list, and it stays sorted.
  The pictures on the wallpaper are in the saved list too, in their place, tagged "On wallpaper ·
  N": take one off the wallpaper and it stays right there, so the order never breaks.
  **The Stage** gathers pictures from anywhere in the saved list (⊕ on a picture, or drag it onto
  the Stage), then puts them all at one place, side by side in the order gathered: drag
  **⠿ Move all** into the list, or **Put first** / **Put last**.
  **Full-page sorting** (bottom left) makes the whole window scroll like a document, every saved
  picture at full height, for sorting a long list; dragging near the top or bottom scrolls by
  itself. **Done sorting** goes back.
- **Scripts, voice control and agents** can drive the window: `fluent-explorer --cmd state` prints
  the open folder, its items and the selection as JSON; also `--cmd open <folder>`, `select <names>`,
  `select-type pictures|videos|documents`, `select-all`, `select-none`, `new-folder`,
  `rename <old> <new>`, `copy`, `cut`, `paste`. Through a socket only you can open, never a network
  port. **F1** lists every keyboard shortcut.
- **Readable without an emoji font.** Toolbar, sidebar and file icons are drawn as SVG (file
  types also labelled: PDF, ZIP, XLS…), so a fresh system or a screenshot-reading agent sees real
  icons, not empty boxes; menus then show their words only.
- **Big folders stay fast.** Only the rows on screen are built (a virtual list): in a folder of
  10,000 files, select all takes ~30 ms and a click ~15 ms (it was ~350 ms and ~85 ms).
- **For screen readers, voice control and AI agents.** Every button, drop-down, tab and place has
  a plain-text name, and every file is a list item named "<name>, <kind>" with a selected state, on
  the desktop's accessibility bus (AT-SPI) as "Fluent Explorer". Pick several items without holding
  a key: **☑ Select** mode (a click picks or unpicks), the check box on each item, **▾** (select
  all / none / invert / all pictures, videos or documents), Ctrl+arrows then Ctrl+Space, or the
  type filter next to search (then Ctrl+A). Questions and errors are dialogs in the window.
- **Folder arrows in the address bar.** Each › after a folder lists the folders inside it, like
  Windows: click one to jump there.
- **Ctrl+W** closes the Photos window.
- **Your wallpaper now.** 🖥️ Wallpapers shows the wallpaper on the desktop at the top: ✎ Edit it
  (its pictures, order, crop, zoom, and the ones set aside), or ＋ New wallpaper… from pictures
  anywhere.
- **Recent wallpapers.** 🖥️ Wallpapers in the Explorer toolbar (🗂 in Photos) lists every wallpaper
  you have set, newest use first. Click one to set it again; ✎ reopens it as a preview to drag or
  shuffle its pictures; 🗑 moves it to the Trash. ◀ Older / Newer ▶ (or ← →) at the top step
  through them in the order they were made, whatever was set since. They live in `~/.local/share/fluent-explorer/wallpapers`.
- **Go to source.** Right-click a picture (or 🔗 in Photos) to open the page it was saved from,
  when the tool that saved it wrote a line to `~/.local/share/image-sources/sources.jsonl`
  (`{"sha256": "<hex of the file>", "url": "https://..."}`, one per line, later lines win).
  Matched by content, so renaming or moving the picture keeps the link.
- **Explorer type-ahead.** Start typing a filename to jump to it (Windows Explorer behaviour).
- **Home-PC GPU acceleration.** Image rasterization is offloaded to the GPU (enabled even on
  Chromium-blocklisted Linux GPUs) for smoother rendering and lower CPU. If a flaky driver causes
  artifacts/black screen, launch with `FLUENT_NO_GPU=1` to disable it.

### Faster thumbnails (optional sharp repair)
The nativeImage fallback always works, but sharp is faster. To check/repair sharp on your PC:
```bash
node -e "console.log(require('sharp').format.jpeg.input.file)"   # false = sharp can't decode JPEG
cd ~/.local/share/win-explorer
rm -rf node_modules/sharp node_modules/@img
npm install --include=optional --cpu=x64 --os=linux --libc=glibc sharp
# if that still fails, build against system libvips:
sudo apt install libvips-dev && SHARP_FORCE_GLOBAL_LIBVIPS=1 npm install --build-from-source sharp
```

## What's new in v1.6.2

> ⚠️ **You must re-run `./install.sh` after pulling.** The app runs from a copy in
> `~/.local/share/win-explorer/`; `git pull` alone does not update the running app.

- **Actually fixed thumbnails not loading in large image/video folders.** The real cause (v1.6.1
  guessed wrong) was that scrolling fired overlapping thumbnail "flushes", and each chunk called
  `newBatchId()` which bumped a global counter that made the in-flight batches **abort each other**
  in the main process — badly amplified by slow ffmpeg video chunks. Flushes are now serialized per
  pane and the self-cancelling batch-id was removed. Verified: a 1500-item video folder now loads
  thumbnails (was ~0) with no batch aborts.
- **Actually fixed Ctrl/Cmd+R.** The earlier `before-input-event` guard wasn't enough; the default
  application menu's reload accelerator still fired. The default menu is now removed
  (`Menu.setApplicationMenu(null)`), so Ctrl+R refreshes the folder in place instead of reloading
  the app to Home.

## What's new in v1.6.1

- **Fixed thumbnails not loading in large image/video folders** — `loading="lazy"` (added in v1.5)
  combined with the `localthumb://` protocol and `content-visibility` virtualization made the browser
  never fetch the thumbnails. We already lazy-load via IntersectionObserver, so the redundant
  attribute was removed; thumbnails now appear again.
- **Fixed Ctrl/Cmd+R jumping to Home** — it used to trigger a full renderer reload that restored a
  stale session. It now refreshes the current folder(s) in place (like F5), and the session is kept
  current so any reload restores where you were.

## What's new in v1.6

- **Split view (dual pane)** — a **⊟⊟ Split** button in the toolbar shows two folders side by side
  with a shared tab bar. Click a tab to load it into the focused pane; **F6** or clicking switches the
  focused pane (accent border + path header show which is active). Drag-drop, copy/cut, and paste all
  work **between the two panes** for fast file moving. Each pane keeps its own sort/view mode and the
  split state is restored on relaunch.

## What's new in v1.5

- **Fixed Back/Forward history** — no longer pushes a duplicate when you re-click the current
  folder, so Back works on the first press. Scroll position is remembered per folder and per tab.
- **Faster, more reliable SMB browsing** — directory listings stat files in parallel (64-thread
  pool) instead of 4-at-a-time, a stuck file no longer freezes or hides a whole folder, and an
  optional tuned kernel `mount.cifs` (`vers=3.0,cache=loose,actimeo=30`) is offered via a `pkexec`
  prompt for much higher throughput than gvfs.
- **Real clipboard interop with Nemo/Nautilus** — copy in your desktop file manager and paste into
  Fluent (and vice-versa) using `xclip`/`wl-copy` with the `x-special/gnome-copied-files` format.
- **Reworked drag-and-drop** — drag files *between folders inside the app* to move them (hold Ctrl
  to copy) **and** drag them *out* to other apps/desktop. Dropping on the toolbar/sidebar no longer
  blanks the window.
- **Smoother large folders** — `content-visibility` virtualization skips offscreen rendering and
  thumbnails load via `IntersectionObserver` with lazy/async image decode.

See [docs/TESTING.md](docs/TESTING.md) for a verification checklist.

---

## Features

### File Manager
- Windows 11 visual design (title bar, toolbar, sidebar, breadcrumb address bar)
- **Multiple tabs** in the same window (Ctrl+T / Ctrl+W)
- **Dark and Light themes** (persisted across sessions)
- **Thumbnail previews** for images and videos (ffmpeg)
- **4 icon sizes**: Small, Medium, Large, Extra Large
- **Grid / List / Tile** view modes
- **Advanced sorting**: Name (natural sort), Date Modified, Date Created, Size, Type, Extension
- **Ascending / Descending** toggle with per-folder persistence
- **Group by**: None, Type, Date
- **Smart defaults**: Pictures → newest first, Downloads → newest first
- **Rubber-band selection** (click and drag to select multiple files)
- **Shift+Home / Shift+End** to select to top/bottom
- Right-click context menu: Select all above / Select all below
- **Favourites and Bookmarks** in sidebar (add/remove any folder)
- **Network locations**: Add SMB/CIFS home server shares, scan LAN with avahi
- **Open terminal** in current folder (toolbar button or right-click)
- **Play several videos together**: select them and press Enter (or right-click → "Play N videos"), or right-click a folder → "Play videos in this folder". They open in one window of your default player
- **Portrait / Landscape filter**: the Show list next to search has "Portrait pictures" and "Landscape pictures" (a square counts as landscape; a phone photo stored sideways counts the way it is shown). Folders stay, Ctrl+A then picks just those pictures. A folder of 1,500 pictures is sorted in about a second and a half.
- **Portrait / Landscape buttons** in the toolbar do the same in one click; click again for everything
- **Edit a video**: right-click a video (or several selected) → "Edit in <your editor>". Every installed program whose menu entry says it edits video is listed; with none installed there is no item
- **Merge pictures into one**: select 2 or more pictures → Merge (toolbar or right-click). Side by side or top to bottom, all matched to the smallest (nothing gets blurry) or the largest, reorder or leave one out in the preview, then save. A new "<name> merged.jpg" goes next to the first picture; nothing is cropped and the originals are not changed
- Cut / Copy / Paste with **global clipboard** (works across tabs and windows)
- **Shift+Delete** for permanent deletion (bypasses trash, with confirmation dialog)
- Drag and drop files into folders to copy
- Native OS-level drag (works between Explorer and Photos windows)
- **Session restore**: reopens all tabs where you left off
- **Clear session** button (🧹) for a fresh start

### Photo Viewer
- Opens directly on the clicked image (no folder re-scan)
- **Follows the exact sort order** from the file manager
- Left/Right arrow keys for instant navigation (5 images preloaded in each direction)
- Dual-image element swap (no DOM rebuild on navigate)
- Filmstrip thumbnail bar at the bottom
- Zoom controls: Fit / Fill / + / − / mouse
- Info panel with file details
- Gallery mode with date-grouped thumbnails
- **Scan Subfolders** button for deep gallery
- Native drag from viewer to any folder or desktop
- Standalone launch from App Menu

### Performance
- **SHA-256 thumbnail cache** on disk (~/.cache/winex-thumbs/) — no hash collisions
- **Three-tier cache**: renderer memory → main process memory → disk
- **Viewport-priority loading**: visible thumbnails load first, off-screen loads later
- **Concurrency limiter**: max 3 simultaneous thumbnail generations (prevents freezing)
- **Request-ID system**: prevents stale async responses from overwriting correct thumbnails
- **Non-destructive selection**: clicking/selecting files toggles CSS classes only (no re-render, no thumbnail reload)
- Vanilla JS — zero framework overhead
- Video thumbnails via ffmpeg with 6-second timeout

---

## Screenshots

*Coming soon — PRs welcome!*

---

## System Requirements

| Component | Minimum |
|-----------|---------|
| OS | Linux Mint 21+, Ubuntu 22.04+, or any Debian-based distro |
| Node.js | 18+ (installer will set up v20 if missing) |
| RAM | 4 GB (8+ recommended for large image folders) |
| GPU | Any (nativeImage uses GPU acceleration when available) |
| Optional | ffmpeg (for video thumbnails), smbclient (for network shares) |

**Tested on**: Linux Mint 22.2 Cinnamon, AMD Ryzen 5 2600, GTX 1070 Ti, 16 GB RAM

---

## Installation

### Quick Install

```bash
# Download
wget https://github.com/ssfahim/fluent-explorer/releases/download/v1.0.0/fluent-explorer-v1.0.0.tar.gz

# Extract and install
tar xzf fluent-explorer-v1.0.0.tar.gz
cd winex9
chmod +x install.sh
./install.sh
```

### From Source

```bash
git clone https://github.com/ssfahim/fluent-explorer.git
cd fluent-explorer
chmod +x install.sh
./install.sh
```

The installer will:
1. Install Node.js 20 (if not present)
2. Install ffmpeg and smbclient (if not present)
3. Install Electron 28
4. Create desktop launchers for both apps
5. Set up the thumbnail cache directory

### Launch

- Search **"Fluent Explorer"** in your App Menu
- Search **"Fluent Photos"** in your App Menu
- Or from terminal:
  ```bash
  ~/.local/share/win-explorer/launch-explorer.sh
  ~/.local/share/win-explorer/launch-photos.sh
  ```

### Set as Default Apps

```bash
# Default file manager
xdg-mime default win-explorer.desktop inode/directory

# Default image viewer
xdg-mime default win-photos.desktop image/jpeg
xdg-mime default win-photos.desktop image/png
xdg-mime default win-photos.desktop image/gif
xdg-mime default win-photos.desktop image/webp
```

---

## Keyboard Shortcuts

### File Manager

| Shortcut | Action |
|----------|--------|
| `Ctrl+T` | New tab |
| `Ctrl+W` | Close tab |
| `Ctrl+A` | Select all |
| `Ctrl+C` | Copy |
| `Ctrl+X` | Cut |
| `Ctrl+V` | Paste |
| `Delete` | Move to trash |
| `Shift+Delete` | Permanent delete |
| `F2` | Rename |
| `F5` | Refresh |
| `F12` | Debug log viewer |
| `Backspace` / `Alt+←` | Go back |
| `Alt+→` | Go forward |
| `Alt+↑` | Go up one level |
| `Shift+Home` | Select all above |
| `Shift+End` | Select all below |

### Photo Viewer

| Shortcut | Action |
|----------|--------|
| `←` / `→` | Previous / Next image |
| `Escape` | Close viewer / Return to gallery |
| `+` / `-` | Zoom in / out |
| `0` | Reset zoom to fit |
| `I` | Toggle info panel |

---

## Architecture

```
fluent-explorer/
├── AGENTS.md            # entry file for AI agents: where everything is, what to read first
├── main.js              # entry point the launchers run; loads app/main.js
├── app/                 # main process (main.js) and the IPC bridge (preload.js)
├── windows/             # Explorer, Photos and wallpaper pages, plus wallpaper-ui.js
├── workers/             # thumbnail and wallpaper picture work, layout maths
├── tests/               # unit tests: node --test tests/
├── assets/              # icons
├── map/                 # system map: a card per part, what a change hits
├── docs/                # TESTING.md checklist, design notes
├── _tools/              # check-scripts.js, links.py, index.py
├── install.sh, uninstall.sh, package.json
└── README.md
```

Every folder has a `CONTEXT.md` saying what it holds. The layout follows ICM (Interpretable
Context Methodology, the `icm-architect` skill): an agent starts at `AGENTS.md`, then reads only
the folder or card the task needs.

### Key Design Decisions

- **Single Electron process, multiple windows**: Explorer and Photos share one Node.js process. This enables shared clipboard, native drag-and-drop between windows, and shared thumbnail cache — while appearing as separate apps in the taskbar.

- **SHA-256 thumbnail hashing**: Earlier versions used truncated base64 encoding of the file path as cache keys, which caused hash collisions for files with similar paths (e.g., `2025-01-23_02-50-29.jpg` and `2025-01-23_02-50-57.jpg`). SHA-256 eliminates this entirely.

- **Request-ID system for thumbnails**: Each `<img>` element gets a unique request ID when a thumbnail is requested. When the async response arrives, it verifies the request ID still matches before setting `src`. This prevents stale responses from overwriting correct thumbnails during scrolling.

- **Non-destructive selection**: Clicking files toggles CSS classes on existing DOM elements instead of rebuilding innerHTML. This preserves loaded thumbnails across selection changes.

- **Sorted image list passed via IPC**: When opening an image in Photos from Explorer, the exact sorted file list is passed through the main process. Photos uses this list directly — no re-scanning, no re-sorting, guaranteed order match.

---

## Configuration Files

| File | Purpose |
|------|---------|
| `~/.config/winex-settings.json` | Theme, icon size |
| `~/.config/winex-bookmarks.json` | Favourites and bookmarks |
| `~/.config/winex-sortprefs.json` | Per-folder sort preferences |
| `~/.config/winex-networks.json` | Network share locations |
| `~/.config/winex-session.json` | Last session (open tabs) |
| `~/.cache/winex-thumbs/` | Thumbnail cache (SHA-256 keyed) |
| `~/.cache/winex-debug.log` | Debug log (thumbnail events) |

---

## Debugging

Press **F12** in the file manager to open the thumbnail debug log viewer. It shows:
- Cache hits and misses
- Thumbnail generation events
- Stale request skips (race condition prevention)
- Request IDs and paths

The main process also writes to `~/.cache/winex-debug.log`.

To clear the thumbnail cache and start fresh:
```bash
rm -rf ~/.cache/winex-thumbs
```

Or use the **🧹 Clear** button in the toolbar, then press F12 → "Clear Thumb Cache".

---

## Uninstall

```bash
bash ~/.local/share/win-explorer/uninstall.sh
```

This removes:
- Application files
- Desktop launchers
- Thumbnail cache
- Configuration files

---

## Contributing

Contributions are welcome! Here are some ideas:

- [ ] EXIF-based sorting (date taken, resolution, orientation)
- [ ] Drag-and-drop tab reordering
- [ ] Split pane view (dual panel)
- [ ] Built-in image editing (crop, rotate, resize)
- [ ] Batch rename tool
- [ ] Archive extraction (zip, tar, 7z)
- [ ] Custom themes / accent colors
- [ ] Wayland support
- [ ] NFS network share support
- [ ] Trash management view
- [ ] File size treemap visualization
- [ ] Integration with cloud storage (Google Drive, Dropbox)

### Development Setup

```bash
git clone https://github.com/ssfahim/fluent-explorer.git
cd fluent-explorer
npm install
npm start          # Launch Explorer
npm run photos     # Launch Photos standalone
```

---

## License

MIT License — free to use, modify, and distribute.

---

## Credits

Built with [Electron](https://www.electronjs.org/) for Linux Mint.

Inspired by Windows 11 File Explorer and Windows Photos.

---

*If you find this useful, give it a ⭐ on GitHub!*
