// Jago PDF - Crop Pages gaya Acrobat + pangkas bebas + pangkas perspektif (file baru; alat pangkas lama tidak diubah).
// Koordinat "terlihat": titik PDF, asal kiri-atas, y ke bawah, ruang MediaBox setelah /Rotate. Margin dalam mm.
(function () {
  const KT = globalThis.KT;
  const { L, mm, toMm, paperPt, parseRange, load, save } = KT;
  const num = (v, d = 0) => (Number.isFinite(+v) && v !== '' && v !== null ? +v : d);
  const BOX = { crop: 'setCropBox', trim: 'setTrimBox', bleed: 'setBleedBox', art: 'setArtBox' };
  const rotOf = (p) => ((p.getRotation().angle % 360) + 360) % 360;
  const visSize = (m, rot) => (rot % 180 ? [m.height, m.width] : [m.width, m.height]);

  // titik terlihat (y ke bawah) -> titik halaman asli (belum diputar)
  const vis2un = (m, rot, px, py) => {
    const vh = visSize(m, rot)[1], X = px, Y = vh - py;
    if (rot === 90) return [m.x + m.width - Y, m.y + X];
    if (rot === 180) return [m.x + m.width - X, m.y + m.height - Y];
    if (rot === 270) return [m.x + Y, m.y + m.height - X];
    return [m.x + X, m.y + Y];
  };
  // kebalikannya: titik halaman asli -> titik terlihat (y ke bawah)
  const un2vis = (m, rot, ux, uy) => {
    const vh = visSize(m, rot)[1], a = ux - m.x, b = uy - m.y; let X, Y;
    if (rot === 90) { X = b; Y = m.width - a; } else if (rot === 180) { X = m.width - a; Y = m.height - b; } else if (rot === 270) { X = m.height - b; Y = a; } else { X = a; Y = b; }
    return [X, vh - Y];
  };
  KT.visRectToBox = (m, rot, r) => {
    const p = vis2un(m, rot, r.x, r.y), q = vis2un(m, rot, r.x + r.w, r.y + r.h);
    return { x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), w: Math.abs(p[0] - q[0]), h: Math.abs(p[1] - q[1]) };
  };

  // Info per halaman untuk dialog: ukuran MediaBox terlihat + CropBox sekarang (terlihat, relatif MediaBox)
  KT.pageBoxes = async (bytes) => (await load(bytes)).getPages().map((p) => {
    const m = p.getMediaBox(), c = p.getCropBox(), rot = rotOf(p), [vw, vh] = visSize(m, rot);
    const a = un2vis(m, rot, c.x, c.y), b = un2vis(m, rot, c.x + c.width, c.y + c.height);
    const x = Math.max(0, Math.min(a[0], b[0])), y = Math.max(0, Math.min(a[1], b[1]));
    return { rot, vw, vh, crop: { x, y, w: Math.min(vw, Math.max(a[0], b[0])) - x, h: Math.min(vh, Math.max(a[1], b[1])) - y } };
  });
  // kotak terlihat (pt) -> margin mm
  KT.cropMarginsOf = (pb, r) => ({ left: toMm(r.x), top: toMm(r.y), right: toMm(pb.vw - r.x - r.w), bottom: toMm(pb.vh - r.y - r.h) });

  // o: {pages, apply:'all'|'odd'|'even', box:'crop'|'trim'|'bleed'|'art', margins:{top,bottom,left,right} mm,
  //     perPage:{index: margins} (menimpa margins), pageSize:{w,h mm, center, xoff, yoff mm (+ = kanan/atas)}}
  KT.cropPages = async (bytes, o = {}) => {
    const doc = await load(bytes), n = doc.getPageCount();
    const sel = parseRange(o.pages, n).filter((i) => (o.apply === 'odd' ? i % 2 === 0 : o.apply === 'even' ? i % 2 === 1 : true));
    if (!sel.length) throw new Error('Tidak ada halaman yang cocok dengan rentang dan pilihan genap/ganjil.');
    const setter = BOX[o.box] || BOX.crop, ps = o.pageSize, resize = ps && num(ps.w) > 0 && num(ps.h) > 0;
    for (const i of sel) {
      const mg = (o.perPage && o.perPage[i]) || o.margins || {}, t = mm(num(mg.top)), b = mm(num(mg.bottom)), l = mm(num(mg.left)), r = mm(num(mg.right));
      const p = doc.getPage(i), m = p.getMediaBox(), rot = rotOf(p), [vw, vh] = visSize(m, rot), w = vw - l - r, hh = vh - t - b;
      if (w < 1 || hh < 1) throw new Error(`Margin terlalu besar untuk halaman ${i + 1} (${Math.round(toMm(vw))} × ${Math.round(toMm(vh))} mm).`);
      const c = KT.visRectToBox(m, rot, { x: l, y: t, w, h: hh });
      if (resize) {
        const PW = mm(num(ps.w)), PH = mm(num(ps.h));
        let nx = ps.center === false ? l : l + (w - PW) / 2, ny = ps.center === false ? t : t + (hh - PH) / 2;
        nx += mm(num(ps.xoff)); ny -= mm(num(ps.yoff));
        const nb = KT.visRectToBox(m, rot, { x: nx, y: ny, w: PW, h: PH });
        p.setMediaBox(nb.x, nb.y, nb.w, nb.h); p.setCropBox(nb.x, nb.y, nb.w, nb.h);
        if (setter !== 'setCropBox') p[setter](c.x, c.y, c.w, c.h);
      } else p[setter](c.x, c.y, c.w, c.h);
    }
    return save(doc);
  };

  // ---------- perspektif (JavaScript murni) ----------
  const solve = (A, B) => { // eliminasi Gauss dengan pivot parsial
    const n = B.length, M = A.map((r, i) => [...r, B[i]]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-10) return null; [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  };
  KT.homography = (src, dst) => {
    const A = [], B = [];
    for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v); }
    const hm = solve(A, B); if (!hm || hm.some((v) => !Number.isFinite(v))) throw new Error('Titik perspektif tidak valid (ada titik yang segaris atau bertumpuk).');
    return [...hm, 1];
  };
  KT.applyH = (M, x, y) => { const w = M[6] * x + M[7] * y + M[8]; return [(M[0] * x + M[1] * y + M[2]) / w, (M[3] * x + M[4] * y + M[5]) / w]; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  KT.quadSize = (q) => [Math.max(dist(q[0], q[1]), dist(q[3], q[2])), Math.max(dist(q[0], q[3]), dist(q[1], q[2]))]; // q: kiri-atas, kanan-atas, kanan-bawah, kiri-bawah
  // ukuran halaman hasil (pt): 'auto' = mengikuti bentuk; nama kertas = kertas itu, orientasi mengikuti bentuk
  KT.perspectiveOut = (quadPx, pxPerPt, paper) => {
    const [w, hh] = KT.quadSize(quadPx);
    if (!paper || paper === 'auto') return [w / pxPerPt, hh / pxPerPt];
    const s = paperPt(paper), lo = Math.min(...s), hi = Math.max(...s); return w > hh ? [hi, lo] : [lo, hi];
  };
  // img: {width,height,data RGBA}; quad: 4 titik piksel (kiri-atas, kanan-atas, kanan-bawah, kiri-bawah) -> gambar lurus outW x outH
  KT.warpPerspective = (img, quad, outW, outH) => {
    const W = Math.max(1, Math.round(outW)), H = Math.max(1, Math.round(outH)), iw = img.width, ih = img.height, s = img.data;
    const M = KT.homography([[0, 0], [W - 1, 0], [W - 1, H - 1], [0, H - 1]], quad.map(([x, y]) => [x - 0.5, y - 0.5]));
    const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = M, o = new Uint8ClampedArray(W * H * 4), iw1 = iw - 1, ih1 = ih - 1;
    for (let y = 0; y < H; y++) {
      const m1y2 = m1 * y + m2, m4y5 = m4 * y + m5, m7y8 = m7 * y + m8, row = y * W;
      for (let x = 0; x < W; x++) {
        const w = m6 * x + m7y8;
        let sx = (m0 * x + m1y2) / w, sy = (m3 * x + m4y5) / w;
        if (sx < 0) sx = 0; else if (sx > iw1) sx = iw1;
        if (sy < 0) sy = 0; else if (sy > ih1) sy = ih1;
        const x0 = sx | 0, y0 = sy | 0, x1 = x0 < iw1 ? x0 + 1 : iw1, y1 = y0 < ih1 ? y0 + 1 : ih1;
        const fx = sx - x0, fy = sy - y0, fx1 = 1 - fx, fy1 = 1 - fy;
        const w00 = fx1 * fy1, w10 = fx * fy1, w01 = fx1 * fy, w11 = fx * fy;
        const a = (y0 * iw + x0) * 4, b = (y0 * iw + x1) * 4, c = (y1 * iw + x0) * 4, d = (y1 * iw + x1) * 4, k = (row + x) * 4;
        o[k] = s[a] * w00 + s[b] * w10 + s[c] * w01 + s[d] * w11;
        o[k + 1] = s[a + 1] * w00 + s[b + 1] * w10 + s[c + 1] * w01 + s[d + 1] * w11;
        o[k + 2] = s[a + 2] * w00 + s[b + 2] * w10 + s[c + 2] * w01 + s[d + 2] * w11;
        o[k + 3] = s[a + 3] * w00 + s[b + 3] * w10 + s[c + 3] * w01 + s[d + 3] * w11;
      }
    }
    return { width: W, height: H, data: o };
  };
  // batas isi yang tidak putih (untuk "Buang margin putih"); null bila halaman kosong
  KT.whiteBounds = (img, thr = 245) => {
    const { width: w, height: hh, data: d } = img; let x0 = w, y0 = hh, x1 = -1, y1 = -1;
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i] < thr || d[i + 1] < thr || d[i + 2] < thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    return x1 < 0 ? null : { x0, y0, x1, y1 };
  };
  // ganti halaman dengan gambar (JPEG/PNG) seukuran w x h pt: list [{index, img: bytes, w, h}]
  KT.replacePageImages = async (bytes, list) => {
    const doc = await load(bytes);
    for (const it of list) {
      const b = it.img, im = b[0] === 0x89 && b[1] === 0x50 ? await doc.embedPng(b) : await doc.embedJpg(b);
      const p = doc.insertPage(it.index, [it.w, it.h]); p.drawImage(im, { x: 0, y: 0, width: it.w, height: it.h }); doc.removePage(it.index + 1);
    }
    return save(doc);
  };
})();
