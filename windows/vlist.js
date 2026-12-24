// The virtual list's arithmetic: Explorer builds only the rows on screen (plus a margin), inside
// a spacer as tall as the whole folder. A folder of 10,000 files then costs what one screenful
// costs, for drawing, for the accessibility tree and for every selection change. No DOM here
// (unit-tested in tests/vlist.test.js); explorer.html measures the sizes and draws the rows.
(function (root) {
  // groups: [[title, items], ...] ('' = no header). Rows: a group header, the list view's column
  // header, then the items `cols` at a time. `index(item)` gives its place in the tab's list.
  function buildRows(groups, cols, listHeader, index) {
    const rows = [];
    for (const [title, items] of groups) {
      if (title) rows.push({ k: 'hdr', text: title });
      if (listHeader) rows.push({ k: 'lh' });
      for (let i = 0; i < items.length; i += cols) {
        const part = items.slice(i, i + cols);
        rows.push({ k: 'row', items: part, idx: part.map(index) });
      }
    }
    return rows;
  }

  // h: { hdr, lh, row } heights in px (a row's includes the gap below it). Returns the top of
  // every row and the total height.
  function layout(rows, h) {
    const tops = new Array(rows.length);
    let y = 0;
    for (let i = 0; i < rows.length; i++) { tops[i] = y; y += h[rows[i].k] || 0; }
    return { tops, total: y };
  }

  // Rows that overlap [y0, y1): [first, last] (inclusive), or [0, -1] when none.
  function rowRange(lay, h, rows, y0, y1) {
    const { tops } = lay, n = tops.length;
    if (!n || y1 <= 0 || y0 >= lay.total) return [0, -1];
    let lo = 0, hi = n - 1; // last row whose top < y0 ... first row that ends after y0
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (tops[m] <= y0) lo = m; else hi = m - 1; }
    let first = lo;
    while (first < n - 1 && tops[first] + (h[rows[first].k] || 0) <= y0) first++;
    let last = first;
    while (last < n - 1 && tops[last + 1] < y1) last++;
    return [first, last];
  }

  // Which row holds the item at list index `i`: the row number, or -1.
  function rowOf(rows, i) {
    for (let r = 0; r < rows.length; r++) if (rows[r].k === 'row' && rows[r].idx.includes(i)) return r;
    return -1;
  }

  // The items under a rectangle (rubber band), from positions alone, so items scrolled out of
  // the drawn rows still count. rect: {x0,y0,x1,y1} relative to the top-left of the list.
  // geo: { width, cols, colW (0 = share the width equally), gap, itemH }.
  function itemsInRect(rows, lay, h, geo, rect) {
    const out = [];
    const [first, last] = rowRange(lay, h, rows, rect.y0, rect.y1 + 0.001);
    const colW = geo.colW || (geo.width - geo.gap * (geo.cols - 1)) / geo.cols;
    for (let r = first; r <= last; r++) {
      const row = rows[r];
      if (row.k !== 'row') continue;
      const top = lay.tops[r], bottom = top + geo.itemH;
      if (bottom <= rect.y0 || top >= rect.y1) continue;
      row.items.forEach((it, c) => {
        const left = c * (colW + geo.gap), right = left + colW;
        if (right > rect.x0 && left < rect.x1) out.push(it);
      });
    }
    return out;
  }

  const api = { buildRows, layout, rowRange, rowOf, itemsInRect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VList = api;
})(typeof window !== 'undefined' ? window : globalThis);
