#!/usr/bin/env python3
"""Check every code citation in AGENTS.md, the folders' CONTEXT.md files and map/. Exit 1 on any problem.

    python3 -I _tools/cites.py

A citation is `path::name`: a file of this repo and a name (function, constant, IPC channel,
section title, or any literal text) that appears in it. Names survive edits; line numbers do not,
so a `path:123` citation is an error here. Fails when the file is missing, the name is not in it,
or a line-number citation is found. Standard library only.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP = {'_templates', 'node_modules', '.git', 'superpowers'}
CITE = re.compile(r'`([A-Za-z0-9_./-]+\.(?:js|html|sh|json|py|md))::([^`]+)`')
LINE = re.compile(r'`([A-Za-z0-9_./-]+\.(?:js|html|sh|json|py)):(\d+)`')

def main():
    bad, n = [], 0
    files = [ROOT / 'AGENTS.md', *ROOT.glob('*/CONTEXT.md'), *ROOT.glob('map/**/*.md')]
    for md in sorted(set(f for f in files if f.is_file())):
        if SKIP & set(md.relative_to(ROOT).parts):
            continue
        text = md.read_text(encoding='utf-8')
        rel = md.relative_to(ROOT)
        for m in LINE.finditer(text):
            bad.append(f'{rel}: `{m.group(1)}:{m.group(2)}` is a line number; cite `{m.group(1)}::<name>`')
        for m in CITE.finditer(text):
            n += 1
            src, name = ROOT / m.group(1), m.group(2)
            if not src.is_file():
                bad.append(f'{rel}: `{m.group(1)}` does not exist')
            elif name not in src.read_text(encoding='utf-8', errors='replace'):
                bad.append(f'{rel}: `{name}` is not in {m.group(1)}')
    for b in bad:
        print(b)
    print(f'{n} citations checked, {len(bad)} problems')
    return 1 if bad else 0

if __name__ == '__main__':
    sys.exit(main())
