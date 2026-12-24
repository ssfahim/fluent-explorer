---
type: object
cluster: on-disk
universe: live
status: verified 2026-12-23
entity: `app/main.js`
description: ~/.cache/winex-*.log and winex-session-live.json: debug, performance, crash, liveness.
---

# Logs

What the app writes for diagnosis, in `~/.cache`.

## Why this shape

An out-of-memory kill leaves no dump, so a liveness file and the kernel log are checked on the next start.

## Shape

- `winex-debug.log` `app/main.js::DEBUG_LOG` (`app/main.js::dbg`, one JSON line each; first line has the version)
- `winex-performance.log` `app/main.js::PERF_LOG`, `winex-crash.log` `app/main.js::CRASHLOG`, `winex-session-live.json` `app/main.js::SESSION_LIVE`, memory sampler `app/main.js::startMemorySampler`

## Connected to

- **joins:** every part (they all call `dbg`)

## If you change this

- **Hits:** nothing else; safe to read, never required.
- **Does not hit:** settings, caches.

## Surfaces

| Surface | Role |
|---|---|
| a person or agent debugging | reads |

## See

- Source: `app/main.js`
