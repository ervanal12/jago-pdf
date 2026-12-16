// Jago PDF - cetak langsung dari aplikasi dengan pratinjau cetak.
// Halaman dirender ke gambar resolusi tinggi (JPEG) lalu dicetak lewat sistem cetak Chromium (Windows & Linux/CUPS).
// Mode warna: Asli (RGB, tidak diubah) | Hitam putih | Simulasi CMYK (printer tetap menerima RGB).
const Print = {
  pages(v, d) {
    if (v.range === 'cur') return [V.cur];
    if (v.range === 'custom') return KT.parseRange(v.rangeText, d.n);
    return [...Array(d.n).keys()];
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
  async open() {
    const d = Docs.cur; if (!d) return toast('Buka dokumen PDF dulu.', true);
    await Docs.flush(d);
    let printers = []; try { printers = await kt.printers(); } catch (e) { /* tidak ada printer */ }
    const saved = store.get('print', {}), def = (printers.find((p) => p.isDefault) || printers[0] || {}).name || '__pdf';
    const opts = (a) => a.map(([v, l]) => [v, l]);
    const fields = [
      { k: 'printer', label: 'Printer', type: 'select', v: printers.some((p) => p.name === saved.printer) ? saved.printer : def, opts: [...printers.map((p) => [p.name, p.displayName + (p.isDefault ? ' (bawaan)' : '')]), ['__pdf', 'Simpan sebagai PDF (tanpa printer)']] },
      { k: 'copies', label: 'Salinan', type: 'number', v: saved.copies || 1, min: 1, max: 999, show: (v) => v.printer !== '__pdf' },
      { k: 'range', label: 'Halaman', type: 'select', v: saved.range || 'all', opts: opts([['all', 'Semua halaman'], ['cur', 'Halaman ini'], ['custom', 'Rentang…']]) },
      { k: 'rangeText', label: 'Rentang halaman', type: 'text', v: saved.rangeText || '', ph: 'mis. 1-3,5,8-', show: (v) => v.range === 'custom' },
      { k: 'paper', label: 'Ukuran kertas', type: 'paper', v: saved.paper || 'auto', extra: [['auto', 'Ikuti ukuran halaman']] },
      { k: 'orient', label: 'Orientasi kertas', type: 'select', v: saved.orient || 'auto', opts: opts([['auto', 'Otomatis (ikut halaman)'], ['portrait', 'Potret'], ['landscape', 'Lanskap']]), show: (v) => v.paper !== 'auto' },
      { k: 'scale', label: 'Skala', type: 'select', v: saved.scale || 'fit', opts: opts([['fit', 'Pas ke kertas'], ['shrink', 'Perkecil jika perlu'], ['actual', 'Ukuran asli 100%']]), show: (v) => v.paper !== 'auto' },
      { k: 'color', label: 'Warna', type: 'select', v: saved.color || 'native', opts: opts([['native', 'Asli (RGB, tidak diubah)'], ['gray', 'Hitam putih'], ['cmyk', 'Simulasi CMYK']]), help: '' },
      { k: 'duplex', label: 'Bolak-balik', type: 'select', v: saved.duplex || 'simplex', opts: opts([['simplex', 'Satu sisi'], ['longEdge', 'Dua sisi — balik sisi panjang'], ['shortEdge', 'Dua sisi — balik sisi pendek']]), show: (v) => v.printer !== '__pdf' },
      { k: 'dpi', label: 'Kualitas', type: 'select', v: String(saved.dpi || 300), opts: opts([['150', 'Draf (150 dpi)'], ['300', 'Standar (300 dpi)'], ['600', 'Tinggi (600 dpi)']]) },
    ];
    const els = fields.map((f) => { const { get, node } = buildField(f); const row = h('div', { class: 'fld', style: { gridTemplateColumns: '130px 1fr' } }, h('label', {}, f.label), h('div', { class: 'in' }, node)); row._f = f; row._get = get; return row; });
    const vals = () => Object.fromEntries(els.map((r) => [r._f.k, r._get()]));
    const note = h('div', { class: 'hint' }), colorNote = { native: 'Warna dikirim apa adanya (RGB); profil warna diatur oleh driver printer.', gray: 'Semua warna diubah ke skala abu-abu sebelum dicetak.', cmyk: 'Simulasi: tampilan diubah mendekati hasil cetak CMYK. Printer tetap menerima data RGB; pemisahan CMYK sebenarnya dilakukan driver/RIP.' };
    const cv = h('canvas', { style: { maxWidth: '100%', boxShadow: '0 2px 10px rgba(0,0,0,.35)', background: '#fff' } }), pgLbl = h('span', {}), sizeLbl = h('small', {});
    let pv = 0, token = 0;
    const refresh = async () => {
      const v = vals(); els.forEach((r) => { r.style.display = !r._f.show || r._f.show(v) ? '' : 'none'; }); note.textContent = colorNote[v.color];
      const my = ++token; let list; try { list = Print.pages(v, d); } catch (e) { return void (sizeLbl.textContent = e.message); }
      if (!list.length) { pgLbl.textContent = '0 halaman'; return; }
      pv = Math.min(Math.max(0, pv), list.length - 1); pgLbl.textContent = `Hal. ${list[pv] + 1} (${pv + 1}/${list.length})`;
      try {
        const vp1 = (await d.pdf.getPage(list[pv] + 1)).getViewport({ scale: 1 }), L = KT.printLayout({ page: [vp1.width, vp1.height], paper: v.paper, orient: v.orient, scale: v.scale });
        const k = Math.min(380 / L.sheetW, 430 / L.sheetH), dpr = 2, tmp = await Print.renderTo(d, list[pv], { w: L.w * k, h: L.h * k }, 25.4 * dpr, v.color, 3000);
        if (my !== token) return;
        cv.width = Math.round(L.sheetW * k * dpr); cv.height = Math.round(L.sheetH * k * dpr); cv.style.width = Math.round(L.sheetW * k) + 'px'; cv.style.height = Math.round(L.sheetH * k) + 'px';
        const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(tmp, L.x * k * dpr, L.y * k * dpr, L.w * k * dpr, L.h * k * dpr);
        sizeLbl.textContent = `Kertas ${L.sheetW.toFixed(0)} × ${L.sheetH.toFixed(0)} mm · isi ${(L.scale * 100).toFixed(0)}%`;
      } catch (e) { sizeLbl.textContent = e.message; }
    };
    const nav = (dlt) => { pv += dlt; refresh(); };
    const left = h('div', { style: { display: 'grid', gap: '6px', justifyItems: 'center', alignContent: 'start', background: 'var(--panel)', padding: '10px', borderRadius: '8px' } }, h('b', {}, 'Pratinjau cetak'), cv,
      h('div', { class: 'in' }, h('button', { onclick: () => nav(-1) }, '◀'), pgLbl, h('button', { onclick: () => nav(1) }, '▶')), sizeLbl);
    const body = h('div', { style: { display: 'grid', gridTemplateColumns: '430px 1fr', gap: '14px' } }, left, h('div', { style: { display: 'grid', gap: '8px', alignContent: 'start' } }, ...els, note));
    const m = modal('Cetak', [body], [{ label: 'Batal', run: (c) => c() }, { label: 'Cetak', primary: true, run: async (close, back) => {
      const v = vals(), dlg = back.firstChild; store.set('print', v);
      try {
        dlg.classList.add('busy'); const list = Print.pages(v, d); if (!list.length) throw new Error('Tidak ada halaman yang dipilih.');
        const jobPages = [];
        for (let k = 0; k < list.length; k++) {
          status(`Menyiapkan halaman ${k + 1}/${list.length}…`); await nextFrame();
          const vp1 = (await d.pdf.getPage(list[k] + 1)).getViewport({ scale: 1 }), L = KT.printLayout({ page: [vp1.width, vp1.height], paper: v.paper, orient: v.orient, scale: v.scale });
          const c = await Print.renderTo(d, list[k], L, +v.dpi, v.color, 9000), blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.93));
          jobPages.push({ path: await kt.tempWrite(new Uint8Array(await blob.arrayBuffer())), sheetW: L.sheetW, sheetH: L.sheetH, x: L.x, y: L.y, w: L.w, h: L.h });
        }
        status('Mengirim ke ' + (v.printer === '__pdf' ? 'PDF' : 'printer') + '…');
        const r = await kt.printJob({ pages: jobPages, printer: v.printer, copies: v.copies, duplex: v.duplex, color: v.color !== 'gray', toPdf: v.printer === '__pdf' });
        if (v.printer === '__pdf') { const p = await kt.saveDialog({ name: stripExt(d.name) + '_cetak.pdf' }); if (!p) { dlg.classList.remove('busy'); status('Siap'); return; } await kt.write(p, r.pdf); toast('PDF hasil cetak tersimpan: ' + baseName(p)); }
        else if (r.ok) toast(`Dikirim ke printer (${list.length} halaman × ${v.copies} salinan)`); else throw new Error('Printer menolak pekerjaan cetak: ' + r.reason);
        status('Siap'); close();
      } catch (e) { console.error(e); toast(e.message || String(e), true); dlg.classList.remove('busy'); status('Siap'); }
      finally { kt.tempClear().catch(() => {}); }
    } }], { wide: true });
    m.el.addEventListener('input', () => { pv = 0; refresh(); }); m.el.addEventListener('change', () => { pv = 0; refresh(); }); refresh();
  },
};
