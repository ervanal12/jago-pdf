// Cetakin PDF - burn editor overlay objects into the PDF.
// Objects use visible-page coordinates in points, origin top-left (y grows down).
(function () {
  const KT = globalThis.KT;
  const { L, load, save, visBox } = KT;
  const { StandardFonts, rgb, degrees } = L;
  const hex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); const n = m ? parseInt(m[1], 16) : 0; return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
  const FONTS = {
    'Helvetica': ['Helvetica', 'HelveticaBold', 'HelveticaOblique', 'HelveticaBoldOblique'],
    'Times': ['TimesRoman', 'TimesRomanBold', 'TimesRomanItalic', 'TimesRomanBoldItalic'],
    'Courier': ['Courier', 'CourierBold', 'CourierOblique', 'CourierBoldOblique'],
  };
  const BASELINE = 0.94, LEADING = 1.2; // must match CSS line-height used by the editor
  const clean = (s) => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');

  // visible (x, y-down) -> unrotated user space for page view v
  function toUser(v, x, y) {
    const vw = v.rot % 180 ? v.H : v.W, vh = v.rot % 180 ? v.W : v.H, yu = vh - y; // y up in visible space
    if (v.rot === 90) return [v.x + v.W - yu, v.y + x];
    if (v.rot === 180) return [v.x + v.W - x, v.y + v.H - yu];
    if (v.rot === 270) return [v.x + yu, v.y + v.H - x];
    return [v.x + x, v.y + yu];
  }
  const ANG = { 0: 0, 90: 90, 180: 180, 270: -90 };

  KT.burn = async (bytes, byPage) => {
    const doc = await load(bytes), cache = {};
    const font = async (o) => {
      const k = FONTS[o.font] ? o.font : 'Helvetica', idx = (o.bold ? 1 : 0) + (o.italic ? 2 : 0), key = k + idx;
      return (cache[key] = cache[key] || (await doc.embedFont(StandardFonts[FONTS[k][idx]])));
    };
    for (const [pi, objs] of Object.entries(byPage)) {
      const page = doc.getPage(+pi), v = visBox(page), ang = ANG[v.rot];
      for (const o of objs) {
        if (o.t === 'text') {
          const f = await font(o), size = o.size || 12, color = hex(o.color);
          const lines = []; // wrap to box width
          for (const para0 of (o.text || '').split('\n')) {
            const para = clean(para0);
            let cur = '';
            for (const w of para.split(/(\s+)/)) {
              if (o.fixed && o.w && cur && f.widthOfTextAtSize(cur + w, size) > o.w + 1 && w.trim()) { lines.push(cur.trimEnd()); cur = w.trimStart(); } else cur += w;
            }
            lines.push(cur);
          }
          lines.forEach((ln, i) => {
            const tw = f.widthOfTextAtSize(ln, size);
            const dx = o.align === 'center' ? ((o.w || tw) - tw) / 2 : o.align === 'right' ? (o.w || tw) - tw : 0;
            const [ux, uy] = toUser(v, o.x + dx, o.y + size * BASELINE + i * size * LEADING);
            page.drawText(ln, { x: ux, y: uy, size, font: f, color, rotate: degrees(ang) });
            if (o.underline && tw > 0) {
              const ly = o.y + size * (BASELINE + 0.12) + i * size * LEADING;
              const [lx1, ly1] = toUser(v, o.x + dx, ly), [lx2, ly2] = toUser(v, o.x + dx + tw, ly);
              page.drawLine({ start: { x: lx1, y: ly1 }, end: { x: lx2, y: ly2 }, thickness: Math.max(0.5, size * 0.065), color });
            }
          });
        } else if (o.t === 'rect' || o.t === 'white' || o.t === 'hl') {
          const [x1, y1] = toUser(v, o.x, o.y), [x2, y2] = toUser(v, o.x + o.w, o.y + o.h);
          const fill = o.t === 'white' ? '#ffffff' : o.fill, opts = { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) };
          if (fill && fill !== 'none') { opts.color = hex(fill); opts.opacity = o.t === 'hl' ? o.opacity ?? 0.4 : o.opacity ?? 1; }
          if (o.stroke && o.stroke !== 'none') { opts.borderColor = hex(o.stroke); opts.borderWidth = o.width || 1; }
          page.drawRectangle(opts);
        } else if (o.t === 'line') {
          const [a, b] = toUser(v, o.x1, o.y1), [c, d] = toUser(v, o.x2, o.y2);
          page.drawLine({ start: { x: a, y: b }, end: { x: c, y: d }, thickness: o.width || 1, color: hex(o.color) });
        } else if (o.t === 'img') {
          const img = o.mime === 'image/jpeg' ? await doc.embedJpg(o.data) : await doc.embedPng(o.data);
          // anchor at the image's visible lower-left corner, rotate with page
          const [ux, uy] = toUser(v, o.x, o.y + o.h);
          page.drawImage(img, { x: ux, y: uy, width: o.w, height: o.h, rotate: degrees(ang) });
        }
      }
    }
    return save(doc);
  };
})();
