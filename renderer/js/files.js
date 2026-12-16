// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Merge / image-to-PDF / compress. JPG bytes go into the PDF untouched, PNG is embedded losslessly.
const Files = {
  async bitmapPng(bmp) {
    const c = new OffscreenCanvas(bmp.width, bmp.height); c.getContext('2d').drawImage(bmp, 0, 0);
    return new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
  },
  async enc(src, w, hh, max, q) {
    const s = Math.min(1, max / Math.max(w, hh)), nw = Math.max(1, Math.round(w * s)), nh = Math.max(1, Math.round(hh * s));
    const c = new OffscreenCanvas(nw, nh), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, nw, nh); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, nw, nh);
    return { bytes: new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: q })).arrayBuffer()), w: nw, h: nh };
  },
};
Files.hooks = {
  jpeg: async (b, max, q) => { const bm = await createImageBitmap(new Blob([b], { type: 'image/jpeg' })); const r = await Files.enc(bm, bm.width, bm.height, max, q); bm.close(); return r; },
  raw: async (rgba, w, hh, max, q) => { const bm = await createImageBitmap(new ImageData(rgba, w, hh)); const r = await Files.enc(bm, w, hh, max, q); bm.close(); return r; },
};
Files.onOther = async (b) => Files.bitmapPng(await createImageBitmap(new Blob([b])));

// shared file list widget: returns {el, items(), add(paths)}
Files.list = (paths) => {
  const items = [], box = h('div', { style: { border: '1px solid var(--line)', borderRadius: '6px', maxHeight: '240px', overflow: 'auto' } });
  const draw = () => {
    clear(box); if (!items.length) box.append(h('div', { class: 'hint' }, 'Belum ada berkas.'));
    items.forEach((p, i) => box.append(h('div', { class: 'in', style: { padding: '3px 8px', borderBottom: '1px solid var(--line)' } },
      h('b', { style: { width: '24px' } }, i + 1), h('span', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: p }, baseName(p)),
      h('button', { class: 'ghost', onclick: () => { if (i) { [items[i - 1], items[i]] = [items[i], items[i - 1]]; draw(); } } }, '↑'),
      h('button', { class: 'ghost', onclick: () => { if (i < items.length - 1) { [items[i + 1], items[i]] = [items[i], items[i + 1]]; draw(); } } }, '↓'),
      h('button', { class: 'ghost', onclick: () => { items.splice(i, 1); draw(); } }, '✕'))));
  };
  const add = (ps) => { ps.forEach((p) => !items.includes(p) && items.push(p)); draw(); };
  add(paths);
  return { el: box, items: () => items, add, bar: (filters) => h('div', { class: 'in' }, h('button', { onclick: async () => add(await kt.openDialog({ multi: true, filters })) }, '+ Tambah berkas…'), h('button', { onclick: () => { items.sort((a, b) => baseName(a).localeCompare(baseName(b), undefined, { numeric: true })); draw(); } }, 'Urutkan nama')) };
};
const afterSave = (p) => {
  const m = modal('Selesai', [h('div', {}, 'Tersimpan: ', h('b', {}, baseName(p))), h('small', {}, p)], [
    { label: 'Tampilkan di folder', run: () => kt.reveal(p) }, { label: 'Tutup', run: (c) => c() }, { label: 'Buka', primary: true, run: async (c) => { c(); await Docs.openPath(p); Shell.show('doc'); } }]);
};

