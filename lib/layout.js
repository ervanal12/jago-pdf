// Jago PDF - hitungan tata letak otomatis (kolom/baris/orientasi) dan gaya garis potong.
// File baru; dipakai oleh KT.nup dan KT.stepRepeat saja.
(function () {
  const KT = globalThis.KT;
  const { L, mm, tagged, REG } = KT;
  const { cmyk } = L;
  const EPS = 0.2; // toleransi pembulatan (pt)
  KT.MARK_EDGE = mm(8); // ruang tepi minimum untuk garis potong luar gaya baru (tidak ditambah ke margin)

  // Hitung berapa item (w x h) yang muat pada satu lembar untuk orientasi potret & lanskap.
  // sheet = [lebar, tinggi] (pt, urutan bebas); gap/margin/markMargin dalam pt. orient: auto|portrait|landscape
  KT.autoGrid = function ({ sheet, item, gap = 0, margin = 0, markMargin = 0, orient = 'auto' }) {
    const lo = Math.min(sheet[0], sheet[1]), hi = Math.max(sheet[0], sheet[1]), [w, h] = item, edge = 2 * (margin + markMargin);
    const fitOne = (SW, SH) => {
      const uw = SW - edge, uh = SH - edge;
      const cols = uw + EPS >= w ? Math.floor((uw + gap + EPS) / (w + gap)) : 0;
      const rows = uh + EPS >= h ? Math.floor((uh + gap + EPS) / (h + gap)) : 0;
      const count = cols * rows;
      return { cols: count ? cols : 0, rows: count ? rows : 0, count, SW, SH, usedW: cols * w + Math.max(0, cols - 1) * gap, usedH: rows * h + Math.max(0, rows - 1) * gap };
    };
    const P = fitOne(lo, hi), Ls = fitOne(hi, lo);
    let pick;
    if (orient === 'portrait') pick = 'portrait';
    else if (orient === 'landscape') pick = 'landscape';
    else if (P.count !== Ls.count) pick = P.count > Ls.count ? 'portrait' : 'landscape';
    else if (Math.abs(P.usedW * P.usedH - Ls.usedW * Ls.usedH) > 1) pick = P.usedW * P.usedH > Ls.usedW * Ls.usedH ? 'portrait' : 'landscape';
    else pick = w <= h ? 'portrait' : 'landscape';
    const r = pick === 'portrait' ? P : Ls;
    return { orient: pick, ...r, portrait: P, landscape: Ls, auto: orient === 'auto' || !orient };
  };

  // Kalimat ringkas untuk dialog, mis. "Potret 2 kolom × 2 baris = 4 per lembar".
  KT.describeGrid = function (g) {
    const one = (n, x) => (x.count ? `${n} ${x.cols} kolom × ${x.rows} baris = ${x.count} per lembar` : `${n} tidak muat`);
    if (!g.count) return 'Tidak muat: ukuran item lebih besar dari area cetak lembar (setelah margin dan area tanda potong).';
    const name = g.orient === 'portrait' ? 'Potret' : 'Lanskap';
    const head = `${name}: ${g.cols} kolom × ${g.rows} baris = ${g.count} per lembar`;
    if (!g.auto) return head;
    return `${head}\nPerbandingan → ${one('Potret', g.portrait)} · ${one('Lanskap', g.landscape)}`;
  };

  // Penempatan satu halaman pada kertas cetak (semua mm). page=[lebar,tinggi] pt (sudah diputar).
  // paper: 'auto' (ikut halaman) | nama/ukuran kertas; orient: auto|portrait|landscape; scale: fit|shrink|actual
  KT.printLayout = function ({ page, paper = 'auto', orient = 'auto', scale = 'fit' }) {
    const pw = (page[0] * 25.4) / 72, ph = (page[1] * 25.4) / 72;
    let SW = pw, SH = ph;
    if (paper && paper !== 'auto') {
      const sh = KT.paperPt(paper).map((v) => (v * 25.4) / 72), lo = Math.min(...sh), hi = Math.max(...sh);
      const land = orient === 'landscape' || (orient !== 'portrait' && pw > ph);
      [SW, SH] = land ? [hi, lo] : [lo, hi];
    }
    let sc = 1;
    if (paper && paper !== 'auto' && scale !== 'actual') { sc = Math.min(SW / pw, SH / ph); if (scale === 'shrink') sc = Math.min(1, sc); }
    const w = pw * sc, h = ph * sc;
    return { sheetW: SW, sheetH: SH, x: (SW - w) / 2, y: (SH - h) / 2, w, h, scale: sc };
  };

  // ---------- garis potong bergaya ----------
  // rects: [{x,y,w,h}] posisi tiap salinan (pt, asal kiri-bawah). o: {outer, inner, style, weight, color, len, off}
  // style: lurus | putus | siku | plus. Semua digambar dalam marked content KT_MARKS (bisa dilepas).
  KT.MIN_INNER_GAP = mm(1.5);
  KT.cutMarks = function (page, rects, o = {}) {
    if (!rects.length) return;
    const style = o.style || 'lurus', weight = Number(o.weight) || 0.25, len = o.len ?? mm(5), off = o.off ?? mm(2.5);
    const color = o.color === 'black' ? cmyk(0, 0, 0, 1) : REG, dash = style === 'putus' ? [2.5, 1.8] : undefined;
    const seg = (x1, y1, x2, y2) => page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: weight, color, dashArray: dash, dashPhase: 0 });
    tagged(page, 'KT_MARKS', () => {
      if (o.outer) {
        const x0 = Math.min(...rects.map((r) => r.x)), y0 = Math.min(...rects.map((r) => r.y));
        const x1 = Math.max(...rects.map((r) => r.x + r.w)), y1 = Math.max(...rects.map((r) => r.y + r.h));
        for (const [cx, sx] of [[x0, -1], [x1, 1]]) for (const [cy, sy] of [[y0, -1], [y1, 1]]) {
          if (style === 'siku') { // siku (L) di luar sudut
            const px = cx + sx * off, py = cy + sy * off;
            seg(px, py, px - sx * len, py); seg(px, py, px, py - sy * len);
          } else if (style === 'plus') { // tanda + diagonal di luar sudut
            const px = cx + sx * (off + len / 2), py = cy + sy * (off + len / 2), a = len / 2;
            page.drawLine({ start: { x: px - a, y: py }, end: { x: px + a, y: py }, thickness: weight, color }); page.drawLine({ start: { x: px, y: py - a }, end: { x: px, y: py + a }, thickness: weight, color });
          } else { seg(cx + sx * off, cy, cx + sx * (off + len), cy); seg(cx, cy + sy * off, cx, cy + sy * (off + len)); } // lurus / putus
        }
      }
      if (o.inner) {
        const tol = 0.5, same = (a, b) => Math.abs(a - b) < tol;
        for (const A of rects) {
          // tetangga kanan (satu baris), tetangga bawah (satu kolom)
          const B = rects.filter((q) => same(q.y, A.y) && q.x > A.x + A.w - tol).sort((p, q) => p.x - q.x)[0];
          const D = rects.filter((q) => same(q.x, A.x) && q.y + q.h < A.y + tol).sort((p, q) => q.y - p.y)[0];
          if (B) { // celah vertikal di antara A dan B -> tanda horizontal pada tinggi tepi atas/bawah
            const xa = A.x + A.w, xb = B.x, g = xb - xa;
            if (g >= KT.MIN_INNER_GAP) for (const y of [A.y, A.y + A.h]) {
              if (style === 'siku') { const t = Math.min(len, g * 0.45); seg(xa, y, xa + t, y); seg(xb, y, xb - t, y); }
              else if (style === 'plus') { const a = Math.min(len / 2, g * 0.45), cx = (xa + xb) / 2; page.drawLine({ start: { x: cx - a, y }, end: { x: cx + a, y }, thickness: weight, color }); page.drawLine({ start: { x: cx, y: y - a }, end: { x: cx, y: y + a }, thickness: weight, color }); }
              else seg(xa, y, xb, y);
            }
          }
          if (D) { // celah horizontal di antara A (atas) dan D (bawah) -> tanda vertikal pada tepi kiri/kanan
            const ya = A.y, yb = D.y + D.h, g = ya - yb;
            if (g >= KT.MIN_INNER_GAP) for (const x of [A.x, A.x + A.w]) {
              if (style === 'siku') { const t = Math.min(len, g * 0.45); seg(x, ya, x, ya - t); seg(x, yb, x, yb + t); }
              else if (style === 'plus') { const a = Math.min(len / 2, g * 0.45), cy = (ya + yb) / 2; page.drawLine({ start: { x: x - a, y: cy }, end: { x: x + a, y: cy }, thickness: weight, color }); page.drawLine({ start: { x, y: cy - a }, end: { x, y: cy + a }, thickness: weight, color }); }
              else seg(x, ya, x, yb);
            }
          }
        }
      }
    });
  };
})();
