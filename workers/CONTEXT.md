# workers - picture work outside Electron

One job: decode and compose pictures in a system Node process, because decoding many pictures
inside Electron crashed the whole app.

## Inputs
- Working (this run): `thumb-worker.js` (thumbnails and display copies, one long-lived process,
  JSON lines on stdin/stdout), `wall-worker.js` (one wallpaper per call: `node wall-worker.js '<json>'`),
  `wall-layout.js` (pure maths: how pictures share a screen, the saved-list rules)
- Reference (every run): `../map/processes/make-a-thumbnail.md`, `../map/processes/set-a-wallpaper.md`

Do NOT load: the pages in `../windows/`.

## Process
1. `sharp` comes from `../node_modules` (the install folder's); keep requires relative to that.
2. `wall-layout.js` has no I/O: every rule in it gets a test in `../tests/wall-layout.test.js`.

## Outputs
- the changed worker

## Check
`NODE_PATH=<install>/node_modules node --test tests/` (the worker test needs `sharp`).
