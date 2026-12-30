// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Mesin Tentukan / Hapus Informasi Bleed (gaya Define/remove bleed information Adobe Acrobat / Quite Imposing).
((G) => {
  const KT = (G.KT = G.KT || {});
  const { L, load, save, units, place, mm } = KT;
  const num = (v, d = 0) => (Number.isFinite(+v) && v !== '' && v !== null ? +v : d);
  const rotOf = (p) => ((p.getRotation().angle % 360) + 360) % 360;

  // Petakan tepi terlihat (top, bottom, left, right) ke tepi ruang mentah PDF (uxL, uxR, uyB, uyT)
  function visEdgesToRaw(rot, t, b, l, r) {
    if (rot === 90) return { uxL: t, uxR: b, uyB: l, uyT: r };
    if (rot === 180) return { uxL: r, uxR: l, uyB: t, uyT: b };
    if (rot === 270) return { uxL: b, uxR: t, uyB: r, uyT: l };
    return { uxL: l, uxR: r, uyB: b, uyT: t };
  }

  function edgesForPage(opts, pageIdx) {
    const mode = opts.mode || 'all';
    if (mode === 'all') {
      const v = Math.max(0, num(opts.bleed, 0));
      return { top: v, bottom: v, left: v, right: v };
    }
    if (mode === 'three') {
      const v = Math.max(0, num(opts.bleed, 0));
      let fold = opts.foldEdge || 'auto';
      if (fold === 'auto') fold = pageIdx % 2 === 0 ? 'left' : 'right'; // ganjil (0-based genap) = lipatan kiri, genap = kanan
      return {
        top: fold === 'top' ? 0 : v,
        bottom: fold === 'bottom' ? 0 : v,
        left: fold === 'left' ? 0 : v,
        right: fold === 'right' ? 0 : v,
      };
    }
    if (mode === 'separate') {
      return {
        top: Math.max(0, num(opts.top, 0)),
        bottom: Math.max(0, num(opts.bottom, 0)),
        left: Math.max(0, num(opts.left, 0)),
        right: Math.max(0, num(opts.right, 0)),
      };
    }
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }

  function selectPages(n, opts) {
    if (KT.trimSelectPages) return KT.trimSelectPages(n, opts);
    const out = [];
    for (let i = 0; i < n; i++) out.push(i);
    return out;
  }

  KT.bleedAdvanced = async (bytes, opts = {}) => {
    const mode = opts.mode || 'all'; // 'all' | 'three' | 'separate' | 'crop-media' | 'remove'
    const outside = !!opts.outside;
    const fill = opts.fill || 'mirror'; // 'mirror' | 'none'

    // Bila outside=true untuk mode 1/2/3 dan bleed > 0, perluas halaman dengan units()+place() agar kanvas + cermin tepi rapi
    if (outside && (mode === 'all' || mode === 'three' || mode === 'separate')) {
      const src = await load(bytes);
      const n = src.getPageCount();
      const sel = new Set(selectPages(n, opts));
      if (!sel.size) throw new Error('Tidak ada halaman yang cocok dengan pilihan rentang.');

      const out = await L.PDFDocument.create();
      const us = await units(out, src);
      const { pushGraphicsState, popGraphicsState, PDFOperator } = L;
      const op = (name, ...args) => PDFOperator.of(name, args.map((a) => (typeof a === 'number' ? L.PDFNumber.of(a) : a)));

      us.forEach((u, i) => {
        if (!sel.has(i)) {
          const pg = out.addPage([u.w, u.h]);
          place(pg, u, { x: 0, y: 0 });
          return;
        }
        const e = edgesForPage(opts, i);
        const blT = mm(e.top), blB = mm(e.bottom), blL = mm(e.left), blR = mm(e.right);
        const W = u.w + blL + blR;
        const H = u.h + blB + blT;
        const page = out.addPage([W, H]);
        place(page, u, { x: blL, y: blB });
        if (fill === 'mirror' && (blT > 0 || blB > 0 || blL > 0 || blR > 0)) {
          for (const dx of [-1, 0, 1]) {
            for (const dy of [-1, 0, 1]) {
              if (!dx && !dy) continue;
              const x0 = dx < 0 ? 0 : dx > 0 ? blL + u.w : blL;
              const w0 = dx < 0 ? blL : dx > 0 ? blR : u.w;
              const y0 = dy < 0 ? 0 : dy > 0 ? blB + u.h : blB;
              const h0 = dy < 0 ? blB : dy > 0 ? blT : u.h;
              if (w0 <= 0 || h0 <= 0) continue;
              page.pushOperators(pushGraphicsState(), op('re', x0, y0, w0, h0), op('W'), op('n'));
              place(page, u, { x: blL + dx * u.w, y: blB + dy * u.h, flipX: !!dx, flipY: !!dy });
              page.pushOperators(popGraphicsState());
            }
          }
        }
        page.setBleedBox(0, 0, W, H);
        page.setTrimBox(blL, blB, u.w, u.h);
      });
      return save(out);
    }

    // Mode in-place: ubah BleedBox / TrimBox langsung tanpa mengubah isi halaman
    const doc = await load(bytes);
    const pages = doc.getPages();
    const sel = new Set(selectPages(pages.length, opts));
    if (!sel.size) throw new Error('Tidak ada halaman yang cocok dengan pilihan rentang.');
    const PDFName = L.PDFName;

    pages.forEach((p, i) => {
      if (!sel.has(i)) return;
      if (mode === 'remove') {
        p.node.delete(PDFName.of('BleedBox'));
        p.node.delete(PDFName.of('TrimBox'));
        return;
      }
      const mb = p.getMediaBox();
      const cb = p.node.has(PDFName.of('CropBox')) ? p.getCropBox() : mb;

      if (mode === 'crop-media') {
        p.setTrimBox(cb.x, cb.y, cb.width, cb.height);
        p.setBleedBox(mb.x, mb.y, mb.width, mb.height);
        return;
      }

      // Mode 1/2/3 dengan outside=false: BleedBox = area terlihat (cb), TrimBox masuk ke dalam sesuai bleed
      const e = edgesForPage(opts, i);
      const raw = visEdgesToRaw(rotOf(p), mm(e.top), mm(e.bottom), mm(e.left), mm(e.right));
      const tw = cb.width - raw.uxL - raw.uxR;
      const th = cb.height - raw.uyB - raw.uyT;
      if (tw < 10 || th < 10) throw new Error(`Ukuran bleed terlalu besar untuk halaman ${i + 1}.`);
      p.setBleedBox(cb.x, cb.y, cb.width, cb.height);
      p.setTrimBox(cb.x + raw.uxL, cb.y + raw.uyB, tw, th);
    });

    return save(doc);
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
