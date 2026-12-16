// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Print calculator: detects B/W vs colour pages (4 classes) and prices a job.
const CATS = [['bw', 'Hitam putih', 'c-bw'], ['low', 'Warna sedikit', 'c-low'], ['mid', 'Warna sedang', 'c-mid'], ['full', 'Full warna', 'c-full']];
const CALC_DEF = { price: { bw: 300, low: 800, mid: 1500, full: 2500 }, thr: { bw: 0.05, low: 20, mid: 65 }, chroma: 28, copies: 1, paper: 0, fixed: 0, disc: 0, unit: 'halaman', duplex: false, cust: '', shop: 'Usaha Percetakan', shopInfo: '', signer: '', sigImg: '', stampImg: '', note: 'Terima kasih atas kepercayaan Anda.' };
const Calc = {
  s: Object.assign(structuredClone(CALC_DEF), store.get('calc', {})), jobs: [], busy: false,
  classify(cov) { const t = Calc.s.thr; return cov < t.bw ? 'bw' : cov < t.low ? 'low' : cov < t.mid ? 'mid' : 'full'; },
  // coverage % of coloured pixels (chroma above threshold) on a downscaled render
  async analyze(pdf, name, onProg) {
    const pages = [], cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true });
    for (let i = 1; i <= pdf.numPages; i++) {
      const pg = await pdf.getPage(i), v0 = pg.getViewport({ scale: 1 }), s = 600 / Math.max(v0.width, v0.height);
      const vp = pg.getViewport({ scale: s }); cv.width = Math.ceil(vp.width); cv.height = Math.ceil(vp.height);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      await pg.render({ canvasContext: ctx, viewport: vp, background: '#ffffff' }).promise;
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data, thr = Calc.s.chroma; let col = 0;
      for (let k = 0; k < d.length; k += 4) { const r = d[k], g = d[k + 1], b = d[k + 2], mx = r > g ? (r > b ? r : b) : g > b ? g : b, mn = r < g ? (r < b ? r : b) : g < b ? g : b; if (mx - mn > thr) col++; }
      const cov = (col / (cv.width * cv.height)) * 100; pages.push({ cov, cat: Calc.classify(cov), man: false });
      if (i % 4 === 0) { onProg && onProg(i, pdf.numPages); await nextFrame(); }
    }
    return { name, pages };
  },
  async addDoc() { const d = Docs.cur; if (!d) return toast('Buka dokumen PDF dulu, atau pilih berkas.'); await Docs.flush(d); await Calc.run(async () => Calc.analyze(await Docs.load(d.bytes), d.name, Calc.prog)); },
  async addFiles() { const ps = await kt.openDialog({ multi: true, filters: [{ name: 'PDF', extensions: ['pdf'] }] }); await Calc.addPaths(ps); },
  async addPaths(ps) { for (const p of ps) await Calc.run(async () => Calc.analyze(await Docs.load(await kt.read(p)), baseName(p), Calc.prog)); },
  prog: (i, n) => status(`Menganalisis warna halaman ${i}/${n}…`),
  async run(fn) { Calc.busy = true; Calc.draw(); try { Calc.jobs.push(await fn()); } catch (e) { toast('Gagal menganalisis: ' + e.message, true); } Calc.busy = false; status('Siap'); Calc.draw(); },
  save() { store.set('calc', Calc.s); },
  async readImg(file) {
    if (!file) return '';
    if (file.type === 'image/svg+xml' && file.size <= 150000) {
      return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result || '')); r.onerror = rej; r.readAsDataURL(file); });
    }
    const bm = await createImageBitmap(file);
    const sc = Math.min(1, 500 / bm.width, 260 / bm.height);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bm.width * sc));
    c.height = Math.max(1, Math.round(bm.height * sc));
    c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
    bm.close && bm.close();
    return c.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.9);
  },
  reclass() { Calc.jobs.forEach((j) => j.pages.forEach((p) => { if (!p.man) p.cat = Calc.classify(p.cov); })); },
  // totals: counts per category (pages or sheets), sheets of paper, money
  totals() {
    const s = Calc.s, cnt = { bw: 0, low: 0, mid: 0, full: 0 }, rank = { bw: 0, low: 1, mid: 2, full: 3 }; let pages = 0, sheets = 0;
    for (const j of Calc.jobs) {
      pages += j.pages.length;
      if (s.unit === 'lembar') { for (let i = 0; i < j.pages.length; i += 2) { const a = j.pages[i].cat, b = j.pages[i + 1] ? j.pages[i + 1].cat : 'bw'; cnt[rank[a] >= rank[b] ? a : b]++; } sheets += Math.ceil(j.pages.length / 2); }
      else { j.pages.forEach((p) => cnt[p.cat]++); sheets += s.duplex ? Math.ceil(j.pages.length / 2) : j.pages.length; }
    }
    const lines = CATS.map(([k, l]) => ({ k, l, n: cnt[k], price: s.price[k], sub: cnt[k] * s.price[k] })), paper = sheets * s.paper;
    const perCopy = lines.reduce((a, x) => a + x.sub, 0) + paper, gross = perCopy * s.copies, disc = (gross * s.disc) / 100, total = gross - disc + s.fixed;
    return { lines, pages, sheets, paper, perCopy, gross, disc, total, cnt };
  },
  draw() {
    const root = clear($('#v-calc')), s = Calc.s, T = Calc.totals(), unitL = s.unit === 'lembar' ? 'lembar' : 'halaman';
    const num = (k, o = {}) => h('input', { type: 'number', min: 0, step: o.step ?? 1, value: o.get ? o.get() : s[k], style: { width: o.w || '90px' }, onchange: (e) => { const v = Math.max(0, parseFloat(e.target.value) || 0); o.set ? o.set(v) : (s[k] = v); Calc.save(); if (o.re) Calc.reclass(); Calc.draw(); } });
    const txt = (k, ph) => h('input', { type: 'text', value: s[k] || '', placeholder: ph, style: { width: '100%' }, oninput: (e) => { s[k] = e.target.value; Calc.save(); } });
    const imgField = (k, label) => {
      const inp = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/bmp,image/*', hidden: true, onchange: async (e) => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        try { s[k] = await Calc.readImg(f); Calc.save(); Calc.draw(); } catch (err) { toast('Gagal memuat gambar: ' + err.message, true); }
      } });
      return h('div', { class: 'fld' }, h('label', {}, label), h('div', { class: 'in' }, inp,
        h('button', { type: 'button', onclick: () => inp.click() }, s[k] ? 'Ganti gambar…' : 'Pilih gambar…'),
        s[k] ? h('img', { class: 'calc-thumb', src: s[k], alt: label }) : h('small', {}, 'PNG, JPG, WebP, SVG'),
        s[k] ? h('button', { type: 'button', onclick: () => { s[k] = ''; Calc.save(); Calc.draw(); } }, 'Hapus') : null));
    };
    const act = h('div', { class: 'in' }, h('button', { class: 'primary', disabled: Calc.busy, onclick: () => Calc.addDoc() }, 'Analisis dokumen yang sedang dibuka'), h('button', { disabled: Calc.busy, onclick: () => Calc.addFiles() }, '+ Pilih file PDF…'), h('button', { disabled: !Calc.jobs.length, onclick: () => { Calc.jobs = []; Calc.draw(); } }, 'Kosongkan'), Calc.busy && h('small', {}, 'Sedang menganalisis…'));
    const jobTbl = h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Berkas', 'Hal.', ...CATS.map((c) => c[1])].map((x) => h('th', {}, x)))), h('tbody', {}, Calc.jobs.map((j) => { const c = { bw: 0, low: 0, mid: 0, full: 0 }; j.pages.forEach((p) => c[p.cat]++); return h('tr', {}, h('td', {}, j.name), h('td', {}, j.pages.length), CATS.map(([k]) => h('td', {}, c[k]))); })));
    const thr = (label, key, hint) => h('div', { class: 'fld' }, h('label', {}, label), h('div', { class: 'in' }, num(key, { step: 0.05, w: '80px', get: () => s.thr[key], set: (v) => (s.thr[key] = v), re: true }), h('small', {}, hint)));
    const priceBox = h('div', { class: 'box' }, h('h3', {}, 'Harga & pengaturan'),
      h('table', { class: 't' }, h('thead', {}, h('tr', {}, h('th', {}, 'Jenis'), h('th', {}, `Harga / ${unitL}`))), h('tbody', {},
        CATS.map(([k, l, cl]) => h('tr', {}, h('td', {}, h('span', { class: 'chip ' + cl }, l)), h('td', {}, num(k, { get: () => s.price[k], set: (v) => (s.price[k] = v) })))))),
      thr('Hitam putih jika berwarna <', 'bw', '% area halaman'), thr('Warna sedikit sampai', 'low', '% area (di atasnya: sedang)'), thr('Warna sedang sampai', 'mid', '% area (di atasnya: full warna)'),
      h('div', { class: 'fld' }, h('label', {}, 'Sensitivitas warna'), h('div', { class: 'in' }, num('chroma', { w: '80px' }), h('small', {}, '0–255; naikkan jika scan abu-abu terbaca berwarna (perlu analisis ulang)'))),
      h('div', { class: 'fld' }, h('label', {}, 'Dasar harga'), h('div', { class: 'in' }, h('select', { onchange: (e) => { s.unit = e.target.value; Calc.save(); Calc.draw(); } }, [['halaman', 'Per halaman (tiap sisi)'], ['lembar', 'Per lembar bolak-balik (ikut sisi terwarna)']].map(([v, l]) => h('option', { value: v, selected: v === s.unit }, l))), h('label', {}, h('input', { type: 'checkbox', checked: s.duplex || s.unit === 'lembar', disabled: s.unit === 'lembar', onchange: (e) => { s.duplex = e.target.checked; Calc.save(); Calc.draw(); } }), ' kertas bolak-balik'))),
      h('div', { class: 'fld' }, h('label', {}, 'Harga kertas / lembar'), h('div', { class: 'in' }, num('paper'), h('small', {}, 'isi 0 jika sudah termasuk'))),
      h('div', { class: 'fld' }, h('label', {}, 'Jumlah salinan'), h('div', { class: 'in' }, num('copies', { w: '70px' }))),
      h('div', { class: 'fld' }, h('label', {}, 'Biaya tetap (jilid, dll.)'), h('div', { class: 'in' }, num('fixed'))),
      h('div', { class: 'fld' }, h('label', {}, 'Diskon'), h('div', { class: 'in' }, num('disc', { w: '70px', step: 0.5 }), h('small', {}, '%'))));
    const res = h('div', { class: 'box' }, h('h3', {}, 'Rincian biaya'),
      h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Jenis', unitL, 'Harga', 'Subtotal'].map((x) => h('th', {}, x)))), h('tbody', {}, T.lines.map((l) => h('tr', {}, h('td', {}, l.l), h('td', {}, l.n), h('td', {}, rupiah(l.price)), h('td', {}, rupiah(l.sub)))), s.paper ? h('tr', {}, h('td', {}, 'Kertas'), h('td', {}, T.sheets), h('td', {}, rupiah(s.paper)), h('td', {}, rupiah(T.paper))) : null)),
      h('p', {}, `Per salinan: ${rupiah(T.perCopy)} × ${s.copies} salinan = ${rupiah(T.gross)}`), T.disc ? h('p', {}, `Diskon ${s.disc}%: −${rupiah(T.disc)}`) : null, s.fixed ? h('p', {}, `Biaya tetap: ${rupiah(s.fixed)}`) : null,
      h('div', { class: 'total' }, rupiah(T.total)), h('small', {}, `${T.pages} halaman · ${T.sheets} lembar kertas per salinan`),
      h('hr', { style: { border: 0, borderTop: '1px solid var(--line)', margin: '12px 0' } }),
      h('h3', {}, 'Info nota & pelanggan'),
      h('div', { style: { display: 'grid', gap: '6px' } },
        h('div', { class: 'fld' }, h('label', {}, 'Nama toko / usaha'), txt('shop', 'mis. Usaha Percetakan')),
        h('div', { class: 'fld' }, h('label', {}, 'Alamat / kontak toko'), txt('shopInfo', 'opsional, mis. Jl. Merdeka 10 · 0812-xxxx')),
        h('div', { class: 'fld' }, h('label', {}, 'Nama pelanggan'), txt('cust', 'kosongkan jika hanya garis tanda tangan')),
        h('div', { class: 'fld' }, h('label', {}, 'Nama "Hormat kami"'), txt('signer', 'kosongkan jika hanya garis tanda tangan')),
        imgField('sigImg', 'Tanda tangan digital'),
        imgField('stampImg', 'Stempel digital'),
        h('div', { class: 'fld' }, h('label', {}, 'Catatan nota'), txt('note', 'mis. Terima kasih atas kepercayaan Anda.'))),
      h('div', { class: 'in', style: { marginTop: '10px' } }, h('button', { class: 'primary', disabled: !Calc.jobs.length, onclick: () => Calc.nota() }, 'Cetak nota'), h('button', { disabled: !Calc.jobs.length, onclick: () => Nota.preview() }, 'Pratinjau nota'), h('button', { disabled: !Calc.jobs.length, onclick: () => Calc.csv() }, 'Ekspor CSV')));
    const detail = h('div', { class: 'box' }, h('h3', {}, 'Per halaman (klik untuk ubah kategori manual)'), Calc.jobs.map((j) => h('div', {}, h('b', {}, j.name), h('div', { class: 'in', style: { gap: '3px', margin: '4px 0 10px' } }, j.pages.map((p, i) => h('span', { class: 'chip ' + CATS.find((c) => c[0] === p.cat)[2], title: `Hal. ${i + 1}: ${p.cov.toFixed(2)}% berwarna`, onclick: () => { p.cat = CATS[(CATS.findIndex((c) => c[0] === p.cat) + 1) % 4][0]; p.man = true; Calc.draw(); } }, i + 1))))));
    root.append(h('div', { class: 'calc' }, h('h2', { style: { margin: 0 } }, 'Kalkulator cetak'), h('div', { class: 'hint' }, 'Halaman dirender lalu dinilai: persentase area yang berwarna (bukan putih/abu-abu). Hasil dipakai untuk menghitung harga hitam-putih dan tiga tingkat warna.'), act,
      Calc.jobs.length ? jobTbl : h('div', { class: 'empty' }, 'Belum ada berkas dianalisis.'), h('div', { class: 'cols' }, priceBox, res), Calc.jobs.length ? detail : null));
  },
  nota() {
    return Nota.print();
  },
  async csv() {
    const T = Calc.totals(), q = (x) => '"' + String(x).replace(/"/g, '""') + '"', rows = [['Berkas', 'Halaman', '% berwarna', 'Kategori']];
    Calc.jobs.forEach((j) => j.pages.forEach((p, i) => rows.push([j.name, i + 1, p.cov.toFixed(2), CATS.find((c) => c[0] === p.cat)[1]])));
    rows.push([], ['Jenis', 'Jumlah', 'Harga', 'Subtotal'], ...T.lines.map((l) => [l.l, l.n, l.price, l.sub]), ['TOTAL', '', '', Math.round(T.total)]);
    const p = await kt.saveDialog({ name: 'kalkulator-cetak.csv', filters: [{ name: 'CSV', extensions: ['csv'] }] }); if (!p) return;
    await kt.write(p, new TextEncoder().encode('\ufeff' + rows.map((r) => r.map(q).join(',')).join('\n'))); toast('CSV tersimpan');
  },
};