// mode: 'merge' (everything into one PDF) | 'convert' (images -> PDF)
Files.mergeDialog = async (paths, mode = 'merge') => {
  const L = Files.list(paths), isConv = mode === 'convert';
  const fields = [
    { k: 'out', label: 'Hasil', type: 'select', v: isConv && paths.length > 1 ? 'separate' : 'one', opts: [['one', 'Satu PDF gabungan'], ['separate', 'Satu PDF per berkas']] },
    { k: 'name', label: 'Nama berkas', type: 'text', v: isConv && paths.length === 1 ? stripExt(baseName(paths[0])) + '.pdf' : 'Gabungan.pdf', show: (v) => v.out === 'one' },
    { k: 'size', label: 'Ukuran halaman gambar', type: 'paper', v: 'image', extra: [['image', 'Sesuai ukuran gambar (tanpa skala)']] },
    { k: 'dpi', label: 'Resolusi gambar', type: 'number', v: 300, min: 50, max: 1200, unit: 'dpi', show: (v) => v.size === 'image', help: 'menentukan ukuran halaman saja, piksel tidak diubah' },
    { k: 'margin', label: 'Margin', type: 'number', v: 0, min: 0, unit: 'mm' }];
  openForm({ id: 'merge', presets: false, title: isConv ? 'Ubah gambar ke PDF' : 'Gabungkan berkas jadi satu PDF', wide: true, okLabel: isConv ? 'Buat PDF' : 'Gabungkan',
    hint: 'JPG dimasukkan apa adanya (kualitas dan piksel 100% sama, tanpa kompres ulang); PNG disimpan lossless. Foto dari HP otomatis diputar sesuai EXIF.',
    fields, run: async (v) => {
      const ps = L.items(); if (!ps.length) throw new Error('Tambahkan minimal satu berkas.');
      const dir = await kt.dirname(ps[0]), o = { size: v.size, dpi: v.dpi, margin: v.margin, onOther: Files.onOther };
      status('Memproses…'); let last;
      if (v.out === 'separate') { for (const p of ps) { const b = await KT.mergeFiles([{ bytes: await kt.read(p), name: baseName(p) }], o); last = await kt.write(await kt.uniquePath(dir, stripExt(baseName(p)) + '.pdf'), b); } toast(`${ps.length} PDF dibuat di ${dir}`); status('Siap'); return kt.reveal(last); }
      const items = []; for (const p of ps) items.push({ bytes: await kt.read(p), name: baseName(p) });
      const b = await KT.mergeFiles(items, o); last = await kt.write(await kt.uniquePath(dir, v.name.replace(/[\\/:*?"<>|]/g, '_') || 'Gabungan.pdf'), b); status('Siap'); afterSave(last);
    } });
  // inject the list widget above the form fields
  const body = document.querySelector('.dlg .body'); body.prepend(L.bar(), L.el);
};

Files.compressDialog = async (paths, useDoc) => {
  const L = Files.list(paths || []);
  const lv = Object.keys(KT.LEVELS).map((k) => [k, { ringan: 'Ringan — kualitas hampir sama', sedang: 'Sedang — seimbang (disarankan)', tinggi: 'Tinggi — ukuran kecil, cocok untuk kirim email', maksimum: 'Maksimum — terkecil, kualitas gambar turun' }[k]]);
  openForm({ id: 'compress', presets: false, title: 'Kompres PDF', okLabel: 'Kompres', wide: true,
    hint: 'Gambar di dalam PDF dikecilkan/dikompres ulang, stream yang belum terkompres di-deflate. Teks dan vektor tidak berubah. Hasil disimpan sebagai berkas baru (_kompres), berkas asli tidak ditimpa.',
    fields: [{ k: 'level', label: 'Tingkat kompresi', type: 'select', v: 'sedang', opts: lv }, { k: 'stripMeta', label: 'Hapus metadata (judul, penulis)', type: 'check', v: false }],
    run: async (v) => {
      if (useDoc) { // current document: undoable step
        const r = await Docs.apply('Kompres PDF', (b) => KT.compress(b, v, Files.hooks));
        return toast(`Ukuran ${fmtSize(r.before)} → ${fmtSize(r.after)} (${Math.round((1 - r.after / r.before) * 100)}% lebih kecil)`);
      }
      const ps = L.items(); if (!ps.length) throw new Error('Tambahkan minimal satu PDF.');
      const res = [];
      for (const p of ps) { status('Kompres ' + baseName(p) + '…'); await nextFrame(); const r = await KT.compress(await kt.read(p), v, Files.hooks); const out = await kt.write(await kt.uniquePath(await kt.dirname(p), stripExt(baseName(p)) + '_kompres.pdf'), r.bytes); res.push({ out, r }); }
      status('Siap');
      modal('Hasil kompres', [h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Berkas', 'Sebelum', 'Sesudah', 'Hemat'].map((x) => h('th', {}, x)))), h('tbody', {}, res.map(({ out, r }) => h('tr', {}, h('td', {}, baseName(out)), h('td', {}, fmtSize(r.before)), h('td', {}, fmtSize(r.after)), h('td', {}, r.after < r.before ? Math.round((1 - r.after / r.before) * 100) + '%' : 'tidak ada')))))],
        [{ label: 'Tampilkan di folder', run: () => kt.reveal(res[0].out) }, { label: 'Tutup', primary: true, run: (c) => c() }]);
    } });
  if (!useDoc) document.querySelector('.dlg .body').prepend(L.bar([{ name: 'PDF', extensions: ['pdf'] }]), L.el);
};
