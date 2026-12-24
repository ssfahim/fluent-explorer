#!/usr/bin/env python3
"""Run JavaScript in a harness window and print the result as JSON.

    python3 _tools/harness/drive.py PAGE 'return document.title'     # code as an argument
    python3 _tools/harness/drive.py PAGE file.js                      # or a file
    python3 _tools/harness/drive.py --shot PAGE out.png               # screenshot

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

def main(argv):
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
