# _tools - checks, the test harness, map tools

One job: scripts a person or agent runs from the repo root. None is part of the app.

- `check.sh`: `bash _tools/check.sh` runs every check below and the unit tests; prints ALL CHECKS PASS.
- `check-scripts.js`: syntax of every page's inline scripts and every script file.
- `links.py`: `python3 -I _tools/links.py` fails if a link or contract input in a `.md` file does not resolve.
- `cites.py`: `python3 -I _tools/cites.py` fails if a `path::name` citation names a missing file or a name not in it, or if a `path:line` citation is used.
- `index.py`: `python3 -I _tools/index.py map/objects/<cluster>` rewrites that folder's `_index.md` from the cards.
- `harness/`: a throwaway copy of the app for automated tests on Linux (own HOME with made-up pictures, Xvfb, DevTools on 127.0.0.1). `bash _tools/harness/harness.sh start|stop|shot|log`, `python3 _tools/harness/drive.py <page> '<js>'`. Usage is at the top of each file.

`links.py` and `index.py` come from icm-architect (MIT, see `LICENSE-icm-architect`).
