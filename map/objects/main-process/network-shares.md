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

- Mount points: `app/mounts.js`. `privateMountPoint` makes `<runtime dir>/winex-mounts/<smb|nfs>-<host>-<share>-<hash>` (0700; the hash makes every share's name unique and short) and refuses a symlink, a non-folder or another user's; `mountDir` picks `$XDG_RUNTIME_DIR`, else `/run/user/<uid>`, else `~/.cache`. Tested in `tests/mounts.test.js`.
- Reuse (`reusableMounts`, called by `mountedAlready` in `app/main.js`): only this share, mounted by Fluent (its private folder or the old `/tmp/winex-*` names), and for SMB with this user's `uid=` and the same `username=`. A mount by an admin, another user or another login is never reused. Each candidate must answer within 3 s.
- NFS checks port 2049 first, so a dead server says "offline" instead of hanging. Saved locations always go through mount (a live mount is reused at once); only shares taken from the desktop's own mounts open by path (`mountNet` in `windows/explorer.html`).
- `mountCifs` `app/main.js:1784`; `mountSmb` `app/main.js:1847`; `net:mount` `app/main.js:1878`; network scan `app/main.js:1924`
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
