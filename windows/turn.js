// One wallpaper picture's shape, as the user set it in the editor: a quarter turn (r), a tilt to
// straighten it (t, -45..45 degrees), a mirror (m) and a squeeze (q, 0..1). Required by
// workers/wall-worker.js (which draws it) and app/main.js (which checks what the editor sends);
// loaded by wallpaper.html for the live preview while a slider moves.
(function (root) {
  const TILT_MAX = 45;
  const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  function shapeOf(f) {
    f = f && typeof f === 'object' ? f : {};
    return {
      r: [90, 180, 270].includes(f.r) ? f.r : 0,
      t: Math.round(Math.min(TILT_MAX, Math.max(-TILT_MAX, num(f.t))) * 10) / 10,
      m: f.m === true,
      q: Math.round(Math.min(1, Math.max(0, num(f.q))) * 20) / 20,
    };
  }
  // The biggest upright rectangle inside a w x h picture turned by `deg` degrees: what is left
  // after straightening it with no black corners.
  function turnCrop(w, h, deg) {
    const a = ((((deg % 180) + 180) % 180) * Math.PI) / 180;
    const s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a));
    if (s < 1e-9) return { w, h };
    if (c < 1e-9) return { w: h, h: w };
    const wide = w >= h, long = wide ? w : h, short = wide ? h : w;
    if (short <= 2 * s * c * long || Math.abs(s - c) < 1e-9) { // only the short side limits it
      const x = short / 2;
      return wide ? { w: x / s, h: x / c } : { w: x / c, h: x / s };
    }
    const c2 = c * c - s * s;
    return { w: (w * c - h * s) / c2, h: (h * c - w * s) / c2 };
  }
  // Squeeze: the shape (width/height) a picture of shape `pic` is drawn at in a space of shape
  // `space`. 0 keeps it (cropped to fit), 1 stretches it to the space (nothing cut off), between
  // goes part of the way, so a little squeeze keeps more of the picture for a little distortion.
  const squeezed = (pic, space, q) => pic * Math.pow(space / pic, q);
  const api = { shapeOf, turnCrop, squeezed, TILT_MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FxTurn = api;
})(this);
