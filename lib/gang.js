// Jago PDF - mesin wizard Step & Repeat / N-up gaya Acrobat (file baru; nup/stepRepeat lama tidak diubah).
// Satuan masukan: mm untuk margin/jarak/garis potong, pt untuk ukuran item dan hasil.
(function () {
  const KT = globalThis.KT;
  const { L, mm, paperPt, parseRange, load, save, units, place, unitSize, fitScale, tagged, REG } = KT;
  const { PDFDocument, cmyk } = L;
  const EPS = 0.2, TOL = 0.3;
  const num = (v, d = 0) => (Number.isFinite(+v) && v !== '' && v !== null ? +v : d);
  const AL = { center: [0.5, 0.5], top: [0.5, 0], bottom: [0.5, 1], left: [0, 0.5], right: [1, 0.5], topleft: [0, 0], topright: [1, 0], bottomleft: [0, 1], bottomright: [1, 1] }; // [x, y(0=atas)]

  // ---------- tata letak (murni, tanpa PDF) ----------
  KT.gangLayout = function (o) {
    const err = (error) => ({ ok: false, error });
    let [w, h] = o.item;
    const mode = o.scaleMode || 'none';
    if (mode === 'pct') { const s = num(o.scalePct, 100) / 100; w *= s; h *= s; }
    const use = !!o.useMargins, mark = o.mark || {};
    let e = { l: 0, r: 0, t: 0, b: 0 }, gx = 0, gy = 0;
    if (use) {
      if (o.adv) { const a = o.adv; e = { l: mm(num(a.left)), r: mm(num(a.right)), t: mm(num(a.top)), b: mm(num(a.bottom)) }; gx = mm(num(a.gapX)); gy = mm(num(a.gapY)); }
      else { const v = mm(num(o.edge)); e = { l: v, r: v, t: v, b: v }; gx = gy = mm(num(o.gap)); }
    }
    const marksOn = use && !!o.marks, dist = num(mark.dist, 2.5);
    const ext = marksOn && dist >= 0 ? mm(dist) + mm(Math.abs(num(mark.len, 5))) : 0; // ruang yang dibutuhkan tanda di luar
    if (ext) for (const k of Object.keys(e)) e[k] = Math.max(e[k], ext);
    const maxCols = Math.max(0, Math.floor(num(o.maxCols))), maxRows = Math.max(0, Math.floor(num(o.maxRows)));
    const fitOne = (SW, SH) => {
      const uw = SW - e.l - e.r, uh = SH - e.t - e.b, none = { cols: 0, rows: 0, count: 0, cw: w, ch: h, usedW: 0, usedH: 0, SW, SH };
      if (mode === 'fit' && maxCols > 0 && maxRows > 0) {
        const cw = (uw - (maxCols - 1) * gx) / maxCols, ch = (uh - (maxRows - 1) * gy) / maxRows;
        return cw > 1 && ch > 1 ? { cols: maxCols, rows: maxRows, count: maxCols * maxRows, cw, ch, usedW: uw, usedH: uh, SW, SH } : none;
      }
      let cols = uw + EPS >= w ? Math.floor((uw + gx + EPS) / (w + gx)) : 0, rows = uh + EPS >= h ? Math.floor((uh + gy + EPS) / (h + gy)) : 0;
      if (maxCols > 0) cols = Math.min(cols, maxCols); if (maxRows > 0) rows = Math.min(rows, maxRows);
      if (!cols || !rows) return none;
      return { cols, rows, count: cols * rows, cw: w, ch: h, usedW: cols * w + (cols - 1) * gx, usedH: rows * h + (rows - 1) * gy, SW, SH };
    };
    let r, P = null, Ls = null, orient = 'portrait';
    if (!o.sheet || o.sheet === 'auto') {
      if (!(maxCols > 0 && maxRows > 0)) return err('Lembar "Otomatis (pas susunan)" butuh jumlah kolom dan baris maksimum lebih dari 0.');
      const usedW = maxCols * w + (maxCols - 1) * gx, usedH = maxRows * h + (maxRows - 1) * gy;
      r = { cols: maxCols, rows: maxRows, count: maxCols * maxRows, cw: w, ch: h, usedW, usedH, SW: usedW + e.l + e.r, SH: usedH + e.t + e.b };
      orient = r.SW <= r.SH ? 'portrait' : 'landscape';
    } else {
      const sh = paperPt(o.sheet), lo = Math.min(...sh), hi = Math.max(...sh);
      P = fitOne(lo, hi); Ls = fitOne(hi, lo);
      const want = o.orient || 'auto';
      if (want === 'portrait' || want === 'landscape') orient = want;
      else if (P.count !== Ls.count) orient = P.count > Ls.count ? 'portrait' : 'landscape';
      else if (Math.abs(P.usedW * P.usedH - Ls.usedW * Ls.usedH) > 1) orient = P.usedW * P.usedH > Ls.usedW * Ls.usedH ? 'portrait' : 'landscape';
      else orient = w <= h ? 'portrait' : 'landscape';
      r = orient === 'portrait' ? P : Ls;
    }
    if (!r.count) {
      const m = (v) => Math.round((v * 25.4) / 72);
      return err(`Tidak muat: halaman ${m(w)} × ${m(h)} mm tidak muat di area cetak lembar${o.sheet && o.sheet !== 'auto' ? ' ' + o.sheet : ''} (setelah margin dan ruang garis potong). Perkecil skala, kurangi margin atau garis potong, atau pilih kertas lebih besar.`);
    }
    let SW = r.SW, SH = r.SH;
    if (o.trim) { SW = r.usedW + e.l + e.r; SH = r.usedH + e.t + e.b; }
    const uw = SW - e.l - e.r, uh = SH - e.t - e.b, [ax, ay] = AL[o.align] || AL.center;
    const x0 = e.l + (uw - r.usedW) * ax, topY = SH - e.t - (uh - r.usedH) * ay, rects = [];
    for (let i = 0; i < r.rows; i++) for (let j = 0; j < r.cols; j++) rects.push({ x: x0 + j * (r.cw + gx), y: topY - (i + 1) * r.ch - i * gy, w: r.cw, h: r.ch });
    const brief = (q) => (q ? { cols: q.cols, rows: q.rows, count: q.count } : null);
    return { ok: true, cols: r.cols, rows: r.rows, perSheet: r.count, orient, SW, SH, rects, cell: { w: r.cw, h: r.ch }, block: { x: x0, y: topY - r.usedH, w: r.usedW, h: r.usedH }, edge: e, gapX: gx, gapY: gy, marks: marksOn, fit: mode === 'fit' && maxCols > 0 && maxRows > 0, itemScale: mode === 'pct' ? num(o.scalePct, 100) / 100 : 1, portrait: brief(P), landscape: brief(Ls), auto: !o.orient || o.orient === 'auto' };
  };

  // ---------- garis potong (geometri murni) ----------
  // mk: {style 1..5, dist mm (+ luar / - dalam), len mm, width mm (0 = tipis 0,25 pt), color reg|black, marks(false = matikan), frames}
  KT.gangMarks = function (rects, mk = {}) {
    const style = Math.round(num(mk.style, 1)), d = mm(num(mk.dist, 2.5)), len = mm(Math.abs(num(mk.len, 5))), wmm = num(mk.width, 0);
    const width = wmm > 0 ? (wmm * 72) / 25.4 : 0.25, dash = style === 4, segs = [];
    const frames = mk.frames ? rects.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })) : [];
    if (mk.marks === false || !rects.length) return { segments: [], frames, width, color: mk.color === 'black' ? 'black' : 'reg' };
    const bx0 = Math.min(...rects.map((r) => r.x)), bx1 = Math.max(...rects.map((r) => r.x + r.w)), by0 = Math.min(...rects.map((r) => r.y)), by1 = Math.max(...rects.map((r) => r.y + r.h));
    const uniq = (a) => { const s = [...a].sort((p, q) => p - q), o = []; for (const v of s) if (!o.length || v - o[o.length - 1] > TOL) o.push(v); return o; };
    let xs = uniq(rects.flatMap((r) => [r.x, r.x + r.w])), ys = uniq(rects.flatMap((r) => [r.y, r.y + r.h]));
    if (style === 2) { xs = [bx0, bx1]; ys = [by0, by1]; }
    const add = (x1, y1, x2, y2) => segs.push({ x1, y1, x2, y2, dash });
    const ray = (edge, sign) => (d >= 0 ? [edge + sign * d, edge + sign * (d + len)] : [edge - sign * -d, edge - sign * (-d + len)]); // d<0: tanda di dalam halaman
    if (style === 5) { // plus (+) di tiap posisi potong
      const cen = (edge, sign) => (d >= 0 ? edge + sign * (d + len / 2) : edge - sign * (-d + len / 2)), a = len / 2;
      for (const x of xs) for (const [edge, sign] of [[by1, 1], [by0, -1]]) { const cy = cen(edge, sign); add(x - a, cy, x + a, cy); add(x, cy - a, x, cy + a); }
      for (const y of ys) for (const [edge, sign] of [[bx1, 1], [bx0, -1]]) { const cx = cen(edge, sign); add(cx - a, y, cx + a, y); add(cx, y - a, cx, y + a); }
    } else { // gaya 1, 2, 3, 4: garis luar di tiap posisi potong (gaya 2: hanya sudut luar; gaya 3: + celah dalam)
      for (const x of xs) for (const [edge, sign] of [[by1, 1], [by0, -1]]) { const [y1, y2] = ray(edge, sign); add(x, y1, x, y2); }
      for (const y of ys) for (const [edge, sign] of [[bx1, 1], [bx0, -1]]) { const [x1, x2] = ray(edge, sign); add(x1, y, x2, y); }
      if (style === 3) {
        const same = (a, b) => Math.abs(a - b) <= TOL, off = Math.max(0, d);
        const span = (a, b, fn) => {
          const g = b - a; if (g <= TOL) return;
          if (g <= 2 * len) return fn(a, b);
          const o = Math.min(off, (g - 2 * len) / 2);
          fn(a + o, a + o + len); fn(b - o - len, b - o);
        };
        for (const A of rects) {
          const B = rects.filter((q) => same(q.y, A.y) && q.x > A.x + A.w - TOL).sort((p, q) => p.x - q.x)[0];
          const D = rects.filter((q) => same(q.x, A.x) && q.y + q.h < A.y + TOL).sort((p, q) => q.y - p.y)[0];
          if (B) for (const y of [A.y, A.y + A.h]) span(A.x + A.w, B.x, (x1, x2) => add(x1, y, x2, y));
          if (D) for (const x of [A.x, A.x + A.w]) span(D.y + D.h, A.y, (y1, y2) => add(x, y1, x, y2));
          if (B && D && B.x - (A.x + A.w) <= TOL && A.y - (D.y + D.h) <= TOL && rects.some((q) => same(q.x, B.x) && same(q.y, D.y))) {
            const ix = A.x + A.w, iy = A.y, a = Math.min(len / 2, A.w / 2, A.h / 2, B.w / 2, D.h / 2);
            add(ix - a, iy, ix + a, iy); add(ix, iy - a, ix, iy + a);
          }
        }
      }
    }
    return { segments: segs, frames, width, color: mk.color === 'black' ? 'black' : 'reg' };
  };
  KT.drawGangMarks = function (page, rects, mk) {
    const g = KT.gangMarks(rects, mk); if (!g.segments.length && !g.frames.length) return;
    const color = g.color === 'black' ? cmyk(0, 0, 0, 1) : REG;
    tagged(page, 'KT_MARKS', () => {
      for (const s of g.segments) page.drawLine({ start: { x: s.x1, y: s.y1 }, end: { x: s.x2, y: s.y2 }, thickness: g.width, color, dashArray: s.dash ? [2.5, 1.8] : undefined, dashPhase: 0 });
      for (const f of g.frames) page.drawRectangle({ x: f.x, y: f.y, width: f.w, height: f.h, borderWidth: g.width, borderColor: color });
    });
  };

  // ---------- pembuat PDF ----------
  // o: {mode:'step'|'nup', pages, sheet, orient, maxCols, maxRows, align, scale:'none'|'pct'|'fit', scalePct, trim, useMargins, edge, gap, adv,
  //     marks, mark, frames, pair, order, rotate}
  KT.gang = async (bytes, o = {}) => {
    const src = await load(bytes), out = await PDFDocument.create(), idx = parseRange(o.pages, src.getPageCount()), us = await units(out, src, idx);
    if (!us.length) throw new Error('Tidak ada halaman yang dipilih.');
    const rot = num(o.rotate), step = o.mode !== 'nup', useM = o.useMargins !== false, [iw, ih] = unitSize(us[0], rot);
    const lay = KT.gangLayout({ sheet: o.sheet, item: [iw, ih], orient: o.orient, maxCols: o.maxCols, maxRows: o.maxRows, align: o.align, scaleMode: o.scale === 'fit' || o.scale === 'pct' ? o.scale : 'none', scalePct: o.scalePct, trim: !!o.trim, useMargins: useM, edge: o.edge, gap: o.gap, adv: o.adv, marks: !!o.marks, mark: o.mark, frames: !!o.frames });
    if (!lay.ok) throw new Error(lay.error);
    const markOpts = { ...(o.mark || {}), marks: useM && !!o.marks, frames: useM && !!o.frames };
    const put = (page, u, rc) => {
      const [w, h] = unitSize(u, rot), fit = fitScale(w, h, rc.w, rc.h);
      const sc = lay.fit ? fit : Math.min(lay.itemScale, fit);
      place(page, u, { x: rc.x + (rc.w - w * sc) / 2, y: rc.y + (rc.h - h * sc) / 2, sx: sc, rot });
    };
    if (step) {
      const sheet = (u, mirror) => {
        const page = out.addPage([lay.SW, lay.SH]), rs = lay.rects.map((r) => (mirror ? { ...r, x: lay.SW - (r.x + r.w) } : r));
        rs.forEach((rc) => put(page, u, rc)); if (markOpts.marks || markOpts.frames) KT.drawGangMarks(page, rs, markOpts);
      };
      if (o.pair) for (let i = 0; i < us.length; i += 2) { sheet(us[i], false); sheet(us[i + 1] || us[i], true); }
      else us.forEach((u) => sheet(u, false));
    } else {
      const per = lay.perSheet, order = o.order || 'lr', cols = lay.cols, rows = lay.rows;
      for (let s = 0; s < us.length; s += per) {
        const page = out.addPage([lay.SW, lay.SH]), placed = [];
        for (let k = 0; k < per && s + k < us.length; k++) {
          let c = order === 'tb' ? Math.floor(k / rows) : k % cols, r = order === 'tb' ? k % rows : Math.floor(k / cols);
          if (order === 'rl') c = cols - 1 - c;
          const rc = lay.rects[r * cols + c]; put(page, us[s + k], rc); placed.push(rc);
        }
        if (markOpts.marks || markOpts.frames) KT.drawGangMarks(page, placed, markOpts);
      }
    }
    return save(out);
  };
})();
