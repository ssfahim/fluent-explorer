---
type: object
cluster: main-process
universe: live
status: verified 2026-12-23
entity: `app/main.js`
description: SMB/NFS locations: mounting, listing, scanning the network.
---

# Network shares

Network locations: a kernel CIFS mount when possible, else the desktop's gvfs mount.

## Why this shape

The kernel mount is much faster for big folders; gvfs works without root.

## Shape

- `mountSmb` `app/main.js:1823`; `net:mount` `app/main.js:1854`; network scan `app/main.js:1893`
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
