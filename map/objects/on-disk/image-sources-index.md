---
type: object
cluster: on-disk
universe: live
status: verified 2026-12-23
entity: `app/main.js`
description: ~/.local/share/image-sources/sources.jsonl: where a picture came from (read-only; written by other tools).
---

# Image sources index

An index other tools write: one JSON line per picture, `{"sha256", "url"}`; Fluent only reads it.

## Why this shape

Keyed by the picture's content, so a rename or move keeps its source.

## Shape

- `SRC_INDEX` `app/main.js:1616`; lookup and open `src:open` `app/main.js:1635`

## Connected to

- **joins:** the right-click "Go to source" in Explorer and Photos

## If you change this

- **Hits:** only "Go to source".
- **Does not hit:** everything else; Fluent never writes it.

## Surfaces

| Surface | Role |
|---|---|
| other tools | write |
| Fluent | reads |

## See

- Source: `app/main.js` (GO TO SOURCE section)
