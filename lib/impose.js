// Cetakin PDF - imposition operations. All take (bytes, options) and return new PDF bytes.
(function () {
  const KT = globalThis.KT;
  const { L, mm, paperPt, parseRange, load, save, visBox, units, place, op, unitSize, fitScale, tagged, cropMarks, regTarget,
    MARK_MARGIN, reorder, bake, REG } = KT;
  const { PDFDocument, StandardFonts, rgb, pushGraphicsState, popGraphicsState } = L;
  const num = (v, d = 0) => (Number.isFinite(+v) && v !== '' && v !== null ? +v : d);
  const create = () => PDFDocument.create();
  const fit = (u, rot, bw, bh, noUp) => {
    const [w, h] = unitSize(u, rot);
    const s = fitScale(w, h, bw, bh);
    return noUp ? Math.min(1, s) : s;
  };
  const markOpts = (o) => ({ outer: !!o.marksOuter, inner: !!o.marksInner, style: o.markStyle, weight: o.markWeight, color: o.markColor });

  // ---------- Booklet (saddle-stitch and signatures for perfect binding) ----------
  KT.booklet = async (bytes, o = {}) => {
    const src = await load(bytes), out = await create();
    const n0 = src.getPageCount(), us = await units(out, src);
    const mk = o.marks ? MARK_MARGIN : 0, creep = mm(num(o.creep));
    const bw = Math.max(...us.map((u) => u.w)), bh = Math.max(...us.map((u) => u.h));
    let SW, SH;
    if (!o.sheet || o.sheet === 'auto') { SW = 2 * bw + 2 * mk; SH = bh + 2 * mk; }
    else { [SW, SH] = paperPt(o.sheet); if (SW < SH) [SW, SH] = [SH, SW]; }
    const cw = (SW - 2 * mk) / 2, ch = SH - 2 * mk;
    const sig = num(o.sig) > 0 ? num(o.sig) : Math.ceil(n0 / 4) * 4;
    const rtl = o.binding === 'right';
    for (let s = 0; s < n0; s += sig) {
      const cnt = Math.min(sig, n0 - s), n = Math.ceil(cnt / 4) * 4, sheets = n / 4;
      const pg = (k) => (k < cnt ? s + k : null);
      for (let i = 0; i < sheets; i++) {
        const shift = creep * (sheets - 1 - i);
        for (const pair of [[pg(n - 1 - 2 * i), pg(2 * i)], [pg(2 * i + 1), pg(n - 2 - 2 * i)]]) {
          const [l, r] = rtl ? [pair[1], pair[0]] : pair;
          const page = out.addPage([SW, SH]);
          [[l, -1], [r, 1]].forEach(([k, side]) => {
            const u = k == null ? null : us[k];
            if (!u) return;
            const sc = o.scale === 'none' ? 1 : fit(u, 0, cw, ch);
            const pw = u.w * sc, ph = u.h * sc, y = (SH - ph) / 2;
            const x = side < 0 ? SW / 2 - pw + shift : SW / 2 - shift;
            place(page, u, { x, y, sx: sc });
            if (o.marks) cropMarks(page, { x, y, w: pw, h: ph });
          });
        }
      }
    }
    return save(out);
  };

  // ---------- n-up ----------
  KT.nup = async (bytes, o = {}) => {
    let cols = Math.max(1, num(o.cols, 2)), rows = Math.max(1, num(o.rows, 1)), per = cols * rows;
    const src = await load(bytes), out = await create(), us = await units(out, src);
    const newMarks = 'marksOuter' in o || 'marksInner' in o, m = mm(num(o.margin)), gap = mm(num(o.gap)), rot = num(o.rotate), mk = newMarks ? (o.marksOuter ? Math.max(0, KT.MARK_EDGE - m) : 0) : o.marks ? MARK_MARGIN : 0;
    let [SW, SH] = !o.sheet || o.sheet === 'same' ? [us[0].w, us[0].h] : paperPt(o.sheet);
    if (o.orient === 'landscape' && SW < SH) [SW, SH] = [SH, SW];
    else if (o.orient === 'portrait' && SW > SH) [SW, SH] = [SH, SW];
    else if (!o.orient || o.orient === 'auto') {
      const sc = (a, b) => fit(us[0], rot, (a - 2 * m - 2 * mk - gap * (cols - 1)) / cols, (b - 2 * m - 2 * mk - gap * (rows - 1)) / rows);
      if (sc(SH, SW) > sc(SW, SH) * 1.001) [SW, SH] = [SH, SW];
    }
    // Otomatis: kolom, baris, dan orientasi dihitung dari ukuran lembar (halaman pada ukuran asli 100%)
    let auto = null;
    if (o.grid === 'auto' && o.sheet && o.sheet !== 'same') {
      const [iw, ih] = unitSize(us[0], rot);
      auto = KT.autoGrid({ sheet: paperPt(o.sheet), item: [iw, ih], gap, margin: m, markMargin: mk, orient: o.orient });
      if (!auto.count) throw new Error(KT.describeGrid(auto));
      cols = auto.cols; rows = auto.rows; per = cols * rows; [SW, SH] = [auto.SW, auto.SH];
    }
    if (newMarks && o.marksInner && cols * rows > 1 && gap < KT.MIN_INNER_GAP - 0.01) throw new Error('Garis potong dalam butuh jarak antar halaman minimal 1,5 mm.');
    let cw = (SW - 2 * m - 2 * mk - gap * (cols - 1)) / cols, ch = (SH - 2 * m - 2 * mk - gap * (rows - 1)) / rows, gx0 = 0, gy0 = 0;
    if (auto) { const [iw, ih] = unitSize(us[0], rot); cw = iw; ch = ih; gx0 = (SW - 2 * m - 2 * mk - auto.usedW) / 2; gy0 = (SH - 2 * m - 2 * mk - auto.usedH) / 2; }
    for (let s = 0; s < us.length; s += per) {
      const page = out.addPage([SW, SH]), rects = [];
      for (let k = 0; k < per && s + k < us.length; k++) {
        let c = o.order === 'tb' ? Math.floor(k / rows) : k % cols, r = o.order === 'tb' ? k % rows : Math.floor(k / cols);
        if (o.order === 'rl') c = cols - 1 - c;
        const u = us[s + k], [w, h] = unitSize(u, rot), sc = auto ? fit(u, rot, cw, ch, true) : o.scale === 'none' ? 1 : fit(u, rot, cw, ch);
        const cx = mk + m + c * (cw + gap) + gx0, cy = SH - mk - m - (r + 1) * ch - r * gap - gy0;
        const x = cx + (cw - w * sc) / 2, y = cy + (ch - h * sc) / 2;
        place(page, u, { x, y, sx: sc, rot });
        if (o.border) page.drawRectangle({ x, y, width: w * sc, height: h * sc, borderWidth: 0.4, borderColor: rgb(0, 0, 0) });
        if (o.marks && !newMarks) cropMarks(page, { x, y, w: w * sc, h: h * sc });
        rects.push({ x, y, w: w * sc, h: h * sc });
      }
      if (newMarks) KT.cutMarks(page, rects, markOpts(o));
    }
    return save(out);
  };

  // ---------- Step and repeat (gang-up copies, optional work-and-turn pairs) ----------
  KT.stepRepeat = async (bytes, o = {}) => {
    let cols = Math.max(1, num(o.cols, 2)), rows = Math.max(1, num(o.rows, 4));
    const src = await load(bytes), out = await create(), idx = parseRange(o.pages, src.getPageCount());
    const us = await units(out, src, idx);
    const sc = num(o.scale, 100) / 100, gap = mm(num(o.gap)), m = mm(num(o.margin, 5)), newMarks = 'marksOuter' in o || 'marksInner' in o, mk = newMarks ? (o.marksOuter ? Math.max(0, KT.MARK_EDGE - m) : 0) : o.marks ? MARK_MARGIN : 0, rot = num(o.rotate);
    const [bw, bh] = unitSize(us[0], rot), cw = bw * sc, chh = bh * sc;
    // Lembar tetap: kolom, baris, dan orientasi dihitung otomatis supaya pas; mode manual ditolak bila tidak muat
    let sheetDims = null;
    if (o.sheet && o.sheet !== 'auto') {
      const sh = paperPt(o.sheet);
      if (o.grid !== 'auto') {
        const lo = Math.min(...sh), hi = Math.max(...sh), needW = cols * cw + (cols - 1) * gap + 2 * (m + mk), needH = rows * chh + (rows - 1) * gap + 2 * (m + mk);
        const cand = o.orient === 'portrait' ? [[lo, hi]] : o.orient === 'landscape' ? [[hi, lo]] : [[lo, hi], [hi, lo]];
        sheetDims = cand.find(([W, H]) => needW <= W + 0.2 && needH <= H + 0.2);
        if (!sheetDims) throw new Error(`Tidak muat: ${cols} kolom × ${rows} baris butuh ${(needW * 25.4 / 72).toFixed(0)} × ${(needH * 25.4 / 72).toFixed(0)} mm, sedangkan lembar ${(lo * 25.4 / 72).toFixed(0)} × ${(hi * 25.4 / 72).toFixed(0)} mm. Pilih mode Otomatis.`);
      } else {
        const ag = KT.autoGrid({ sheet: sh, item: [cw, chh], gap, margin: m, markMargin: mk, orient: o.orient });
        if (!ag.count) throw new Error(KT.describeGrid(ag));
        cols = ag.cols; rows = ag.rows; sheetDims = [ag.SW, ag.SH];
      }
    }
    if (newMarks && o.marksInner && cols * rows > 1 && gap < KT.MIN_INNER_GAP - 0.01) throw new Error('Garis potong dalam butuh jarak antar salinan minimal 1,5 mm.');
    const gw = cols * cw + (cols - 1) * gap, gh = rows * chh + (rows - 1) * gap;
    let SW = gw + 2 * (m + mk), SH = gh + 2 * (m + mk);
    if (sheetDims) [SW, SH] = sheetDims;
    const ox = (SW - gw) / 2, oy = (SH - gh) / 2;
    const draw = (u, mirror) => {
      const page = out.addPage([SW, SH]), rects = [];
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const cc = mirror ? cols - 1 - c : c;
          const x = ox + cc * (cw + gap), y = oy + (rows - 1 - r) * (chh + gap);
          place(page, u, { x, y, sx: sc, rot });
          if (o.marks && !newMarks) cropMarks(page, { x, y, w: cw, h: chh }, { len: mm(3), off: mm(1.5) });
          rects.push({ x, y, w: cw, h: chh });
        }
      if (newMarks) KT.cutMarks(page, rects, markOpts(o));
    };
    if (o.pair) for (let i = 0; i < us.length; i += 2) { draw(us[i], false); draw(us[i + 1] || us[i], true); }
    else us.forEach((u) => draw(u, false));
    return save(out);
  };

  // ---------- Join two pages (spreads) ----------
  KT.join = async (bytes, o = {}) => {
    const src = await load(bytes), out = await create(), us = await units(out, src);
    const gap = mm(num(o.gap)), vert = !!o.vertical, rtl = o.dir === 'rtl';
    const seq = us.slice();
    if (o.firstSingle) seq.unshift(null);
    const pairs = [];
    for (let i = 0; i < seq.length; i += 2) pairs.push([seq[i], seq[i + 1] || null]);
    for (let [a, b] of pairs) {
      if (rtl) [a, b] = [b, a];
      const ref = a || b, wa = a ? a.w : ref.w, ha = a ? a.h : ref.h, wb = b ? b.w : ref.w, hb = b ? b.h : ref.h;
      const SW = vert ? Math.max(wa, wb) : wa + wb + gap, SH = vert ? ha + hb + gap : Math.max(ha, hb);
      const page = out.addPage([SW, SH]);
      if (vert) { place(page, b, { x: 0, y: 0 }); place(page, a, { x: 0, y: hb + gap }); }
      else { place(page, a, { x: 0, y: 0 }); place(page, b, { x: wa + gap, y: 0 }); }
    }
    return save(out);
  };

  // ---------- Manual imposition: slots = [{page,x,y,w,h,rot}] in mm (origin bottom-left) ----------
  KT.manual = async (bytes, o = {}) => {
    const slots = (o.slots || []).filter((s) => num(s.page) >= 0);
    if (!slots.length) throw new Error('Belum ada slot.');
    const src = await load(bytes), out = await create(), us = await units(out, src);
    const [SW, SH] = paperPt(o.sheet || 'A3'), k = Math.max(1, ...slots.map((s) => num(s.page)));
    for (let g = 0; g * k < us.length; g++) {
      const page = out.addPage([SW, SH]);
      for (const s of slots) {
        const u = us[g * k + num(s.page) - 1];
        if (!u || num(s.page) < 1) continue;
        const rot = num(s.rot), [w, h] = unitSize(u, rot), bw = mm(num(s.w)), bh = mm(num(s.h));
        const sc = bw > 0 && bh > 0 ? fitScale(w, h, bw, bh) : 1;
        const x = mm(num(s.x)) + (bw > 0 ? (bw - w * sc) / 2 : 0), y = mm(num(s.y)) + (bh > 0 ? (bh - h * sc) / 2 : 0);
        place(page, u, { x, y, sx: sc, rot });
        if (o.marks) cropMarks(page, { x, y, w: w * sc, h: h * sc });
      }
    }
    return save(out);
  };

  // ---------- Page order shufflers ----------
  const seqn = (n) => [...Array(n).keys()];
  KT.shuffleEvenOdd = async (bytes, o = {}) => {
    const n = await KT.pageCount(bytes), all = seqn(n);
    const odd = all.filter((i) => i % 2 === 0), even = all.filter((i) => i % 2 === 1);
    const m = o.mode || 'odd-even';
    let idx;
    if (m === 'odd-even') idx = [...odd, ...even];
    else if (m === 'odd-evenrev') idx = [...odd, ...even.reverse()];
    else if (m === 'even-odd') idx = [...even, ...odd];
    else if (m === 'evenrev-odd') idx = [...even.reverse(), ...odd];
    else if (m === 'swap') idx = all.map((i) => (i % 2 === 0 ? (i + 1 < n ? i + 1 : i) : i - 1));
    else throw new Error('Mode tidak dikenal');
    return reorder(bytes, idx);
  };
  KT.reverse = async (bytes) => reorder(bytes, seqn(await KT.pageCount(bytes)).reverse());
  // pre-imposing order: cut&stack, repeat, duplex backs, booklet order
  KT.shuffleForImposing = async (bytes, o = {}) => {
    const n = await KT.pageCount(bytes), k = Math.max(1, num(o.per, 4)), m = o.mode || 'cutstack';
    let idx = [];
    if (m === 'cutstack') {
      const sheets = Math.ceil(n / k);
      for (let s = 0; s < sheets; s++) for (let j = 0; j < k; j++) { const p = s + j * sheets; idx.push(p < n ? p : null); }
    } else if (m === 'repeat') for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) idx.push(i);
    else if (m === 'backs') for (let i = 0; i < n; i++) idx.push(i, null);
    else if (m === 'booklet') {
      const N4 = Math.ceil(n / 4) * 4, pg = (x) => (x < n ? x : null);
      for (let i = 0; i < N4 / 4; i++) idx.push(pg(N4 - 1 - 2 * i), pg(2 * i), pg(2 * i + 1), pg(N4 - 2 - 2 * i));
    } else throw new Error('Mode tidak dikenal');
    return reorder(bytes, idx);
  };

  // ---------- Trim and shift ----------
  KT.trimShift = async (bytes, o = {}) => {
    const src = await load(bytes), out = await create(), us = await units(out, src);
    const sel = new Set(parseRange(o.pages, us.length));
    us.forEach((u, i) => {
      let l = mm(num(o.left)), r = mm(num(o.right)), t = mm(num(o.top)), b = mm(num(o.bottom)), dx = mm(num(o.shiftX)), dy = mm(num(o.shiftY));
      if (!sel.has(i)) { l = r = t = b = dx = dy = 0; }
      else if (o.alternate && i % 2 === 1) { [l, r] = [r, l]; dx = -dx; }
      const page = out.addPage([Math.max(10, u.w - l - r), Math.max(10, u.h - t - b)]);
      place(page, u, { x: -l + dx, y: -b + dy });
    });
    return save(out);
  };

  // ---------- Bleeds ----------
  KT.defineBleeds = async (bytes, o = {}) => {
    const bl = mm(num(o.bleed, 3));
    if (o.mode === 'define') { // current page already includes bleed: set TrimBox/BleedBox only
      const doc = await load(bytes);
      for (const p of doc.getPages()) {
        const v = visBox(p);
        p.setBleedBox(v.x, v.y, v.W, v.H);
        p.setTrimBox(v.x + bl, v.y + bl, v.W - 2 * bl, v.H - 2 * bl);
      }
      return save(doc);
    }
    const src = await load(bytes), out = await create(), us = await units(out, src);
    for (const u of us) {
      const W = u.w + 2 * bl, H = u.h + 2 * bl, page = out.addPage([W, H]);
      place(page, u, { x: bl, y: bl });
      if (o.fill === 'mirror') { // mirrored edge strips clipped into the bleed area
        for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
          if (!dx && !dy) continue;
          const x0 = dx < 0 ? 0 : dx > 0 ? bl + u.w : bl, w0 = dx ? bl : u.w;
          const y0 = dy < 0 ? 0 : dy > 0 ? bl + u.h : bl, h0 = dy ? bl : u.h;
          page.pushOperators(pushGraphicsState(), op('re', x0, y0, w0, h0), op('W'), op('n'));
          place(page, u, { x: bl + dx * u.w, y: bl + dy * u.h, flipX: !!dx, flipY: !!dy });
          page.pushOperators(popGraphicsState());
        }
      }
      page.setBleedBox(0, 0, W, H);
      page.setTrimBox(bl, bl, u.w, u.h);
    }
    return save(out);
  };

  // ---------- Adjust page sizes ----------
  KT.adjustSize = async (bytes, o = {}) => {
    const src = await load(bytes), out = await create(), us = await units(out, src);
    const sel = new Set(parseRange(o.pages, us.length)), m = mm(num(o.margin));
    const [tw, th] = paperPt(o.size || 'A4');
    const ax = { left: 0, center: 0.5, right: 1 }[o.alignX || 'center'], ay = { bottom: 0, center: 0.5, top: 1 }[o.alignY || 'center'];
    us.forEach((u, i) => {
      if (!sel.has(i)) { const p = out.addPage([u.w, u.h]); place(p, u); return; }
      let rot = 0, [TW, TH] = [tw, th];
      if (o.autoRotate !== false && o.autoRotate !== 'no' && u.w > u.h !== TW > TH) [TW, TH] = [TH, TW]; // match orientation by swapping target
      const bw = TW - 2 * m, bh = TH - 2 * m, [w, h] = unitSize(u, rot), mode = o.mode || 'fit';
      let sx = 1, sy = 1;
      if (mode === 'fit') sx = sy = fitScale(w, h, bw, bh);
      else if (mode === 'fill') sx = sy = Math.max(bw / w, bh / h);
      else if (mode === 'stretch') { sx = bw / w; sy = bh / h; }
      const page = out.addPage([TW, TH]);
      place(page, u, { x: m + (bw - w * sx) * ax, y: m + (bh - h * sy) * ay, sx, sy, rot });
    });
    return save(out);
  };

  // ---------- Tile pages (split a large page into tiles) ----------
  KT.tile = async (bytes, o = {}) => {
    const { doc: baked } = await bake(bytes), out = await create(), ov = mm(num(o.overlap, 5));
    for (const pg of baked.getPages()) {
      const { width: W, height: H } = pg.getSize();
      let cols, rows, tw, th;
      if (o.mode === 'paper') {
        [tw, th] = paperPt(o.size || 'A4');
        if (o.orient === 'landscape') [tw, th] = [Math.max(tw, th), Math.min(tw, th)];
        else if (o.orient === 'portrait') [tw, th] = [Math.min(tw, th), Math.max(tw, th)];
        cols = Math.max(1, Math.ceil((W - ov) / (tw - ov))); rows = Math.max(1, Math.ceil((H - ov) / (th - ov)));
      } else {
        cols = Math.max(1, num(o.cols, 2)); rows = Math.max(1, num(o.rows, 2));
        tw = (W + ov * (cols - 1)) / cols; th = (H + ov * (rows - 1)) / rows;
      }
      const stepX = tw - ov, stepY = th - ov;
      const boxes = [], pos = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const left = Math.min(c * stepX, Math.max(0, W - tw)), top = H - r * stepY;
        const bottom = Math.max(0, top - th);
        boxes.push({ left, bottom, right: Math.min(W, left + tw), top: Math.min(H, top) }); pos.push([r, c]);
      }
      const embs = await out.embedPages(boxes.map(() => pg), boxes);
      embs.forEach((emb, i) => {
        const b = boxes[i], page = out.addPage([tw, th]);
        page.drawPage(emb, { x: 0, y: th - (b.top - b.bottom) });
        if (o.labels !== false) {
          const f = `${String.fromCharCode(65 + (pos[i][0] % 26))}${pos[i][1] + 1}`;
          tagged(page, 'KT_MARKS', () => page.drawText(f, { x: 6, y: 6, size: 8, color: rgb(0.4, 0.4, 0.4) }));
        }
      });
    }
    return save(out);
  };

  // ---------- Crop marks + registration marks + slug on existing pages ----------
  KT.addMarks = async (bytes, o = {}) => {
    const src = await load(bytes), out = await create(), us = await units(out, src), m = MARK_MARGIN, name = o.name || '';
    const font = await out.embedFont(StandardFonts.Helvetica);
    us.forEach((u, i) => {
      const W = u.w + 2 * m, H = u.h + 2 * m, page = out.addPage([W, H]);
      place(page, u, { x: m, y: m });
      cropMarks(page, { x: m, y: m, w: u.w, h: u.h });
      if (o.reg !== false) { regTarget(page, W / 2, m / 2 - 1); regTarget(page, W / 2, H - m / 2 + 1); regTarget(page, m / 2 - 1, H / 2); regTarget(page, W - m / 2 + 1, H / 2); }
      if (o.slug !== false) tagged(page, 'KT_MARKS', () => page.drawText(`${name} | hal. ${i + 1}/${us.length}`.slice(0, 90), { x: m + 20, y: 4, size: 6, font, color: rgb(0, 0, 0) }));
    });
    return save(out);
  };
})();
