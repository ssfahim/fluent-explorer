// Explorer's Portrait / Landscape filter (the "Show" list). Loaded by explorer.html; required
// by tests/orient.test.js.
(function (root) {
  // e.dims is [width, height] as the picture is shown (orientation tag applied), filled in by
  // api.dims as the folder is measured. A square counts as landscape: it fits a screen the same
  // way round. A picture not measured yet stays: hiding what we could not measure is worse than
  // showing one that might not match. Files that are not pictures do not show under either.
  function fxOrientOk(e, want) {
    if (want !== 'portrait' && want !== 'landscape') return true;
    if (!e.isImage) return false;
    if (!e.dims) return true;
    const [w, h] = e.dims;
    return want === 'portrait' ? h > w : w >= h;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { fxOrientOk };
  else root.fxOrientOk = fxOrientOk;
})(typeof window !== 'undefined' ? window : globalThis);
