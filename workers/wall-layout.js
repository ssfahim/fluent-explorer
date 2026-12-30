// Where each picture goes when several share the wallpaper.
// Pictures keep their order (left to right, top to bottom). They are split into 1-3 rows of
// equal height; inside a row each picture's width follows its own shape (wide pictures get
// more room), so a row crops all its pictures by the same small amount. Of every way to split
// them, the one that cuts off the least wins (fewer rows on a tie).
// The editor's Layout choice can instead ask for 'row' (side by side: one row, every picture as
// wide as the others, whatever its shape) or 'col' (top to bottom: one picture per row).
function compositions(n, r) { // every ordered way to write n as r positive parts
  if (r === 1) return [[n]];
  const out = [];
  for (let k = 1; k <= n - r + 1; k++) for (const rest of compositions(n - k, r - 1)) out.push([k, ...rest]);
  return out;
}

function wallLayout(aspects, W, H, mode = 'auto') {
  const n = aspects.length, maxRows = 3;
  if (mode === 'row' || mode === 'col') {
    const L = mode === 'row' ? W : H;
    return aspects.map((_, i) => {
      const a = Math.round((i * L) / n), b = Math.round(((i + 1) * L) / n);
      return mode === 'row' ? { x: a, y: 0, w: b - a, h: H } : { x: 0, y: a, w: W, h: b - a };
    });
  }
  let best = null;
  for (let r = 1; r <= Math.min(maxRows, n); r++) {
    for (const sizes of compositions(n, r)) {
      const cells = [];
      let i = 0, cost = 0;
      sizes.forEach((k, row) => {
        const y = Math.round((row * H) / r), h = Math.round(((row + 1) * H) / r) - y;
        const as = aspects.slice(i, i + k), sum = as.reduce((s, a) => s + a, 0);
        let x = 0;
        as.forEach((a, j) => {
          const w = j === k - 1 ? W - x : Math.round((W * a) / sum);
          const cell = w / h;
          cost += 1 - Math.min(cell / a, a / cell); // share of the picture cut off
          cells.push({ x, y, w, h });
          x += w;
        });
        i += k;
      });
      if (!best || cost < best.cost - 1e-9) best = { cost, cells };
    }
  }
  return best ? best.cells : [];
}

// The preview's pictures after the user reordered them or crossed some out: only pictures
// already in it, each once, at least one. Anything else (null) is refused.
function wallOrder(current, list) {
  if (!Array.isArray(list) || !list.length) return null;
  const have = new Set(current), seen = new Set();
  for (const p of list) { if (typeof p !== 'string' || !have.has(p) || seen.has(p)) return null; seen.add(p); }
  return list.slice();
}

// Where to start looking for more pictures: the folder most of these came from (first on a tie).
function wallHomeDir(paths) {
  const n = new Map();
  for (const p of paths) { const d = p.slice(0, Math.max(1, p.lastIndexOf('/'))); n.set(d, (n.get(d) || 0) + 1); }
  let best = '', k = 0;
  for (const [d, c] of n) if (c > k) { best = d; k = c; }
  return best;
}

// Pictures added to a preview: each new one joins the pictures to choose from (`pool`, at most
// `poolMax`) and goes on the wallpaper while it has room (`max`); the rest wait, set aside.
function wallAdd(paths, pool, added, max, poolMax) {
  const P = paths.slice(), Q = pool.slice();
  let n = 0, skipped = 0, dup = 0;
  for (const a of added) {
    if (Q.includes(a)) { // already to choose from: on the wallpaper if it isn't and there is room
      if (!P.includes(a) && P.length < max) { P.push(a); n++; } else dup++;
      continue;
    }
    if (Q.length >= poolMax) { skipped++; continue; }
    Q.push(a); n++;
    if (P.length < max) P.push(a);
  }
  return { paths: P, pool: Q, added: n, skipped, dup };
}

// SAVED FOR LATER: one list shared by every wallpaper. Pictures set aside that it doesn't have
// yet go to its front (newest first), each once; ones it has keep their place, so the order the
// user sorted it into stays; only an explicit remove takes one off; `max` is the ceiling, the
// oldest falling off the end.
function wallSavedMerge(saved, setAside, removed, max) {
  const gone = new Set(removed || []), out = [], seen = new Set(), list = Array.isArray(saved) ? saved : [], have = new Set(list);
  for (const p of [...(setAside || []).filter(x => !have.has(x)), ...list]) {
    if (typeof p !== 'string' || !p || gone.has(p) || seen.has(p)) continue;
    seen.add(p); out.push(p);
  }
  return out.slice(0, max);
}

// Sorting the saved list by hand: `p` moved to just before `before` (null or unknown: the end).
// Anything not in the list changes nothing.
function wallMove(list, p, before) {
  if (!list.includes(p) || p === before) return list.slice();
  const out = list.filter(x => x !== p), i = before == null ? -1 : out.indexOf(before);
  out.splice(i < 0 ? out.length : i, 0, p);
  return out;
}

// A batch (the wallpaper window's Stage) moved together, in its own order, to just before
// `before` (null, unknown, or one of the batch: the first one after it that is not; else the end).
// Pictures not in the list are ignored; nothing is added or lost.
function wallMoveMany(list, batch, before) {
  const set = new Set(), take = [];
  for (const p of batch || []) if (list.includes(p) && !set.has(p)) { set.add(p); take.push(p); }
  if (!take.length) return list.slice();
  let anchor = before;
  if (anchor != null && set.has(anchor)) { const i = list.indexOf(anchor); anchor = list.slice(i).find(x => !set.has(x)) ?? null; }
  const out = list.filter(x => !set.has(x)), i = anchor == null ? -1 : out.indexOf(anchor);
  out.splice(i < 0 ? out.length : i, 0, ...take);
  return out;
}

// Split strings into batches of at most `max` bytes (JSON-quoted), at least one item each: a
// worker job goes on ONE command-line argument, and Linux refuses one over 128 KB.
function byteBatches(items, max) {
  const out = [];
  let cur = [], size = 2;
  for (const it of items) {
    const n = Buffer.byteLength(JSON.stringify(it)) + 1;
    if (cur.length && size + n > max) { out.push(cur); cur = []; size = 2; }
    cur.push(it); size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}

module.exports = { wallLayout, compositions, wallOrder, wallHomeDir, wallAdd, wallSavedMerge, wallMove, wallMoveMany, byteBatches };
