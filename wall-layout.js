// Where each picture goes when several share the wallpaper.
// Pictures keep their order (left to right, top to bottom). They are split into 1-3 rows of
// equal height; inside a row each picture's width follows its own shape (wide pictures get
// more room), so a row crops all its pictures by the same small amount. Of every way to split
// them, the one that cuts off the least wins (fewer rows on a tie).
function compositions(n, r) { // every ordered way to write n as r positive parts
  if (r === 1) return [[n]];
  const out = [];
  for (let k = 1; k <= n - r + 1; k++) for (const rest of compositions(n - k, r - 1)) out.push([k, ...rest]);
  return out;
}

function wallLayout(aspects, W, H, maxRows = 3) {
  const n = aspects.length;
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

module.exports = { wallLayout, compositions, wallOrder };
