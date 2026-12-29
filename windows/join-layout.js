// Merge pictures into one picture (Explorer's "Merge N pictures into one"): where each goes.
// Loaded by explorer.html for the preview's size line; required by workers/wall-worker.js, which
// draws the result, and by tests/join-layout.test.js.
(function (root) {
  const JOIN_MAX = 30000;     // longest side: JPEG stops at 65535, memory well before that
  const JOIN_AREA = 250e6;    // pixels (~750 MB while drawing)
  // dims: [width, height] of each picture as shown. dir 'h' = side by side, 'v' = top to bottom.
  // size 'smallest': all as tall (or wide) as the smallest, so nothing is enlarged and nothing
  // gets blurry; 'largest': as the biggest, so nothing loses detail. Too big for one file: the
  // whole result is scaled down, still in proportion. null when there is nothing to merge.
  function joinLayout(dims, dir, size) {
    if (!Array.isArray(dims) || dims.length < 2 || !dims.every(d => d && d[0] > 0 && d[1] > 0)) return null;
    const side = dir === 'v' ? 0 : 1; // the side every picture shares: width when stacked
    const pick = size === 'largest' ? Math.max : Math.min;
    let common = pick(...dims.map(d => d[side]));
    const along = d => d[1 - side] * common / d[side];
    const total = dims.reduce((s, d) => s + along(d), 0);
    const k = Math.min(1, JOIN_MAX / Math.max(total, common), Math.sqrt(JOIN_AREA / (total * common)));
    const fit = k < 1 ? Math.floor : Math.round; // scaled down: never round back over the limit
    common = Math.max(1, fit(common * k));
    let at = 0;
    const cells = dims.map(d => {
      const len = Math.max(1, fit(d[1 - side] * common / d[side]));
      const c = side ? { x: at, y: 0, w: len, h: common } : { x: 0, y: at, w: common, h: len };
      at += len;
      return c;
    });
    return side ? { W: at, H: common, cells } : { W: common, H: at, cells };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { joinLayout, JOIN_MAX, JOIN_AREA };
  else root.joinLayout = joinLayout;
})(typeof window !== 'undefined' ? window : globalThis);
