# Testing Checklist (run on the Linux PC)

> ⚠️ **DEPLOY FIRST:** the app runs from `~/.local/share/win-explorer/`, not the git repo.
> After `git pull`, run **`./install.sh`** (or launch from the repo with `npm start`) or you'll
> still be running the old code.
> **Confirm the deploy:** `head -1 ~/.cache/winex-debug.log` should show `"version":"1.10.0"`.
> (The `winex-debug.log` in ~/Downloads is an old copy — always read the one in `~/.cache/`.)

Before any manual round: `node _tools/check-scripts.js` (a syntax error in a page's inline script blanks that window).

## v1.37.0 — Wallpaper: Layout, turn, straighten, mirror, squeeze

- [ ] Editor with 5 pictures (portrait and landscape mixed): Layout → Side by side puts all 5 in one row, all the same width (a landscape one is cropped to a portrait slot); Top to bottom gives one per row; Auto goes back to the rows that cut off least. Drags and zooms stay.
- [ ] Pictures not dragged or zoomed fill their space (no black bars), also in the narrow Side by side slots.
- [ ] Click a picture (white outline): "Picture N" tools. Turn left / Turn right turn it a quarter, Mirror flips it (lit while on). Straighten tilts it live while dragging and remakes it on release, with no black corners; double-click the slider for none. Squeeze 0–100 % stretches it toward its slot so less is cut off. Reset undoes all four.
- [ ] One portrait picture alone: Turn right makes it wide and it fills the screen.
- [ ] Set it, then Recent → edit it: the layout and every turn, tilt, mirror and squeeze come back.

## v1.36.0 — Portrait / Landscape buttons, Merge pictures into one

- [ ] Toolbar: Portrait shows only taller-than-wide pictures, Landscape only wide and square ones; the pressed one is highlighted, a second click goes back to everything, and the Show list next to search follows.
- [ ] Select 2+ pictures → Merge (toolbar) or right-click → "Merge N pictures into one…": the pictures show in folder order. Side by side / Top to bottom and Match the smallest / largest change the preview and the "Result: W × H" line; ← → (↑ ↓) reorder, × leaves one out (never below two).
- [ ] Save: "<first> merged.jpg" appears next to the first picture, selected, with the size the line said; the originals are unchanged. Saving the same again gives "<first> merged (2).jpg", never an overwrite. Cancel or Esc saves nothing. Merge with fewer than two pictures selected says to select two or more.

## v1.35.0 — Portrait / Landscape filter

- [ ] In a folder of mixed pictures, Show → Portrait pictures: only taller-than-wide ones (and folders); Landscape pictures: wide and square ones. A phone photo stored sideways counts the way it is shown. Ctrl+A picks exactly the pictures shown. Changing folder resets Show to All.

## v1.34.0 — Play several videos together

- [ ] Select 2+ videos: right-click one → "▶️ Play N videos", or Enter: ONE player window with all of them in its playlist, in list order.
- [ ] With a video editor installed (a menu entry with the AudioVideoEditing category and video types): right-click a video → "🎬 Edit in <name>"; with 2+ videos selected "Edit N videos in <name>", one launch with all of them. Not on pictures, folders or other files.
- [ ] Right-click a folder, or empty space in a folder with videos → "▶️ Play videos in this folder": its videos (not subfolders), 2 before 10.
- [ ] A folder without videos: "Nothing to play". A mixed selection + Enter opens only the item at the cursor, as before.

## v1.32.0 — SVG icons (readable with no emoji font)

- [ ] `FX_NO_EMOJI=1 bash _tools/harness/harness.sh start` (only DejaVu, like a fresh container): toolbar, sidebar, address bar and file icons all drawn (no empty boxes); file icons labelled TXT / PDF / ZIP / XLS / AUD / `</>`; right-click menus show words only.
- [ ] With an emoji font: the same SVG icons; menus keep their emoji.
- [ ] Every icon size and view (Icons, Details, Tiles); dark theme (icons follow the text colour).
- [ ] Narrow window: Photos / Wallpapers / Split / Cache show icons only; the toolbar does not scroll.

## v1.31.0 — Command line for scripts and agents; F1 shortcuts

- [ ] `fluent-explorer --cmd state`: JSON with the open folder, its items (name, kind) and the selection; exit 0. With Fluent closed: "not running", exit 1.
- [ ] `--cmd open <folder>` (waits until it has loaded), `select a.jpg b.jpg` (missing ones listed), `select-type pictures`, `new-folder`, `rename <old> <new>` (a `/` refused), `copy` / `paste`.
- [ ] `fluent-explorer --select-type videos` and `fluent-explorer --select a.jpg b.jpg` do the same as their `--cmd`; `fluent-explorer --select /a/path.jpg` still reveals it as before.
- [ ] The socket `$XDG_RUNTIME_DIR/fluent-explorer.sock` is mode 600; no TCP port is opened.
- [ ] F1 (or ⌨ in the toolbar): the keyboard shortcuts.

## v1.30.0 — Accessibility names; picking without held keys; virtual list

- [ ] `FX_A11Y=1 bash _tools/harness/harness.sh start`, then `harness.sh a11y`: app "Fluent Explorer", window "Fluent Explorer - <folder>", list "Files in <folder>" with items "<name>, <kind>", every button and drop-down named, no emoji in names, none unnamed. Selecting shows SELECTED. `a11y --do 'New folder'` makes a folder.
- [ ] ☑ Select: check boxes on every item; plain clicks pick scattered items. Without Select mode, a click on an item's check box adds just that one.
- [ ] ▾ menu and right-click: Select all / none / Invert / all pictures / videos / documents. Ctrl+arrows move the dotted cursor without changing the selection; Ctrl+Space picks.
- [ ] Type filter (next to search): only that kind shows; Ctrl+A picks exactly those.
- [ ] Portrait pictures / Landscape pictures: only taller-than-wide (or wide and square) pictures show, folders stay, a phone photo stored sideways counts the way it is shown; Ctrl+A picks exactly those.
- [ ] Delete, Clear history, paste/connect errors, Properties, Open with: dialogs inside the window.
- [ ] Virtual list (10,000 files): scroll to the end (names right, no gaps), End / Home / arrows keep the cursor on screen, rubber band mid-folder, Select all, reveal (`--select`) a file deep in, F2 on one far down, thumbnails as you scroll, Icons / Details / Tiles and every icon size, resize the window and split view.

## v1.29.0 — The Stage in the wallpaper window

- [ ] ⊕ on saved pictures (anywhere in the list) puts them on the Stage (marked ✓ and outlined, left where they are); dragging a picture onto the Stage does the same; × on the Stage takes one off; Clear empties it.
- [ ] Drag **⠿ Move all** onto a picture: the whole batch lands just before it, side by side in the order gathered, and stays so after a reopen. Put first / Put last do the same at the ends. The Stage empties after a move.
- [ ] The Stage keeps its pictures through Shuffle and other remakes; in Full-page sorting it stays pinned at the top while the page scrolls. Click a Stage picture: the list scrolls to it.

## v1.28.0 — New folder and Rename work; open a folder from the command line

- [ ] 📁 New, Ctrl+Shift+N, right-click on empty space → New folder: "New folder" appears (then "New folder (2)"…), selected, its name editable in place; Enter keeps the typed name, Esc keeps "New folder".
- [ ] Rename: ✏️, F2 and right-click → Rename edit the name in place. A name with `/` or `..` is refused in an in-app dialog and nothing moves.
- [ ] `fluent-explorer ~/Pictures --fresh` opens only Pictures (and leaves the saved session as it was). With Fluent running, `fluent-explorer ~/Documents` opens Documents in a new tab. A file path shows that file highlighted.
- Automated: `_tools/harness/` steps 1-9 in the PR (real clicks and keys).

## v1.27.1 — Network shares mounted in a private folder

- [ ] Open a saved SMB location: it mounts under `$XDG_RUNTIME_DIR/winex-mounts/` (folder 0700), not `/tmp`; the saved location remembers the new path. A share still mounted at an old `/tmp/winex-*` path is reused, not mounted twice.
- [ ] NFS the same (`nfs-<host>-<export>`). A symlink planted at the mount point: "refusing an unsafe mount point", nothing mounted.
- [ ] `node --test tests/mounts.test.js` passes.

## v1.27.0 — Files in folders (ICM layout), nothing moved on disk

- [ ] After `./install.sh`: Explorer, Photos (menu and `fluent-explorer --photos-reuse`), and the wallpaper window open as before; `~/.local/share/win-explorer` has `app/ windows/ workers/ assets/`, `main.js` on top, old loose files in `.before-folders/`.
- [ ] Nothing lost: thumbnails appear at once (cache kept), open tabs and favourites come back, Recent wallpapers and Saved for later are as before, the wallpaper window keeps its Size.
- [ ] `node _tools/check-scripts.js`, `NODE_PATH=~/.local/share/win-explorer/node_modules node --test tests/`, `python3 -I _tools/links.py` all pass.
- Older entries below name files by their old top-level paths: they now live in `app/`, `windows/`, `workers/`, `tests/`.

## v1.18.0 — Recent wallpapers

- [ ] 🖥️ Wallpapers (Explorer toolbar) or 🗂 (Photos viewer): every wallpaper set before is listed, newest use first; the one on the desktop is marked "Now". Wallpapers made before 1.18.0 are listed too.
- [ ] Click one (or Enter on it): it becomes the wallpaper and moves to the top. Esc or Close shuts the list.
- [ ] ✎ on one made from pictures that still exist: the preview opens with its pictures and drag positions; Set makes a new entry. ✎ is greyed out when its pictures were moved or deleted, or it is older than 1.18.0.
- [ ] 🗑: the wallpaper goes to the Trash and leaves the list. The one on the desktop can't be removed ("set another one first").
- [ ] Nothing is deleted automatically any more (before: only the last 5 were kept).

## v1.17.0 — Drag pictures into place on the wallpaper

- [ ] Preview of 2+ pictures (or one wide picture): hovering a picture that is cut off outlines it; dragging it moves the picture inside its space and stops at its edges.
- [ ] Set wallpaper: the desktop shows each picture exactly where it was dragged. Pictures not dragged keep the automatic choice.
- [ ] Shuffle after a drag: each dragged picture keeps its place inside whichever space it lands in.
- [ ] One narrow picture alone (centred on black) has nothing to drag and no "Drag" hint.
- [ ] `NODE_PATH=~/.local/share/win-explorer/node_modules node --test wall-worker.test.js wall-layout.test.js`.

## v1.16.0 — Wallpaper preview and shuffle

- [ ] Every way of setting a wallpaper (one wide picture, "Use it alone", picked pictures, an Explorer selection) first shows the finished wallpaper; the desktop does not change until Set wallpaper (or Enter).
- [ ] 2+ pictures: Shuffle (or S) shows the same pictures in another order (never the same order twice in a row).
- [ ] Cancel (or Esc) changes nothing and leaves no preview file in ~/.local/share/fluent-explorer/wallpapers.


## v1.26.0 — Wallpaper pictures kept in the saved list

- [ ] Open a wallpaper: its pictures also show in Saved for later, tagged "On wallpaper · N" (blue), with no ×; the header says how many of them are on the wallpaper. New ones go to the front; ones already saved keep their place.
- [ ] Sort a saved picture between tagged ones; then × a picture in the numbered row: it stays at the same place in the saved list, untagged, with ×.
- [ ] Drag a tagged picture up into the row: it moves to that place on the wallpaper (left or right). Click a tagged one: a note, nothing changes.

## v1.25.0 — Full-page sorting

- [ ] Wallpaper window → Full-page sorting: the whole window scrolls (wheel, scrollbar), the saved pictures show at full height, the buttons stay at the bottom; the button reads Done sorting.
- [ ] Drag the last saved picture up and hold it near the top: the window scrolls up by itself (faster nearer the edge); drop it on the first one: it goes first, in saved.json too. Holding near the bottom scrolls down. Dragging it up onto the numbered row still puts it on.
- [ ] Shuffle / × / adding a picture keep the full-page view and where it was scrolled.
- [ ] Done sorting: back to the normal view, at the top. Normal view: dragging a saved picture near the saved box's bottom edge scrolls that box.

## v1.24.0 — Wallpaper window, sorting the saved list, full-size view, Older / Newer

- [ ] Set N pictures as wallpaper (or ✎ Edit it, ＋ New wallpaper, Use it alone): the editor opens in its own window (maximized the first time, then where it was left); Explorer shows no panel.
- [ ] Saved for later fills the rest of the window; Size makes the thumbnails bigger or smaller (kept). Saved pictures are not dimmed.
- [ ] Drag a saved picture onto another: a blue mark shows where it goes; it moves at once, without remaking the wallpaper, and stays there after Shuffle, a reopen and an app restart (saved.json order). Dropped past the last one: it goes to the end.
- [ ] Scroll the saved list, then Shuffle or × a picture: the list stays where it was scrolled.
- [ ] Ctrl+click a saved picture, a numbered one, or a picture in the preview: it shows full size with its pixel size; click it = actual size / fit; ← → the others; Esc or a click beside it closes; S does not shuffle meanwhile.
- [ ] Add more: Explorer shows the adding bar (Browse…, Show the wallpaper, Done adding); clicking a picture there adds it to the window. Dragging a selection out of Explorer onto the window adds them all. A picture saved from Explorer meanwhile appears first in the saved list.
- [ ] Right-click → Set as wallpaper on a wide picture: Use it alone (default) / Put it with other pictures; while one is being edited also "Add to the one being edited". Portrait: "Put it with other pictures" is the default.
- [ ] Cancel, Ctrl+W, or closing the window: the edit ends, no preview file is left, saved for later is unchanged. Set wallpaper: the window closes and the desktop changes.
- [ ] 🌄 Wallpapers: ◀ Older / Newer ▶ (and ← →) step through every wallpaper in the order it was made; "N of M" follows; at the ends "This is the oldest one" / "This is the newest one".
- [ ] A 10-picture remake (Shuffle) takes about half a second (was ~2 s).

## v1.23.1 — Add more button

- [ ] Preview buttons read Cancel · Add more · Shuffle · Set wallpaper. Add more turns adding on (editor folds, bar shows; reads "Done adding"); clicking a picture adds it; Esc or Done adding turns it off and the button reads "Add more" again.

## v1.23.0 — Saved for later (one list for every wallpaper)

- [ ] First start: pictures set aside on earlier wallpapers appear under "Saved for later".
- [ ] Choose 14 pictures → 10 on the wallpaper, 4 saved. Drag a wallpaper picture down into Saved: it comes off and is saved. Drag a saved one up to a place in the row: it goes there. Click a saved one: on at the end; with 10 on: "10 is the most".
- [ ] × on a saved one removes it from the list (the file stays). Right-click a picture (or a selection) in Explorer → "Save for a wallpaper later": saved, also with no editor open; the open editor shows it.
- [ ] Set, then ＋ New wallpaper: every saved picture is still listed; after restarting Fluent too. saved.json is 0600.
- [ ] A long saved list scrolls inside its box and loads thumbnails as they come into view.

## v1.22.0 — Floating wallpaper editor, add from Fluent; address-bar folder arrows; Ctrl+W in Photos

- [ ] 🌄 Wallpapers → ＋ New wallpaper: an empty editor, folded, adding on; the bar says so in every window.
- [ ] While adding, clicking a picture in Explorer adds it (not selected, not opened); in Photos, "Add the one shown" or W adds the picture on screen. Esc (focus outside the editor) or Done adding stops; the editor opens back up.
- [ ] Drag one or several selected pictures from Explorer onto the editor: added, files NOT moved. Drag from Nemo: added. A folder or a non-picture: "not a picture". One already in it: "already in it".
- [ ] Right-click a picture (or a selection) while editing → "Add to the wallpaper being edited".
- [ ] Drag the editor's title bar: it moves and stays there after every redraw and the next time. ▾ folds it; the fold is kept.
- [ ] Typing S or Enter in the folder behind does nothing to the editor; with focus in the editor, Esc cancels and S shuffles.
- [ ] Editing in Explorer, Photos shows "A wallpaper is being edited in another Fluent window · Edit it here"; Edit it here moves the editor to Photos.
- [ ] Cancel while a picture is being made: nothing reopens, no preview file left.
- [ ] Address bar: each › lists the folders inside the folder before it (current one in bold); click → that folder; click › again or anywhere else → closes. The last › lists the current folder's folders ("(no folders)" if none).
- [ ] Photos: Ctrl+W closes the window (Explorer: closes the tab, as before).

## v1.21.0 — Your wallpaper now; choose 10 from up to 24; add from anywhere

- [ ] 🖥️ Wallpapers: "Your wallpaper now" shows the desktop's wallpaper. Set from Fluent: ✎ Edit it opens it with its pictures, order, crop, zoom and set-aside pictures. Set elsewhere: says its pictures aren't known.
- [ ] Select 12 pictures → Set 12 as wallpaper: 10 on it, 2 under "Set aside". Click a set-aside one while 10 are on: "10 is the most". × on an on one sets it aside; then a set-aside one goes on at the end. × on a set-aside one drops it.
- [ ] ＋ opens a file dialog in the folder most of the pictures came from; pictures added fill the wallpaper up to 10, the rest are set aside; 24 is the most; closing the dialog changes nothing.
- [ ] ＋ New wallpaper… starts in the folder of the last wallpaper's pictures.
- [ ] Set, then Edit again: same 10 on, same set-aside ones, zooms kept. Delete one of its pictures first: it opens without it and says so.
- [ ] history.json entries have `pool` (all pictures to choose from) besides `paths`; mode 0600.

## v1.20.0 — Reorder or leave out pictures in the preview

- [ ] 2+ pictures: small numbered pictures under the preview, in wallpaper order. Drag one onto another's place: the wallpaper is made again in that order. A click without moving changes nothing.
- [ ] × on one: made again without it. Down to one picture, the row goes away (one can't be left out).
- [ ] Drags and zooms already made stay with their pictures after a reorder or ×. Set, Shuffle, Cancel still work; Cancel during a remake leaves no preview file.

## v1.19.0 — Up to 10 pictures, zoom each one

- [ ] Select 10 portraits in Explorer → "Set 10 pictures as wallpaper": two rows of five. An 11th pick is refused.
- [ ] Preview: scroll on a picture zooms it around the pointer; hover shows + −. Zoom out stops when the whole picture shows (black around it); zoom in stops at 4x.
- [ ] Zoom, drag, then Set: the wallpaper matches the preview. Shuffle keeps each picture's zoom. ✎ in Recent wallpapers reopens with the zoom kept.
- [ ] `node --test wall-layout.test.js`; on the PC `NODE_PATH=~/.local/share/win-explorer/node_modules node --test wall-worker.test.js`.

## v1.15.0 — Wallpaper with several pictures

- [ ] Explorer: select 2–6 pictures (Ctrl+click), right-click one → "Set N pictures as wallpaper": all of them, in list order.
- [ ] "Pick more to go beside it" (square/portrait question), "🧩 Wallpaper with several pictures…" (right-click) or Shift+W in Photos: every click adds a picture; the bar counts them; "Set wallpaper (N)" or Enter sets it; "Undo last" removes the last; a picture already in it is refused; 6 is the most.
- [ ] Layout: 1–3 rows; wide pictures get wider spaces; little is cut off. `node --test wall-layout.test.js`.

## v1.14.0 — Go to source

- [ ] Right-click a picture that a downloader recorded in `~/.local/share/image-sources/sources.jsonl` → 🔗 Go to source opens its post/page in the default browser.
- [ ] Rename or move the picture first: still found (matched by content, not name).
- [ ] A picture with no record says "No source is recorded for this picture"; nothing opens.
- [ ] Photos: the 🔗 button does the same for the picture shown.

## v1.13.1 — Odd file names are only text

File and folder names were pasted into inline `onclick` handlers and into the page as HTML, so a
name with `"` broke out of the attribute and a name like `<img src=x onerror=…>` became markup.
Now tiles, breadcrumbs and sidebar places carry the path in a `data-path` attribute and the
clicks are handled by listeners; the right-click and Open With menus are built with DOM calls;
every name shown is escaped. Open With runs its helpers without a shell (`execFile`), so a name
with `"` or `$(…)` stays one argument.
- [ ] Make files named `a"b.txt`, `it's.txt`, `<img src=x onerror=alert(1)>.txt`, `x&amp;y.txt`,
      `$(touch PWNED).txt`, a wide picture `p "q" 'r' <i>&.png` and a folder `d"ir 'x' <b>&`.
- [ ] In grid, list and tiles view each name shows exactly as on disk; no alert, no extra elements.
- [ ] Click, Ctrl+click, double-click and right-click work on each of them.
- [ ] Right-click menu on them: Open, Open in New Tab, View in Photos, Set as wallpaper, Cut, Copy,
      Rename, Trash, Favourite, Properties, Open With… all act on the right file.
- [ ] Open With… on `$(touch PWNED).txt` opens it, and no `PWNED` file appears anywhere.
- [ ] Enter the odd folder: tab title, breadcrumbs, sidebar Favourite show its name and navigate.

## v1.13.0 — Set as wallpaper

- [ ] Explorer: right-click a wide (landscape) picture → 🖥️ Set as wallpaper: set straight away, fills the screen.
- [ ] A square or portrait picture asks first. "Use it alone" puts the whole picture in the middle on black.
- [ ] "Pick another to go beside it": every Fluent window shows "Click the picture to put beside …". A click on a picture in Explorer, a gallery tile in Photos, or "Use the one shown" in Photos sets both, side by side.
- [ ] Esc (or Cancel) closes the question or ends the pick in every window. Enter in the question presses the focused button and does not open the selected file.
- [ ] Photos: 🖥 button and W do the same for the picture shown.
- [ ] Only the last 5 composed pictures are kept in ~/.local/share/fluent-explorer/wallpapers.

## v1.12.1 — Rotate and save

- [ ] In the viewer, press R (turn) then Ctrl+S: a copy `<name>-edited.<ext>` is saved turned, and shown; the original is unchanged.
- [ ] In the viewer with no turn, Ctrl+S says "Nothing to save yet".
- [ ] In edit mode, R (or ⟳ Rotate) turns the picture; crops and shapes already drawn turn with it; Ctrl+Z undoes one quarter turn, Ctrl+Y redoes it.
- [ ] R, then E, then Ctrl+S with nothing else: saves the turned copy (no "Nothing to save yet").

## v1.12.0 — Edit mode in Fluent Photos (crop, filled shapes, undo, Save copy)
Press **E** (or ✎) on a picture. The bar swaps to the edit tools; the original is never changed.
- [ ] Crop (C): drag a box → it shows its size in pixels; Enter (or ✓) crops; drag again to crop more.
- [ ] Box (B) / Oval (O): drag to draw a filled shape in the chosen colour (6 swatches or any colour).
- [ ] Ctrl+Z undoes the last step (a crop too), Ctrl+Y / Ctrl+Shift+Z redoes.
- [ ] Ctrl+S / Save copy → `<name>-edited.<ext>` appears next to the original and is shown;
      saving again gives `-edited-2`. The original file is unchanged.
- [ ] Esc with edits → "Discard your edits?" (Enter discards, Esc keeps editing); Esc with none leaves.
- [ ] Rotate with R first, then E → the edit starts rotated and the copy is saved rotated.
- [ ] PNG keeps its transparency; a GIF says it can't be edited.
- [ ] Verified in an isolated copy on made-up pictures: crop size, shape pixels, colours, transparency,
      EXIF-rotated JPEG, the -2 name, discard and "nothing to save" all checked against the saved files.

## v1.11.0 — Fluent Photos, Windows 11 Photos style
The viewer was five stacked bars (title bar, Gallery/Viewer tabs with Scan/folder/refresh, a
toolbar, filmstrip, status bar) and was called "WinPhotos"; the Gallery came up empty when Photos
opened straight on a picture. Now: the picture fills the window; ONE slim bar (name · "N of M" on
the left; all photos, zoom, fit/fill, rotate, delete, info, filmstrip, fullscreen and the window
buttons on the right) that is the drag area and fades when the mouse rests; arrows on hover;
filmstrip only on F. The gallery has one slim header and draws its pictures.
- [ ] Open a picture → only the picture and the slim bar; after ~3 s still → only the picture.
- [ ] Drag the window by the bar; − □ ✕ work; double-click the picture → fullscreen.
- [ ] R rotates the view (the file is not changed); the next picture opens upright.
- [ ] Del → "Move … to the Trash?"; Esc keeps it, Enter deletes and shows the next picture.
- [ ] F shows/hides the filmstrip (off at start); G or ⊞ → the gallery, with its pictures.
- [ ] Home / End jump to the first / last picture; I shows info, Esc closes it.

## v1.10.5 — each app its own panel icon
Explorer and Photos are one program; every window carried the class "electron", so the panel
matched both to whichever menu entry started the program (Explorer showed the FP logo after an
image opened Photos first). Each window now gets its own X11 class before it is shown
(`Fluent-Explorer` / `Fluent-Photos`, via xdotool) and the menu entries name it (StartupWMClass).
- [ ] Open a picture first (Photos starts the program), then open Explorer → the panel shows FE
      for Explorer and FP for Photos, as separate buttons.
- [ ] `xprop WM_CLASS` on each window → `fluent-explorer`/`Fluent-Explorer`, `fluent-photos`/`Fluent-Photos`.

## v1.10.4 — thumbnails in a helper process; Photos never reloads itself
Image resizing (grid thumbnails, Photos filmstrip, screen-sized copies) now runs in
`thumb-worker.js` on the system Node. Inside Electron, memory freed by the image library was
never returned: the main process grew ~1.4 MB per thumbnail and ~5 MB per Photos picture, and
past 1 GB every thumbnail waited a second. Measured on a 1150-picture folder: whole-folder
thumbnails ~8-9 min -> 19 s; main process 1 GB+ -> ~150 MB (helper ~210 MB).
- [ ] Open a big picture folder cold (clear Cache first) and scroll to the end → thumbnails keep up;
      the perf log (`~/.cache/winex-performance.log`) has no `batch_paused_resources`.
- [ ] `ps` shows one `node …/thumb-worker.js` next to Electron; it goes away when the app quits.
- [ ] Step through a few hundred pictures in Photos → no crash; System Monitor shows the Electron
      main process staying around 150-200 MB.
- [ ] `--photos-reuse` to another folder, then back (try a trailing `/`) → same window, no reload.
- [ ] Without `node` on PATH (rename it temporarily) → thumbnails still appear (old in-process path),
      the app does not crash.
- [ ] Kill the `thumb-worker.js` process while thumbnails are loading → the app stays up; a new one
      starts and the rest of the thumbnails arrive.
- [ ] The panel shows the **FE** logo for an Explorer window and **FP** for a Photos window (the
      windows used an SVG icon, which Electron cannot use on Linux, so the panel showed a generic one).

## v1.10.3 — show a file from another app, in the one window
Other apps (an image locator, a download manager) can now ask the running app to show a file:
`fluent-explorer --select <file>` and `fluent-explorer --photos-reuse <folder> <image>`
(`install.sh` puts `fluent-explorer` on `~/.local/bin`).
- [ ] `fluent-explorer --select ~/Pictures/<some picture>` with no window open → Explorer opens in that
      folder with the picture highlighted and scrolled into view.
- [ ] Again with another picture in the SAME folder → the same window; only the highlight moves (no
      "Loading…", thumbnails stay), well under a second.
- [ ] A picture in ANOTHER folder → the same window goes there and highlights it. Never a second window.
- [ ] A folder with 1000+ files, a picture near the end → still found (pages arrive 500 at a time).
- [ ] `--photos-reuse <folder> <image>` twice → one Photos window that switches picture. Plain
      `--photos` (and double-clicking images) still opens its own window, as before.
- [ ] Regression: open a 1000+ file folder and press Ctrl+R while it is still loading → the status bar
      count equals the real number of files (it used to show duplicates: 1200 files as 1900).

## v1.10.0 — SMB auth overhaul (core), Windows "Map Network Drive" feel
Requires `smbclient` + `cifs-utils` (the installer adds both). The old `gio mount` stdin-credential
piping was unreliable; auth now uses a proper pre-flight + kernel mount with credentials files.
- [ ] **Add Network Location** → type host/IP, username, password (leave user empty for guest).
- [ ] **📁 Show Shares** lists the server's shares (admin `$` shares hidden, like Windows); click one
      to fill the Share field. Wrong password here shows "Wrong username or password."
- [ ] **Add & Connect** with a correct password mounts and opens the share (fast — kernel mount.cifs;
      you may get a one-time pkexec password prompt for the privileged mount step).
- [ ] **Bad password** → it does NOT dump raw errors; it says "Wrong username or password." and puts
      the cursor back in the password box. **Wrong share** → "That share does not exist." **Server off**
      → "Can't reach <host>…" within ~3 s (TCP 445 probe, not ping).
- [ ] Reconnecting a saved share that now needs a different password re-opens the dialog pre-filled.
- [ ] Security check: while a share is mounting, `ps aux | grep mount.cifs` should **not** show the
      password (it now goes through a temp 600 credentials file, not the command line).
- [ ] Guest shares (empty username) still mount.

> Still TODO (next iteration, agreed): store passwords in the keyring via `secret-tool` (today they're
> still in `~/.config/winex-networks.json`), "reconnect at sign-in" auto-mount on launch, sidebar
> online/offline indicator, and the full Windows-style dialog redesign.

## v1.9.8 — the ACTUAL recurring crash: filmstrip thumbnails decoding in main
1.9.7 proved memory/GPU are now flat (~10 GB free, GPU ~260 MB), yet it still died at the *same*
~image-200 point as 1.9.6, and the crash log had **no** render/child-process-gone entry — meaning the
**main process** itself crashed (that's why both windows die). The only native code left in main during
a scrub was **filmstrip thumbnail generation**: `display()` called `renderFilm()` → `getThumb()` →
`sharp`/`nativeImage` for ~30 thumbs on EVERY navigation, so a fast scrub fired hundreds of synchronous
native decodes through your broken libvips → native crash at ~200. Fixes:
- **Filmstrip is now debounced** — it only rebuilds/loads thumbs ~220 ms *after* you stop navigating,
  so holding the arrow never touches the thumbnail decoder.
- **`sharp` self-disables** after its first JPEG failure (your libvips build can't decode JPEG), so it
  stops being a main-process crash liability; thumbnails use `nativeImage` only.

Test:
- [ ] Hold → through /mnt/movies/Pics **past 1000, ideally to the end**. It must not force-quit.
- [ ] The filmstrip still fills in with thumbnails a moment after you stop scrubbing.
- [ ] If it STILL dies, send `~/.cache/winex-crash.log`. A `child-process-gone`/`render-process-gone`
      now points at a child; a bare `unclean_shutdown` (no other entry) = main-process native crash,
      and the next suspect is `nativeImage` itself (we'd move thumbnailing fully into the renderer).

## v1.9.7 — kill the *process* crash (GPU + main-process decode), not just OOM
The 1.9.6 logs proved the renderer RAM is now flat (~165 MB) with ~10 GB free, yet it still died at
~200 — so it was a **process crash**, not OOM: (a) the GPU process climbed to ~520 MB on the
integrated GPU, and (b) every image was still decoded by `nativeImage` in the **main** process
(your libvips can't do JPEG), whose native fault takes down BOTH windows. 1.9.7:
- **No image decode in main** — the viewer now gets raw bytes and decodes in the renderer (Chromium).
- **Software canvas** (`willReadFrequently`) — no per-image GPU texture upload; GPU process stays idle.
- **GPU rasterization is now opt-in** (`FLUENT_GPU_RASTER=1`); default lets Chromium decide.
- Main-process JS faults are now written to `~/.cache/winex-crash.log`.

Test:
- [ ] Hold → through /mnt/movies/Pics past 1000. In `~/.cache/winex-debug.log` the `GPU` working set
      should now stay low/flat (not jump to ~500 MB), `Tab` stays flat, free RAM barely moves.
- [ ] If it STILL force-quits: first run `FLUENT_NO_GPU=1 ~/.local/share/win-explorer/launch-explorer.sh`
      and scrub again. If that survives, it's purely the GPU driver. Either way send me
      **`~/.cache/winex-crash.log`** — it will now have a `child-process-gone`/`render-process-gone`
      (with reason) or an `unclean_shutdown` entry pinpointing it.

## v1.9.6 — REAL flat-memory fix: canvas + createImageBitmap()+close()
The viewer no longer puts full images in an `<img>` (Chromium kept every decode in its cache →
OOM). It now fetches display-sized JPEG **bytes**, decodes with `createImageBitmap()`, paints to a
single reused `<canvas>`, then `close()`s the bitmap — at most ONE decoded image is alive at a time.
- [ ] **Hold → through /mnt/movies/Pics past 1000.** It must NOT force-quit. Memory should stay
      ~flat (the per-process `mem` lines in `~/.cache/winex-debug.log` should plateau, not climb).
- [ ] Counter and image stay in sync the whole time (no stall-at-16 desync).
- [ ] **Animated GIFs still animate** (they use the one fallback `<img>`, not the canvas).
- [ ] Zoom (wheel / `+` `-` / `0`), Fit/Fill (⊡ top-right), and fullscreen all redraw correctly
      (canvas re-fits on resize / fullscreen toggle). Image fills the viewport edge-to-edge.
- [ ] **Crash log now works without kernel perms:** if it *ever* still force-quits, the NEXT launch
      writes an `unclean_shutdown` entry (with the last memory sample + the image it died on) to
      `~/.cache/winex-crash.log`. There are also `low_memory_warning` entries if free RAM dips.
      Send me **both** `~/.cache/winex-debug.log` and `~/.cache/winex-crash.log`.

## v1.9.4 — scrub-crash root cause (cache purge) + crash evidence + Fit/Fill
- [ ] **Hold → through your /mnt/movies/Pics folder past 300, ideally 1000+.** It should NOT crash.
- [ ] While doing so, watch memory: open `~/.cache/winex-debug.log` afterward — there are now `mem`
      lines every 5s with per-process working-set (look at `type:"GPU"` and `type:"Tab"`). It should
      **sawtooth** (climb, then drop when the cache is purged) rather than climb forever.
- [ ] If it ever still crashes, send me **both** `~/.cache/winex-debug.log` (the mem curve) and
      `~/.cache/winex-crash.log` (reason / prior OOM-kill detection). On next launch the app scans
      the kernel log and records if the last session was OOM-killed.
- [ ] **Fit/Fill button** (⊡ beside the ⛶ fullscreen button): Fit = whole image; Fill = covers the
      screen, cropping. The bottom Fit/Fill buttons match. Combine with fullscreen for edge-to-edge.
- [ ] If you suspect the GPU, launch with `FLUENT_NO_GPU=1 ~/.local/share/win-explorer/launch-explorer.sh`
      and compare — it disables hardware acceleration entirely.

## v1.9.3 — scrub-crash fix #2 (display-sizing) + crash logs
- [ ] Hold **→** through a folder of large photos for a long time (300+). It should NOT crash and RAM
      should stay low/flat (the viewer now shows ≤2048px copies, not full-res decodes).
- [ ] Press the fullscreen button (⛶ / F11 / double-click): the **bottom Fit/Fill/100% bar** hides
      along with the top bar; move the mouse to reveal them.
- [ ] If anything ever crashes again, check **`~/.cache/winex-crash.log`** — it now records the
      reason (e.g. `oom`) and memory. Send me that file.

## v1.9.2 — scrubbing crash fix
- [ ] In the viewer, **hold down → (or ←)** and let it scrub through hundreds/thousands of images.
      The app should stay alive (no force-quit) and land on whatever image you stop at. RAM should
      stay flat (watch the Explorer status bar / system monitor).

## v1.9.0 — viewer fullscreen + delete
- [ ] In the image viewer, click **⛶** (or press **F11**): the window goes **true fullscreen** —
      titlebar + top toolbar + bottom status bar all disappear, only the image shows.
- [ ] Press **Esc** (or ⛶ / F11 again): exits fullscreen, everything comes back. Try triggering
      fullscreen with the window-manager's own F11 too — the panels should still hide/show correctly.
- [ ] **Delete** in the viewer sends the current photo to Trash and shows the next one (check it
      lands in your Trash / is recoverable).
- [ ] **Double-clicking the image** now also toggles true fullscreen (same as ⛶ / F11); double-click
      again or Esc exits.
- [ ] **F11** in the Explorer window also toggles fullscreen (hides its titlebar); Esc exits.

## v1.8.0 — Explorer modernization
- [ ] Click a file, then use **←/→/↑/↓** to move the selection (↑/↓ moves a whole row in grid view);
      **Shift+arrows** extends; **Home/End** jump to first/last; **Enter** opens the focused item.
- [ ] **Ctrl+L** or **Alt+D** (or click the blank part of the breadcrumb) → type/paste a path → Enter
      navigates; Esc cancels.
- [ ] **F2** on a selected file → edit the name in place (stem pre-selected) → Enter renames, Esc cancels.
- [ ] **Ctrl+F** focuses the search box; **Ctrl+Shift+N** creates a new folder.
- [ ] Arrow keys / type-ahead do nothing while you're typing in the search or address box (no interference).

## v1.7.0
- [ ] **Thumbnails appear** for your JPEG folders (the sharp "unsupported image format" failure now
      falls back to nativeImage). Check `~/.cache/winex-debug.log` — `sharp_fail_fallback` entries are
      expected/fine; persistent `thumb_error` means even nativeImage failed (rare).
- [ ] **Immersive viewer:** open an image → double-click it (or the ⛶ button) → all chrome hides,
      only the image shows on black. Move the mouse → chrome returns; idle ~3s → it auto-hides.
- [ ] **Navigation:** ‹ › chevrons and ←/→ keys move between images; Esc returns to the gallery.
      Paging feels instant (blurred backdrop + preloaded neighbours).
- [ ] **F** toggles filmstrip; wheel / `+` `-` zoom; `Ctrl+0` fit; `F11` fullscreen.
- [ ] **Explorer type-ahead:** with a folder focused, type the first letters of a file → it selects/
      scrolls to it.
- [ ] App feels smoother (GPU accel). If you get visual artifacts or a black window, relaunch with
      `FLUENT_NO_GPU=1 ~/.local/share/win-explorer/launch-explorer.sh`.

## v1.6.2 fixes
- [ ] Open a folder with **thousands of images/videos** → thumbnails load (progressively as you
      scroll). Previously they barely loaded at all.
- [ ] Press **Ctrl+R** → refreshes the current folder in place; does NOT reload the app to Home.



These changes were written and statically verified on macOS, but the SMB / clipboard /
drag code paths only execute on Linux. Run through this on your home PC after
`./install.sh` (or `npm start` from source).

## 1. Back / Forward history (the dedup bug)
- [ ] Open a folder, click into a subfolder, then click the **current** breadcrumb segment or the
      active sidebar item a few times. Press **Back once** → it should move to the previous folder
      immediately (before the fix it needed 2–3 presses or did nothing).
- [ ] Back → Forward returns you to where you were.
- [ ] Navigate A → B → C, press Back to B, then open D. Forward should be disabled (C was truncated).
- [ ] Scroll halfway down a big folder, enter a subfolder, press **Back** → scroll position restored.
- [ ] Switch between tabs → each tab restores its own scroll position.

## 2. SMB / network shares
- [ ] Add a share (sidebar Network → +). Browsing a folder with many files should feel much faster
      (parallel stat + 64-thread pool). 
- [ ] A folder containing one unreachable/locked file should still list (file shows with no size/date
      instead of freezing or vanishing).
- [ ] If you have `cifs-utils` installed and click connect, you may get a **pkexec password prompt**
      offering the fast kernel mount. Cancelling it falls back to the gvfs mount (no prompt path).
- [ ] "Test Connection" still pings; "Scan LAN" still finds hosts.

## 3. Clipboard interop (the big one)
- [ ] Requires `xclip` (X11) or `wl-clipboard` (Wayland) — the installer now adds them.
- [ ] Copy a file in **Nemo/Nautilus**, switch to Fluent Explorer, **Ctrl+V** → file pastes in.
- [ ] Copy a file in Fluent (Ctrl+C), paste in **Nemo** → file appears.
- [ ] Cut (Ctrl+X) in Fluent, paste elsewhere → original is moved (trashed) only after a confirmed copy.
- [ ] Filenames with spaces / unicode round-trip correctly.

## 4. Drag and drop (reworked — most important to test)
- [ ] **Internal move**: drag a file onto a folder tile inside the app → it moves into that folder.
- [ ] Hold **Ctrl** while dragging onto a folder → it copies instead of moving.
- [ ] Drag a multi-selection onto a folder → all selected items move.
- [ ] A plain click still selects; a double-click still opens (drag only starts after ~6px of movement).
- [ ] **Drag OUT**: drag a file and release it on the desktop / a Nemo window → it copies out
      (native drag kicks in once the pointer leaves the window).
- [ ] **Drop IN**: drag a file from Nemo/desktop into the file list → copies into current folder.
- [ ] Drop a file onto the toolbar/sidebar → nothing breaks (no more "window navigates to file://" blank-out).

## 5. Render speed (large folders)
- [ ] Open a folder with thousands of images. Scrolling should stay smooth; thumbnails load as they
      come into view (~400px before). RAM stays bounded.
- [ ] Selection, rubber-band drag-select, and Ctrl+A still work across the folder.

## 6. Split view (v1.6 — verified structurally in a browser, confirm UX on Linux)
- [ ] Click **⊟⊟ Split** in the toolbar → a second pane opens on the right at Home; the focused
      pane has an accent left-border and each pane shows its folder path in a slim header.
- [ ] Click a tab → it loads into the **focused** pane. Click/F6 to switch which pane is focused;
      the toolbar, address bar, and sidebar follow the focused pane.
- [ ] Each pane navigates independently (double-click folders in either) and can have its own
      sort/view mode.
- [ ] **Drag a file from one pane onto the other pane** (empty area → its folder; onto a folder tile
      → into it). Move by default, Ctrl = copy.
- [ ] **Copy in pane A (Ctrl+C), focus pane B, paste (Ctrl+V)** → file lands in pane B's folder.
      Same for Cut (Ctrl+X).
- [ ] Click **⊟⊟ Split** again → collapses back to a single pane; the other tab stays in the tab bar.
- [ ] Relaunch → split state and both panes' folders are restored.

## 7. v1.6.1 bug fixes (confirm on Linux)
- [ ] Open a folder with **many images/videos** → thumbnails load as you scroll (the `loading="lazy"`
      regression that blocked `localthumb://` fetches is removed).
- [ ] Press **Ctrl+R** (or Cmd+R) in a folder → it **refreshes the current folder in place**, does
      NOT reload the app or jump to Home. Scroll position is kept. Works in both panes when split.
- [ ] Quit and relaunch → you land back on the folders you had open (session is saved on navigation).

## If something regresses
The changes are grouped by area (history, SMB, clipboard, drag, render). The drag rework in
`explorer.html` is the riskiest piece and is self-contained in the "INTERNAL DRAG" section — if it
misbehaves it can be reverted on its own. Nothing here is committed yet; commit when you're happy.
