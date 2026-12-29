// "Merge N pictures into one": a window over Explorer to put pictures side by side or top to
// bottom and save them as ONE new picture, kept for good (unlike a wallpaper, which is made for
// the screen and cropped to fit it). The preview is the pictures themselves, laid out the way the
// file will be; the drawing happens in the wall worker (main.js fs:merge). Nothing is cropped,
// the originals are never changed, and the new file goes next to the first picture.
//
//   fxMerge(paths, { onSaved(path) })   paths: absolute picture paths, in the order to merge
(() => {
  const css = `
.fxm{min-width:min(720px,92vw);max-width:94vw}
.fxm .opts{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0 0 10px}
.fxm fieldset{border:none;margin:0;padding:0;display:flex;gap:6px;align-items:center}
.fxm legend{float:left;margin-right:6px;color:var(--t2,#555)}
.fxm input[type=radio]{width:auto;height:auto;margin:0;accent-color:var(--ac,#0078d4)}
.fxm label{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border:1px solid var(--bd,#ccc);border-radius:6px;cursor:pointer}
.fxm label:has(input:checked){border-color:var(--ac,#0078d4);background:var(--abg,#cde4f7)}
.fxm .pv{display:flex;gap:0;overflow:auto;max-height:52vh;padding:8px;border:1px solid var(--bd,#ddd);border-radius:6px;background:var(--sb,#f9f9f9)}
.fxm .pv.v{flex-direction:column;align-items:flex-start}
.fxm .it{position:relative;flex:none}
.fxm .it img{display:block}
.fxm .pv.h .it img{height:var(--h,180px);width:auto}
.fxm .pv.v .it img{width:var(--w,260px);height:auto}
.fxm .it .bar{position:absolute;left:4px;top:4px;display:flex;gap:3px}
.fxm .it .bar button{min-width:0;height:24px;width:24px;padding:0;border-radius:4px;background:rgba(0,0,0,.6);color:#fff;border:none}
.fxm .it .n{position:absolute;right:4px;top:4px;padding:1px 6px;border-radius:4px;background:rgba(0,0,0,.6);color:#fff;font-size:11px}
.fxm .info{margin:8px 0 12px;color:var(--t2,#555);min-height:1.4em}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const fileUrl = p => 'localthumb://' + encodeURI(p).replace(/#/g, '%23').replace(/\?/g, '%3F');
  const base = p => p.split('/').pop();
  const stemOf = p => { const b = base(p), i = b.lastIndexOf('.'); return i > 0 ? b.slice(0, i) : b; };
  let open = false;

  window.fxMerge = async function fxMerge(paths, { onSaved } = {}) {
    if (open) return; // one at a time
    let list = [...new Set(paths)];
    if (list.length < 2) {
      await fxDialog({ title: 'Merge pictures', message: 'Select two or more pictures first, then choose Merge.', ok: 'OK', cancel: null });
      return;
    }
    open = true;
    let dims = {};
    try { dims = (await api.dims(list)) || {}; } catch {}
    const back = document.createElement('div'), box = document.createElement('div'), prev = document.activeElement;
    back.className = 'fxd-back';
    box.className = 'fxd fxm'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'fxm-t');
    box.innerHTML = `<h2 id="fxm-t"></h2>
      <div class="opts">
        <fieldset><legend>Layout</legend>
          <label><input type="radio" name="fxm-dir" value="h" checked> Side by side</label>
          <label><input type="radio" name="fxm-dir" value="v"> Top to bottom</label></fieldset>
        <fieldset><legend>Size</legend>
          <label title="Every picture shrinks to the smallest one: nothing gets blurry"><input type="radio" name="fxm-size" value="smallest" checked> Match the smallest</label>
          <label title="Every picture grows to the biggest one: nothing loses detail, small ones may look soft"><input type="radio" name="fxm-size" value="largest"> Match the largest</label></fieldset>
      </div>
      <div class="pv h" aria-label="Preview: the pictures in the order they will be merged"></div>
      <p class="info" aria-live="polite"></p>
      <div class="row"><button class="cancel">Cancel</button><button class="go">Save merged picture</button></div>`;
    back.appendChild(box); document.body.appendChild(back);
    const $ = s => box.querySelector(s), pv = $('.pv'), info = $('.info'), go = $('.go');
    const opt = n => box.querySelector(`input[name="fxm-${n}"]:checked`).value;
    let busy = false;

    function render() {
      $('#fxm-t').textContent = `Merge ${list.length} pictures into one`;
      const dir = opt('dir');
      pv.className = 'pv ' + dir;
      pv.replaceChildren(...list.map((p, i) => {
        const it = document.createElement('div'); it.className = 'it';
        const img = document.createElement('img'); img.src = fileUrl(p); img.alt = base(p); img.title = base(p);
        const bar = document.createElement('div'); bar.className = 'bar';
        const btn = (label, aria, fn, off) => { const b = document.createElement('button'); b.textContent = label; b.setAttribute('aria-label', aria); b.title = aria; b.disabled = off; b.onclick = fn; bar.appendChild(b); };
        const [back1, fwd1] = dir === 'h' ? ['←', '→'] : ['↑', '↓'];
        btn(back1, `Move ${base(p)} earlier`, () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; render(); }, i === 0);
        btn(fwd1, `Move ${base(p)} later`, () => { [list[i + 1], list[i]] = [list[i], list[i + 1]]; render(); }, i === list.length - 1);
        btn('×', `Leave ${base(p)} out`, () => { list.splice(i, 1); render(); }, list.length <= 2);
        const n = document.createElement('span'); n.className = 'n'; n.textContent = i + 1;
        it.append(img, bar, n);
        return it;
      }));
      const L = joinLayout(list.map(p => dims[p] || null), dir, opt('size'));
      info.textContent = (L ? `Result: ${L.W} × ${L.H} pixels. ` : '')
        + `Saved as “${stemOf(list[0])} merged.jpg” next to the first picture. The pictures themselves are not changed.`;
      go.disabled = busy;
    }
    function done(saved) {
      back.remove(); document.removeEventListener('keydown', keys, true); open = false;
      try { prev && prev.focus && prev.focus(); } catch {}
      if (saved && onSaved) onSaved(saved);
    }
    async function save() {
      if (busy) return;
      busy = true; go.disabled = true; go.textContent = 'Merging…'; info.textContent = `Merging ${list.length} pictures…`;
      const r = await api.merge(list, { dir: opt('dir'), size: opt('size') }).catch(e => ({ ok: 0, error: e.message }));
      busy = false; go.textContent = 'Save merged picture';
      if (r && r.ok) return done(r.path);
      render();
      info.textContent = 'Couldn’t merge: ' + ((r && r.error) || 'unknown error');
    }
    const keys = e => {
      if (!back.isConnected || back !== [...document.querySelectorAll('.fxd-back')].pop()) return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape' && !busy) { e.preventDefault(); done(null); }
      else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); save(); }
      else if (e.key === 'Tab') { // keep focus inside
        const f = [...box.querySelectorAll('input:checked,button:not(:disabled)')], i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    document.addEventListener('keydown', keys, true);
    box.addEventListener('change', render);
    $('.cancel').onclick = () => { if (!busy) done(null); };
    go.onclick = save;
    render();
    go.focus();
  };
})();
