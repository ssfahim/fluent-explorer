# tests - unit tests

One job: prove the pure parts. `wall-layout.test.js` covers the layout and saved-list rules;
`wall-worker.test.js` composes real (made-up) pictures with `sharp`; `mounts.test.js` covers the
private mount points (symlinks refused, names kept inside the folder, `/proc/mounts` parsing);
`args.test.js` covers the launch command line (folders, files, `file://`, `--fresh`);
`orient.test.js` covers the Portrait / Landscape filter rules; `join-layout.test.js` the Merge
layout (sizes, order, the size cap) and `join-worker.test.js` draws real (made-up) merges with `sharp`;
`turn.test.js` covers a wallpaper picture's turn, straighten and squeeze rules;
`video-editors.test.js` covers which installed programs get an "Edit in ..." item.

## Inputs
- Working (this run): the test for the file you changed
- Reference (every run): `../workers/wall-layout.js`, `../workers/wall-worker.js`

## Process
1. Run `node --test tests/` from the repo root; with `sharp` from the install folder:
   `NODE_PATH=~/.local/share/win-explorer/node_modules node --test tests/`.
2. Fixtures are made up (coloured squares), never real pictures.

## Outputs
- pass/fail on the terminal

## Check
All pass; a new rule has a test that fails without it.
