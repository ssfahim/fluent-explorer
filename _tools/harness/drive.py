#!/usr/bin/env python3
"""Run JavaScript in a harness window and print the result as JSON.

    python3 _tools/harness/drive.py PAGE 'return document.title'     # code as an argument
    python3 _tools/harness/drive.py PAGE file.js                      # or a file
    python3 _tools/harness/drive.py --shot PAGE out.png               # screenshot
    python3 _tools/harness/drive.py --click PAGE 'css selector'       # a real mouse click on it
    python3 _tools/harness/drive.py --click PAGE 'css selector' right # a right-click (context menu)
    python3 _tools/harness/drive.py --drag PAGE 'from sel' 'to sel' [left|right]  # a real drag (drop on the left/right half)
    python3 _tools/harness/drive.py --key PAGE F2 [ctrl,shift]        # a real key press
    python3 _tools/harness/drive.py --type PAGE 'some text'           # typed into the focused field

PAGE is part of the page's URL: explorer, photos, wallpaper. The code runs inside an async
function (use await; `return` the result). Exit 1 if the page is missing or the code throws.
"""
import base64, json, os, sys, time, urllib.request
import websocket  # websocket-client

CDP = os.environ.get('FX_CDP', '9335')

def page(match):
    for _ in range(40):
        try:
            for t in json.load(urllib.request.urlopen(f'http://127.0.0.1:{CDP}/json')):
                if t.get('type') == 'page' and match in t.get('url', ''):
                    return t
        except OSError:
            pass
        time.sleep(0.25)
    sys.exit(f'no {match} window')

def call(t, method, params):
    ws = websocket.create_connection(t['webSocketDebuggerUrl'], suppress_origin=True, timeout=120)
    ws.send(json.dumps({'id': 1, 'method': method, 'params': params}))
    while True:
        m = json.loads(ws.recv())
        if m.get('id') == 1:
            return m

KEYS = {'Enter': 13, 'Escape': 27, 'Tab': 9, 'Backspace': 8, 'Delete': 46, 'F1': 112, 'F2': 113,
        'ArrowUp': 38, 'ArrowDown': 40, 'ArrowLeft': 37, 'ArrowRight': 39, 'Home': 36, 'End': 35, ' ': 32}

def key(t, name, mods):
    bits = {'alt': 1, 'ctrl': 2, 'meta': 4, 'shift': 8}
    m = sum(bits[x] for x in mods if x in bits)
    code = KEYS.get(name, ord(name.upper()) if len(name) == 1 else 0)
    text = name if len(name) == 1 and not (m & 2) else ''
    for typ in ('rawKeyDown', 'keyUp'):
        call(t, 'Input.dispatchKeyEvent', {'type': typ, 'key': name, 'windowsVirtualKeyCode': code, 'modifiers': m, 'text': text if typ == 'rawKeyDown' else ''})
    if text:
        call(t, 'Input.insertText', {'text': text})

def where(t, selector, side='mid', scroll=True):
    fx = {'left': 0.15, 'right': 0.85}.get(side, 0.5)
    js = f'(()=>{{const e=document.querySelector({json.dumps(selector)});if(!e)return null;{"e.scrollIntoView({block:\"center\"});" if scroll else ""}const b=e.getBoundingClientRect();return [b.left+b.width*{fx},b.top+b.height/2]}})()'
    xy = call(t, 'Runtime.evaluate', {'expression': js, 'returnByValue': True}).get('result', {}).get('result', {}).get('value')
    if not xy:
        sys.exit(f'nothing matches {selector}')
    return xy

def drag(t, a, b, side='left'):
    x0, y0 = where(t, a)
    mouse = lambda typ, x, y, **k: call(t, 'Input.dispatchMouseEvent', {'type': typ, 'x': x, 'y': y, 'button': 'left', **k})
    mouse('mouseMoved', x0, y0); mouse('mousePressed', x0, y0, clickCount=1, buttons=1)
    x1, y1 = where(t, b, side, scroll=False)
    for i in range(1, 13):
        mouse('mouseMoved', x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12, buttons=1)
        time.sleep(0.03)
    mouse('mouseReleased', x1, y1, clickCount=1)

def click(t, selector, button='left'):
    xy = where(t, selector)
    for typ in ('mouseMoved', 'mousePressed', 'mouseReleased'):
        call(t, 'Input.dispatchMouseEvent', {'type': typ, 'x': xy[0], 'y': xy[1], 'button': button, 'clickCount': 1})

def main(argv):
    if argv[:1] == ['--click']:
        click(page(argv[1]), argv[2], argv[3] if len(argv) > 3 else 'left'); print('clicked'); return 0
    if argv[:1] == ['--drag']:
        drag(page(argv[1]), argv[2], argv[3], argv[4] if len(argv) > 4 else 'left'); print('dragged'); return 0
    if argv[:1] == ['--key']:
        key(page(argv[1]), argv[2], argv[3].split(',') if len(argv) > 3 else []); print('pressed'); return 0
    if argv[:1] == ['--type']:
        call(page(argv[1]), 'Input.insertText', {'text': argv[2]}); print('typed'); return 0
    if argv[:1] == ['--shot']:
        m = call(page(argv[1]), 'Page.captureScreenshot', {'format': 'png'})
        open(argv[2], 'wb').write(base64.b64decode(m['result']['data']))
        print(argv[2]); return 0
    match, code = argv[0], argv[1]
    if os.path.isfile(code):
        code = open(code, encoding='utf-8').read()
    m = call(page(match), 'Runtime.evaluate', {'expression': '(async()=>{' + code + '\n})()', 'awaitPromise': True, 'returnByValue': True})
    r = m.get('result', {})
    if 'exceptionDetails' in r:
        print(json.dumps({'error': r['exceptionDetails'].get('exception', {}).get('description', 'error')})); return 1
    print(json.dumps(r.get('result', {}).get('value'))); return 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]) if len(sys.argv) > 2 else (print(__doc__), 64)[1])
