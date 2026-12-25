---
type: object
cluster: main-process
universe: live
status: verified 2026-12-23
entity: `app/main.js`
description: fluent-explorer --cmd: scripts, voice control and agents drive the running window through a private socket.
---

# Command socket

`fluent-explorer --cmd <command> [args]` (and `--select-type`, `--select` with several names): `app/cmd.js` sends one JSON line to `$XDG_RUNTIME_DIR/fluent-explorer.sock` and prints the JSON reply.

## Why this shape

Agents and voice control need to act and then check what happened without clicking. A Unix socket in the user's private runtime folder (0600) lets only this user talk to the window; there is never a network port. The page runs each command with its arguments as data (JSON), never as code.

## Shape

- Server: `app/main.js::startCmdServer` (replaces only a stale socket of this user's), `app/main.js::runCmd` (starts the window if needed; `open` waits until the folder has loaded)
- Client: `app/cmd.js::parse`, `app/cmd.js::send`; plain Node, works with no screen; exit 0 / 1
- Commands, in the page: `windows/explorer.html::fxCmd` — state, open, select, select-type, select-all, select-none, new-folder, rename, copy, cut, paste, refresh (list the folder again after an outside change)
- The launcher sends `--cmd`, `--select-type` and multi-name `--select` to `app/cmd.js` (`install.sh::--select-type`)

## Connected to

- **joins:** [explorer-window](../windows/explorer-window.md), [launch-and-single-instance](../../processes/launch-and-single-instance.md)
- **looks-like-but-is-not:** the single-instance hand-off (`second-instance`), which only opens or reveals and answers nothing

## If you change this

- **Hits:** every script or agent calling `--cmd`; the reply shapes are its contract (state: `{ok, path, items:[{name, kind}], selected}`).
- **Does not hit:** the windows' own keyboard and mouse handling.

## Surfaces

| Surface | Role |
|---|---|
| scripts, voice control, agents | send commands, read replies |

## See

- Source: `app/cmd.js`, `app/main.js` (COMMANDS FOR SCRIPTS section)
