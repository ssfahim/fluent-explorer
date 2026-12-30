// Set as wallpaper — shared by the Explorer and Photos windows and the wallpaper editor window.
// Every picture asks first: use it alone, or put it with other pictures. The editor is its own
// window (wallpaper.html); Explorer and Photos add pictures to it (click while adding, drag onto
// it, right-click) and show the adding bar. The main process holds the wallpaper being edited
// and tells every window.
(() => {
  const ED = document.documentElement.dataset.wallEditor === '1'; // this is the editor window
  const css = `
.wall-q,.wall-bar,.wall-note{position:fixed;left:50%;transform:translateX(-50%);z-index:9999;font:13px 'Segoe UI Variable','Segoe UI',Ubuntu,'Noto Sans',system-ui,sans-serif;color:#fff;background:rgba(32,32,32,.97);border:1px solid rgba(255,255,255,.12);border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.5)}
.wall-q{top:50%;transform:translate(-50%,-50%);padding:18px 20px;max-width:440px}
.wall-q p{margin:0 0 14px;line-height:1.45}.wall-q .row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
.wall-bar{bottom:28px;display:flex;align-items:center;gap:10px;padding:10px 12px 10px 16px}
.wall-note{bottom:28px;padding:9px 16px;pointer-events:none}
.wall-q button,.wall-bar button{height:30px;padding:0 14px;border-radius:6px;border:0;color:#fff;background:rgba(255,255,255,.1);cursor:pointer;font:inherit}
.wall-q button:hover,.wall-bar button:hover{background:rgba(255,255,255,.18)}
.wall-q.wall-pv{position:fixed;inset:0;transform:none;padding:0;max-width:none;border:0;border-radius:0;box-shadow:none;background:#1c1c1c;display:flex;flex-direction:column}
.wall-bd{flex:1;min-height:0;display:flex;flex-direction:column;padding:14px 18px}
.wall-pv.drop{outline:3px dashed #0078d4;outline-offset:-3px}
.wall-stage{position:relative;width:fit-content;margin:0 auto 12px;border-radius:6px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.5);flex:none}
.wall-stage>img{display:block;max-width:100%;max-height:44vh}
.wall-empty{padding:40px 16px;margin-bottom:12px;border:2px dashed rgba(255,255,255,.2);border-radius:8px;text-align:center;color:rgba(255,255,255,.7);line-height:1.5}
.wall-saved{--ts:120px;flex:1;min-height:120px;overflow:auto;padding:2px;margin:0 -2px 12px;align-content:flex-start}.wall-saved.drop,.wall-strip.drop{outline:2px dashed #0078d4;outline-offset:2px;border-radius:6px}
.wall-saved .wall-th{width:var(--ts);height:var(--ts)}
.wall-th.before{box-shadow:-5px 0 0 #0078d4}
.wall-tray{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;margin:0 0 10px;border:1px dashed rgba(240,160,32,.55);border-radius:8px;background:#232019}
.wall-tray.drop{outline:2px solid #f0a020;outline-offset:1px}.wall-tray>b{font-weight:600;color:#f0c060}
.wall-tray .hint{color:rgba(255,255,255,.55);font-size:12px}.wall-tray .pics{display:flex;gap:6px;flex-wrap:wrap;flex:1;min-width:0}
.wall-tray .sth{position:relative;width:56px;height:56px;border-radius:5px;overflow:hidden;background:#111;cursor:pointer;outline:1px solid rgba(240,160,32,.6)}
.wall-tray .sth img{width:100%;height:100%;object-fit:cover;pointer-events:none}
.wall-q .wall-tray .sth button{position:absolute;top:1px;right:1px;width:18px;height:18px;padding:0;border-radius:50%;background:rgba(0,0,0,.75);font-size:12px;line-height:18px}
.wall-q .wall-tray .grip{cursor:grab;touch-action:none;background:#7a5208}.wall-q .wall-tray .grip:hover{background:#a06c0a}
.wall-pv.page .wall-tray{position:sticky;top:0;z-index:3}
.wall-th.staged{outline:2px dashed #f0a020;outline-offset:-2px}
.wall-q .wall-th button.stg{right:auto;left:2px;font-size:14px}.wall-q .wall-th.staged button.stg{background:#f0a020;color:#000}
.wall-pv.page{overflow:auto}.wall-pv.page .wall-bd{flex:none;min-height:auto}.wall-pv.page .wall-saved{flex:none;overflow:visible;min-height:0}
.wall-pv.page .wall-bd>.row{position:sticky;bottom:0;z-index:4;background:#1c1c1c;margin:0 -18px -14px;padding:10px 18px 12px;border-top:1px solid rgba(255,255,255,.08)}
.wall-q .row .wall-pg{margin-right:auto}
.wall-subrow{display:flex;align-items:center;gap:10px;margin:0 0 6px}.wall-subrow .wall-sub{margin:0;flex:1}
.wall-subrow label{display:flex;align-items:center;gap:6px;font-size:12px;color:rgba(255,255,255,.6)}
.wall-lb{position:fixed;inset:0;z-index:10002;background:rgba(0,0,0,.94);display:flex;flex-direction:column;font:13px 'Segoe UI Variable','Segoe UI',Ubuntu,'Noto Sans',system-ui,sans-serif;color:#fff}
.wall-lb .box{flex:1;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;cursor:zoom-in}
.wall-lb.full .box{overflow:auto;display:block;cursor:zoom-out}.wall-lb.full .box img{max-width:none;max-height:none;margin:auto;display:block}
.wall-lb .box img{max-width:100%;max-height:100%;object-fit:contain}
.wall-lb .cap{display:flex;gap:14px;align-items:center;padding:8px 14px;color:rgba(255,255,255,.8)}.wall-lb .cap span:first-child{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wall-lb button{height:28px;padding:0 12px;border-radius:6px;border:0;color:#fff;background:rgba(255,255,255,.12);cursor:pointer;font:inherit}.wall-lb button:hover{background:rgba(255,255,255,.22)}
.wall-th.ghost{position:fixed;z-index:10001;pointer-events:none;opacity:.85;outline-color:#0078d4}
.wall-th.add.on{outline:2px solid #0078d4;color:#fff;background:rgba(0,120,212,.25)}
.wall-cell{position:absolute;overflow:hidden;cursor:grab;touch-action:none}.wall-cell:active{cursor:grabbing}
.wall-cell:hover{outline:2px solid #0078d4;outline-offset:-2px;z-index:1}
.wall-cell img{position:absolute;max-width:none;pointer-events:none;user-select:none}
.wall-cell.sel{outline:2px solid #fff;outline-offset:-2px;z-index:1}
.wall-tools{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:0 auto 10px;max-width:100%}
.wall-tools .grp{display:flex;align-items:center;gap:4px}.wall-tools .lab{opacity:.7;margin-right:2px}
.wall-q .wall-tools button{height:26px;padding:0 9px}.wall-tools .ic{width:16px;height:16px;vertical-align:-3px}.wall-q .wall-tools button.on{background:#0078d4}
.wall-tools input[type=range]{width:110px;accent-color:#0078d4}.wall-tools .val{min-width:42px;opacity:.85;font-variant-numeric:tabular-nums}
.wall-zoom{position:absolute;right:4px;bottom:4px;display:none;gap:3px}.wall-cell:hover .wall-zoom{display:flex}
.wall-zoom button{width:24px;height:24px;padding:0;border-radius:5px;border:0;color:#fff;background:rgba(0,0,0,.7);cursor:pointer;font:15px/1 system-ui,sans-serif}
.wall-zoom button:hover{background:#0078d4}
.wall-strip{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}
.wall-th{position:relative;width:84px;height:84px;border-radius:6px;overflow:hidden;background:#111;cursor:grab;touch-action:none;outline:2px solid rgba(255,255,255,.15);flex:none}
.wall-th.drag{cursor:grabbing;z-index:2;outline-color:#0078d4;box-shadow:0 4px 14px rgba(0,0,0,.6)}
.wall-th img{width:100%;height:100%;object-fit:cover;pointer-events:none;user-select:none}
.wall-th .n{position:absolute;left:3px;bottom:3px;min-width:16px;padding:0 4px;border-radius:8px;background:rgba(0,0,0,.7);font-size:11px;text-align:center}
.wall-q .wall-th button{position:absolute;top:2px;right:2px;width:20px;height:20px;padding:0;border-radius:50%;background:rgba(0,0,0,.75);font-size:13px;line-height:20px}
.wall-q .wall-th button:hover{background:#c42b1c}
.wall-th .tag{position:absolute;left:3px;right:3px;bottom:3px;padding:1px 6px;border-radius:7px;background:#0078d4;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wall-saved .wall-th.onw{outline-color:#0078d4}
.wall-th.off{cursor:pointer}.wall-th.off:hover{outline-color:#0078d4}
.wall-th.add{display:flex;align-items:center;justify-content:center;cursor:pointer;background:transparent;outline:2px dashed rgba(255,255,255,.3);font-size:26px;color:rgba(255,255,255,.7)}
.wall-th.add:hover{outline-color:#0078d4;color:#fff}
.wall-sub{margin:0 0 6px;font-size:12px;color:rgba(255,255,255,.6)}
.wall-step{display:flex;align-items:center;gap:8px}.wall-step span{font-size:12px;color:rgba(255,255,255,.6)}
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

  let ws = null; // the wallpaper being edited, from main: {editing, mine, adding, count, poolCount, max, poolMax}
  let noteTmr = 0, setting = false;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls, fn) => { const b = el('button', cls, text); b.onclick = fn; return b; };

  function note(text) {
    document.querySelectorAll('.wall-note').forEach(n => n.remove());
    const n = el('div', 'wall-note', text); document.body.appendChild(n);
    clearTimeout(noteTmr); noteTmr = setTimeout(() => n.remove(), 3500);
  }
  const closeQ = () => document.querySelectorAll('.wall-q:not(.wall-pv)').forEach(q => q.remove()); // questions, Recent
  async function apply(promise, done) {
    note('Setting the wallpaper…');
    const r = await promise;
    note(r && r.ok ? done : 'Couldn’t set the wallpaper: ' + ((r && r.error) || 'unknown error'));
    return r;
  }

  // ASK FIRST, whatever its shape: use it alone, put it with other pictures (each one dragged and
  // zoomed in its own space), or add it to the wallpaper being edited. Esc closes, Enter = the
  // blue one: alone for a wide picture, with others for a narrow one.
  function ask(path, text, alone) {
    closeQ();
    const q = el('div', 'wall-q'), row = el('div', 'row');
    q.appendChild(el('p', null, text));
    const solo = btn('Use it alone', alone ? 'go' : '', () => { closeQ(); preview([path]); });
    const more = btn('Put it with other pictures', alone ? '' : 'go', () => { closeQ(); startWith(path); });
    row.append(btn('Cancel', '', closeQ));
    if (ws) row.append(btn('Add to the one being edited', '', () => { closeQ(); addPaths([path]); }));
    row.append(alone ? more : solo, alone ? solo : more);
    q.appendChild(row); document.body.appendChild(q);
    row.lastChild.focus();
  }

  async function set(path) {
    if (!path) return;
    if (ws && ws.adding) { pick(path); return; } // W in Photos while adding: add the one shown
    const i = await api.wallInspect(path);
    if (!i || !i.ok) { note('Can’t use this picture: ' + ((i && i.error) || 'unreadable')); return; }
    if (i.fills) ask(path, 'This picture is wide, so it fills your screen on its own. Use it alone, or put it with other pictures? With others you can drag and zoom each one.', true);
    else ask(path, `This picture is ${i.w === i.h || Math.abs(i.w - i.h) / Math.max(i.w, i.h) < 0.05 ? 'square' : i.w > i.h ? 'not wide enough' : 'portrait'}, so on its own it won’t fill your screen. Use it alone (in the middle, on black), or put it with other pictures?`, false);
  }

  // ADDING: while on, a click on a picture in ANY Fluent window adds it to the wallpaper being
  // edited (and so does dragging it onto the wallpaper window, or right-click). Explorer and
  // Photos show a bar saying so, with Browse… for folders no Fluent window shows.
  function showBar() {
    document.querySelectorAll('.wall-bar').forEach(b => b.remove());
    if (ED || !ws || !ws.adding) return;
    const bar = el('div', 'wall-bar');
    bar.appendChild(el('span', null, `Adding pictures: click them, or drag them onto the wallpaper window · ${ws.count} on it, ${ws.poolCount - ws.count} saved for later`));
    if (typeof window.wallCurrent === 'function') // Photos: the picture on screen
      bar.appendChild(btn('Add the one shown', '', () => { const c = window.wallCurrent(); if (c) pick(c); else note('Open a picture first, or click one in the gallery'); }));
    bar.append(btn('Browse…', '', browse), btn('Show the wallpaper', '', () => api.wallEditorShow()), btn('Done adding', 'go', () => setAdding(false)));
    document.body.appendChild(bar);
  }
  const setAdding = on => api.wallAdding(on);
  async function pick(path) {
    if (!ws || !ws.adding || !path) return false;
    addPaths([path]);
    return true; // the click was a pick; never also select or open it
  }
  // Add pictures to the wallpaper being edited (or start one). The wallpaper window redraws:
  // from the answer when the add came from it, from main's wall:updated when it came from elsewhere.
  async function addPaths(paths) {
    const r = await api.wallAddPaths(paths);
    if (r && r.cancelled) return; // the edit ended meanwhile
    if (!r || !r.ok) { note('Not added: ' + ((r && r.error) || 'unknown error')); return; }
    if (ED && !r.nochange) showPreview(r);
    added(r);
  }
  function added(r) {
    if (!r || r.added == null) return;
    const parts = [r.added ? `Added ${r.added}` : 'Nothing added'];
    if (r.dup) parts.push(`${r.dup} already in it`);
    if (r.skipped) parts.push(`${r.skipped} not added: ${r.poolMax} is the most`);
    if (r.bad) parts.push(`${r.bad} not a picture`);
    note(parts.join(' · '));
  }
  async function browse() {
    const r = await api.wallAdd();
    if (!r || r.cancelled) return;
    if (!r.ok) { note('Not added: ' + (r.error || 'unknown error')); return; }
    if (ED && !r.nochange) showPreview(r);
    added(r);
  }
  // SEE IT FIRST: the finished wallpaper opens in the wallpaper window, to Set, Shuffle or Cancel.
  async function preview(paths, adding) {
    if (ws && !confirm('Another wallpaper is being edited. Drop it and start this one?')) return;
    note('Opening the wallpaper window…');
    const r = await api.wallPreview(paths, adding);
    showPreview(r);
    return r;
  }
  // THE EDITOR fills the wallpaper window: the wallpaper, the pictures on it, then everything
  // saved for later in a grid that takes the rest of the window. Explorer and Photos never show
  // it: there a failure is told, and the window shows the rest. A redraw keeps where the saved
  // list was scrolled to, and thumbnails already loaded show at once.
  const thumbs = new Map(); // path -> small thumbnail url
  function showPreview(r, opts = {}) {
    if (!r || r.cancelled) return;
    if (!ED) {
      document.querySelectorAll('.wall-note').forEach(n => n.remove());
      if (!r.ok) { api.wallPreviewCancel(); note('Couldn’t make the wallpaper: ' + (r.error || 'unknown error')); }
      return;
    }
    if (!r.ok) { note('Couldn’t make the wallpaper: ' + (r.error || 'unknown error')); return; } // the last one stays
    const old = document.querySelector('.wall-pv'), oldSaved = old && old.querySelector('.wall-saved');
    const scroll = old ? (pageView ? old.scrollTop : oldSaved ? oldSaved.scrollTop : 0) : 0;
    closeQ(); if (old) old.remove();
    document.title = r.count ? `Wallpaper · ${r.count} picture${r.count > 1 ? 's' : ''}` : 'New wallpaper';
    const q = el('div', 'wall-q wall-pv'), body = el('div', 'wall-bd');
    // Pictures dragged in from Explorer, Photos or another app.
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
      // Its size before it loads, so the saved list below keeps where it was scrolled to.
      Object.assign(img.style, { aspectRatio: `${r.W} / ${r.H}`, width: `min(calc(100vw - 36px), calc(44vh * ${r.W / r.H}))` });
      const wrap = el('div', 'wall-stage'); wrap.appendChild(img);
      n = cells(wrap, r);
      body.appendChild(wrap);
      if (r.count) body.appendChild(tools(r));
    } else body.appendChild(el('div', 'wall-empty', 'No pictures yet. Click pictures in Explorer or Photos to add them, or drag them here.'));
    strip(body, r);
    body.append(el('p', 'wall-txt', (r.count > 1 ? `Your wallpaper with ${r.count} pictures${aside(r)}. Drag the small ones to reorder, × to save one for later, or Shuffle.` : `Your wallpaper${aside(r)}.`)
      + (n ? ` Drag ${r.count > 1 ? 'a picture' : 'it'} to move it; scroll on it (or + −) to zoom in or out.` : '')
      + (r.count ? ` ${r.count > 1 ? 'Click a picture, then turn, straighten or squeeze it with the tools under the wallpaper' : 'Turn, straighten or squeeze it with the tools under the wallpaper'}.` : '')
      + ' Ctrl+click any picture to see it full size.'));
    const row = el('div', 'row');
    // Full-page sorting: the whole window scrolls like a document, the saved pictures at full
    // height, to sort a long list; Done sorting goes back to this view.
    const pg = btn(pageView ? 'Done sorting' : 'Full-page sorting', 'wall-pg', () => setPage(!pageView));
    pg.title = 'Scroll the whole window to sort all the saved pictures; while dragging, it scrolls by itself near the top or bottom';
    row.append(pg, btn('Cancel', '', cancelPreview));
    // Add more: the same as ＋ in the pictures row; reads "Done adding" while adding is on.
    const more = btn(ws && ws.adding ? 'Done adding' : 'Add more', 'wall-more', () => setAdding(!(ws && ws.adding)));
    more.title = 'Add pictures: click them in Explorer or Photos, or drag them here';
    row.append(more, btn('Browse…', '', browse));
    if (r.count > 1) row.append(btn('Shuffle', '', shuffle));
    const go = btn('Set wallpaper', 'go', setPreview); go.disabled = !r.count; if (!r.count) go.style.opacity = '.45';
    row.append(go);
    body.appendChild(row);
    q.append(body); if (pageView) q.classList.add('page'); document.body.appendChild(q);
    const saved = q.querySelector('.wall-saved');
    if (pageView) q.scrollTop = scroll; else if (saved) saved.scrollTop = scroll;
    // Focus only on opening: a picture added from another window must not leave Enter waiting to set it.
    if (opts.first && r.count) go.focus();
  }
  let pageView = false; // full-page sorting, for this window only
  function setPage(on) {
    const q = document.querySelector('.wall-pv'); if (!q) return;
    pageView = on; q.classList.toggle('page', on);
    const pg = q.querySelector('.wall-pg'); if (pg) pg.textContent = on ? 'Done sorting' : 'Full-page sorting';
    const head = q.querySelector('.wall-subrow'), saved = q.querySelector('.wall-saved');
    if (on) { if (head) q.scrollTop = head.offsetTop - 8; } // straight to the saved pictures
    else { q.scrollTop = 0; if (saved) saved.scrollTop = 0; }
  }
  // DRAG AND ZOOM: each picture gets a layer over its space in the preview, showing the same
  // picture at the same place. Dragging moves it inside its space; the wheel (or + −) zooms it,
  // around the pointer, from "the whole picture shows" (black around it) to 4x. Where it ends
  // up goes to Set and Shuffle as { path: { fx, fy, z } }. Sizes are in % of the preview.
  const ZMAX = 4;
  let moved = {};
  let cellOf = {}; // path -> { cell, pic, pos() } of the pictures drawn over the preview
  function cells(wrap, r) {
    cellOf = {};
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
      const pos = () => {
        const dx = c.w - c.sw * z, dy = c.h - c.sh * z;
        return { fx: Math.abs(dx) > 0.5 ? X / dx : 0.5, fy: Math.abs(dy) > 0.5 ? Y / dy : 0.5, z };
      };
      const keep = () => {
        moved[c.path] = { ...shapes[c.path], ...pos() };
        api.wallFocus({ [c.path]: moved[c.path] }); // kept in main too, so an add elsewhere keeps it
      };
      cellOf[c.path] = { cell, pic, pos };
      const zoomTo = (z2, mx = c.w / 2, my = c.h / 2) => { // mx/my: the point that stays put
        z2 = Math.min(ZMAX, Math.max(zMin, z2)); if (Math.abs(z2 - z) < 1e-6) return;
        X = mx - (mx - X) * z2 / z; Y = my - (my - Y) * z2 / z; z = z2; put(); keep();
      };
      put();
      pic.alt = ''; pic.draggable = false;
      pic.onerror = () => cell.remove();
      pic.src = c.url; cell.appendChild(pic);
      cell.title = 'Drag to move this picture; scroll to zoom; Ctrl+click to see it full size';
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
      if (c.path === sel) cell.classList.add('sel');
      cell.onpointerdown = e => {
        if (e.button !== 0) return;
        if (e.ctrlKey || e.metaKey) { e.preventDefault(); lightbox(c.path); return; } // see it full size
        select(c.path);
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
  // TOOLS under the wallpaper. Layout: Auto (rows chosen to cut off the least), Side by side (one
  // row, every picture as wide as the others, whatever its shape) or Top to bottom. For the
  // selected picture (click one; the first at the start): turn it a quarter, mirror it,
  // straighten it (-45..45 degrees, cut to the biggest upright part so no black corners show)
  // and squeeze it (0-100 %: drawn partway to its space's shape, so less is cut off). A slider
  // remakes the wallpaper when let go; the tilt is shown on the picture while it moves.
  let sel = null, shapes = {}, onPaths = [], remakeT = 0;
  const dirty = new Set(); // changed since the last remake: only these are pinned where they are
  const fresh = new Set(); // turned, mirrored or straightened: it shows something else, so it is placed anew
  const T = () => window.FxTurn;
  function select(p) {
    if (p === sel) return;
    sel = p;
    for (const [k, v] of Object.entries(cellOf)) v.cell.classList.toggle('sel', k === p);
    const t = document.querySelector('.wall-tools'); if (t) t.replaceWith(tools(lastR));
  }
  const focusOf = p => (fresh.has(p) ? { ...shapes[p] } : { ...(moved[p] || {}), ...(cellOf[p] ? cellOf[p].pos() : {}), ...shapes[p] });
  function remake() { // after the last change settles; waits for a remake already running
    clearTimeout(remakeT);
    remakeT = setTimeout(() => {
      if (pvBusy) { remake(); return; }
      const f = changes();
      recompose(() => api.wallArrange(onPaths.slice(), f));
    }, 250);
  }
  // Drags plus every turn not yet remade; taking them clears the list.
  function changes() {
    const f = { ...moved }; for (const p of dirty) if (onPaths.includes(p)) f[p] = focusOf(p);
    dirty.clear(); fresh.clear(); clearTimeout(remakeT);
    return f;
  }
  function setShape(p, patch, now) {
    shapes[p] = T().shapeOf({ ...shapes[p], ...patch }); dirty.add(p);
    if (['r', 't', 'm'].some(k => k in patch)) fresh.add(p);
    if (moved[p]) moved[p] = focusOf(p); // a drag kept for Set must not carry the old shape
    api.wallFocus({ [p]: focusOf(p) });
    if (now) remake();
  }
  let lastR = null;
  function tools(r) {
    lastR = r;
    onPaths = (r.pics || []).filter(x => x.on).map(x => x.path);
    const was = shapes; shapes = {};
    for (const x of (r.pics || []).filter(x => x.on)) shapes[x.path] = dirty.has(x.path) && was[x.path] ? was[x.path] : T().shapeOf(x.shape);
    if (!onPaths.includes(sel)) sel = onPaths[0] || null;
    for (const [k, v] of Object.entries(cellOf)) v.cell.classList.toggle('sel', k === sel);
    const bar = el('div', 'wall-tools');
    if (r.count > 1) {
      const g = el('div', 'grp'); g.appendChild(el('span', 'lab', 'Layout'));
      for (const [m, t, tip] of [['auto', 'Auto', 'Rows chosen so the least is cut off'],
        ['row', 'Side by side', 'All in one row, each as wide as the others: wide pictures are cropped or squeezed to fit'],
        ['col', 'Top to bottom', 'One picture per row']]) {
        const b = btn(t, (r.layout || 'auto') === m ? 'on' : '', () => { if ((r.layout || 'auto') !== m) recompose(() => api.wallLayout(m, moved)); });
        b.title = tip; b.setAttribute('aria-pressed', String((r.layout || 'auto') === m)); g.appendChild(b);
      }
      bar.appendChild(g);
    }
    if (!sel) return bar;
    const sh = shapes[sel], i = onPaths.indexOf(sel);
    const g = el('div', 'grp');
    g.appendChild(el('span', 'lab', r.count > 1 ? `Picture ${i + 1}` : 'Picture'));
    const turnBy = d => setShape(sel, { r: (((shapes[sel].r + d) % 360) + 360) % 360 }, true); // shapes now, not when drawn
    for (const [ic, tip, fn] of [['turn-left', 'Turn left', () => turnBy(-90)], ['turn-right', 'Turn right', () => turnBy(90)],
      ['mirror', 'Mirror (flip left to right)', () => setShape(sel, { m: !shapes[sel].m }, true)]]) {
      const b = btn('', ic === 'mirror' && sh.m ? 'on' : '', fn); b.innerHTML = window.FxIcon(ic); // windows/icons.js: SVG
      b.title = tip; b.setAttribute('aria-label', tip);
      if (ic === 'mirror') b.setAttribute('aria-pressed', String(sh.m));
      g.appendChild(b);
    }
    bar.appendChild(g);
    const slider = (label, tip, min, max, step, value, show, onMove, onSet) => {
      const s = el('div', 'grp'), lab = el('span', 'lab', label), v = el('span', 'val', show(value));
      const inp = el('input'); Object.assign(inp, { type: 'range', min, max, step, value });
      inp.title = tip; inp.setAttribute('aria-label', label);
      inp.oninput = () => { v.textContent = show(+inp.value); onMove(+inp.value); };
      inp.onchange = () => onSet(+inp.value);
      inp.ondblclick = () => { inp.value = 0; inp.oninput(); onSet(0); }; // double-click: back to none
      s.append(lab, inp, v); return s;
    };
    const t0 = sh.t, pic = cellOf[sel] && cellOf[sel].pic;
    bar.appendChild(slider('Straighten', 'Tilt it to straighten it (double-click: none). Corners that would be black are cut off.',
      -45, 45, 0.5, sh.t, x => `${x > 0 ? '+' : ''}${x}°`,
      x => { if (pic) { pic.style.transformOrigin = 'center'; pic.style.transform = `rotate(${x - t0}deg)`; } },
      x => setShape(sel, { t: x }, true)));
    bar.appendChild(slider('Squeeze', 'Squeeze it toward its space’s shape so less is cut off (double-click: none)',
      0, 100, 5, Math.round(sh.q * 100), x => `${x}%`, () => {}, x => setShape(sel, { q: x / 100 }, true)));
    if (sh.r || sh.t || sh.m || sh.q) {
      const b = btn('Reset', '', () => setShape(sel, { r: 0, t: 0, m: false, q: 0 }, true));
      b.title = 'Undo the turn, mirror, straighten and squeeze of this picture'; bar.appendChild(b);
    }
    return bar;
  }
  // THE PICTURES: the ones on the wallpaper, numbered, in order: drag one along the row to move
  // it, × or a drag down to save it for later. Under them, everything saved for later: click one
  // (or drag it up) to put it on, drag it among the others to sort them (kept for next time), ×
  // to drop it from the list. ＋ adds pictures from anywhere; Ctrl+click shows one full size.
  // Each change to the wallpaper makes it again, keeping every drag and zoom; sorting the saved
  // ones does not. Pointer events, not HTML drag and drop: a window treats a drop as files arriving.
  let stage = []; // the Stage: pictures gathered to be placed together (kept while the window is open)
  const aside = r => { const k = (r.pics || []).filter(p => !p.on).length; return k ? `, ${k} saved for later` : ''; };
  const SIZE_KEY = 'wallThumbSize';
  function strip(q, r) {
    const pics = r.pics || [], max = r.max || 10;
    const order = pics.filter(p => p.on).map(p => p.path);
    // The saved list in its order, the pictures on the wallpaper included (tagged): taking one
    // off leaves it in its place. Older answers without `saved`: the set-aside ones.
    const seq = (r.saved || pics.filter(p => !p.on).map(p => p.path)).slice();
    for (const p of order) if (!seq.includes(p)) seq.unshift(p); // never missing from the list
    lbList = seq; // Ctrl+click: ← → go through these, in this order
    const row = el('div', 'wall-strip'), saved = el('div', 'wall-strip wall-saved'), tray = el('div', 'wall-tray');
    const size = Math.min(240, Math.max(72, Number(localStorage.getItem(SIZE_KEY)) || 120));
    saved.style.setProperty('--ts', size + 'px');
    // Saved pictures can be thousands: each loads its small thumbnail only when it scrolls into view.
    const lazy = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      const img = en.target; lazy.unobserve(img);
      api.getThumb(img.dataset.path).then(u => { if (u) { thumbs.set(img.dataset.path, u); img.src = u; } });
    }), { rootMargin: '300px' }) : null; // the window: it sees the saved box's own scrolling too
    const thumb = (p, cls, tip) => {
      const th = el('div', 'wall-th' + cls), img = el('img'), u = p.url || thumbs.get(p.path);
      img.alt = ''; img.draggable = false;
      if (u) img.src = u; else if (lazy) { img.dataset.path = p.path; lazy.observe(img); }
      th.dataset.path = p.path;
      th.title = p.name + ' — ' + tip + '; Ctrl+click to see it full size'; th.appendChild(img); return th;
    };
    const xBtn = (th, tip, fn) => { const x = btn('×', '', e => { e.stopPropagation(); fn(); }); x.title = tip; x.onpointerdown = e => e.stopPropagation(); th.appendChild(x); };
    const over = (box, e) => { const b = box.getBoundingClientRect(); return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom; };
    // The thumb nearest the pointer in `box`, and whether the pointer is past its middle.
    const nearest = (box, e, skip) => {
      let best = Infinity, at = null, after = false;
      for (const o of box.querySelectorAll('.wall-th:not(.add)')) {
        if (o === skip) continue;
        const h = o.getBoundingClientRect(), d = Math.hypot(e.clientX - h.left - h.width / 2, e.clientY - h.top - h.height / 2);
        if (d < best) { best = d; at = o; after = e.clientX > h.left + h.width / 2; }
      }
      return { at, after };
    };
    // Where a picture dropped on the wallpaper row goes: before or after the nearest one.
    const placeIn = e => {
      const homes = [...row.querySelectorAll('.wall-th:not(.add):not(.drag)')], { at, after } = nearest(row, e);
      return at ? homes.indexOf(at) + (after ? 1 : 0) : homes.length;
    };
    // In the saved list: the thumb to go in front of (null: the end).
    const savedBefore = (e, skip) => {
      const { at, after } = nearest(saved, e, skip);
      if (!at) return null;
      if (!after) return at;
      let nx = at.nextElementSibling; if (nx === skip) nx = nx.nextElementSibling;
      return nx && nx.classList.contains('wall-th') ? nx : null;
    };
    const mark = t => { saved.querySelectorAll('.before').forEach(o => o.classList.remove('before')); if (t) t.classList.add('before'); };
    // One drag routine for both rows: a ghost follows the pointer; `done(e, moved)` decides.
    const dragFrom = (th, path, done, sorting) => e => {
      if (e.button !== 0) return;
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); if (path) lightbox(path); return; }
      if (pvBusy) return;
      e.preventDefault(); th.setPointerCapture(e.pointerId);
      const x0 = e.clientX, y0 = e.clientY; let ghost = null, last = null, raf = 0;
      const hover = m => {
        Object.assign(ghost.style, { left: m.clientX - 42 + 'px', top: m.clientY - 42 + 'px' });
        const inRow = over(row, m), inSaved = over(saved, m);
        row.classList.toggle('drop', inRow); saved.classList.toggle('drop', inSaved && !sorting);
        tray.classList.toggle('drop', !!path && sorting && over(tray, m));
        mark(sorting && inSaved ? savedBefore(m, th) : null);
      };
      // Near the top or bottom while dragging, it scrolls by itself (faster nearer the edge): the
      // whole window in full-page sorting, else the saved box while sorting inside it.
      const tick = () => {
        raf = 0;
        const pv = th.closest('.wall-pv'), sc = pageView ? pv : sorting && over(saved, last) ? saved : null;
        if (!sc || !last) return;
        const b = sc.getBoundingClientRect(), bar = pageView && pv.querySelector('.wall-bd>.row');
        const top = pageView ? 0 : b.top, bottom = bar ? bar.getBoundingClientRect().top : pageView ? innerHeight : b.bottom, band = 70;
        const v = last.clientY < top + band ? -(top + band - last.clientY) : last.clientY > bottom - band ? last.clientY - (bottom - band) : 0;
        if (!v) return;
        const was = sc.scrollTop; sc.scrollTop += Math.max(-40, Math.min(40, Math.ceil(v / 4)));
        if (sc.scrollTop !== was) { hover(last); raf = requestAnimationFrame(tick); }
      };
      th.onpointermove = m => {
        if (!ghost && Math.hypot(m.clientX - x0, m.clientY - y0) < 5) return;
        if (!ghost) { ghost = th.cloneNode(true); ghost.classList.add('ghost'); Object.assign(ghost.style, { width: '84px', height: '84px' }); document.body.appendChild(ghost); th.classList.add('drag'); }
        last = m; hover(m);
        if (!raf) raf = requestAnimationFrame(tick);
      };
      th.onpointerup = th.onpointercancel = u => {
        cancelAnimationFrame(raf); raf = 0; last = null;
        th.onpointermove = th.onpointerup = th.onpointercancel = null;
        if (ghost) ghost.remove(); th.classList.remove('drag'); row.classList.remove('drop'); saved.classList.remove('drop'); tray.classList.remove('drop'); mark(null);
        done(u, !!ghost);
      };
    };
    pics.filter(p => p.on).forEach((p, i) => {
      const th = thumb(p, '', 'drag to move, or down to save it for later');
      th.appendChild(el('span', 'n', String(i + 1)));
      const setAside = () => recompose(() => api.wallArrange(order.filter(o => o !== p.path), moved));
      if (order.length > 1) xBtn(th, 'Take it off and save it for later', setAside);
      th.onpointerdown = dragFrom(th, p.path, (e, dragged) => {
        if (!dragged) return;
        if (order.length > 1 && over(saved, e)) { setAside(); return; }
        if (!over(row, e)) return;
        const next = order.filter(o => o !== p.path); next.splice(Math.min(placeIn(e), next.length), 0, p.path);
        if (next.some((o, j) => o !== order[j])) recompose(() => api.wallArrange(next, moved));
      });
      row.appendChild(th);
    });
    { // always: a full saved list loses its oldest, it never blocks adding
      const add = el('div', 'wall-th add' + (ws && ws.adding ? ' on' : ''), '＋');
      add.title = ws && ws.adding ? 'Adding: click pictures in Explorer or Photos, or drag them here. Click to stop.' : 'Add pictures: click them in Explorer or Photos, or drag them here';
      add.onclick = () => setAdding(!(ws && ws.adding));
      row.appendChild(add);
    }
    q.append(el('p', 'wall-sub', `On the wallpaper (up to ${max})`), row);
    const byPath = new Map(pics.map(p => [p.path, p]));
    for (const path of seq) {
      const p = byPath.get(path) || { path, name: path.split('/').pop(), url: null }, at = order.indexOf(path), isOn = at >= 0;
      const th = thumb(p, isOn ? ' off onw' : ' off', isOn ? `on the wallpaper (number ${at + 1}); drag among the others to sort` : 'click or drag up to put it on the wallpaper, drag among the others to sort');
      if (isOn) th.appendChild(el('span', 'tag', `On wallpaper · ${at + 1}`));
      const putOn = to => {
        if (isOn) { // already on: dragged up, it moves to that place in the row
          if (to > at) to--; // its own place in the row was counted
          const next = order.filter(o => o !== path); next.splice(Math.min(to, next.length), 0, path);
          if (next.some((o, j) => o !== order[j])) recompose(() => api.wallArrange(next, moved));
          return;
        }
        if (order.length >= max) { note(`${max} is the most: take one off first`); return; }
        recompose(() => { const next = order.slice(); next.splice(to, 0, path); return api.wallArrange(next, moved); });
      };
      th.onpointerdown = dragFrom(th, path, (e, dragged) => {
        if (!dragged) { if (isOn) note(`It’s on the wallpaper (number ${at + 1}): × on it in the row above takes it off, and it stays here`); else putOn(order.length); return; }
        if (over(tray, e)) { toStage(path, true); return; }
        if (over(row, e)) { putOn(placeIn(e)); return; }
        if (!over(saved, e)) return;
        const b = savedBefore(e, th); // sort: moved here at once, kept in saved.json
        if (b === th.nextElementSibling || (!b && !th.nextElementSibling)) return;
        saved.insertBefore(th, b);
        const to = b ? b.dataset.path : null;
        seq.splice(seq.indexOf(path), 1); seq.splice(to ? seq.indexOf(to) : seq.length, 0, path);
        api.wallSavedMove(path, to).then(x => { if (!x || !x.ok) note('Not moved: ' + ((x && x.error) || 'unknown error')); });
      }, true);
      if (!isOn) xBtn(th, 'Remove it from saved for later', () => recompose(() => api.wallArrange(order, moved, seq.filter(o => o !== path))));
      const sb = btn('⊕', 'stg', e => { e.stopPropagation(); toStage(path, !stage.includes(path)); });
      sb.title = 'Put it on the Stage (or take it off), to move it with others'; sb.onpointerdown = e => e.stopPropagation();
      th.appendChild(sb);
      saved.appendChild(th);
    }
    if (!seq.length) saved.appendChild(el('p', 'wall-sub', 'Nothing saved yet. Drag a picture down here to keep it for later.'));
    // THE STAGE: gather pictures from anywhere in the list (⊕ on one, or drag it onto the Stage),
    // then put the whole batch at one place, side by side in the order gathered: drag "Move all"
    // into the list, or Put first / Put last. Staged pictures stay where they are, marked, until
    // then. Pinned at the top while the page scrolls.
    const inSeq = new Set(seq);
    stage = stage.filter(p => inSeq.has(p));
    const thOf = p => [...saved.querySelectorAll('.wall-th')].find(t => t.dataset.path === p);
    function toStage(p, on) {
      if (on && !stage.includes(p)) stage.push(p); else if (!on) stage = stage.filter(x => x !== p);
      renderTray();
    }
    async function placeBatch(before) {
      if (!stage.length || pvBusy) return;
      const batch = stage.slice(), x = await api.wallSavedMoveMany(batch, before);
      if (!x || !x.ok) { note('Not moved: ' + ((x && x.error) || 'unknown error')); return; }
      const now = x.saved.filter(p => inSeq.has(p)), els = new Map([...saved.querySelectorAll('.wall-th')].map(t => [t.dataset.path, t]));
      for (const p of seq) if (!now.includes(p)) now.unshift(p); // one the saved list lacks keeps a place, as strip() gives it
      seq.splice(0, seq.length, ...now);
      for (const p of seq) { const t = els.get(p); if (t) saved.appendChild(t); }
      stage = stage.filter(p => !batch.includes(p)); renderTray(); // added meanwhile: kept
      note(`Moved ${batch.length} together`);
      const first = els.get(batch[0]); if (first) first.scrollIntoView({ block: 'center' });
    }
    function renderTray() {
      tray.replaceChildren(el('b', null, `Stage (${stage.length})`));
      for (const t of saved.querySelectorAll('.wall-th')) {
        const on = stage.includes(t.dataset.path); t.classList.toggle('staged', on);
        const b = t.querySelector('button.stg'); if (b) b.textContent = on ? '✓' : '⊕';
      }
      if (!stage.length) { tray.appendChild(el('span', 'hint', '⊕ on pictures (or drag them here) to gather similar ones, then move them together')); return; }
      const box = el('div', 'pics');
      for (const p of stage) {
        const s = el('div', 'sth'), img = el('img'), u = thumbs.get(p) || ((byPath.get(p) || {}).url);
        img.alt = ''; if (u) img.src = u; else api.getThumb(p).then(v => { if (v) { thumbs.set(p, v); img.src = v; } });
        s.title = p.split('/').pop() + ' — click to find it in the list; Ctrl+click to see it full size';
        s.onclick = e => { if (e.ctrlKey || e.metaKey) { lightbox(p); return; } const t = thOf(p); if (t) t.scrollIntoView({ block: 'center' }); };
        const x = btn('×', '', e => { e.stopPropagation(); toStage(p, false); }); x.title = 'Take it off the Stage';
        s.append(img, x); box.appendChild(s);
      }
      const grip = btn('⠿ Move all', 'grip', null);
      grip.title = 'Drag into the list: they all go there, side by side';
      grip.onpointerdown = dragFrom(grip, null, (e, dragged) => {
        if (!dragged || !over(saved, e)) return;
        const b = savedBefore(e, null); placeBatch(b ? b.dataset.path : null);
      }, true);
      tray.append(box, grip, btn('Put first', '', () => placeBatch(seq[0] || null)), btn('Put last', '', () => placeBatch(null)), btn('Clear', '', () => { stage = []; renderTray(); }));
    }
    renderTray();
    const head = el('div', 'wall-subrow'), lab = el('label', null, 'Size '), rng = el('input');
    Object.assign(rng, { type: 'range', min: 72, max: 240, step: 8, value: size });
    rng.oninput = () => { saved.style.setProperty('--ts', rng.value + 'px'); try { localStorage.setItem(SIZE_KEY, rng.value); } catch {} };
    lab.appendChild(rng);
    head.append(el('p', 'wall-sub', `Saved for later (${seq.length}${order.length ? `, ${order.length} of them on the wallpaper` : ''}): click or drag one up to put it on · drag among them to sort · the ones on the wallpaper stay here when taken off`), lab);
    q.append(head, tray, saved);
  }
  // One remake at a time (Shuffle, reorder, ×): Set and S wait for it; a Cancel during it is
  // honoured when it ends.
  let pvBusy = false, pvCancelled = false;
  async function recompose(call) {
    const q = document.querySelector('.wall-pv'); if (!q || pvBusy) return;
    pvBusy = true; pvCancelled = false;
    const off = [...q.querySelectorAll('button')].filter(b => b.textContent !== 'Cancel' && !b.disabled);
    off.forEach(b => { b.disabled = true; });
    q.style.opacity = '.8';
    try {
      const r = await call();
      if (pvCancelled) closeEditor();
      else if (r && r.cancelled) { off.forEach(b => { b.disabled = false; }); q.style.opacity = ''; } // file dialog closed: nothing changed
      else {
        if (!r || !r.ok) { off.forEach(b => { b.disabled = false; }); q.style.opacity = ''; }
        showPreview(r);
        if (r && r.ok && (r.added != null)) added(r);
      }
    } finally { pvBusy = false; }
  }
  const shuffle = () => recompose(() => api.wallShuffle(moved));
  // Cancel, ×, Ctrl+W: the edit ends and the window closes (the saved list stays as it is).
  const closeEditor = () => api.wallPreviewCancel().finally(() => api.winClose());
  function cancelPreview() { if (pvBusy) pvCancelled = true; else closeEditor(); }
  async function setPreview() {
    if (pvBusy || setting) return;
    setting = true;
    const r = await apply(api.wallPreviewSet(changes()), 'Wallpaper set'); // with a turn still waiting to be remade
    if (r && r.ok) { api.winClose(); return; }
    setting = false; // the error stays on screen; if the edit ended with it, only Cancel is left
    if (!ws) document.querySelectorAll('.wall-pv button').forEach(b => { if (b.textContent !== 'Cancel') b.disabled = true; });
  }
  // Start a shared wallpaper with this picture, whatever its shape; clicks add the rest.
  async function startWith(path) {
    if (path) await preview([path], true);
  }
  // Several pictures at once (Explorer's selection).
  function setMany(paths) {
    const list = [...new Set(paths || [])];
    if (list.length < 2) return set(list[0]);
    if (list.length > 2000) { note('Pick up to 2000 pictures: 10 go on the wallpaper, the rest are saved for later'); return; }
    preview(list);
  }

  // FULL SIZE: Ctrl+click a picture in the wallpaper window to see the picture itself, not its
  // thumbnail. Click it to switch between fit-to-window and actual size, ← → for the others,
  // Esc (or a click beside it) to close. A format the window can't show gets a screen-sized copy.
  const WEB = /\.(jpe?g|png|webp|gif|bmp|avif|svg)$/i;
  const fileUrl = p => 'localthumb://' + encodeURI(p).replace(/#/g, '%23').replace(/\?/g, '%3F');
  let lbList = [];
  function lightbox(path) {
    document.querySelectorAll('.wall-lb').forEach(x => x.remove());
    const list = lbList.includes(path) ? lbList : [path];
    let i = list.indexOf(path), gen = 0;
    const lb = el('div', 'wall-lb'), box = el('div', 'box'), img = el('img'), cap = el('div', 'cap');
    const name = el('span'), dim = el('span'), pos = el('span');
    img.alt = ''; img.draggable = false;
    const close = () => lb.remove();
    cap.append(name, dim, pos, btn('Close (Esc)', '', close));
    box.appendChild(img); lb.append(box, cap); document.body.appendChild(lb);
    const show = k => {
      i = (k + list.length) % list.length; const p = list[i], g = ++gen;
      lb.classList.remove('full');
      name.textContent = p.split('/').pop(); dim.textContent = ''; pos.textContent = list.length > 1 ? `${i + 1} of ${list.length}` : '';
      img.onload = () => { if (g === gen) dim.textContent = `${img.naturalWidth} × ${img.naturalHeight}`; };
      img.onerror = () => { img.onerror = null; api.displayImage(p).then(u => { if (g === gen && u) img.src = u; }); };
      if (WEB.test(p)) img.src = fileUrl(p); else img.onerror();
    };
    box.onclick = e => { if (e.target !== img) close(); else lb.classList.toggle('full'); };
    lb.wallKey = e => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(i - 1);
      else if (e.key === 'ArrowRight') show(i + 1);
      else return false;
      return true;
    };
    show(i);
  }

  function onState(s) {
    ws = s && s.editing ? s : null;
    if (ED) {
      if (!ws) { if (!setting) api.winClose(); return; } // ended (Cancel, or a new one started and dropped)
      const add = document.querySelector('.wall-pv .wall-th.add');
      if (add) add.classList.toggle('on', !!ws.adding);
      const more = document.querySelector('.wall-pv .wall-more');
      if (more) more.textContent = ws.adding ? 'Done adding' : 'Add more';
      return;
    }
    showBar();
  }
  api.onWallState(onState);
  if (ED) {
    api.onWallUpdated(r => showPreview(r));
    // The window opens as main starts making the wallpaper: claim waits for it, then shows it.
    api.wallClaim().then(r => { if (r && r.ok) showPreview(r, { first: true }); else api.winClose(); });
  } else api.wallState().then(onState); // a window opened while editing
  // KEYS. Full size, then a question or Recent, own the keyboard (Enter must not also open the
  // selected file). In the wallpaper window: S = Shuffle, Esc stops adding, Ctrl+W = Cancel.
  // Elsewhere, Esc while adding stops adding.
  const inField = t => t && t.closest && t.closest('input,textarea,select,[contenteditable]');
  document.addEventListener('keydown', e => {
    const lb = document.querySelector('.wall-lb');
    if (lb) { if (lb.wallKey(e) || e.key !== 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    const q = document.querySelector('.wall-q:not(.wall-pv)');
    if (q) {
      if (e.key === 'Tab') return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key === 'Escape') closeQ();
      else if (e.key === 'Enter') { const f = q.contains(document.activeElement) ? document.activeElement : q.querySelector('.go'); f && f.click(); }
      else if (q.wallStep && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) q.wallStep(e.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (ED) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'w' || e.key === 'W')) { e.preventDefault(); cancelPreview(); return; }
      if (inField(e.target)) return;
      if (e.key === 'Escape' && ws && ws.adding) { e.preventDefault(); setAdding(false); }
      else if ((e.key === 's' || e.key === 'S') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); shuffle(); }
      return;
    }
    if (ws && ws.adding && e.key === 'Escape' && !inField(e.target) && !document.querySelector('#cbar,#dbar')) {
      e.preventDefault(); e.stopImmediatePropagation(); setAdding(false);
    }
  }, true);

  // RECENT WALLPAPERS: the one on the desktop now (◀ Older / Newer ▶ step through every
  // wallpaper in the order it was made; ← → too), then every wallpaper set before. Click one to
  // set it again; ✎ opens it in the wallpaper window; 🗑 moves it to the Trash.
  async function recent() {
    const r = await api.wallRecent();
    if (!r || !r.ok) { note('Couldn’t list them: ' + ((r && r.error) || 'unknown error')); return; }
    closeQ();
    const q = el('div', 'wall-q wall-rc'), grid = el('div', 'wall-grid');
    q.append(el('h3', null, 'Your wallpaper now'));
    const now = el('div', 'wall-now'), side = el('div', 'side');
    if (r.now) { const im = el('img'); im.alt = 'Your wallpaper now'; im.src = r.now.url; now.appendChild(im); }
    side.appendChild(el('p', null, !r.now ? 'No picture wallpaper is set.'
      : r.now.id && r.now.canEdit ? `Made here from ${r.now.count} picture${r.now.count > 1 ? 's' : ''}. Change its pictures, order, crop or zoom.`
      : r.now.id ? 'Its pictures were moved or deleted, so it can’t be changed.' : 'Not set from Fluent, so its pictures aren’t known.'));
    if (r.seq && r.seq.total > 1) {
      const step = el('div', 'wall-step');
      q.wallStep = async d => {
        const x = await api.wallStep(d);
        if (x && x.ok) recent(); else note((x && x.error) || 'Couldn’t change it');
      };
      step.append(btn('◀ Older', '', () => q.wallStep(-1)), el('span', null, r.seq.pos ? `${r.seq.pos} of ${r.seq.total}` : `${r.seq.total} made here`), btn('Newer ▶', '', () => q.wallStep(1)));
      side.appendChild(step);
    }
    if (ws) side.appendChild(btn('Show the wallpaper being edited', 'go', () => { closeQ(); api.wallEditorShow(); }));
    if (r.now && r.now.id && r.now.canEdit) side.appendChild(btn('✎ Edit it', ws ? '' : 'go', () => edit(r.now.id)));
    side.appendChild(btn('＋ New wallpaper', r.now && r.now.canEdit || ws ? '' : 'go', async () => {
      if (ws && !confirm('Another wallpaper is being edited. Drop it and start a new one?')) return;
      closeQ(); showPreview(await api.wallNew());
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
    closeQ(); note('Opening the wallpaper window…');
    const r = await api.wallRecentEdit(id);
    showPreview(r);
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
