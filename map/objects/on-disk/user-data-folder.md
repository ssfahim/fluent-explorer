---
type: object
cluster: on-disk
universe: live
status: verified 2026-12-23
entity: `app/main.js`
description: ~/.config/Electron: the windows' browser storage (localStorage) and single-instance lock; pinned.
---

# User data folder (Electron)

The browser storage of the app's windows, in `~/.config/Electron`.

## Why this shape

The launchers run `electron main.js`, which names the app "Electron", so this is where everything was always kept. `app.setPath('userData', …)` near the top of `app/main.js` pins it, so starting the app any other way finds the same storage.

## Shape

- localStorage (the wallpaper window's thumbnail size), Session Storage, Crashpad dumps
- The single-instance lock `app/main.js::gotSingleInstanceLock` lives here too

## Connected to

- **looks-like-but-is-not:** `~/.config/win-explorer` (an older copy from another way of starting, not read: leftover)

## If you change this

- **Hits:** changing the pin moves every window's stored settings and lets a second copy start.
- **Does not hit:** the JSON settings ([settings-and-memory](settings-and-memory.md)).

## Surfaces

| Surface | Role |
|---|---|
| the windows | localStorage |

## See

- Source: `app/main.js` (top, `setPath`)
