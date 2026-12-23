// Set as wallpaper — shared by the Explorer and Photos windows.
// A wide picture is set straight away. A square or portrait one asks first: use it alone (in the
// middle, on black) or pick a second picture to go beside it. The pick happens in ANY Fluent
// window: the main process holds the waiting picture and tells every window, so each shows the bar.
(() => {
  const css = `
.wall-q,.wall-bar,.wall-note{position:fixed;left:50%;transform:translateX(-50%);z-index:9999;font:13px 'Segoe UI Variable','Segoe UI',Ubuntu,'Noto Sans',system-ui,sans-serif;color:#fff;background:rgba(32,32,32,.97);border:1px solid rgba(255,255,255,.12);border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.5)}
.wall-q{top:50%;transform:translate(-50%,-50%);padding:18px 20px;max-width:440px}
.wall-q p{margin:0 0 14px;line-height:1.45}.wall-q .row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
.wall-bar{bottom:28px;display:flex;align-items:center;gap:10px;padding:10px 12px 10px 16px}
.wall-note{bottom:28px;padding:9px 16px;pointer-events:none}
.wall-q button,.wall-bar button{height:30px;padding:0 14px;border-radius:6px;border:0;color:#fff;background:rgba(255,255,255,.1);cursor:pointer;font:inherit}
.wall-q button:hover,.wall-bar button:hover{background:rgba(255,255,255,.18)}
.wall-q.wall-pv{transform:none;left:auto;top:auto;padding:0;width:min(560px,calc(100vw - 24px));max-width:none;max-height:calc(100vh - 24px);overflow:auto;display:flex;flex-direction:column}
.wall-hd{display:flex;align-items:center;gap:8px;padding:6px 6px 6px 14px;cursor:move;user-select:none;border-bottom:1px solid rgba(255,255,255,.08);position:sticky;top:0;background:rgba(32,32,32,.98);z-index:3}
.wall-hd b{flex:1;font-weight:600}.wall-q .wall-hd button{height:26px;width:30px;padding:0}
.wall-bd{padding:12px 14px}
.wall-pv.min .wall-stage,.wall-pv.min .wall-txt,.wall-pv.min .wall-bd>.row{display:none}
.wall-pv.drop{outline:2px dashed #0078d4;outline-offset:-2px}
.wall-stage{position:relative;width:fit-content;margin:0 auto 12px;border-radius:6px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.5)}
.wall-stage>img{display:block;max-width:100%;max-height:38vh}
.wall-empty{padding:28px 16px;margin-bottom:12px;border:2px dashed rgba(255,255,255,.2);border-radius:8px;text-align:center;color:rgba(255,255,255,.7);line-height:1.5}
.wall-saved{max-height:204px;overflow:auto;padding:2px;margin:0 -2px 12px}.wall-saved.drop,.wall-strip.drop{outline:2px dashed #0078d4;outline-offset:2px;border-radius:6px}
.wall-th.ghost{position:fixed;z-index:10001;pointer-events:none;opacity:.85;outline-color:#0078d4}
.wall-th.add.on{outline:2px solid #0078d4;color:#fff;background:rgba(0,120,212,.25)}
.wall-cell{position:absolute;overflow:hidden;cursor:grab;touch-action:none}.wall-cell:active{cursor:grabbing}
.wall-cell:hover{outline:2px solid #0078d4;outline-offset:-2px;z-index:1}
.wall-cell img{position:absolute;max-width:none;pointer-events:none;user-select:none}
.wall-zoom{position:absolute;right:4px;bottom:4px;display:none;gap:3px}.wall-cell:hover .wall-zoom{display:flex}
.wall-zoom button{width:24px;height:24px;padding:0;border-radius:5px;border:0;color:#fff;background:rgba(0,0,0,.7);cursor:pointer;font:15px/1 system-ui,sans-serif}
.wall-zoom button:hover{background:#0078d4}
.wall-strip{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}
.wall-th{position:relative;width:64px;height:64px;border-radius:6px;overflow:hidden;background:#111;cursor:grab;touch-action:none;outline:2px solid rgba(255,255,255,.15);flex:none}
.wall-th.drag{cursor:grabbing;z-index:2;outline-color:#0078d4;box-shadow:0 4px 14px rgba(0,0,0,.6)}
.wall-th img{width:100%;height:100%;object-fit:cover;pointer-events:none;user-select:none}
.wall-th .n{position:absolute;left:3px;bottom:3px;min-width:16px;padding:0 4px;border-radius:8px;background:rgba(0,0,0,.7);font-size:11px;text-align:center}
.wall-q .wall-th button{position:absolute;top:2px;right:2px;width:20px;height:20px;padding:0;border-radius:50%;background:rgba(0,0,0,.75);font-size:13px;line-height:20px}
.wall-q .wall-th button:hover{background:#c42b1c}
.wall-th.off{opacity:.45;cursor:pointer}.wall-th.off:hover{opacity:1}
.wall-th.add{display:flex;align-items:center;justify-content:center;cursor:pointer;background:transparent;outline:2px dashed rgba(255,255,255,.3);font-size:26px;color:rgba(255,255,255,.7)}
.wall-th.add:hover{outline-color:#0078d4;color:#fff}
.wall-sub{margin:0 0 6px;font-size:12px;color:rgba(255,255,255,.6)}
.wall-now{display:flex;gap:14px;align-items:flex-start;margin-bottom:16px}.wall-now img{max-width:55%;max-height:28vh;border-radius:8px;box-shadow:0 2px 12px rgba(0,0,0,.5)}
.wall-now .side{display:flex;flex-direction:column;gap:8px}.wall-now .side p{margin:0 0 4px;line-height:1.45;color:rgba(255,255,255,.8)}
.wall-rc{width:min(900px,88vw)}.wall-rc h3{margin:0 0 12px;font-size:15px;font-weight:600}
.wall-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px;max-height:60vh;overflow:auto;margin-bottom:14px;padding:2px}
.wall-card{position:relative;border-radius:8px;overflow:hidden;background:#111;cursor:pointer;outline:2px solid transparent}
.wall-card:hover,.wall-card:focus-visible{outline-color:#0078d4}.wall-card.now{outline-color:rgba(255,255,255,.5)}
.wall-card img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
.wall-card .meta{display:flex;align-items:center;gap:6px;padding:6px 8px;font-size:12px;color:rgba(255,255,255,.75)}
.wall-card .meta span{flex:1}.wall-card .now-tag{position:absolute;top:6px;left:6px;padding:2px 8px;border-radius:10px;background:#0078d4;font-size:11px}
.wall-q .wall-card .meta button{height:24px;padding:0 8px}
.wall-q button.go,.wall-bar button.go{background:#0078d4}.wall-q button.go:hover,.wall-bar button.go:hover{background:#1484da}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  let autoFolded = false; // folded for adding: opened again when adding stops
  let ws = null; // the wallpaper being edited, from main: {editing, mine, adding, count, poolCount, max, poolMax}
  let noteTmr = 0;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls, fn) => { const b = el('button', cls, text); b.onclick = fn; return b; };

  function note(text) {
    document.querySelectorAll('.wall-note').forEach(n => n.remove());
    const n = el('div', 'wall-note', text); document.body.appendChild(n);
    clearTimeout(noteTmr); noteTmr = setTimeout(() => n.remove(), 3500);
  }
  const closeQ = () => document.querySelectorAll('.wall-q:not(.wall-pv)').forEach(q => q.remove()); // questions, Recent
  const closePanel = () => document.querySelectorAll('.wall-pv').forEach(q => q.remove());
  async function apply(promise, done) {
    note('Setting the wallpaper…');
    const r = await promise;
    note(r && r.ok ? done : 'Couldn’t set the wallpaper: ' + ((r && r.error) || 'unknown error'));
  }

  // Ask before a picture that won't fill a wide screen. Esc closes, Enter = use it alone.
  function ask(path, shape) {
    closeQ();
    const q = el('div', 'wall-q');
    q.appendChild(el('p', null, `This picture is ${shape}, so on its own it won’t fill your screen. Use it alone, or pick another picture to put beside it?`));
    const row = el('div', 'row');
    row.append(
      btn('Cancel', '', closeQ),
      btn('Use it alone', '', () => { closeQ(); preview([path]); }),
      btn('Pick more to go beside it', 'go', () => { closeQ(); startWith(path); })
    );
    q.appendChild(row); document.body.appendChild(q);
    row.lastChild.focus();
  }

  async function set(path) {
    if (!path) return;
    if (ws && ws.adding) { pick(path); return; } // W in Photos while adding: add the one shown
    const i = await api.wallInspect(path);
    if (!i || !i.ok) { note('Can’t use this picture: ' + ((i && i.error) || 'unreadable')); return; }
    if (i.fills) { preview([path]); return; }
    ask(path, i.w === i.h || Math.abs(i.w - i.h) / Math.max(i.w, i.h) < 0.05 ? 'square' : i.w > i.h ? 'not wide enough' : 'portrait');
  }

  // ADDING: while on, a click on a picture in ANY Fluent window adds it to the wallpaper being
  // edited (and so does dragging it onto the editor, or right-click). The bar says so, in every
  // window, with Browse… for folders no Fluent window shows.
  function showBar() {
    document.querySelectorAll('.wall-bar').forEach(b => b.remove());
    if (!ws) return;
    const bar = el('div', 'wall-bar');
    if (ws.adding) {
      bar.appendChild(el('span', null, `Adding pictures: click them, or drag them onto the wallpaper · ${ws.count} on it, ${ws.poolCount - ws.count} saved for later`));
      if (typeof window.wallCurrent === 'function') // Photos: the picture on screen
        bar.appendChild(btn('Add the one shown', '', () => { const c = window.wallCurrent(); if (c) pick(c); else note('Open a picture first, or click one in the gallery'); }));
      bar.append(btn('Browse…', '', browse), btn('Done adding', 'go', () => setAdding(false)));
    } else if (!ws.mine && !document.querySelector('.wall-pv')) {
      bar.appendChild(el('span', null, 'A wallpaper is being edited in another Fluent window'));
      bar.append(btn('Edit it here', 'go', async () => { const r = await api.wallClaim(); if (r && r.ok) showPreview(r, { first: true }); }));
    } else return;
    document.body.appendChild(bar);
  }
  function setAdding(on) {
    api.wallAdding(on);
    const pv = document.querySelector('.wall-pv');
    if (on && pv && !pv.classList.contains('min')) { pv.classList.add('min'); autoFolded = true; } // out of the way
  }
  async function pick(path) {
    if (!ws || !ws.adding || !path) return false;
    addPaths([path]);
    return true; // the click was a pick; never also select or open it
  }
  // Add pictures to the wallpaper being edited (or start one here). The window that shows the
  // editor redraws it: this one from the answer, another from main's wall:updated.
  async function addPaths(paths) {
    const here = !ws || !!document.querySelector('.wall-pv');
    const r = await api.wallAddPaths(paths);
    if (r && r.cancelled) return; // the edit ended meanwhile
    if (!r || !r.ok) { note('Not added: ' + ((r && r.error) || 'unknown error')); return; }
    if (here && !r.nochange) showPreview(r, { first: !document.querySelector('.wall-pv') });
    added(r);
  }
  function added(r) {
    if (!r || r.added == null) return;
    const parts = [r.added ? `Added ${r.added}` : 'Nothing added'];
    if (r.dup) parts.push(`${r.dup} already in it`);
    if (r.skipped) parts.push(`${r.skipped} not added: ${r.poolMax || 24} is the most`);
    if (r.bad) parts.push(`${r.bad} not a picture`);
    note(parts.join(' · '));
  }
  async function browse() {
    const r = await api.wallAdd();
    if (!r || r.cancelled) return;
    if (!r.ok) { note('Not added: ' + (r.error || 'unknown error')); return; }
    if (!r.nochange && (document.querySelector('.wall-pv') || (ws && ws.mine))) showPreview(r);
    added(r);
  }
  // SEE IT FIRST: the finished wallpaper, then Set (Enter), Shuffle (S, 2+ pictures) or Cancel (Esc).
  async function preview(paths, adding) {
    if (ws && !confirm('Another wallpaper is being edited. Drop it and start this one?')) return;
    note('Making a preview…');
    const r = await api.wallPreview(paths, adding);
    showPreview(r, { first: true });
    return r;
  }
  // THE EDITOR: a panel that floats over the window instead of covering it. Drag its title bar
  // to move it, ▾ to fold it down to the pictures row, so the folder behind stays usable. Where
  // it sits and whether it is folded are kept (localStorage) and survive every redraw.
  const PANEL_KEY = 'wallPanel';
  function panelLoad() { try { return JSON.parse(localStorage.getItem(PANEL_KEY) || '{}'); } catch { return {}; } }
  function panelSave(pv) { try { localStorage.setItem(PANEL_KEY, JSON.stringify({ x: pv.offsetLeft, y: pv.offsetTop, min: pv.classList.contains('min') })); } catch {} }
  function panelPlace(pv, x, y) {
    const w = pv.offsetWidth || 560, h = pv.offsetHeight || 200;
    pv.style.left = Math.max(8, Math.min(window.innerWidth - Math.min(w, window.innerWidth - 16) - 8, x)) + 'px';
    pv.style.top = Math.max(8, Math.min(window.innerHeight - Math.min(h, 120) - 8, y)) + 'px';
  }
  window.addEventListener('resize', () => { const pv = document.querySelector('.wall-pv'); if (pv) panelPlace(pv, pv.offsetLeft, pv.offsetTop); });
  function showPreview(r, opts = {}) {
    if (!r || r.cancelled) return;
    const old = document.querySelector('.wall-pv');
    const hadFocus = old && old.contains(document.activeElement);
    const pos = old ? { x: old.offsetLeft, y: old.offsetTop, min: old.classList.contains('min') } : panelLoad();
    closeQ(); closePanel();
    document.querySelectorAll('.wall-note').forEach(n => n.remove());
    if (!r.ok) { api.wallPreviewCancel(); note('Couldn’t make the wallpaper: ' + (r.error || 'unknown error')); return; }
    const q = el('div', 'wall-q wall-pv'), body = el('div', 'wall-bd');
    if (pos.min || (!old && pos.min == null && window.innerHeight < 600)) q.classList.add('min'); // short window: folded the first time only
    // Title bar: drag to move, ▾/▴ to fold, × = Cancel.
    const hd = el('div', 'wall-hd'), fold = btn(q.classList.contains('min') ? '▴' : '▾', '', () => {
      q.classList.toggle('min'); fold.textContent = q.classList.contains('min') ? '▴' : '▾'; autoFolded = false; panelSave(q);
    });
    fold.title = 'Fold it down to the pictures, or open it up';
    const x = btn('×', '', cancelPreview); x.title = 'Cancel (Esc)';
    hd.append(el('b', null, r.count ? `Wallpaper · ${r.count} picture${r.count > 1 ? 's' : ''}` : 'New wallpaper'), fold, x);
    hd.onpointerdown = e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      e.preventDefault(); hd.setPointerCapture(e.pointerId);
      const dx = e.clientX - q.offsetLeft, dy = e.clientY - q.offsetTop;
      hd.onpointermove = m => panelPlace(q, m.clientX - dx, m.clientY - dy);
      hd.onpointerup = hd.onpointercancel = () => { hd.onpointermove = hd.onpointerup = hd.onpointercancel = null; panelSave(q); };
    };
    // Pictures dragged in from another app (or another Fluent window's drag-out).
    q.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy'; q.classList.add('drop'); });
    q.addEventListener('dragleave', e => { if (!q.contains(e.relatedTarget)) q.classList.remove('drop'); });
    q.addEventListener('drop', e => {
      e.preventDefault(); e.stopPropagation(); q.classList.remove('drop');
      const paths = [...(e.dataTransfer.files || [])].map(f => api.pathForFile(f)).filter(Boolean);
      if (paths.length) addPaths(paths);
    });
    moved = {};
    let n = 0;
    if (r.url) {
      const img = el('img'); img.src = r.url; img.alt = 'Wallpaper preview';
      const wrap = el('div', 'wall-stage'); wrap.appendChild(img);
      n = cells(wrap, r);
      body.appendChild(wrap);
    } else body.appendChild(el('div', 'wall-empty', 'No pictures yet. Click pictures in Fluent to add them, or drag them here.'));
    if ((r.pics || []).length || !r.count) strip(body, r);
    body.append(el('p', 'wall-txt', (r.count > 1 ? `Your wallpaper with ${r.count} pictures${aside(r)}. Drag the small ones to reorder, × to save one for later, or Shuffle.` : `Your wallpaper${aside(r)}.`)
      + (n ? ` Drag ${r.count > 1 ? 'a picture' : 'it'} to move it; scroll on it (or + −) to zoom in or out.` : '')));
    const row = el('div', 'row');
    row.append(btn('Cancel', '', cancelPreview));
    // Add more: the same as ＋ in the pictures row (click pictures anywhere in Fluent, or drag
    // them in); reads "Done adding" while adding is on.
    const more = btn(ws && ws.adding ? 'Done adding' : 'Add more', 'wall-more', () => setAdding(!(ws && ws.adding)));
    more.title = 'Add pictures: click them in any Fluent window, or drag them here';
    row.append(more);
    if (r.count > 1) row.append(btn('Shuffle', '', shuffle));
    const go = btn('Set wallpaper', 'go', setPreview); go.disabled = !r.count; if (!r.count) go.style.opacity = '.45';
    row.append(go);
    body.appendChild(row);
    q.append(hd, body); document.body.appendChild(q);
    if (pos.x == null) panelPlace(q, window.innerWidth - q.offsetWidth - 16, 56); else panelPlace(q, pos.x, pos.y);
    // Focus only on opening (or if it was already here): a picture added from another window
    // must not leave Enter waiting to set the wallpaper.
    if (opts.first || hadFocus) (r.count ? go : hd.querySelector('button')).focus();
    showBar();
  }
  // DRAG AND ZOOM: each picture gets a layer over its space in the preview, showing the same
  // picture at the same place. Dragging moves it inside its space; the wheel (or + −) zooms it,
  // around the pointer, from "the whole picture shows" (black around it) to 4x. Where it ends
  // up goes to Set and Shuffle as { path: { fx, fy, z } }. Sizes are in % of the preview.
  const ZMAX = 4;
  let moved = {};
  function cells(wrap, r) {
    let n = 0;
    for (const c of r.cells || []) {
      if (!c.url) continue; // no copy to show: the preview below stays, unmovable
      const cell = el('div', 'wall-cell'), pic = el('img');
      Object.assign(cell.style, { left: c.x / r.W * 100 + '%', top: c.y / r.H * 100 + '%', width: c.w / r.W * 100 + '%', height: c.h / r.H * 100 + '%' });
      const zMin = Math.min(c.w / c.sw, c.h / c.sh);
      let z = c.z || 1, X = -c.left, Y = -c.top; // picture's top-left inside its space, in wallpaper pixels
      const clamp = (v, a, b) => Math.min(Math.max(a, b), Math.max(Math.min(a, b), v));
      const put = () => {
        const zw = c.sw * z, zh = c.sh * z;
        X = clamp(X, 0, c.w - zw); Y = clamp(Y, 0, c.h - zh);
        Object.assign(pic.style, { width: zw / c.w * 100 + '%', height: zh / c.h * 100 + '%', left: X / c.w * 100 + '%', top: Y / c.h * 100 + '%' });
      };
      const keep = () => {
        const dx = c.w - c.sw * z, dy = c.h - c.sh * z;
        moved[c.path] = { fx: Math.abs(dx) > 0.5 ? X / dx : 0.5, fy: Math.abs(dy) > 0.5 ? Y / dy : 0.5, z };
        api.wallFocus({ [c.path]: moved[c.path] }); // kept in main too, so an add elsewhere keeps it
      };
      const zoomTo = (z2, mx = c.w / 2, my = c.h / 2) => { // mx/my: the point that stays put
        z2 = Math.min(ZMAX, Math.max(zMin, z2)); if (Math.abs(z2 - z) < 1e-6) return;
        X = mx - (mx - X) * z2 / z; Y = my - (my - Y) * z2 / z; z = z2; put(); keep();
      };
      put();
      pic.alt = ''; pic.draggable = false;
      pic.onerror = () => cell.remove();
      pic.src = c.url; cell.appendChild(pic);
      cell.title = 'Drag to move this picture; scroll to zoom';
      cell.onwheel = e => {
        e.preventDefault();
        const b = cell.getBoundingClientRect(), k = b.width / c.w;
        zoomTo(z * Math.pow(1.0015, -e.deltaY), (e.clientX - b.left) / k, (e.clientY - b.top) / k);
      };
      const zb = el('div', 'wall-zoom');
      for (const [t, f, tip] of [['−', 1 / 1.25, 'Zoom out'], ['+', 1.25, 'Zoom in']]) {
        const b = btn(t, '', () => zoomTo(z * f)); b.title = tip;
        b.onpointerdown = e => e.stopPropagation(); zb.appendChild(b);
      }
      cell.appendChild(zb);
      cell.onpointerdown = e => {
        if (e.button !== 0) return;
        e.preventDefault(); cell.setPointerCapture(e.pointerId);
        const k = wrap.clientWidth / r.W, x0 = e.clientX, y0 = e.clientY, X0 = X, Y0 = Y;
        cell.onpointermove = m => { X = X0 + (m.clientX - x0) / k; Y = Y0 + (m.clientY - y0) / k; put(); };
        cell.onpointerup = cell.onpointercancel = () => {
          cell.onpointermove = cell.onpointerup = cell.onpointercancel = null;
          if (X !== X0 || Y !== Y0) keep();
        };
      };
      wrap.appendChild(cell); n++;
    }
    return n;
  }
  // THE PICTURES: the ones on the wallpaper, numbered, in order: drag one along the row to move
  // it, × to set it aside. Under them, the ones set aside (up to poolMax in all): click one to
  // put it back on, × to drop it from the list. ＋ adds pictures from anywhere. Each change makes
  // the wallpaper again, keeping every picture's drag and zoom. Pointer events, not HTML drag
  // and drop: the windows treat a drop as files arriving.
  const aside = r => { const k = (r.pics || []).filter(p => !p.on).length; return k ? `, ${k} saved for later` : ''; };
  function strip(q, r) {
    const pics = r.pics || [], max = r.max || 10;
    const order = pics.filter(p => p.on).map(p => p.path), all = pics.map(p => p.path);
    const row = el('div', 'wall-strip'), saved = el('div', 'wall-strip wall-saved');
    // Saved pictures can be thousands: each loads its small thumbnail only when it scrolls into view.
    const lazy = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      const img = en.target; lazy.unobserve(img);
      api.getThumb(img.dataset.path).then(u => { if (u) img.src = u; });
    }), { root: saved, rootMargin: '120px' }) : null;
    const thumb = (p, cls, tip) => {
      const th = el('div', 'wall-th' + cls), img = el('img');
      img.alt = ''; img.draggable = false;
      if (p.url) img.src = p.url; else if (lazy) { img.dataset.path = p.path; lazy.observe(img); }
      th.title = p.name + ' — ' + tip; th.appendChild(img); return th;
    };
    const xBtn = (th, tip, fn) => { const x = btn('×', '', e => { e.stopPropagation(); fn(); }); x.title = tip; x.onpointerdown = e => e.stopPropagation(); th.appendChild(x); };
    const over = (box, e) => { const b = box.getBoundingClientRect(); return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom; };
    // Where a picture dropped on the wallpaper row goes: the place whose centre is nearest.
    const placeIn = e => {
      const homes = [...row.querySelectorAll('.wall-th:not(.add):not(.drag)')].map(o => o.getBoundingClientRect());
      let best = Infinity, to = homes.length;
      homes.forEach((h, j) => { const d = Math.hypot(e.clientX - h.left - h.width / 2, e.clientY - h.top - h.height / 2); if (d < best) { best = d; to = e.clientX > h.left + h.width / 2 ? j + 1 : j; } });
      return to;
    };
    // One drag routine for both rows: a ghost follows the pointer; `done(e, moved)` decides.
    const dragFrom = (th, done) => e => {
      if (e.button !== 0 || pvBusy) return;
      e.preventDefault(); th.setPointerCapture(e.pointerId);
      const x0 = e.clientX, y0 = e.clientY; let ghost = null;
      th.onpointermove = m => {
        if (!ghost && Math.hypot(m.clientX - x0, m.clientY - y0) < 5) return;
        if (!ghost) { ghost = th.cloneNode(true); ghost.classList.add('ghost'); document.body.appendChild(ghost); th.classList.add('drag'); }
        Object.assign(ghost.style, { left: m.clientX - 32 + 'px', top: m.clientY - 32 + 'px' });
        row.classList.toggle('drop', over(row, m)); saved.classList.toggle('drop', over(saved, m));
      };
      th.onpointerup = th.onpointercancel = u => {
        th.onpointermove = th.onpointerup = th.onpointercancel = null;
        if (ghost) ghost.remove(); th.classList.remove('drag'); row.classList.remove('drop'); saved.classList.remove('drop');
        done(u, !!ghost);
      };
    };
    pics.filter(p => p.on).forEach((p, i) => {
      const th = thumb(p, '', 'drag to move, or down to save it for later');
      th.appendChild(el('span', 'n', String(i + 1)));
      const aside = () => recompose(() => api.wallArrange(order.filter(o => o !== p.path), moved));
      if (order.length > 1) xBtn(th, 'Take it off and save it for later', aside);
      th.onpointerdown = dragFrom(th, (e, dragged) => {
        if (!dragged) return;
        if (order.length > 1 && over(saved, e)) { aside(); return; }
        if (!over(row, e)) return;
        const next = order.filter(o => o !== p.path); next.splice(Math.min(placeIn(e), next.length), 0, p.path);
        if (next.some((o, j) => o !== order[j])) recompose(() => api.wallArrange(next, moved));
      });
      row.appendChild(th);
    });
    { // always: a full saved list loses its oldest, it never blocks adding
      const add = el('div', 'wall-th add' + (ws && ws.adding ? ' on' : ''), '＋');
      add.title = ws && ws.adding ? 'Adding: click pictures in Fluent, or drag them here. Click to stop.' : 'Add pictures: click them in Fluent, or drag them here';
      add.onclick = () => setAdding(!(ws && ws.adding));
      row.appendChild(add);
    }
    q.append(el('p', 'wall-sub', `On the wallpaper (up to ${max})`), row);
    const rest = pics.filter(p => !p.on);
    if (rest.length) {
      for (const p of rest) {
        const th = thumb(p, ' off', 'click or drag up to put it on the wallpaper');
        const putOn = at => order.length >= max ? note(`${max} is the most: take one off first`)
          : recompose(() => { const next = order.slice(); next.splice(at, 0, p.path); return api.wallArrange(next, moved); });
        th.onpointerdown = dragFrom(th, (e, dragged) => { if (!dragged) putOn(order.length); else if (over(row, e)) putOn(Math.min(placeIn(e), order.length)); });
        xBtn(th, 'Remove it from saved for later', () => recompose(() => api.wallArrange(order, moved, all.filter(o => o !== p.path))));
        saved.appendChild(th);
      }
      q.append(el('p', 'wall-sub', `Saved for later (${rest.length}): click or drag one up to put it on, drag one down to save it`), saved);
    }
  }
  // One remake at a time (Shuffle, reorder, ×): Set and S wait for it; a Cancel during it is
  // honoured when it ends.
  let pvBusy = false, pvCancelled = false;
  async function recompose(call) {
    const q = document.querySelector('.wall-pv'); if (!q || pvBusy) return;
    pvBusy = true; pvCancelled = false;
    const off = [...q.querySelectorAll('button')].filter(b => b.textContent !== 'Cancel' && !b.disabled);
    off.forEach(b => { b.disabled = true; });
    q.style.opacity = '.75';
    try {
      const r = await call();
      if (pvCancelled) api.wallPreviewCancel();
      else if (r && r.cancelled) { off.forEach(b => { b.disabled = false; }); q.style.opacity = ''; } // file dialog closed: nothing changed
      else {
        showPreview(r);
        if (r && r.ok && (r.added != null)) note(`Added ${r.added}` + (r.skipped ? ` · ${r.skipped} not added: ${r.poolMax} is the most` : '') + (r.dup ? ` · ${r.dup} already there` : ''));
      }
    } finally { pvBusy = false; }
  }
  const shuffle = () => recompose(() => api.wallShuffle(moved));
  function cancelPreview() { closePanel(); if (pvBusy) pvCancelled = true; else api.wallPreviewCancel(); }
  function setPreview() {
    if (pvBusy) return;
    closePanel();
    apply(api.wallPreviewSet(moved), 'Wallpaper set');
  }
  // Start a shared wallpaper with this picture, whatever its shape.
  async function startWith(path) {
    if (!path) return;
    const r = await preview([path], true);
    if (r && r.ok) setAdding(true);
  }
  // Several pictures at once (Explorer's selection).
  function setMany(paths) {
    const list = [...new Set(paths || [])];
    if (list.length < 2) return set(list[0]);
    if (list.length > 2000) { note('Pick up to 2000 pictures: 10 go on the wallpaper, the rest are saved for later'); return; }
    preview(list);
  }

  function onState(s) {
    if (ws && ws.adding && !(s && s.adding) && autoFolded) { // adding stopped (here or in another window)
      autoFolded = false;
      const pv = document.querySelector('.wall-pv');
      if (pv) { pv.classList.remove('min'); const f = pv.querySelector('.wall-hd button'); if (f) f.textContent = '▾'; }
    }
    ws = s;
    if (!s || !s.mine) closePanel(); // ended, or now shown in another window (that one drives it)
    const add = document.querySelector('.wall-pv .wall-th.add');
    if (add) add.classList.toggle('on', !!(s && s.adding));
    const more = document.querySelector('.wall-pv .wall-more');
    if (more) more.textContent = s && s.adding ? 'Done adding' : 'Add more';
    showBar();
  }
  api.onWallState(onState);
  api.wallState().then(onState); // a window opened while editing
  api.onWallUpdated(r => { if (document.querySelector('.wall-pv') || (ws && ws.mine)) showPreview(r); });
  // KEYS. A question or Recent owns the keyboard (Enter must not also open the selected file).
  // The editor only takes keys while focus is inside it: it floats over a window that stays in
  // use, so typing in the folder behind it must keep working. Esc while adding stops adding.
  const inField = t => t && t.closest && t.closest('input,textarea,select,[contenteditable]');
  document.addEventListener('keydown', e => {
    const q = document.querySelector('.wall-q:not(.wall-pv)');
    if (q) {
      if (e.key === 'Tab') return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key === 'Escape') closeQ();
      else if (e.key === 'Enter') { const f = q.contains(document.activeElement) ? document.activeElement : q.querySelector('.go'); f && f.click(); }
      return;
    }
    const pv = document.querySelector('.wall-pv');
    if (pv && pv.contains(document.activeElement)) {
      if (e.key === 'Tab' || ((e.ctrlKey || e.metaKey) && e.key !== 's' && e.key !== 'S')) return; // Ctrl+W etc. stay the window's
      e.stopImmediatePropagation(); // the folder behind must not act on keys meant for the editor
      if (e.key === 'Escape') { e.preventDefault(); cancelPreview(); }
      else if ((e.key === 's' || e.key === 'S') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); shuffle(); }
      return; // Enter/Space: the focused button's own
    }
    if (ws && ws.adding && e.key === 'Escape' && !inField(e.target) && !document.querySelector('#cbar,#dbar')) {
      e.preventDefault(); e.stopImmediatePropagation(); setAdding(false);
    }
  }, true);

  // RECENT WALLPAPERS: every wallpaper set before. Click one to set it again; ✎ opens it as a
  // preview to drag or shuffle; 🗑 moves it to the Trash.
  async function recent() {
    const r = await api.wallRecent();
    if (!r || !r.ok) { note('Couldn’t list them: ' + ((r && r.error) || 'unknown error')); return; }
    closeQ();
    const q = el('div', 'wall-q wall-rc'), grid = el('div', 'wall-grid');
    // NOW: the wallpaper on the desktop, to change; or a new one from pictures anywhere.
    q.append(el('h3', null, 'Your wallpaper now'));
    const now = el('div', 'wall-now'), side = el('div', 'side');
    if (r.now) { const im = el('img'); im.alt = 'Your wallpaper now'; im.src = r.now.url; now.appendChild(im); }
    side.appendChild(el('p', null, !r.now ? 'No picture wallpaper is set.'
      : r.now.id && r.now.canEdit ? `Made here from ${r.now.count} picture${r.now.count > 1 ? 's' : ''}. Change its pictures, order, crop or zoom.`
      : r.now.id ? 'Its pictures were moved or deleted, so it can’t be changed.' : 'Not set from Fluent, so its pictures aren’t known.'));
    if (r.now && r.now.id && r.now.canEdit) side.appendChild(btn('✎ Edit it', 'go', () => edit(r.now.id)));
    side.appendChild(btn('＋ New wallpaper', r.now && r.now.canEdit ? '' : 'go', async () => {
      if (ws && !confirm('Another wallpaper is being edited. Drop it and start a new one?')) return;
      closeQ(); showPreview(await api.wallNew(), { first: true }); setAdding(true);
    }));
    now.appendChild(side); q.appendChild(now);
    q.append(el('h3', null, 'Recent wallpapers'));
    if (!r.items.length) q.append(el('p', null, 'None yet. Every wallpaper you set shows up here.'));
    for (const it of r.items) {
      const card = el('div', 'wall-card' + (it.current ? ' now' : '')), img = el('img'), meta = el('div', 'meta');
      card.tabIndex = 0;
      img.loading = 'lazy'; img.decoding = 'async'; img.alt = ''; img.src = it.url;
      card.title = it.current ? 'Your wallpaper now' : 'Click to set it as your wallpaper';
      if (it.current) card.append(el('div', 'now-tag', 'Now'));
      const when = it.t ? new Date(it.t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';
      meta.append(el('span', null, (it.count ? `${it.count} picture${it.count > 1 ? 's' : ''} · ` : '') + when));
      const ed = btn('✎', '', ev => { ev.stopPropagation(); edit(it.id); });
      ed.title = it.canEdit ? 'Change it: its pictures, order, crop or zoom' : it.count ? 'Some of its pictures were moved or deleted' : 'Made before Fluent kept its pictures';
      ed.disabled = !it.canEdit; if (!it.canEdit) ed.style.opacity = '.4';
      const rm = btn('🗑', '', async ev => {
        ev.stopPropagation();
        const x = await api.wallRecentRemove(it.id);
        if (x && x.ok) recent(); else note('Not removed: ' + ((x && x.error) || 'unknown error'));
      });
      rm.title = 'Remove it (moves it to the Trash)';
      meta.append(ed, rm);
      card.append(img, meta);
      card.onclick = async () => {
        if (it.current) return;
        closeQ(); await apply(api.wallRecentSet(it.id), 'Wallpaper set');
      };
      grid.append(card);
    }
    if (r.items.length) q.append(grid);
    const row = el('div', 'row'); row.append(btn('Close', 'go', closeQ));
    q.append(row); document.body.appendChild(q);
    (q.querySelector('.wall-card') || row.lastChild).focus();
  }

  // Saved for later from Explorer's right-click: no wallpaper needs to be open.
  async function save(paths) {
    const r = await api.wallSave(paths);
    note(r && r.ok ? (r.added ? `Saved ${r.added} for later · ${r.total} saved` : `Already saved · ${r.total} saved`) : 'Not saved: ' + ((r && r.error) || 'unknown error'));
  }
  async function edit(id) {
    if (ws && !confirm('Another wallpaper is being edited. Drop it and open this one?')) return;
    closeQ(); note('Making a preview…');
    const r = await api.wallRecentEdit(id);
    showPreview(r, { first: true });
    if (r && r.ok && r.missing) note(r.missing > 1 ? `${r.missing} of its pictures were moved or deleted, so they’re left out` : 'One of its pictures was moved or deleted, so it’s left out');
  }

  window.Wall = { set, setMany, startWith, pick, addPaths, save, recent, picking: () => !!(ws && ws.adding), editing: () => !!ws, refreshBar: showBar };

  // Go to source: open the page/post a picture was saved from (see main.js, GO TO SOURCE).
  window.openSource = async path => {
    if (!path) return;
    const r = await api.openSource(path);
    if (!r || !r.ok) note('Couldn’t look it up: ' + ((r && r.error) || 'unknown error'));
    else if (!r.found) note('No source is recorded for this picture');
    else note('Opening the source in your browser');
  };
})();
