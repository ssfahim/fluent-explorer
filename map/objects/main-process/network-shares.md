---
type: object
cluster: main-process
universe: live
status: verified 2026-12-23
entity: `app/main.js`
description: SMB/NFS locations: mounting, listing, scanning the network.
---

# Network shares

Network locations: a kernel CIFS mount when possible, else the desktop's gvfs mount. Kernel mounts (SMB and NFS) go in a private folder, never `/tmp`.

## Why this shape

The kernel mount is much faster for big folders; gvfs works without root. The mount runs as root (`pkexec`), so its mount point must be one nobody else can swap: under `/tmp` another user could create the same name first as a symlink and the mount would land where it points.

## Shape

- Mount points: `app/mounts.js` (`privateMountPoint` makes `$XDG_RUNTIME_DIR/winex-mounts/<smb|nfs>-<host>-<share>`, 0700, and refuses a symlink, a non-folder or another user's; `existingMounts` reads `/proc/mounts`), tested in `tests/mounts.test.js`
- A share already mounted is reused as it is (`mountedAlready` in `app/main.js`, also old `/tmp/winex-*` mounts); a saved location with an old `/tmp` path is mounted again rather than opened blind (`mountNet` in `windows/explorer.html`)
- `mountCifs` `app/main.js:1775`; `mountSmb` `app/main.js:1837`; `net:mount` `app/main.js:1868`; network scan `app/main.js:1911`
- Saved locations: `winex-networks.json` (see [settings-and-memory](../on-disk/settings-and-memory.md))

## Connected to

- **joins:** [explorer-window](../windows/explorer-window.md)

## If you change this

- **Hits:** opening any network location.
- **Does not hit:** local folders.

## Surfaces

| Surface | Role |
|---|---|
| Explorer | mounts, lists |

## See

- Source: `app/main.js` (search `mountSmb`)
