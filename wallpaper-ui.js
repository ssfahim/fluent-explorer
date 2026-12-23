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
.wall-pv{max-width:88vw}.wall-stage{position:relative;width:fit-content;margin:0 auto 12px;border-radius:6px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.5)}
.wall-stage>img{display:block;max-width:82vw;max-height:62vh}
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

  let picking = null; // {name} while a first picture waits for its partner
  let noteTmr = 0;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls, fn) => { const b = el('button', cls, text); b.onclick = fn; return b; };

  function note(text) {
    document.querySelectorAll('.wall-note').forEach(n => n.remove());
    const n = el('div', 'wall-note', text); document.body.appendChild(n);
    clearTimeout(noteTmr); noteTmr = setTimeout(() => n.remove(), 3500);
  }
  const closeQ = () => document.querySelectorAll('.wall-q').forEach(q => q.remove());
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
      btn('Pick more to go beside it', 'go', async () => { closeQ(); const r = await api.wallPickStart(path); if (!r || !r.ok) note('Couldn’t start: ' + ((r && r.error) || 'unknown error')); })
    );
    q.appendChild(row); document.body.appendChild(q);
    row.lastChild.focus();
  }

  async function set(path) {
    if (!path) return;
    const i = await api.wallInspect(path);
    if (!i || !i.ok) { note('Can’t use this picture: ' + ((i && i.error) || 'unreadable')); return; }
    if (i.fills) { preview([path]); return; }
    ask(path, i.w === i.h || Math.abs(i.w - i.h) / Math.max(i.w, i.h) < 0.05 ? 'square' : i.w > i.h ? 'not wide enough' : 'portrait');
  }

  // Pictures for a shared wallpaper are picked one click at a time, in any Fluent window.
  function showBar() {
    document.querySelectorAll('.wall-bar').forEach(b => b.remove());
    if (!picking) return;
    const bar = el('div', 'wall-bar'), n = picking.count || 1, max = picking.max || 24;
    bar.appendChild(el('span', null, n >= max
      ? `${n} picked (the most) — set it`
      : `${n} picked — click ${n < 2 ? 'a picture' : 'more pictures'} to add (up to ${max})`));
    if (typeof window.wallCurrent === 'function' && n < max) // Photos: the picture on screen
      bar.appendChild(btn('Add the one shown', '', () => { const c = window.wallCurrent(); if (c) pick(c); else note('Open a picture first, or click one in the gallery'); }));
    const go = btn(`Set wallpaper (${n})`, 'go', done); go.disabled = n < 2; if (n < 2) go.style.opacity = '.45';
    bar.append(go, btn('Undo last', '', () => api.wallPickUndo()), btn('Cancel', '', () => api.wallPickCancel()));
    document.body.appendChild(bar);
  }
  async function pick(path) {
    if (!picking || !path) return false;
    const r = await api.wallPickAdd(path);
    if (!r || !r.ok) note('Not added: ' + ((r && r.error) || 'unknown error'));
    return true; // the click was a pick either way; never also select or open it
  }
  async function done() {
    if (!picking || picking.count < 2) return;
    const r = await api.wallPickDone();
    if (r && r.ok) preview(r.paths); else note('Couldn’t finish: ' + ((r && r.error) || 'unknown error'));
  }
  // SEE IT FIRST: the finished wallpaper, then Set (Enter), Shuffle (S, 2+ pictures) or Cancel (Esc).
  async function preview(paths) {
    note('Making a preview…');
    showPreview(await api.wallPreview(paths));
  }
  function showPreview(r) {
    closeQ();
    document.querySelectorAll('.wall-note').forEach(n => n.remove());
    if (!r || !r.ok) { api.wallPreviewCancel(); note('Couldn’t make the wallpaper: ' + ((r && r.error) || 'unknown error')); return; }
    const q = el('div', 'wall-q wall-pv'), img = el('img');
    img.src = r.url; img.alt = 'Wallpaper preview';
    moved = {};
    const wrap = el('div', 'wall-stage'); wrap.appendChild(img);
    const n = cells(wrap, r);
    q.appendChild(wrap);
    if ((r.pics || []).length) strip(q, r);
    q.append(el('p', null, (r.count > 1 ? `Your wallpaper with ${r.count} pictures${aside(r)}. Drag the small ones to reorder, × to set one aside, or Shuffle.` : `Your wallpaper${aside(r)}.`)
      + (n ? ` Drag ${r.count > 1 ? 'a picture' : 'it'} to move it; scroll on it (or + −) to zoom in or out.` : '')));
    const row = el('div', 'row');
    row.append(btn('Cancel', '', cancelPreview));
    if (r.count > 1) row.append(btn('Shuffle', '', shuffle));
    row.append(btn('Set wallpaper', 'go', setPreview));
    q.appendChild(row); document.body.appendChild(q);
    row.lastChild.focus();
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
  const aside = r => { const k = (r.pics || []).filter(p => !p.on).length; return k ? `, ${k} set aside` : ''; };
  function strip(q, r) {
    const pics = r.pics, max = r.max || 10;
    const order = pics.filter(p => p.on).map(p => p.path), all = pics.map(p => p.path);
    const row = el('div', 'wall-strip'), off = el('div', 'wall-strip');
    const thumb = (p, cls, tip) => {
      const th = el('div', 'wall-th' + cls), img = el('img');
      img.alt = ''; img.draggable = false; if (p.url) img.src = p.url;
      th.title = p.name + ' — ' + tip; th.appendChild(img); return th;
    };
    const xBtn = (th, tip, fn) => { const x = btn('×', '', e => { e.stopPropagation(); fn(); }); x.title = tip; x.onpointerdown = e => e.stopPropagation(); th.appendChild(x); };
    pics.filter(p => p.on).forEach((p, i) => {
      const th = thumb(p, '', 'drag to move');
      th.appendChild(el('span', 'n', String(i + 1)));
      if (order.length > 1) xBtn(th, 'Set it aside (keep it to choose later)', () => recompose(() => api.wallArrange(order.filter(o => o !== p.path), moved)));
      th.onpointerdown = e => {
        if (e.button !== 0 || pvBusy) return;
        e.preventDefault(); th.setPointerCapture(e.pointerId); th.classList.add('drag');
        const x0 = e.clientX, y0 = e.clientY, homes = [...row.querySelectorAll('.wall-th:not(.add)')].map(o => o.getBoundingClientRect());
        let to = i;
        th.onpointermove = m => {
          th.style.transform = `translate(${m.clientX - x0}px,${m.clientY - y0}px)`;
          let best = Infinity; // the place whose centre is nearest the pointer
          homes.forEach((h, j) => { const d = Math.hypot(m.clientX - h.left - h.width / 2, m.clientY - h.top - h.height / 2); if (d < best) { best = d; to = j; } });
        };
        th.onpointerup = th.onpointercancel = () => {
          th.onpointermove = th.onpointerup = th.onpointercancel = null;
          th.style.transform = ''; th.classList.remove('drag');
          if (to === i) return;
          const next = order.slice(); next.splice(i, 1); next.splice(to, 0, p.path);
          recompose(() => api.wallArrange(next, moved));
        };
      };
      row.appendChild(th);
    });
    if (all.length < (r.poolMax || 24)) {
      const add = el('div', 'wall-th add', '＋'); add.title = 'Add pictures from anywhere';
      add.onclick = () => recompose(() => api.wallAdd(moved), true);
      row.appendChild(add);
    }
    q.append(el('p', 'wall-sub', `On the wallpaper (up to ${max})`), row);
    const rest = pics.filter(p => !p.on);
    if (rest.length) {
      for (const p of rest) {
        const th = thumb(p, ' off', 'click to put it on the wallpaper');
        th.onclick = () => order.length >= max ? note(`${max} is the most: set one aside first`)
          : recompose(() => api.wallArrange([...order, p.path], moved));
        xBtn(th, 'Drop it from the list', () => recompose(() => api.wallArrange(order, moved, all.filter(o => o !== p.path))));
        off.appendChild(th);
      }
      q.append(el('p', 'wall-sub', 'Set aside: click one to put it on'), off);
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
  function cancelPreview() { closeQ(); if (pvBusy) pvCancelled = true; else api.wallPreviewCancel(); }
  function setPreview() {
    if (pvBusy) return;
    closeQ();
    apply(api.wallPreviewSet(moved), 'Wallpaper set');
  }
  // Start a shared wallpaper with this picture, whatever its shape.
  async function startWith(path) {
    if (!path) return;
    const r = await api.wallPickStart(path);
    if (!r || !r.ok) note('Couldn’t start: ' + ((r && r.error) || 'unknown error'));
  }
  // Several pictures at once (Explorer's selection).
  function setMany(paths) {
    const list = [...new Set(paths || [])];
    if (list.length < 2) return set(list[0]);
    if (list.length > 24) { note('Pick up to 24 pictures: 10 go on the wallpaper, the rest wait to be chosen'); return; }
    preview(list);
  }

  api.onWallPicking(s => { picking = s; showBar(); });
  api.wallPickState().then(s => { picking = s; showBar(); }); // a window opened while picking
  // Esc answers the question or ends the pick before the window's own keys see it.
  // While the question is open it owns the keyboard (Enter must not also open the selected file).
  document.addEventListener('keydown', e => {
    const q = document.querySelector('.wall-q');
    if (q) {
      if (e.key === 'Tab') return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key === 'Escape') { if (q.classList.contains('wall-pv')) cancelPreview(); else closeQ(); }
      else if ((e.key === 's' || e.key === 'S') && q.classList.contains('wall-pv') && !e.ctrlKey && !e.metaKey) shuffle();
      else if (e.key === 'Enter') { const f = q.contains(document.activeElement) ? document.activeElement : q.querySelector('.go'); f && f.click(); }
    } else if (picking && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); api.wallPickCancel(); }
    // A focused button or text field keeps its own Enter.
    else if (picking && e.key === 'Enter' && !document.querySelector('#cbar,#dbar') && !(e.target.closest && e.target.closest('button,input,textarea,select,[contenteditable]'))) { e.preventDefault(); e.stopImmediatePropagation(); done(); }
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
    side.appendChild(btn('＋ New wallpaper…', r.now && r.now.canEdit ? '' : 'go', async () => {
      closeQ(); const x = await api.wallNew();
      if (x && x.cancelled) recent(); else showPreview(x);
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

  async function edit(id) {
    closeQ(); note('Making a preview…');
    const r = await api.wallRecentEdit(id);
    showPreview(r);
    if (r && r.ok && r.missing) note(r.missing > 1 ? `${r.missing} of its pictures were moved or deleted, so they’re left out` : 'One of its pictures was moved or deleted, so it’s left out');
  }

  window.Wall = { set, setMany, startWith, pick, recent, picking: () => !!picking, refreshBar: showBar };

  // Go to source: open the page/post a picture was saved from (see main.js, GO TO SOURCE).
  window.openSource = async path => {
    if (!path) return;
    const r = await api.openSource(path);
    if (!r || !r.ok) note('Couldn’t look it up: ' + ((r && r.error) || 'unknown error'));
    else if (!r.found) note('No source is recorded for this picture');
    else note('Opening the source in your browser');
  };
})();
