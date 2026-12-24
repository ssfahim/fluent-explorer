# How to walk the map

1. Start at [effects/CONTEXT.md](effects/CONTEXT.md) when changing something, or at the cluster
   index when asking what something is. Open one card; follow its links only when needed.
2. A card cites the code as `path::name`: grep the name to land on it. If a card and the code
   disagree, the code wins: fix the card. Rename a cited function and `_tools/cites.py` fails
   until the card follows.
3. Every card is in one universe:
   - **live**: in force; build on it.
   - **leftover**: still there, no longer the main path (old config names, the old loose files in
     the install folder). Touch only when that path is the task.
   - **ghost**: named but not wired. Do not build on it.
4. After adding or renaming a card, rebuild the index: `python3 -I _tools/index.py map/objects/<cluster>`
   (or `map/processes`), then `python3 -I _tools/links.py`.

Outside this tree, things that start the app by path: the menu launchers (`launch-explorer.sh`,
`launch-photos.sh`), the `fluent-explorer` command, and any script that runs `electron main.js`
in the install folder. They are why `main.js` stays at the top.
