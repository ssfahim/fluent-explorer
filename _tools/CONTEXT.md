# _tools - checks and generators

One job: scripts a person or agent runs from the repo root. None is part of the app.

- `check-scripts.js`: `node _tools/check-scripts.js` syntax-checks every page's inline scripts and every script file.
- `links.py`: `python3 -I _tools/links.py` fails if any link or contract input in a `.md` file does not resolve.
- `index.py`: `python3 -I _tools/index.py map/objects/<cluster>` rewrites that folder's `_index.md` from the cards.

`links.py` and `index.py` come from icm-architect (MIT, see `LICENSE-icm-architect`).
