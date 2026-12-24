#!/usr/bin/env python3
"""Read the harness copy the way a screen reader or an agent does: over AT-SPI.

    bash _tools/harness/harness.sh a11y            # summary as JSON (start with FX_A11Y=1)
    bash _tools/harness/harness.sh a11y --do 'New folder'   # also run the default action of that control

Prints: the app's name, how many controls of each role, every button / combo box / menu item
name (and any without a name or with an emoji in it), and the file list: each item's name and
whether it is SELECTED. Exit 1 if the app is not on the bus. Needs python3-pyatspi.
"""
import json, re, sys
import pyatspi

APP = 'Fluent Explorer'
EMOJI = re.compile('[\U0001F000-\U0001FFFF☀-➿⬀-⯿]')

def find_app():
    # By the app's name, else by a window titled "Fluent Explorer - ..." (how most tools look).
    apps = [a for a in pyatspi.Registry.getDesktop(0) if a is not None]
    for a in apps:
        if a.name == APP:
            return a
    for a in apps:
        for i in range(a.childCount):
            w = a.getChildAtIndex(i)
            if w is not None and (w.name or '').startswith(APP):
                return a
    return None

def walk(acc, out, depth=0):
    if acc is None or depth > 40 or len(out) > 20000:
        return
    out.append(acc)
    for i in range(acc.childCount):
        try:
            walk(acc.getChildAtIndex(i), out, depth + 1)
        except Exception:
            pass

def main(argv):
    app = find_app()
    if not app:
        names = [a.name for a in pyatspi.Registry.getDesktop(0) if a is not None]
        print(json.dumps({'error': f'{APP} is not on the accessibility bus', 'apps': names})); return 1
    nodes = []; walk(app, nodes)
    roles, named = {}, {'push button': [], 'toggle button': [], 'combo box': [], 'menu item': [], 'link': [], 'page tab': []}
    files, unnamed, emoji = [], [], []
    for n in nodes:
        r = n.getRoleName(); roles[r] = roles.get(r, 0) + 1
        nm = (n.name or '').strip()
        if r in named:
            named[r].append(nm)
            if not nm: unnamed.append(r)
            if EMOJI.search(nm): emoji.append(nm)
        if r in ('list item', 'option') and n.parent is not None and n.parent.getRoleName() in ('list box', 'list'):
            files.append({'name': nm, 'selected': n.getState().contains(pyatspi.STATE_SELECTED)})
    did = None
    if argv[:1] == ['--do'] and len(argv) > 1:
        for n in nodes:
            if (n.name or '').strip() == argv[1]:
                try:
                    act = n.queryAction(); act.doAction(0); did = argv[1]
                except NotImplementedError:
                    did = f'{argv[1]}: no action'
                break
    lists = [n.name for n in nodes if n.getRoleName() == 'list box']
    wins = [app.getChildAtIndex(i).name for i in range(app.childCount)]
    print(json.dumps({'app': app.name, 'windows': wins, 'roles': dict(sorted(roles.items(), key=lambda x: -x[1])[:15]),
                      'buttons': named['push button'] + named['toggle button'], 'combos': named['combo box'],
                      'links': named['link'][:20], 'tabs': named['page tab'], 'lists': lists, 'files': files,
                      'unnamed': unnamed, 'emoji_in_names': emoji, 'did': did}, ensure_ascii=False))
    return 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
