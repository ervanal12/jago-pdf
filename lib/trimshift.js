// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Mesin Pangkas & Geser 3 langkah + Asisten Creep (gaya Adobe Acrobat / Quite Imposing + kemudahan 4 sisi sekaligus).
((G) => {
  const KT = (G.KT = G.KT || {});
  const { L, load, save, units, place, mm } = KT;
  const num = (v, d = 0) => (Number.isFinite(+v) && v !== '' && v !== null ? +v : d);

  KT.trimSelectPages = (pageCount, opts = {}) => {
    const n = Math.max(1, parseInt(pageCount, 10) || 1);
    const scope = opts.scope || 'all'; // 'current' | 'all' | 'range'
    const parity = opts.parity || 'all'; // 'all' | 'odd' | 'even'
    let list = [];
    if (scope === 'current') {
      const cur = Math.max(0, Math.min(n - 1, parseInt(opts.currentPage, 10) || 0));
      list = [cur];
    } else if (scope === 'range') {
      const a = Math.max(1, Math.min(n, parseInt(opts.from, 10) || 1));
      const b = Math.max(a, Math.min(n, parseInt(opts.to, 10) || n));
      for (let i = a - 1; i <= b - 1; i++) list.push(i);
    } else {
      for (let i = 0; i < n; i++) list.push(i);
    }
    if (parity === 'odd') list = list.filter((i) => i % 2 === 0);
    else if (parity === 'even') list = list.filter((i) => i % 2 === 1);
    return list;
  };

  // Menghitung geseran horizontal (mm) per halaman untuk kompensasi lipatan booklet ("Creep").
  // Negatif = geser ke kiri, positif = geser ke kanan.
  KT.calcCreepShifts = (pageCount, opts = {}) => {
    const n = Math.max(1, parseInt(pageCount, 10) || 1);
    const sigMode = opts.sigMode || 'whole'; // 'whole' | 'sig'
    const sigSizeRaw = Math.max(4, Math.ceil((parseInt(opts.sigSize, 10) || 32) / 4) * 4);
    const amountMode = opts.amountMode || 'total'; // 'thickness' | 'total'
    const thicknessMm = Math.max(0, num(opts.thicknessMm, 0.1));
    const totalMm = Math.max(0, num(opts.totalMm, 0));
    const what = opts.what || 'inside'; // 'inside' | 'outside'

    const shifts = new Array(n).fill(0);
    const groupSize = sigMode === 'sig' ? sigSizeRaw : Math.max(4, Math.ceil(n / 4) * 4);

    for (let start = 0; start < n; start += groupSize) {
      const S = sigMode === 'sig' ? groupSize : Math.max(4, Math.ceil((n - start) / 4) * 4);
      const sheets = Math.max(1, S / 4);
      const maxShift = amountMode === 'thickness' ? (sheets - 1) * thicknessMm : totalMm;
      for (let p = 0; p < S && start + p < n; p++) {
        const d = Math.min(p, S - 1 - p);
        const sheetIdx = Math.floor(d / 2); // 0 = sampul luar, sheets-1 = halaman tengah
        const frac = sheets <= 1 ? 0 : (what === 'inside' ? sheetIdx / (sheets - 1) : (sheets - 1 - sheetIdx) / (sheets - 1));
        const mag = frac * maxShift;
        // Halaman ganjil (kanan, p genap 0-based): punggung di kiri (-); halaman genap (kiri, p ganjil): punggung di kanan (+)
        const isOddPage = p % 2 === 0;
        const dir = what === 'inside' ? (isOddPage ? -1 : 1) : (isOddPage ? 1 : -1);
        shifts[start + p] = mag === 0 ? 0 : +(dir * mag).toFixed(4);
      }
    }
    return shifts;
  };

  KT.trimShiftAdvanced = async (bytes, opts = {}) => {
    const src = await load(bytes);
    const out = await L.PDFDocument.create();
    const us = await units(out, src);
    const n = us.length;
    const sel = new Set(KT.trimSelectPages(n, opts));
    if (!sel.size) throw new Error('Tidak ada halaman yang cocok dengan pilihan rentang.');

    const trimMode = opts.trimMode || 'none'; // 'none' | 'trim' | 'pad' | 'uniform'
    const tTop = Math.max(0, num(opts.top, 0));
    const tBot = Math.max(0, num(opts.bottom, 0));
    const tLeft = Math.max(0, num(opts.left, 0));
    const tRight = Math.max(0, num(opts.right, 0));

    let uniW = 0, uniH = 0;
    if (trimMode === 'uniform') {
      const target = opts.uniformTarget || 'largest';
      const pool = [...sel].map((i) => us[i]);
      if (target === 'largest') {
        uniW = Math.max(...pool.map((u) => u.w));
        uniH = Math.max(...pool.map((u) => u.h));
      } else if (target === 'smallest') {
        uniW = Math.min(...pool.map((u) => u.w));
        uniH = Math.min(...pool.map((u) => u.h));
      } else if (target === 'first') {
        uniW = us[0].w;
        uniH = us[0].h;
      } else {
        uniW = Math.max(10, mm(num(opts.customW, 210)));
        uniH = Math.max(10, mm(num(opts.customH, 297)));
      }
    }

    const shiftMode = opts.shiftMode || 'none'; // 'none' | 'fixed' | 'alternate' | 'creep'
    const sx = mm(num(opts.shiftX, 0));
    const sy = mm(num(opts.shiftY, 0));
    const creepArr = shiftMode === 'creep' ? KT.calcCreepShifts(n, opts) : null;

    us.forEach((u, i) => {
      if (!sel.has(i)) {
        const pg = out.addPage([u.w, u.h]);
        place(pg, u, { x: 0, y: 0 });
        return;
      }

      let newW = u.w, newH = u.h, ox = 0, oy = 0;
      if (trimMode === 'trim') {
        const l = mm(tLeft), r = mm(tRight), t = mm(tTop), b = mm(tBot);
        newW = u.w - l - r;
        newH = u.h - t - b;
        if (newW < 10 || newH < 10) throw new Error(`Pemangkasan terlalu besar untuk halaman ${i + 1}.`);
        ox = -l;
        oy = -b;
      } else if (trimMode === 'pad') {
        const l = mm(tLeft), r = mm(tRight), t = mm(tTop), b = mm(tBot);
        newW = u.w + l + r;
        newH = u.h + t + b;
        ox = l;
        oy = b;
      } else if (trimMode === 'uniform') {
        newW = uniW;
        newH = uniH;
        const align = opts.uniformAlign || 'center';
        if (align === 'top-left') { ox = 0; oy = newH - u.h; }
        else { ox = (newW - u.w) / 2; oy = (newH - u.h) / 2; }
      }

      let dx = 0, dy = 0;
      if (shiftMode === 'fixed') {
        dx = sx; dy = sy;
      } else if (shiftMode === 'alternate') {
        dx = i % 2 === 1 ? -sx : sx;
        dy = sy;
      } else if (shiftMode === 'creep') {
        dx = mm(creepArr[i] || 0);
        dy = 0;
      }

      const pg = out.addPage([newW, newH]);
      place(pg, u, { x: ox + dx, y: oy + dy });
    });

    return save(out);
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
