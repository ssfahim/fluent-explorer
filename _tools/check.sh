#!/bin/bash
# Every check in one command, from anywhere: syntax of pages and scripts, links, code citations,
# and the unit tests (the worker test needs sharp: it is skipped where there is none).
set -u
cd "$(dirname "$0")/.."
fail=0
node _tools/check-scripts.js || fail=1
python3 -I _tools/links.py || fail=1
python3 -I _tools/cites.py || fail=1
NM="${FX_INSTALL:-$HOME/.local/share/win-explorer}/node_modules"
if [ -d "$NM/sharp" ]; then NODE_PATH="$NM" node --test tests/ || fail=1
else node --test tests/wall-layout.test.js tests/turn.test.js tests/mounts.test.js || fail=1; echo "(wall-worker test skipped: no sharp here)"; fi
[ $fail = 0 ] && echo "ALL CHECKS PASS" || { echo "CHECKS FAILED"; exit 1; }
