// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Mesin Ubin Halaman / Tile Pages (gaya Quite Imposing / Adobe Acrobat: kolom, baris, overlap, overlap->bleed, hanya halaman lebar, rentang).
((G) => {
  const KT = (G.KT = G.KT || {});
  const { L, load, save, units, place, mm } = KT;
  const num = (v, d = 0) => (Number.isFinite(+v) && v !== '' && v !== null ? +v : d);

  KT.tileAdvanced = async (bytes, opts = {}) => {
    const src = await load(bytes);
    const out = await L.PDFDocument.create();
    const us = await units(out, src);
    const n = us.length;

    const cols = Math.max(1, Math.min(32, parseInt(opts.cols, 10) || 2));
    const rows = Math.max(1, Math.min(32, parseInt(opts.rows, 10) || 1));
    const ov = Math.max(0, mm(num(opts.overlap, 0)));
    const overlapAsBleed = !!opts.overlapAsBleed && ov > 0;
    const onlyWide = !!opts.onlyWide;

    const selList = KT.trimSelectPages
      ? KT.trimSelectPages(n, { scope: opts.scope || 'all', currentPage: opts.currentPage, from: opts.from, to: opts.to, parity: 'all' })
      : [...Array(n).keys()];
    const sel = new Set(selList);
    if (!sel.size) throw new Error('Tidak ada halaman yang cocok dengan pilihan rentang.');

    us.forEach((u, i) => {
      if (!sel.has(i) || (onlyWide && u.w <= u.h) || (cols === 1 && rows === 1)) {
        const pg = out.addPage([u.w, u.h]);
        place(pg, u, { x: 0, y: 0 });
        return;
      }

      const baseW = u.w / cols;
      const baseH = u.h / rows;
      if (ov >= baseW || ov >= baseH) {
        throw new Error(`Tumpang tindih terlalu besar untuk halaman ${i + 1}.`);
      }

      if (overlapAsBleed) {
        const half = ov / 2;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const insL = c > 0 ? half : 0;
            const insR = c < cols - 1 ? half : 0;
            const insT = r > 0 ? half : 0;
            const insB = r < rows - 1 ? half : 0;
            const trimL = c * baseW;
            const trimB = u.h - (r + 1) * baseH;
            const srcL = Math.max(0, trimL - insL);
            const srcR = Math.min(u.w, trimL + baseW + insR);
            const srcB = Math.max(0, trimB - insB);
            const srcT = Math.min(u.h, trimB + baseH + insT);
            const tileW = srcR - srcL;
            const tileH = srcT - srcB;

            const pg = out.addPage([tileW, tileH]);
            place(pg, u, { x: -srcL, y: -srcB });
            pg.setBleedBox(0, 0, tileW, tileH);
            pg.setTrimBox(trimL - srcL, trimB - srcB, baseW, baseH);
          }
        }
      } else {
        const tw = (u.w + ov * (cols - 1)) / cols;
        const th = (u.h + ov * (rows - 1)) / rows;
        const stepX = tw - ov;
        const stepY = th - ov;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const srcL = Math.min(c * stepX, Math.max(0, u.w - tw));
            const srcB = Math.max(0, u.h - r * stepY - th);
            const pg = out.addPage([tw, th]);
            place(pg, u, { x: -srcL, y: -srcB });
          }
        }
      }
    });

    return save(out);
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
