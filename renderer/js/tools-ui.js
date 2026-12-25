// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Dialog definitions for every imposition / page tool. Each tool: id, label, fields, fn(bytes, values).
const sel = (...pairs) => pairs;
const PAGES = { k: 'pages', label: 'Halaman', type: 'pages', v: 'semua' };
// ---- bantuan dialog N-up / Step & repeat: ukuran halaman aktif, teks hitung otomatis, pilihan garis potong ----
const MARK_FIELDS = [
  { k: 'marksOuter', label: 'Garis potong luar', type: 'check', v: true, help: 'di sudut terluar susunan' },
  { k: 'marksInner', label: 'Garis potong dalam', type: 'check', v: false, help: 'di celah antar halaman (butuh jarak ≥ 1,5 mm)' },
  { k: 'markStyle', label: 'Gaya garis potong', type: 'select', v: 'lurus', opts: [['lurus', 'Garis lurus'], ['putus', 'Garis putus-putus'], ['siku', 'Siku (L)'], ['plus', 'Tanda plus (+)']], show: (v) => v.marksOuter || v.marksInner },
  { k: 'markWeight', label: 'Tebal garis', type: 'select', v: '0.25', opts: [['0.25', 'Tipis (0,25 pt)'], ['0.5', 'Sedang (0,5 pt)'], ['1', 'Tebal (1 pt)']], show: (v) => v.marksOuter || v.marksInner },
  { k: 'markColor', label: 'Warna garis', type: 'select', v: 'reg', opts: [['reg', 'Registrasi (semua tinta)'], ['black', 'Hitam (K 100%)']], show: (v) => v.marksOuter || v.marksInner },
];
const curSizePt = (pagesStr) => {
  const d = Docs.cur; if (!d || !V.vp.length) return null;
  let i = V.cur; try { const r = KT.parseRange(pagesStr || 'semua', d.n); if (r.length) i = r[0]; } catch (e) { /* rentang belum valid */ }
  const vp = V.vp[i] || V.vp[0]; return [vp[0], vp[1]];
};
const gridInfo = (v, kind) => {
  const sz = curSizePt(kind === 'step' ? v.pages : 'semua'); if (!sz) return 'Buka dokumen PDF dulu.';
  const mmv = (x) => Math.round((x * 25.4) / 72), num = (x) => (Number.isFinite(+x) ? +x : 0);
  let [w, h] = sz; if (kind === 'nup' && (+v.rotate === 90 || +v.rotate === 270)) [w, h] = [h, w];
  if (kind === 'step') { const sc = num(v.scale || 100) / 100; w *= sc; h *= sc; }
  const m = KT.mm(num(v.margin)), gap = KT.mm(num(v.gap)), mk = v.marksOuter ? Math.max(0, KT.MARK_EDGE - m) : 0;
  const head = `Ukuran ${kind === 'step' ? 'salinan' : 'halaman'}: ${mmv(w)} × ${mmv(h)} mm`;
  const warn = v.marksInner && gap < KT.MIN_INNER_GAP - 0.01 ? '\n⚠ Garis potong dalam butuh jarak minimal 1,5 mm.' : '';
  const manual = (kind === 'step' && v.sheet === 'auto') || v.grid === 'manual' || (kind === 'nup' && v.sheet === 'same');
  if (v.sheet === 'auto') return `${head}\nLembar mengikuti ukuran susunan: ${num(v.cols)} × ${num(v.rows)} = ${num(v.cols) * num(v.rows)} salinan.${warn}`;
  if (kind === 'nup' && v.sheet === 'same') return `${head}\nLembar sama dengan halaman pertama: ${num(v.cols)} × ${num(v.rows)} = ${num(v.cols) * num(v.rows)} halaman per lembar (diskalakan). Pilih ukuran lembar lain untuk hitungan otomatis.${warn}`;
  const sh = KT.paperPt(v.sheet), sheetTxt = `Lembar: ${mmv(Math.min(...sh))} × ${mmv(Math.max(...sh))} mm`;
  const g = KT.autoGrid({ sheet: sh, item: [w, h], gap, margin: m, markMargin: mk, orient: v.orient });
  if (manual) {
    const cols = Math.max(1, num(v.cols)), rows = Math.max(1, num(v.rows));
    if (kind === 'nup') return `${head}\n${sheetTxt}\nManual: ${cols} kolom × ${rows} baris = ${cols * rows} halaman per lembar (diskalakan sesuai pilihan).${warn}`;
    const needW = cols * w + (cols - 1) * gap + 2 * (m + mk), needH = rows * h + (rows - 1) * gap + 2 * (m + mk), lo = Math.min(...sh), hi = Math.max(...sh);
    const okP = needW <= lo + 0.2 && needH <= hi + 0.2, okL = needW <= hi + 0.2 && needH <= lo + 0.2;
    const fitsNow = v.orient === 'portrait' ? okP : v.orient === 'landscape' ? okL : okP || okL;
    return `${head}\n${sheetTxt}\n${fitsNow ? `Muat: ${cols} kolom × ${rows} baris = ${cols * rows} salinan` : `⚠ Tidak muat: ${cols} × ${rows} butuh ${mmv(needW)} × ${mmv(needH)} mm. Pakai mode Otomatis.`}${warn}`;
  }
  return `${head}\n${sheetTxt}\n${KT.describeGrid(g)}${warn}`;
};
const TOOLDEFS = {
  booklet: { title: 'Buat booklet', hint: 'Menyusun halaman menjadi lembar lipat (jilid kawat/staples atau signature untuk jilid lem). Cetak bolak-balik, balik pada sisi pendek. Halaman otomatis dilengkapi kelipatan 4.',
    fields: [{ k: 'sheet', label: 'Ukuran lembar cetak', type: 'paper', v: 'auto', extra: [['auto', 'Otomatis (2 × ukuran halaman)']] },
      { k: 'binding', label: 'Arah jilid', type: 'select', v: 'left', opts: [['left', 'Kiri (buku Latin)'], ['right', 'Kanan (Arab / Jepang)']] },
      { k: 'sig', label: 'Isi signature', type: 'select', v: '0', opts: [['0', 'Satu lipatan penuh (jilid kawat)'], ['8', '8 halaman'], ['16', '16 halaman'], ['32', '32 halaman (jilid lem/jahit)']] },
      { k: 'creep', label: 'Creep (pergeseran)', type: 'number', v: 0, step: 0.05, unit: 'mm per lembar', help: 'Untuk buku tebal jilid kawat' },
      { k: 'scale', label: 'Skala halaman', type: 'select', v: 'fit', opts: [['fit', 'Pas dengan lembar'], ['none', '100% (tanpa skala)']] },
      { k: 'marks', label: 'Tanda potong', type: 'check', v: false }], fn: (b, v) => KT.booklet(b, { ...v, sig: +v.sig }) },
  nup: { title: 'N-up halaman', hint: 'Menyusun beberapa halaman ke satu lembar lewat wizard 3 langkah (kolom, baris, dan orientasi dihitung otomatis).', wizard: true, fields: [], fn: (b, v) => KT.gang(b, v) },
  step: { title: 'Step and repeat', hint: 'Menggandakan satu halaman pada lembar cetak lewat wizard 3 langkah (kartu nama, label, undangan).', wizard: true, fields: [], fn: (b, v) => KT.gang(b, v) },
  join: { title: 'Gabung dua halaman', hint: 'Gabungkan halaman berpasangan menjadi spread (kiri-kanan atau atas-bawah).',
    fields: [{ k: 'firstSingle', label: 'Halaman 1 sendirian (sampul)', type: 'check', v: false }, { k: 'vertical', label: 'Atas-bawah', type: 'check', v: false },
      { k: 'dir', label: 'Arah', type: 'select', v: 'ltr', opts: [['ltr', 'Kiri→kanan'], ['rtl', 'Kanan→kiri']] }, { k: 'gap', label: 'Jarak', type: 'number', v: 0, unit: 'mm' }], fn: (b, v) => KT.join(b, v) },
  manual: { title: 'Imposisi manual', hint: 'Tentukan sendiri posisi tiap halaman pada lembar (X,Y dari kiri-bawah dalam mm; lebar & tinggi 0 = ukuran asli). Nomor halaman relatif per lembar; tiap lembar memakai halaman berikutnya.',
    fields: [{ k: 'sheet', label: 'Ukuran lembar', type: 'paper', v: 'A3' }, { k: 'marks', label: 'Tanda potong', type: 'check', v: false }, { k: 'slots', type: 'slots', wide: true }], fn: (b, v) => KT.manual(b, v) },
  evenodd: { title: 'Acak halaman genap/ganjil', hint: 'Pisah, susun ulang, balik, putar 180°, atau gabung berselang-seling halaman ganjil/genap ala Adobe Acrobat.', evenOddUI: true, fields: [], fn: (b, v) => KT.shuffleEvenOdd(b, v) },
  shuffle: { title: 'Acak halaman untuk imposisi', hint: 'Mengurutkan ulang halaman sebelum N-up / step and repeat (gaya Adobe Acrobat + Preset Cepat Jago PDF).', shuffleUI: true, fields: [], fn: (b, v) => KT.shuffleForImposing(b, v) },
  trim: { title: 'Pangkas dan geser', hint: 'Wizard 3 langkah pangkas/tambah ruang, samakan ukuran, geser bolak-balik, dan kompensasi lipatan booklet (Creep).', trimShiftUI: true, fields: [], fn: (b, v) => KT.trimShift(b, v) },
  bleed: { title: 'Tentukan bleed', hint: '“Tambah” memperbesar halaman dengan area bleed. “Tentukan” hanya menandai TrimBox/BleedBox pada halaman yang sudah memuat bleed.',
    fields: [{ k: 'mode', label: 'Mode', type: 'select', v: 'add', opts: [['add', 'Tambah bleed (halaman diperbesar)'], ['define', 'Tentukan dari halaman yang sudah ada bleed']] }, { k: 'bleed', label: 'Bleed', type: 'number', v: 3, step: 0.5, unit: 'mm' },
      { k: 'fill', label: 'Isi area bleed', type: 'select', v: 'mirror', opts: [['none', 'Kosong'], ['mirror', 'Cerminkan tepi gambar']], show: (v) => v.mode === 'add' }], fn: (b, v) => KT.defineBleeds(b, v) },
  marks: { title: 'Pasang crop & registration marks', hint: 'Menambah margin 12 mm berisi tanda potong, target registrasi, dan label halaman. Bisa dilepas lagi lewat “Lepas registration marks”.',
    fields: [{ k: 'reg', label: 'Target registrasi', type: 'check', v: true }, { k: 'slug', label: 'Label nama berkas & halaman', type: 'check', v: true }], fn: (b, v) => KT.addMarks(b, { ...v, name: Docs.cur ? Docs.cur.name : '' }) },
  size: { title: 'Atur ukuran halaman', hint: 'Ubah semua halaman ke ukuran kertas tertentu.',
    fields: [{ k: 'size', label: 'Ukuran baru', type: 'paper', v: 'A4' }, { k: 'mode', label: 'Penyesuaian', type: 'select', v: 'fit', opts: [['fit', 'Muat (proporsional)'], ['fill', 'Penuhi (terpotong)'], ['stretch', 'Regangkan'], ['none', 'Tanpa skala (potong/lebihkan)']] },
      { k: 'alignX', label: 'Rata horizontal', type: 'select', v: 'center', opts: [['left', 'Kiri'], ['center', 'Tengah'], ['right', 'Kanan']] }, { k: 'alignY', label: 'Rata vertikal', type: 'select', v: 'center', opts: [['top', 'Atas'], ['center', 'Tengah'], ['bottom', 'Bawah']] },
      { k: 'margin', label: 'Margin', type: 'number', v: 0, unit: 'mm' }, { k: 'autoRotate', label: 'Sesuaikan orientasi', type: 'check', v: true }, { ...PAGES }], fn: (b, v) => KT.adjustSize(b, v) },
  tile: { title: 'Ubin halaman (tile)', hint: 'Memecah halaman besar (poster/banner) menjadi potongan yang bisa dicetak di kertas kecil.',
    fields: [{ k: 'mode', label: 'Mode', type: 'select', v: 'paper', opts: [['paper', 'Menurut ukuran kertas'], ['grid', 'Menurut jumlah baris × kolom']] },
      { k: 'size', label: 'Kertas tiap ubin', type: 'paper', v: 'A4', show: (v) => v.mode === 'paper' }, { k: 'orient', label: 'Orientasi', type: 'select', v: 'portrait', opts: [['portrait', 'Potret'], ['landscape', 'Lanskap']], show: (v) => v.mode === 'paper' },
      { k: 'cols', label: 'Kolom', type: 'number', v: 2, min: 1, show: (v) => v.mode === 'grid' }, { k: 'rows', label: 'Baris', type: 'number', v: 2, min: 1, show: (v) => v.mode === 'grid' },
      { k: 'overlap', label: 'Tumpang tindih', type: 'number', v: 5, unit: 'mm' }, { k: 'labels', label: 'Label ubin (A1, A2, …)', type: 'check', v: true }], fn: (b, v) => KT.tile(b, v) },
  rotate: { title: 'Putar halaman', fields: [{ ...PAGES }, { k: 'deg', label: 'Arah', type: 'select', v: '90', opts: [['90', '90° searah jarum jam'], ['180', '180°'], ['270', '90° berlawanan']] }], fn: (b, v) => KT.pageTool(b, { action: 'rotate', ...v, deg: +v.deg }) },
  delete: { title: 'Hapus halaman', fields: [{ ...PAGES, v: '' }], fn: (b, v) => KT.pageTool(b, { action: 'delete', ...v }) },
  duplicate: { title: 'Gandakan halaman', fields: [{ ...PAGES, v: '1' }, { k: 'count', label: 'Tambahan salinan', type: 'number', v: 1, min: 1 }], fn: (b, v) => KT.pageTool(b, { action: 'duplicate', ...v }) },
  mirror: { title: 'Cerminkan halaman', fields: [{ ...PAGES }, { k: 'axis', label: 'Sumbu', type: 'select', v: 'h', opts: [['h', 'Kiri↔kanan'], ['v', 'Atas↔bawah']] }], fn: (b, v) => KT.pageTool(b, { action: 'mirror', ...v }) },
  crop: { title: 'Crop Pages (Pangkas halaman)', hint: 'Memangkas halaman (Margin, Bebas, Perspektif) dan ubah ukuran halaman.', cropPages: true, fields: [], fn: (b, v) => KT.pageTool(b, { action: 'crop', ...v }) },
  insert: { title: 'Sisipkan halaman', hint: 'Sisipkan halaman kosong, atau halaman dari PDF lain (pilih berkas).',
    fields: [{ k: 'where', label: 'Posisi', type: 'select', v: 'after', opts: [['start', 'Di awal'], ['before', 'Sebelum halaman N'], ['after', 'Setelah halaman N'], ['every', 'Setiap N halaman'], ['end', 'Di akhir']] }, { k: 'at', label: 'N', type: 'number', v: 1, min: 1, show: (v) => ['before', 'after', 'every'].includes(v.where) },
      { k: 'count', label: 'Jumlah halaman kosong', type: 'number', v: 1, min: 1 }, { k: 'size', label: 'Ukuran halaman kosong', type: 'paper', v: 'same', extra: [['same', 'Sama dengan halaman sebelahnya']] }, { k: 'from', label: 'Atau dari PDF', type: 'file', help: 'jika dipilih, halaman kosong diabaikan' }], fn: async (b, v) => KT.insertPages(b, { ...v, from: v.from ? await kt.read(v.from) : null }) },
  stamp: { title: 'Tempel teks dan nomor', hint: 'Token: {n} nomor halaman, {n:4} dengan nol di depan (0001), {N} total halaman, {date} tanggal. Bisa dilepas lagi dengan “Lepas teks dan nomor”.',
    fields: [{ k: 'text', label: 'Teks', type: 'text', v: 'Halaman {n} dari {N}' }, { k: 'pos', label: 'Posisi', type: 'select', v: 'bottom-center', opts: [['bottom-center', 'Bawah tengah'], ['bottom-left', 'Bawah kiri'], ['bottom-right', 'Bawah kanan'], ['bottom-outer', 'Bawah sisi luar (buku)'], ['bottom-inner', 'Bawah sisi dalam (buku)'], ['top-center', 'Atas tengah'], ['top-left', 'Atas kiri'], ['top-right', 'Atas kanan'], ['top-outer', 'Atas sisi luar (buku)'], ['middle-center', 'Tengah']] },
      { k: 'font', label: 'Huruf', type: 'select', v: 'Helvetica', opts: [['Helvetica', 'Helvetica'], ['Times', 'Times'], ['Courier', 'Courier']] }, { k: 'size', label: 'Ukuran', type: 'number', v: 10, unit: 'pt' }, { k: 'color', label: 'Warna', type: 'color', v: '#000000' }, { k: 'opacity', label: 'Opasitas', type: 'number', v: 1, min: 0.1, max: 1, step: 0.1 },
      { k: 'margin', label: 'Jarak dari tepi', type: 'number', v: 10, unit: 'mm' }, { k: 'start', label: 'Mulai nomor', type: 'number', v: 1 }, { k: 'angle', label: 'Sudut', type: 'number', v: 0, step: 15, unit: '°' }, { ...PAGES }, { k: 'only', label: 'Hanya', type: 'select', v: 'all', opts: [['all', 'Semua halaman terpilih'], ['odd', 'Ganjil'], ['even', 'Genap']] }], fn: (b, v) => KT.stampText(b, v) },
  tape: { title: 'Tempel masking tape', hint: 'Menutup area halaman (mis. menyembunyikan tepi/nomor lama) dengan blok warna. Bisa dilepas lagi.',
    fields: [{ k: 'where', label: 'Posisi', type: 'select', v: 'top', opts: [['top', 'Strip atas'], ['bottom', 'Strip bawah'], ['left', 'Strip kiri'], ['right', 'Strip kanan'], ['custom', 'Kotak khusus']] }, { k: 'size', label: 'Tebal strip', type: 'number', v: 10, unit: 'mm', show: (v) => v.where !== 'custom' },
      { k: 'x', label: 'X (dari kiri)', type: 'number', v: 10, unit: 'mm', show: (v) => v.where === 'custom' }, { k: 'y', label: 'Y (dari atas)', type: 'number', v: 10, unit: 'mm', show: (v) => v.where === 'custom' }, { k: 'w', label: 'Lebar', type: 'number', v: 50, unit: 'mm', show: (v) => v.where === 'custom' }, { k: 'h', label: 'Tinggi', type: 'number', v: 20, unit: 'mm', show: (v) => v.where === 'custom' },
      { k: 'color', label: 'Warna', type: 'color', v: '#ffffff' }, { k: 'opacity', label: 'Opasitas', type: 'number', v: 1, min: 0.1, max: 1, step: 0.1 }, { ...PAGES }], fn: (b, v) => KT.maskTape(b, v) },
};
const Tools = {
  label: (id) => (TOOLDEFS[id] || {}).title || id,
  run(id) {
    const d = TOOLDEFS[id]; if (!d) return;
    if (d.wizard) return Wizard.open(id);
    if (d.cropPages) return CropPages.open();
    if (d.shuffleUI) return ShuffleUI.open();
    if (d.evenOddUI) return EvenOddUI.open();
    if (d.trimShiftUI) return TrimShiftUI.open();
    if (!Docs.cur) return toast('Buka dokumen PDF dulu.', true);
    const n = Docs.cur.n;
    const fields = d.fields.map((f) => (f.k === 'pages' && f.v === '' ? { ...f, v: String(V.cur + 1) } : f));
    openForm({ id, title: d.title, hint: d.hint, fields, wide: id === 'manual', run: async (v) => { await Tools.exec(id, v); } });
  },
  async exec(id, v) {
    const d = TOOLDEFS[id];
    await Docs.apply(d.title, (b) => d.fn(b, v));
    Docs.last = { tool: id, values: v }; toast(`${d.title}: selesai (${Docs.cur.n} halaman)`);
    if (id !== 'rotate' && id !== 'delete') V.goto(0);
  },
  replay() { if (!Docs.last) return toast('Belum ada aksi sebelumnya.'); return Tools.exec(Docs.last.tool, Docs.last.values).catch((e) => toast(e.message, true)); },
  reverse() {
    if (!Docs.cur) return toast('Buka dokumen PDF dulu.', true);
    const m = modal('Balik urutan halaman', [
      h('div', { style: { display: 'flex', gap: '14px', alignItems: 'flex-start' } },
        h('img', { src: 'assets/jago-pdf-icon-fit.svg', width: 38, height: 38, alt: '', style: { display: 'block', flex: 'none' } }),
        h('div', { style: { lineHeight: '1.5', fontSize: '13px' } },
          h('div', {}, 'Ini akan membalik urutan halaman pada dokumen ini.'),
          h('div', {}, 'Klik ', h('b', {}, 'Dokumen Baru'), ' untuk membuat salinan lalu membalik urutannya.'),
          h('div', {}, 'Klik ', h('b', {}, 'Dokumen Ini'), ' untuk langsung membalik di dokumen yang sama.'))),
    ], [
      {
        label: 'Dokumen Baru', primary: true,
        run: async (c) => {
          c();
          await Docs.flush();
          status('Membalik urutan halaman…'); await nextFrame();
          const b = await KT.reverse(Docs.cur.bytes);
          status('Siap');
          await Docs.open(b, 'Balik_' + Docs.cur.name);
          Shell.show('doc');
          toast(`Urutan halaman dibalik di dokumen baru (${Docs.cur.n} halaman)`);
        },
      },
      {
        label: 'Dokumen Ini',
        run: async (c) => {
          c();
          await Docs.apply('Balik urutan halaman', (b) => KT.reverse(b));
          V.goto(0);
          toast('Urutan halaman dibalik');
        },
      },
      { label: 'Batal', run: (c) => c() },
    ]);
    m.back.querySelector('.dlg').dataset.dlg = 'reverse';
  },
  async peel(kind) { const r = await Docs.apply('Lepas ' + kind, (b) => KT.peel(b, kind)); toast(r.removed ? `${r.removed} objek dilepas` : 'Tidak ada yang bisa dilepas'); },
  extract() {
    if (!Docs.cur) return toast('Buka dokumen PDF dulu.', true);
    openForm({ id: 'extract', title: 'Ekstrak halaman', hint: 'Hasil dibuka sebagai dokumen baru.', fields: [{ ...PAGES, v: String(V.cur + 1) }], run: async (v) => { await Docs.flush(); const b = await KT.pageTool(Docs.cur.bytes, { action: 'extract', pages: v.pages }); await Docs.open(b, stripExt(Docs.cur.name) + '_ekstrak.pdf'); } });
  },
  sample() { openForm({ id: 'sample', title: 'Buat dokumen contoh', hint: 'Dokumen bernomor untuk menguji tata letak imposisi sebelum mencetak sungguhan.', fields: [{ k: 'count', label: 'Jumlah halaman', type: 'number', v: 16, min: 1, max: 500 }, { k: 'size', label: 'Ukuran', type: 'paper', v: 'A5' }, { k: 'color', label: 'Beri blok warna (uji kalkulator)', type: 'check', v: false }], run: async (v) => { const b = await KT.sample(v); await Docs.open(b, `Contoh_${v.size}_${v.count}hal.pdf`); } }); },
  async info() {
    const d = Docs.cur; if (!d) return toast('Buka dokumen PDF dulu.', true); await Docs.flush(d);
    const inf = await KT.info(d.bytes), m = inf.meta, f = {};
    const rows = inf.pages.map((p) => h('tr', {}, h('td', {}, p.n), h('td', {}, `${p.wMm} × ${p.hMm}`), h('td', {}, p.rot + '°'), h('td', {}, p.trim ? 'ya' : '-'), h('td', {}, p.bleed ? 'ya' : '-')));
    const fld = (k, l) => h('div', { class: 'fld' }, h('label', {}, l), (f[k] = h('input', { type: 'text', value: m[k] })));
    modal('Info dokumen', [fld('title', 'Judul'), fld('author', 'Penulis'), fld('subject', 'Subjek'), fld('keywords', 'Kata kunci'), fld('creator', 'Pembuat'), h('div', { class: 'hint' }, `${d.n} halaman · ${fmtSize(d.bytes.length)} · Producer: ${m.producer || '-'}`),
      h('div', { style: { maxHeight: '220px', overflow: 'auto' } }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Hal.', 'Ukuran (mm)', 'Putar', 'TrimBox', 'BleedBox'].map((x) => h('th', {}, x)))), h('tbody', {}, rows)))],
      [{ label: 'Tutup', run: (c) => c() }, { label: 'Simpan metadata', primary: true, run: async (c) => { await Docs.apply('Ubah metadata', (b) => KT.setMeta(b, Object.fromEntries(Object.entries(f).map(([k, i]) => [k, i.value])))); c(); } }], { wide: true });
  },
  panel() {
    const groups = [['Susun halaman', ['booklet', 'nup', 'step', 'join', 'manual']], ['Urutkan halaman', ['evenodd', 'shuffle']], ['Ukuran & potong', ['trim', 'bleed', 'marks', 'size', 'tile']], ['Beri tanda', ['stamp', 'tape']], ['Halaman', ['rotate', 'delete', 'duplicate', 'mirror', 'crop', 'insert']]];
    const m = modal('Panel imposisi', groups.map(([g, ids]) => h('div', {}, h('b', {}, g), h('div', { class: 'in', style: { marginTop: '4px' } }, ids.map((id) => h('button', { title: TOOLDEFS[id].hint || '', onclick: () => { m.close(); Tools.run(id); } }, TOOLDEFS[id].title))))), [{ label: 'Tutup', run: (c) => c() }], { wide: true });
  },
  // Automation: chain saved presets
  automation() {
    const presets = store.get('presets', {}), seq = store.get('sequence', []), all = [];
    for (const [tool, byName] of Object.entries(presets)) for (const name of Object.keys(byName)) if (TOOLDEFS[tool]) all.push({ tool, name });
    const list = h('div', { class: 'grid', style: { gridTemplateColumns: '1fr' } });
    const draw = () => { clear(list); if (!seq.length) list.append(h('small', {}, 'Urutan kosong. Tambahkan preset di bawah (simpan preset dari dialog tiap alat).')); seq.forEach((s, i) => list.append(h('div', { class: 'in' }, h('b', {}, `${i + 1}.`), `${Tools.label(s.tool)} — ${s.name}`, h('button', { class: 'ghost', onclick: () => { if (i) { [seq[i - 1], seq[i]] = [seq[i], seq[i - 1]]; draw(); } } }, '↑'), h('button', { class: 'ghost', onclick: () => { seq.splice(i, 1); draw(); } }, '✕')))); };
    const pick = h('select', {}, all.length ? all.map((a, i) => h('option', { value: i }, `${Tools.label(a.tool)} — ${a.name}`)) : h('option', {}, '(belum ada preset)'));
    draw();
    modal('Urutan otomatis', [h('div', { class: 'hint' }, 'Jalankan beberapa langkah berturut-turut pada dokumen aktif, mis. Pangkas → Tambah bleed → Booklet.'), list, h('div', { class: 'in' }, pick, h('button', { onclick: () => { if (all[+pick.value]) { seq.push(all[+pick.value]); draw(); } } }, '+ Tambah langkah'))],
      [{ label: 'Tutup', run: (c) => { store.set('sequence', seq); c(); } }, { label: 'Jalankan', primary: true, run: async (c) => {
        if (!Docs.cur) return toast('Buka dokumen PDF dulu.', true); store.set('sequence', seq); c();
        try { for (const s of seq) await Tools.exec(s.tool, presets[s.tool][s.name]); toast('Urutan otomatis selesai'); } catch (e) { toast(e.message, true); }
      } }], { wide: true });
  },
  presetPicker() {
    const presets = store.get('presets', {}), all = [];
    for (const [tool, byName] of Object.entries(presets)) for (const name of Object.keys(byName)) if (TOOLDEFS[tool]) all.push({ tool, name });
    if (!all.length) return toast('Belum ada preset. Simpan preset dari dialog alat imposisi mana pun.');
    const m = modal('Putar ulang preset', all.map((a) => h('button', { onclick: async () => { m.close(); try { await Tools.exec(a.tool, presets[a.tool][a.name]); } catch (e) { toast(e.message, true); } } }, `${Tools.label(a.tool)} — ${a.name}`)), [{ label: 'Tutup', run: (c) => c() }]);
  },
};
