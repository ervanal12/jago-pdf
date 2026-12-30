// Jago PDF - dialog Cetak gaya Adobe Acrobat dengan pratinjau dimensi & tombol Properti printer.
// Halaman dirender ke gambar resolusi tinggi (JPEG) lalu dicetak lewat sistem cetak Chromium (Windows & Linux/CUPS).
const Print = {
  defaultDocState(d) {
    const defRange = d && d.n > 1 ? `1-${d.n}` : '1';
    return {
      range: 'all',
      rangeText: defRange,
      _defRange: defRange,
      subset: 'all',
      reverse: false,
      copies: 1,
      collate: true,
      scale: 'shrink',
      paper: 'A4',
      autoRotate: true,
      matchPdfSize: false,
    };
  },
  pages(v, d) {
    let list;
    if (v.range === 'cur') list = [V.cur];
    else if (v.range === 'custom') list = KT.parseRange(v.rangeText || '1', d.n);
    else list = [...Array(d.n).keys()];
    if (v.subset === 'odd') list = list.filter((i) => i % 2 === 0);
    else if (v.subset === 'even') list = list.filter((i) => i % 2 === 1);
    if (v.reverse) list = [...list].reverse();
    return list;
  },
  async renderTo(d, i, L, dpi, mode, maxPx) {
    const pg = await d.pdf.getPage(i + 1), vp1 = pg.getViewport({ scale: 1 });
    let w = Math.max(1, Math.round((L.w / 25.4) * dpi)), h = Math.max(1, Math.round((L.h / 25.4) * dpi));
    const f = Math.min(1, maxPx / Math.max(w, h)); w = Math.round(w * f); h = Math.round(h * f);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const ctx = cv.getContext('2d', { alpha: false, willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    await pg.render({ canvasContext: ctx, viewport: pg.getViewport({ scale: w / vp1.width }), background: '#ffffff' }).promise;
    if (mode === 'gray' || mode === 'cmyk') { const img = ctx.getImageData(0, 0, w, h); KT.colorMode(img.data, mode); ctx.putImageData(img, 0, 0); }
    return cv;
  },
  // Gambar pratinjau gaya Acrobat: kertas + isi + panah dimensi lebar (atas) & tinggi (kiri)
  drawPreview(cv, tmp, L, unitId) {
    const W = 330, H = 290, dpr = 2;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const c = cv.getContext('2d'); c.scale(dpr, dpr); c.clearRect(0, 0, W, H);
    const padL = 52, padT = 32, padR = 16, padB = 14;
    const k = Math.min((W - padL - padR) / L.sheetW, (H - padT - padB) / L.sheetH);
    const sw = L.sheetW * k, sh = L.sheetH * k;
    const ox = padL + (W - padL - padR - sw) / 2, oy = padT + (H - padT - padB - sh) / 2;

    // Kertas putih + bingkai hitam tegas + isi halaman
    c.fillStyle = '#fff'; c.fillRect(ox, oy, sw, sh);
    c.drawImage(tmp, ox + L.x * k, oy + L.y * k, L.w * k, L.h * k);
    c.strokeStyle = '#111'; c.lineWidth = 1.5; c.strokeRect(ox, oy, sw, sh);

    // Format dimensi sesuai satuan (default mm)
    const conv = unitId === 'cm' ? [0.1, 1] : unitId === 'in' ? [1 / 25.4, 2] : unitId === 'pt' ? [72 / 25.4, 0] : [1, 1];
    const fmt = (mmVal) => (+(mmVal * conv[0]).toFixed(conv[1])).toLocaleString('id-ID', { maximumFractionDigits: conv[1] });
    const wTxt = fmt(L.sheetW), hTxt = fmt(L.sheetH);

    // Panah dimensi horizontal di atas kertas
    c.strokeStyle = '#444'; c.fillStyle = '#222'; c.lineWidth = 1; c.font = '11px system-ui,sans-serif';
    const ay = oy - 12, arrow = (x1, y1, x2, y2) => {
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      const ang = Math.atan2(y2 - y1, x2 - x1), al = 5;
      c.beginPath(); c.moveTo(x1 + al * Math.cos(ang + 0.5), y1 + al * Math.sin(ang + 0.5)); c.lineTo(x1, y1); c.lineTo(x1 + al * Math.cos(ang - 0.5), y1 + al * Math.sin(ang - 0.5));
      c.moveTo(x2 - al * Math.cos(ang + 0.5), y2 - al * Math.sin(ang + 0.5)); c.lineTo(x2, y2); c.lineTo(x2 - al * Math.cos(ang - 0.5), y2 - al * Math.sin(ang - 0.5)); c.stroke();
    };
    c.beginPath(); c.moveTo(ox, ay - 4); c.lineTo(ox, ay + 4); c.moveTo(ox + sw, ay - 4); c.lineTo(ox + sw, ay + 4); c.stroke();
    arrow(ox, ay, ox + sw, ay);
    const tw = c.measureText(wTxt).width + 8;
    c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--panel').trim() || '#f7f8fc';
    c.fillRect(ox + sw / 2 - tw / 2, ay - 7, tw, 14);
    c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#191830';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(wTxt, ox + sw / 2, ay);

    // Panah dimensi vertikal di kiri kertas
    const ax = ox - 14;
    c.strokeStyle = '#444';
    c.beginPath(); c.moveTo(ax - 4, oy); c.lineTo(ax + 4, oy); c.moveTo(ax - 4, oy + sh); c.lineTo(ax + 4, oy + sh); c.stroke();
    arrow(ax, oy, ax, oy + sh);
    const th = 14, htw = c.measureText(hTxt).width + 6;
    c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--panel').trim() || '#f7f8fc';
    c.fillRect(ax - htw / 2, oy + sh / 2 - th / 2, htw, th);
    c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#191830';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(hTxt, ax, oy + sh / 2);
  },

  async open() {
    const d = Docs.cur; if (!d) return toast('Buka dokumen PDF dulu.', true);
    await Docs.flush(d);
    let printers = []; try { printers = await kt.printers(); } catch (e) { /* tidak ada printer */ }
    const saved = store.get('print', {}), defP = (printers.find((p) => p.isDefault) || printers[0] || {}).name || '__pdf';
    const defDoc = Print.defaultDocState(d);
    const curDoc = d.printState ? { ...defDoc, ...d.printState } : defDoc;
    if (d.printState && curDoc.rangeText === curDoc._defRange && defDoc._defRange !== curDoc._defRange) {
      curDoc.rangeText = defDoc._defRange;
      curDoc._defRange = defDoc._defRange;
    }
    const S = {
      printer: printers.some((p) => p.name === saved.printer) ? saved.printer : defP,
      range: curDoc.range,
      rangeText: curDoc.rangeText,
      _defRange: curDoc._defRange,
      subset: curDoc.subset,
      reverse: !!curDoc.reverse,
      copies: Math.max(1, +curDoc.copies || 1),
      collate: curDoc.collate !== false,
      scale: curDoc.scale || 'shrink',
      paper: curDoc.paper && curDoc.paper !== 'auto' ? curDoc.paper : 'A4',
      autoRotate: curDoc.autoRotate !== false,
      matchPdfSize: !!curDoc.matchPdfSize,
      printToFile: !!saved.printToFile || (defP === '__pdf' && !printers.length),
      printBlack: !!saved.printBlack || saved.color === 'gray',
      colorMode: saved.colorMode === 'cmyk' || saved.color === 'cmyk' ? 'cmyk' : 'native',
      duplex: saved.duplex || 'simplex', dpi: String(saved.dpi || 300),
    };
    const saveDocState = () => {
      d.printState = {
        range: S.range, rangeText: S.rangeText, _defRange: S._defRange,
        subset: S.subset, reverse: S.reverse,
        copies: S.copies, collate: S.collate,
        scale: S.scale, paper: S.paper,
        autoRotate: S.autoRotate, matchPdfSize: S.matchPdfSize,
      };
    };
    saveDocState();
    const effectiveColor = () => (S.printBlack ? 'gray' : S.colorMode);
    const effectivePaper = () => (S.matchPdfSize ? 'auto' : S.paper);
    const effectiveOrient = () => (S.autoRotate ? 'auto' : 'portrait');

    const E = {};
    const row = (extra, ...kids) => h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', ...(extra || {}) } }, ...kids);
    const chk = (v, lbl, fn, k) => { const i = h('input', { type: 'checkbox', checked: !!v, 'data-k': k, onchange: () => { fn(i.checked); refresh(); } }); return { i, el: h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, i, lbl) }; };
    const rad = (name, v, lbl, fn, k) => { const i = h('input', { type: 'radio', name, checked: !!v, 'data-k': k, onchange: () => { if (i.checked) { fn(); pv = 0; refresh(); } } }); return { i, el: h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, i, lbl) }; };

    // 1. Bagian Printer (atas)
    const pOpts = [...printers.map((p) => [p.name, p.displayName + (p.isDefault ? ' (bawaan)' : '')]), ['__pdf', 'Simpan sebagai PDF (tanpa printer)']];
    E.printer = h('select', { 'data-k': 'printer', style: { flex: 1, minWidth: '240px' }, onchange: () => { S.printer = E.printer.value; if (S.printer === '__pdf') { S.printToFile = true; E.toFile.i.checked = true; } refresh(); } },
      pOpts.map(([v, l]) => h('option', { value: v, selected: v === S.printer }, l)));
    E.propsBtn = h('button', { 'data-k': 'props', onclick: async () => {
      const r = kt.printerProps ? await kt.printerProps(S.printer) : { ok: false, reason: 'Tidak tersedia' };
      if (!r || !r.ok) toast((r && r.reason) || 'Gagal membuka properti printer.', true);
    } }, 'Properti…');
    E.pStatus = h('span', {}, 'Siap'); E.pType = h('span', {}, '');
    const printerCard = h('div', { class: 'box', style: { display: 'grid', gap: '6px', padding: '10px' } },
      h('b', {}, 'Printer'),
      row({}, h('label', { style: { width: '50px', color: 'var(--mute)' } }, 'Nama:'), E.printer, E.propsBtn),
      row({ fontSize: '12px', color: 'var(--mute)', gap: '20px' },
        h('span', {}, 'Status: ', E.pStatus), h('span', {}, 'Jenis: ', E.pType)));

    // 2. Rentang Cetak (kiri tengah)
    E.rAll = rad('prng', S.range === 'all', 'Semua', () => { S.range = 'all'; }, 'range_all');
    E.rCur = rad('prng', S.range === 'cur', `Halaman saat ini (${(V.cur || 0) + 1})`, () => { S.range = 'cur'; }, 'range_cur');
    E.rPages = rad('prng', S.range === 'custom', 'Halaman:', () => { S.range = 'custom'; }, 'range_custom');
    E.rangeIn = h('input', { type: 'text', value: S.rangeText, placeholder: 'mis. 1-3,5', style: { width: '140px' }, 'data-k': 'rangeText', oninput: () => { S.rangeText = E.rangeIn.value; pv = 0; refresh(); } });
    E.subset = h('select', { 'data-k': 'subset', onchange: () => { S.subset = E.subset.value; pv = 0; refresh(); } },
      [['all', 'Semua halaman dalam rentang'], ['odd', 'Hanya halaman ganjil'], ['even', 'Hanya halaman genap']].map(([v, l]) => h('option', { value: v, selected: v === S.subset }, l)));
    E.reverse = chk(S.reverse, 'Balik urutan halaman', (v) => { S.reverse = v; pv = 0; }, 'reverse');
    const rangeCard = h('div', { class: 'box', style: { display: 'grid', gap: '5px', padding: '10px', alignContent: 'start' } },
      h('b', {}, 'Rentang Cetak'),
      E.rAll.el, E.rCur.el,
      row({}, E.rPages.el, E.rangeIn),
      row({}, h('small', { style: { width: '54px' } }, 'Subset:'), E.subset),
      E.reverse.el);

    // 3. Penanganan Halaman (kiri bawah)
    E.copies = h('input', { type: 'number', min: 1, max: 999, value: S.copies, style: { width: '68px' }, 'data-k': 'copies', oninput: () => { S.copies = Math.max(1, Math.min(999, +E.copies.value || 1)); refresh(); } });
    E.collate = chk(S.collate, 'Susun berurutan', (v) => { S.collate = v; }, 'collate');
    E.scale = h('select', { 'data-k': 'scale', onchange: () => { S.scale = E.scale.value; refresh(); } },
      [['shrink', 'Perkecil ke area cetak'], ['fit', 'Pas ke area cetak'], ['actual', 'Tidak ada (ukuran asli 100%)']].map(([v, l]) => h('option', { value: v, selected: v === S.scale }, l)));
    const paperField = buildField({ k: 'paper', type: 'paper', v: S.paper });
    E.paperNodes = paperField.node;
    E.paperNodes.forEach((n) => n.addEventListener && (n.addEventListener('change', () => { S.paper = paperField.get(); refresh(); }), n.addEventListener('input', () => { S.paper = paperField.get(); refresh(); })));
    E.autoRot = chk(S.autoRotate, 'Putar otomatis dan tengahkan', (v) => { S.autoRotate = v; }, 'autoRotate');
    E.matchPdf = chk(S.matchPdfSize, 'Pilih ukuran kertas sesuai ukuran halaman PDF', (v) => { S.matchPdfSize = v; }, 'matchPdf');
    const handleCard = h('div', { class: 'box', style: { display: 'grid', gap: '5px', padding: '10px', alignContent: 'start' } },
      h('b', {}, 'Penanganan Halaman'),
      row({}, h('small', { style: { width: '92px' } }, 'Salinan:'), E.copies, E.collate.el),
      row({}, h('small', { style: { width: '92px' } }, 'Skala halaman:'), E.scale),
      row({}, h('small', { style: { width: '92px' } }, 'Ukuran kertas:'), ...E.paperNodes),
      E.autoRot.el, E.matchPdf.el);

    // 4. Centang bawah kiri
    E.toFile = chk(S.printToFile, 'Cetak ke berkas (PDF)', (v) => { S.printToFile = v; }, 'printToFile');
    E.black = chk(S.printBlack, 'Cetak warna sebagai hitam', (v) => { S.printBlack = v; }, 'printBlack');
    const leftCol = h('div', { style: { display: 'grid', gap: '8px', alignContent: 'start' } }, rangeCard, handleCard,
      row({ gap: '16px', paddingLeft: '4px' }, E.toFile.el, E.black.el));

    // 5. Pratinjau (kanan — gaya Acrobat)
    E.pvTitle = h('b', {}, 'Pratinjau: Komposit');
    E.cv = h('canvas', { style: { display: 'block', margin: '0 auto' } });
    E.metaLbl = h('div', { style: { fontSize: '12px', color: 'var(--mute)', textAlign: 'center' } });
    E.pgLbl = h('span', { style: { fontSize: '12px', minWidth: '40px' } }, '1/1');
    E.slider = h('input', { type: 'range', min: 1, max: Math.max(1, d.n), value: 1, style: { flex: 1 }, oninput: () => { pv = Math.max(0, +E.slider.value - 1); refresh(); } });
    E.prevBtn = h('button', { class: 'ghost', onclick: () => { pv = Math.max(0, pv - 1); refresh(); } }, '◀');
    E.nextBtn = h('button', { class: 'ghost', onclick: () => { pv++; refresh(); } }, '▶');
    const rightCol = h('div', { class: 'box', style: { display: 'grid', gap: '6px', padding: '10px', alignContent: 'start', background: 'var(--panel)' } },
      E.pvTitle, E.cv, E.metaLbl,
      row({ marginTop: '2px' }, E.pgLbl, E.prevBtn, E.slider, E.nextBtn));

    // Dialog Lanjutan (DPI, Simulasi CMYK, Bolak-balik)
    const openAdvanced = () => {
      const dpiSel = h('select', {}, [['150', 'Draf (150 DPI)'], ['300', 'Standar (300 DPI)'], ['600', 'Tinggi (600 DPI)']].map(([v, l]) => h('option', { value: v, selected: v === S.dpi }, l)));
      const colSel = h('select', {}, [['native', 'Asli (RGB, tidak diubah)'], ['cmyk', 'Simulasi CMYK (tampilan cetak)']].map(([v, l]) => h('option', { value: v, selected: v === S.colorMode }, l)));
      const dupSel = h('select', {}, [['simplex', 'Satu sisi'], ['longEdge', 'Dua sisi — balik sisi panjang'], ['shortEdge', 'Dua sisi — balik sisi pendek']].map(([v, l]) => h('option', { value: v, selected: v === S.duplex }, l)));
      modal('Pengaturan cetak lanjutan', [
        h('div', { class: 'fld' }, h('label', {}, 'Kualitas cetak'), h('div', { class: 'in' }, dpiSel)),
        h('div', { class: 'fld' }, h('label', {}, 'Mode warna'), h('div', { class: 'in' }, colSel)),
        h('div', { class: 'fld' }, h('label', {}, 'Bolak-balik (Duplex)'), h('div', { class: 'in' }, dupSel)),
        h('div', { class: 'hint' }, 'Untuk pengaturan driver lengkap (jenis kertas, borderless, profil tinta, pemeliharaan), klik tombol "Properti…" di sebelah nama printer.'),
      ], [
        { label: 'Batal', run: (c) => c() },
        { label: 'OK', primary: true, run: (c) => { S.dpi = dpiSel.value; S.colorMode = colSel.value; S.duplex = dupSel.value; c(); refresh(); } },
      ]);
    };

    let pv = 0, token = 0;
    const refresh = async () => {
      saveDocState();
      const pInfo = printers.find((p) => p.name === S.printer);
      const isPdf = S.printer === '__pdf' || S.printToFile;
      E.propsBtn.disabled = S.printer === '__pdf';
      E.pStatus.textContent = S.printer === '__pdf' ? 'Siap (simpan ke berkas PDF)' : 'Siap';
      E.pType.textContent = pInfo ? (pInfo.description || pInfo.displayName) : 'PDF Virtual';
      E.rangeIn.disabled = S.range !== 'custom';
      E.collate.i.disabled = S.copies <= 1 || isPdf;
      E.copies.disabled = isPdf;
      E.paperNodes.forEach((n) => { if ('disabled' in n) n.disabled = S.matchPdfSize; });
      E.scale.disabled = S.matchPdfSize;
      const cm = effectiveColor();
      E.pvTitle.textContent = cm === 'gray' ? 'Pratinjau: Hitam putih' : cm === 'cmyk' ? 'Pratinjau: Simulasi CMYK' : 'Pratinjau: Komposit';

      const my = ++token;
      let list; try { list = Print.pages(S, d); } catch (e) { E.metaLbl.textContent = e.message; return; }
      if (!list.length) { E.pgLbl.textContent = '0/0'; E.slider.max = 1; E.slider.value = 1; E.prevBtn.disabled = E.nextBtn.disabled = true; return; }
      pv = Math.min(Math.max(0, pv), list.length - 1);
      E.pgLbl.textContent = `${pv + 1}/${list.length}`; E.slider.max = list.length; E.slider.value = pv + 1;
      E.prevBtn.disabled = pv === 0; E.nextBtn.disabled = pv >= list.length - 1;
      try {
        const vp1 = (await d.pdf.getPage(list[pv] + 1)).getViewport({ scale: 1 });
        const L = KT.printLayout({ page: [vp1.width, vp1.height], paper: effectivePaper(), orient: effectiveOrient(), scale: S.scale });
        const tmp = await Print.renderTo(d, list[pv], { w: L.w, h: L.h }, 72, cm, 1400);
        if (my !== token) return;
        const unitId = typeof Settings !== 'undefined' ? Settings.get().unit : 'mm';
        const showUnit = ['mm', 'cm', 'in', 'pt'].includes(unitId) ? unitId : 'mm';
        Print.drawPreview(E.cv, tmp, L, showUnit);
        E.metaLbl.textContent = `Satuan: ${showUnit} · Skala: ${Math.round(L.scale * 100)}% · Hal. PDF #${list[pv] + 1}`;
      } catch (e) { E.metaLbl.textContent = e.message; }
    };

    const doPrint = async (close, back) => {
      const dlg = back.firstChild;
      saveDocState();
      store.set('print', {
        printer: S.printer,
        dpi: S.dpi,
        colorMode: S.colorMode,
        duplex: S.duplex,
        printToFile: S.printToFile,
        printBlack: S.printBlack,
      });
      const toPdf = S.printer === '__pdf' || S.printToFile;
      try {
        dlg.classList.add('busy');
        const list = Print.pages(S, d); if (!list.length) throw new Error('Tidak ada halaman yang dipilih.');
        const jobPages = [];
        for (let k = 0; k < list.length; k++) {
          status(`Menyiapkan halaman ${k + 1}/${list.length}…`); await nextFrame();
          const vp1 = (await d.pdf.getPage(list[k] + 1)).getViewport({ scale: 1 });
          const L = KT.printLayout({ page: [vp1.width, vp1.height], paper: effectivePaper(), orient: effectiveOrient(), scale: S.scale });
          const c = await Print.renderTo(d, list[k], L, +S.dpi, effectiveColor(), 9000);
          const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.93));
          jobPages.push({ path: await kt.tempWrite(new Uint8Array(await blob.arrayBuffer())), sheetW: L.sheetW, sheetH: L.sheetH, x: L.x, y: L.y, w: L.w, h: L.h });
        }
        status('Mengirim ke ' + (toPdf ? 'berkas PDF' : 'printer') + '…');
        const r = await kt.printJob({ pages: jobPages, printer: S.printer, copies: S.copies, duplex: S.duplex, color: effectiveColor() !== 'gray', toPdf, title: d.name });
        if (toPdf) {
          const p = await kt.saveDialog({ name: stripExt(d.name) + '_cetak.pdf' });
          if (!p) { dlg.classList.remove('busy'); status('Siap'); return; }
          await kt.write(p, r.pdf); toast('PDF hasil cetak tersimpan: ' + baseName(p));
        } else if (r.ok) toast(`Dikirim ke printer (${list.length} halaman × ${S.copies} salinan)`);
        else throw new Error('Printer menolak pekerjaan cetak: ' + r.reason);
        status('Siap'); close();
      } catch (e) { console.error(e); toast(e.message || String(e), true); dlg.classList.remove('busy'); status('Siap'); }
      finally { kt.tempClear().catch(() => {}); }
    };

    const midGrid = h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 356px', gap: '12px', alignItems: 'start' } }, leftCol, rightCol);
    const m = modal('Cetak', [printerCard, midGrid], [
      { label: 'Lanjutan…', run: () => openAdvanced() },
      { label: 'Batal', run: (c) => c() },
      { label: 'OK', primary: true, run: doPrint },
    ], { wide: true });
    // Geser tombol "Lanjutan…" ke sisi kiri footer seperti Acrobat
    const advBtn = m.el.querySelector('.foot button');
    if (advBtn) advBtn.style.marginRight = 'auto';
    Print._cur = { S, E, refresh };
    refresh();
  },
};
