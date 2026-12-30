// Icons drawn here as SVG, not emoji: on a system without a colour-emoji font every emoji is an
// empty box, and a screen made of boxes is unreadable for people and for vision models alike.
// FxIcon(name) -> markup for a control icon (line drawing in the text colour);
// FxFileIcon(entry) -> a coloured, labelled icon for a file or folder.
(function (root) {
  const svg = (body, extra = '') => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${extra}>${body}</svg>`;
  const I = {
    folder: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>',
    newFolder: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><path d="M12 10.5v5M9.5 13h5"/>',
    cut: '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.2 15.8 18 4M15.8 15.8 6 4"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    paste: '<rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2.5" width="6" height="4" rx="1"/>',
    rename: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
    select: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M12 15h5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    wallpaper: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><path d="m5 14 4-4 3 3 2-2 5 5"/>',
    split: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
    portrait: '<rect x="7" y="3" width="10" height="18" rx="2"/>',
    landscape: '<rect x="3" y="7" width="18" height="10" rx="2"/>',
    merge: '<rect x="2.5" y="6" width="8" height="12" rx="1.5"/><rect x="13.5" y="6" width="8" height="12" rx="1.5"/><path d="M9 12h6M13 10l2 2-2 2M11 10l-2 2 2 2"/>',
    'turn-left': '<path d="M4 4v5h5"/><path d="M4.6 9A8 8 0 1 1 6 16.5"/>',
    'turn-right': '<path d="M20 4v5h-5"/><path d="M19.4 9A8 8 0 1 0 18 16.5"/>',
    mirror: '<path d="M12 3v18" stroke-dasharray="2 2.2"/><path d="M9 6 3 18h6zM15 6l6 12h-6z"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 8v4l3 2"/>',
    pin: '<path d="M12 16v6M9 3h6l-1 6 3 3H7l3-3z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    tiles: '<rect x="3" y="5" width="8" height="6" rx="1"/><rect x="13" y="5" width="8" height="6" rx="1"/><rect x="3" y="13" width="8" height="6" rx="1"/><rect x="13" y="13" width="8" height="6" rx="1"/>',
    home: '<path d="m3 11 9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    desktop: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    documents: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    downloads: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 19h16"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    video: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
    drive: '<rect x="3" y="13" width="18" height="7" rx="2"/><path d="m5 13 2-8h10l2 8"/><path d="M7 16.5h.01"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    network: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    warning: '<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 18h.01"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  };
  const FxIcon = name => svg(Object.prototype.hasOwnProperty.call(I, name) ? I[name] : I.documents);

  // FILES: a coloured page with its type written on it (PDF, ZIP...), or a folder, picture,
  // video or music shape: told apart by shape and colour, with no font needed for the shape.
  const KIND = {
    image: ['#2E9E5B', 'IMG'], video: ['#7B4FD0', 'VID'], audio: ['#D04F8A', 'AUD'], pdf: ['#D13438', 'PDF'], doc: ['#2B6CC4', 'DOC'],
    sheet: ['#1E8A4C', 'XLS'], slides: ['#D26A1E', 'PPT'], archive: ['#8A6D3B', 'ZIP'], code: ['#5A6B7D', '</>'], text: ['#6B7280', 'TXT'],
    app: ['#3F51B5', 'APP'], other: ['#9CA3AF', ''],
  };
  const EXT = Object.create(null); // no prototype: a file named "a.constructor" is just an unknown type
  for (const [k, list] of Object.entries({
    image: 'jpg jpeg png gif bmp webp svg ico tiff avif heic', video: 'mp4 avi mkv mov webm flv wmv m4v mpg mpeg 3gp',
    audio: 'mp3 wav flac ogg aac m4a opus', pdf: 'pdf', doc: 'doc docx odt rtf', sheet: 'xls xlsx ods csv', slides: 'ppt pptx odp',
    archive: 'zip gz tar 7z rar bz2 xz', code: 'js ts py sh html css json xml yaml yml c cpp h java go rs rb php', text: 'txt md log conf ini',
    app: 'deb rpm appimage exe',
  })) for (const e of list.split(' ')) EXT[e] = k;

  function FxFileIcon(e) {
    if (e.isDirectory) return `<svg class="ic fic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.5 6.5A1.5 1.5 0 0 1 4 5h5l2 2h9A1.5 1.5 0 0 1 21.5 8.5v10A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5z" fill="#F4C542" stroke="#C99A1E" stroke-width="1"/><path d="M2.5 9.5h19" stroke="#E0AE2A" stroke-width="1"/></svg>`;
    const x = String(e.ext || '').toLowerCase(), kind = e.isVideo ? 'video' : e.isImage ? 'image' : EXT[x] || 'other';
    const [col, tag] = Object.prototype.hasOwnProperty.call(KIND, kind) ? KIND[kind] : KIND.other, label = (tag || x.slice(0, 4).toUpperCase()).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
    return `<svg class="ic fic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 2.5h9.5L19 7v14.5H5z" fill="#fff" stroke="#9CA3AF" stroke-width="1"/><path d="M14.5 2.5V7H19" fill="#E5E7EB" stroke="#9CA3AF" stroke-width="1"/>`
      + `<rect x="3" y="12.5" width="15" height="7" rx="1" fill="${col}"/>`
      + (label ? `<text x="10.5" y="17.6" text-anchor="middle" font-size="5.2" font-weight="700" font-family="sans-serif" fill="#fff">${label}</text>` : '') + '</svg>';
  }

  // Is there an emoji font? Draw one and look for colour: missing, it is a grey box or nothing.
  function hasEmojiFont() {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 20;
      const g = c.getContext('2d'); g.textBaseline = 'top'; g.font = '16px sans-serif'; g.fillText('\u{1F600}', 0, 0);
      const d = g.getImageData(0, 0, 20, 20).data;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] && (Math.abs(d[i] - d[i + 1]) > 30 || Math.abs(d[i + 1] - d[i + 2]) > 30)) return true;
      return false;
    } catch { return true; }
  }

  const api = { FxIcon, FxFileIcon, hasEmojiFont, names: Object.keys(I) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(typeof window !== 'undefined' ? window : globalThis);
