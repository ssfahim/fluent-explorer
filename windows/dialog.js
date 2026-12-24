// In-app dialogs. Electron has no window.prompt(), and alert()/confirm() open separate blocking
// windows that screen readers, agents and test tools handle badly. These are part of the page:
// role="dialog", a labelled title, named buttons, Enter = the main button, Esc = cancel.
//
//   await fxDialog({ title, message, value })            -> the typed text, or null (Cancel/Esc)
//   await fxDialog({ title, message, ok: 'Move to Trash' }) -> true (ok) or false
//   await fxDialog({ title, message, ok: 'OK', cancel: null })  -> true (a notice: one button)
(() => {
  const css = `
.fxd-back{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center}
.fxd{min-width:340px;max-width:min(520px,90vw);padding:18px 20px;border-radius:10px;background:var(--ctx,#fff);color:var(--tx,#1a1a1a);border:1px solid var(--bd,#ddd);box-shadow:0 10px 36px rgba(0,0,0,.35);font:13px 'Segoe UI Variable','Segoe UI',Ubuntu,'Noto Sans',system-ui,sans-serif}
.fxd h2{margin:0 0 8px;font-size:15px;font-weight:600}.fxd p{margin:0 0 12px;line-height:1.45;white-space:pre-wrap;word-break:break-word}
.fxd input{width:100%;box-sizing:border-box;height:32px;padding:0 10px;margin:0 0 14px;border:1px solid var(--ibd,#bbb);border-radius:6px;background:var(--ib,#fff);color:inherit;font:inherit}
.fxd input:focus{outline:2px solid var(--ac,#0078d4);outline-offset:-1px}
.fxd .row{display:flex;gap:8px;justify-content:flex-end}
.fxd button{height:30px;min-width:84px;padding:0 14px;border-radius:6px;border:1px solid var(--bd,#ccc);background:var(--h2,#eee);color:inherit;cursor:pointer;font:inherit}
.fxd button.go{background:var(--ac,#0078d4);border-color:var(--ac,#0078d4);color:#fff}
.fxd button:focus-visible{outline:2px solid var(--ac,#0078d4);outline-offset:2px}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  let seq = 0;

  window.fxDialog = function fxDialog({ title = '', message = '', value, placeholder = '', ok = 'OK', cancel = 'Cancel', mono = false } = {}) {
    return new Promise(resolve => {
      const id = 'fxd' + (++seq), back = document.createElement('div'), box = document.createElement('div');
      const prev = document.activeElement;
      back.className = 'fxd-back';
      box.className = 'fxd'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-labelledby', id + '-t'); box.id = id;
      const h = document.createElement('h2'); h.id = id + '-t'; h.textContent = title; box.appendChild(h);
      if (message) { const p = document.createElement('p'); p.id = id + '-m'; p.textContent = message; if (mono) p.style.font = '12px ui-monospace,"DejaVu Sans Mono",monospace'; box.appendChild(p); box.setAttribute('aria-describedby', p.id); }
      let inp = null;
      if (value !== undefined) {
        inp = document.createElement('input'); inp.type = 'text'; inp.value = value; inp.placeholder = placeholder;
        inp.spellcheck = false; inp.setAttribute('aria-label', title); box.appendChild(inp);
      }
      const row = document.createElement('div'); row.className = 'row';
      const done = r => { back.remove(); document.removeEventListener('keydown', keys, true); try { prev && prev.focus && prev.focus(); } catch {} resolve(r); };
      const okVal = () => (inp ? inp.value : true), noVal = inp ? null : false;
      if (cancel !== null) { const c = document.createElement('button'); c.textContent = cancel; c.onclick = () => done(noVal); row.appendChild(c); }
      const g = document.createElement('button'); g.className = 'go'; g.textContent = ok; g.onclick = () => done(okVal()); row.appendChild(g);
      box.appendChild(row); back.appendChild(box); document.body.appendChild(back);
      // While open, the dialog owns the keyboard: nothing reaches the window's shortcuts.
      const keys = e => {
        if (!back.isConnected || back !== [...document.querySelectorAll('.fxd-back')].pop()) return; // the top one only
        e.stopImmediatePropagation();
        if (e.key === 'Escape') { e.preventDefault(); done(noVal); }
        else if (e.key === 'Enter' && document.activeElement !== row.firstChild) { e.preventDefault(); done(okVal()); }
        else if (e.key === 'Tab') { // keep focus inside
          const f = [...box.querySelectorAll('input,button')], i = f.indexOf(document.activeElement);
          e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
        }
      };
      document.addEventListener('keydown', keys, true);
      back.addEventListener('mousedown', e => { if (e.target === back) e.preventDefault(); });
      if (inp) { inp.focus(); const dot = inp.value.lastIndexOf('.'); try { inp.setSelectionRange(0, dot > 0 ? dot : inp.value.length); } catch {} }
      else g.focus();
    });
  };
})();
