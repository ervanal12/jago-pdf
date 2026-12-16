// Cetakin PDF - core helpers (works in browser and Node). TODO brand: rename product if needed.
(function () {
  const L = globalThis.PDFLib || require('pdf-lib');
  const KT = (globalThis.KT = globalThis.KT || {});
  const { PDFDocument, PDFOperator, PDFOperatorNames: N, PDFNumber, PDFName, pushGraphicsState, popGraphicsState,
    concatTransformationMatrix, drawObject, beginMarkedContent, endMarkedContent, cmyk, rgb, degrees } = L;

  const mm = (v) => (v * 72) / 25.4;
  const toMm = (pt) => (pt * 25.4) / 72;
  const PAPER = {
    A0: [841, 1189], A1: [594, 841], A2: [420, 594], A3: [297, 420], A4: [210, 297], A5: [148, 210], A6: [105, 148],
    'A3+': [329, 483], SRA3: [320, 450], SRA4: [225, 320], B4: [250, 353], B5: [176, 250], F4: [215, 330],
    Letter: [215.9, 279.4], Legal: [215.9, 355.6], 'Kartu nama': [90, 55],
  };
  // paper key or "WxH" in mm -> [w,h] pt (portrait as listed)
  function paperPt(key) {
    if (Array.isArray(key)) return key;
    if (PAPER[key]) return [mm(PAPER[key][0]), mm(PAPER[key][1])];
    const m = /^(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)$/i.exec(String(key).trim());
    if (m) return [mm(parseFloat(m[1].replace(',', '.'))), mm(parseFloat(m[2].replace(',', '.')))];
    throw new Error('Ukuran kertas tidak dikenal: ' + key);
  }
  // "1-3,5,8-" -> sorted 0-based indexes
  function parseRange(str, n) {
    const s = (str || '').trim().toLowerCase();
    if (!s || s === 'semua' || s === 'all') return [...Array(n).keys()];
    const set = new Set();
    for (const part of s.split(',')) {
      const m = /^\s*(\d*)\s*(?:-\s*(\d*))?\s*$/.exec(part);
      if (!m || (m[1] === '' && m[2] === undefined)) throw new Error('Rentang halaman tidak valid: ' + part);
      const a = m[1] === '' ? 1 : +m[1];
      const b = m[2] === undefined ? a : m[2] === '' ? n : +m[2];
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (i >= 1 && i <= n) set.add(i - 1);
    }
    return [...set].sort((x, y) => x - y);
  }
  const load = (bytes) => PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  const save = (doc) => doc.save({ useObjectStreams: true });

  // visible box of a page (CropBox or MediaBox, as [x0,y0,x1,y1]) + rotation
  function visBox(page) {
    const b = page.getCropBox() || page.getMediaBox();
    return { x: b.x, y: b.y, W: b.width, H: b.height, rot: ((page.getRotation().angle % 360) + 360) % 360 };
  }
  // embed pages of srcDoc into out; each unit = {emb, w, h, W, H, rot}; emb null => blank page
  async function units(out, src, idx) {
    const pages = src.getPages();
    const list = idx || pages.map((_, i) => i);
    const res = [];
    for (const i of list) {
      if (i == null) { res.push(null); continue; }
      const p = pages[i], v = visBox(p);
      let emb = null;
      try {
        [emb] = await out.embedPages([p], [{ left: v.x, bottom: v.y, right: v.x + v.W, top: v.y + v.H }]);
      } catch (e) { emb = null; }
      const swap = v.rot === 90 || v.rot === 270;
      res.push({ emb, W: v.W, H: v.H, rot: v.rot, w: swap ? v.H : v.W, h: swap ? v.W : v.H });
    }
    return res;
  }
  const op = (name, ...nums) => PDFOperator.of(name, nums.map((n) => PDFNumber.of(n)));
  let _xn = 0;
  // place unit u with its visible lower-left at (x,y); extra clockwise rot, scale sx/sy, flips
  function place(page, u, o = {}) {
    if (!u || !u.emb) return;
    const { x = 0, y = 0, sx = 1, sy = sx, rot = 0, flipX = false, flipY = false } = o;
    const T = (u.rot + rot) % 360;
    let a, b, c, d, e, f;
    if (T === 0) [a, b, c, d, e, f] = [1, 0, 0, 1, 0, 0];
    else if (T === 90) [a, b, c, d, e, f] = [0, -1, 1, 0, 0, u.W];
    else if (T === 180) [a, b, c, d, e, f] = [-1, 0, 0, -1, u.W, u.H];
    else [a, b, c, d, e, f] = [0, 1, -1, 0, u.H, 0];
    const sw = T % 180 ? u.H : u.W, sh = T % 180 ? u.W : u.H; // size after rotation
    if (flipX) { a = -a; c = -c; e = sw - e; }
    if (flipY) { b = -b; d = -d; f = sh - f; }
    const name = page.node.newXObject('KtPg' + ++_xn, u.emb.ref);
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(a * sx, b * sy, c * sx, d * sy, e * sx + x, f * sy + y),
      drawObject(name), popGraphicsState());
  }
  // visible size of unit after extra rotation
  const sizeOf = (u, rot = 0) => ((u.rot + rot) % 180 ? [u.h, u.w] : [u.w, u.h]);
  const unitSize = (u, rot = 0) => (rot % 180 ? [u.h, u.w] : [u.w, u.h]);
  const fitScale = (w, h, bw, bh) => Math.min(bw / w, bh / h);

  const tagged = (page, tag, fn) => {
    page.pushOperators(beginMarkedContent(tag));
    fn();
    page.pushOperators(endMarkedContent());
  };
  const REG = cmyk(1, 1, 1, 1);
  // crop marks around trim rect, drawn outside it; tagged KT_MARKS (peelable)
  function cropMarks(page, r, o = {}) {
    const len = o.len ?? mm(5), off = o.off ?? mm(2.5), t = 0.3;
    tagged(page, 'KT_MARKS', () => {
      const ln = (x1, y1, x2, y2) => page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: t, color: REG });
      for (const [cx, sxn] of [[r.x, -1], [r.x + r.w, 1]])
        for (const [cy, syn] of [[r.y, -1], [r.y + r.h, 1]]) {
          ln(cx + sxn * off, cy, cx + sxn * (off + len), cy);
          ln(cx, cy + syn * off, cx, cy + syn * (off + len));
        }
    });
  }
  function regTarget(page, cx, cy, rad = mm(2)) {
    tagged(page, 'KT_MARKS', () => {
      page.drawCircle({ x: cx, y: cy, size: rad, borderColor: REG, borderWidth: 0.3 });
      page.drawLine({ start: { x: cx - rad * 1.6, y: cy }, end: { x: cx + rad * 1.6, y: cy }, thickness: 0.3, color: REG });
      page.drawLine({ start: { x: cx, y: cy - rad * 1.6 }, end: { x: cx, y: cy + rad * 1.6 }, thickness: 0.3, color: REG });
    });
  }
  const MARK_MARGIN = mm(12);

  // build a new doc from reordered page indices (null = blank page sized like the previous one)
  async function reorder(bytes, idx) {
    const src = await load(bytes), out = await PDFDocument.create();
    const real = idx.filter((i) => i != null);
    const cp = await out.copyPages(src, [...new Set(real)]);
    const map = new Map([...new Set(real)].map((v, k) => [v, cp[k]]));
    const used = new Set();
    let last = [595.28, 841.89];
    for (const i of idx) {
      if (i == null) { out.addPage(last); continue; }
      let pg = map.get(i);
      if (used.has(i)) [pg] = await out.copyPages(src, [i]);
      used.add(i);
      out.addPage(pg);
      const v = visBox(pg);
      last = [v.rot % 180 ? v.H : v.W, v.rot % 180 ? v.W : v.H];
    }
    return save(out);
  }
  const pageCount = async (bytes) => (await load(bytes)).getPageCount();

  // flatten every page (bake rotation, normalize origin) into fresh page boxes
  async function bake(bytes) {
    const src = await load(bytes), out = await PDFDocument.create();
    const us = await units(out, src);
    for (const u of us) {
      const pg = out.addPage([u.w, u.h]);
      place(pg, u);
    }
    return { doc: out, src };
  }

  Object.assign(KT, { L, mm, toMm, PAPER, paperPt, parseRange, load, save, visBox, units, place, op, sizeOf, unitSize, fitScale,
    tagged, cropMarks, regTarget, MARK_MARGIN, reorder, pageCount, bake, REG, rgb, degrees });
})();
