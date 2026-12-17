// Jago PDF - wizard 3 langkah untuk Step & Repeat dan N-up (meniru alur Acrobat, bahasa Indonesia).
// Mesin: lib/gang.js (KT.gangLayout / KT.gangMarks / KT.gang). Hasil: dokumen baru atau mengubah dokumen ini (bisa di-undo).
const Wizard = {
  S: null, id: 'step', step: 1, m: null,
  DEF: () => ({ newDoc: true, trim: false, scaleYes: false, useMargins: true, edge: 0, gap: 0, advOn: false, adv: { left: 0, right: 0, top: 0, bottom: 0, gapX: 0, gapY: 0 },
    marks: true, mark: { style: 1, dist: 2.5, len: 5, width: 0, color: 'reg' }, frames: false, sheet: 'A3+', orient: 'auto', maxCols: 0, maxRows: 0, align: 'center',
    scalePct: 100, pair: false, order: 'lr', rotate: '0', pages: 'semua' }),
  ALIGN: [['topleft', 'Kiri atas'], ['top', 'Atas'], ['topright', 'Kanan atas'], ['left', 'Kiri'], ['center', 'Tengah'], ['right', 'Kanan'], ['bottomleft', 'Kiri bawah'], ['bottom', 'Bawah'], ['bottomright', 'Kanan bawah']],
  STYLES: ['Garis di tiap tepi halaman', 'Hanya di sudut luar', 'Garis di tepi luar dan tengah antar halaman', 'Garis putus-putus', 'Tanda plus (+)'],

  open(id) {
    const d = Docs.cur; if (!d) return toast('Buka dokumen PDF dulu.', true);
    Wizard.id = id; Wizard.step = 1;
    const saved = store.get('wizard.' + id, {}); Wizard.S = { ...Wizard.DEF(), ...saved, mark: { ...Wizard.DEF().mark, ...(saved.mark || {}) }, adv: { ...Wizard.DEF().adv, ...(saved.adv || {}) }, pages: 'semua', newDoc: saved.newDoc !== false };
    Wizard.m = modal('', [], [], { esc: false }); Wizard.go(1);
  },
  title: () => (Wizard.id === 'step' ? 'Step and repeat' : 'N-up halaman'),
  lab: (label, ...nodes) => h('div', { class: 'fld', style: { gridTemplateColumns: '210px 1fr' } }, h('label', {}, label), h('div', { class: 'in' }, ...nodes)),
  num(key, get, set, o = {}) { return h('input', { type: 'number', min: o.min ?? 0, step: o.step ?? 1, value: get(), style: { width: '90px' }, 'data-k': key, oninput: (e) => { set(parseFloat(e.target.value) || 0); (o.after || Wizard.refresh)(); } }); },
  radio: (name, checked, label, onpick, k) => h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, h('input', { type: 'radio', name, checked, 'data-k': k, onchange: (e) => { if (e.target.checked) onpick(); } }), label),
  check: (checked, label, onset) => h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, h('input', { type: 'checkbox', checked, onchange: (e) => onset(e.target.checked) }), label),
  icon: () => { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('width', 34); s.setAttribute('height', 34); s.setAttribute('viewBox', '0 0 34 34');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { const q = document.createElementNS(ns, 'rect'); [['x', 2 + c * 15], ['y', 2 + r * 10.5], ['width', 13], ['height', 9], ['rx', 1.5], ['fill', '#fff'], ['stroke', '#d8483b'], ['stroke-width', 1.6]].forEach(([k, v]) => q.setAttribute(k, v)); s.append(q); } return s; },

  go(n) {
    Wizard.step = n; const m = Wizard.m, body = clear(m.el.querySelector('.body')), foot = clear(m.el.querySelector('.foot'));
    m.el.querySelector('h2').textContent = `${Wizard.title()} — Langkah ${n} dari 3`; m.el.classList.toggle('wide', n === 3);
    body.append(...[Wizard.step1, Wizard.step2, Wizard.step3][n - 1].call(Wizard));
    foot.append(h('button', { onclick: () => m.close() }, 'Batal'), h('button', { disabled: n === 1, onclick: () => Wizard.go(n - 1) }, 'Kembali'),
      n < 3 ? h('button', { class: 'primary', id: 'wz-next', onclick: () => Wizard.go(n + 1) }, 'Berikutnya') : h('button', { class: 'primary', id: 'wz-finish', onclick: () => Wizard.finish() }, 'Selesai'));
    Wizard.refresh();
  },
  refresh() { if (Wizard.step === 2) Wizard.state2(); if (Wizard.step === 3) Wizard.draw3(); },

  // ---------- langkah 1 ----------
  step1() {
    const S = Wizard.S, st = Wizard.id === 'step';
    const intro = st ? 'Alat ini membaca dokumen yang sedang dibuka lalu membuat dokumen baru. Setiap lembar hasil berisi salinan dari satu halaman asli. Pemakaian umum: memenuhi satu lembar dengan kartu nama.'
      : 'Alat ini membaca dokumen yang sedang dibuka lalu menyusun beberapa halaman asli ke dalam satu lembar. Pemakaian umum: 2-up, 4-up, atau menaruh beberapa halaman A5 pada satu lembar A3+.';
    const tip = st ? 'Tips: bedakan "halaman" dan "lembar". "Halaman" berasal dari dokumen asli, sedangkan "lembar" adalah halaman di dokumen baru yang berisi satu atau lebih salinan halaman yang sama. Bila dokumen asli punya beberapa halaman, hasilnya punya jumlah lembar yang sama, masing-masing berisi salinan halaman itu.'
      : 'Tips: bedakan "halaman" dan "lembar". "Halaman" berasal dari dokumen asli, sedangkan "lembar" adalah halaman di dokumen baru yang memuat beberapa halaman asli berurutan.';
    return [h('div', { style: { display: 'flex', gap: '12px' } }, Wizard.icon(), h('div', {}, intro)), h('div', { class: 'hint' }, tip),
      Wizard.check(S.newDoc, 'Buat dokumen baru, bukan mengubah dokumen ini', (v) => { S.newDoc = v; }),
      h('div', { style: { marginTop: '8px' } }, 'Sering berguna memangkas ruang kosong di sekitar tiap lembar.'),
      Wizard.radio('trim', !S.trim, 'Lembar tidak dipangkas', () => { S.trim = false; }), Wizard.radio('trim', S.trim, 'Hapus ruang kosong di tepi tiap lembar', () => { S.trim = true; }),
      h('div', { style: { marginTop: '8px' } }, 'Apakah halaman boleh diskalakan?'),
      Wizard.radio('scale', !S.scaleYes, 'Tidak, tempatkan semua halaman ukuran penuh (100%)', () => { S.scaleYes = false; }), Wizard.radio('scale', S.scaleYes, 'Ya, halaman boleh diskalakan ke ukuran lain', () => { S.scaleYes = true; }),
      h('small', {}, 'Tekan "Berikutnya" untuk ke layar berikutnya.')];
  },

  // ---------- langkah 2 ----------
  step2() {
    const S = Wizard.S;
    Wizard.el2 = {};
    const e = Wizard.el2;
    e.edge = Wizard.num('edge', () => S.edge, (v) => { S.edge = v; }); e.gap = Wizard.num('gap', () => S.gap, (v) => { S.gap = v; });
    e.advOn = Wizard.check(S.advOn, 'Margin dan jarak lanjutan', (v) => { S.advOn = v; Wizard.refresh(); }); e.advBtn = h('button', { onclick: () => Wizard.advDialog() }, 'Atur…');
    e.marks = Wizard.check(S.marks, 'Tambah garis potong', (v) => { S.marks = v; Wizard.refresh(); }); e.markBtn = h('button', { onclick: () => Wizard.markDialog() }, 'Kustom…');
    e.frames = Wizard.check(S.frames, 'Tambah bingkai di sekeliling tiap halaman', (v) => { S.frames = v; });
    e.hint = h('div', { class: 'hint' }); e.box = h('div', { style: { display: 'grid', gap: '8px', paddingLeft: '22px' } },
      Wizard.lab('Jarak di tepi lembar', e.edge, h('small', {}, 'mm')), Wizard.lab('Jarak antar halaman', e.gap, h('small', {}, 'mm')),
      h('div', { class: 'in' }, e.advOn, e.advBtn), h('div', { class: 'in' }, e.marks, e.markBtn), e.frames, e.hint);
    return [h('div', { style: { display: 'flex', gap: '12px' } }, Wizard.icon(), h('div', {}, 'Anda bisa menambah ruang kosong di antara halaman pada tiap lembar dan di tepinya. Anda juga bisa menambah garis potong untuk membantu memotong lembar hasil cetak, atau bingkai (garis kotak) di sekeliling tiap halaman.')),
      Wizard.radio('mg', !S.useMargins, 'Tanpa margin atau tanda', () => { S.useMargins = false; Wizard.refresh(); }, 'nomargin'), Wizard.radio('mg', S.useMargins, 'Margin', () => { S.useMargins = true; Wizard.refresh(); }, 'margin'), e.box,
      h('div', { class: 'hint' }, 'Bingkai berguna bila garis potong kecil sulit dibaca: tiap halaman diberi garis kotak seukuran halaman sehingga tepi potongnya jelas.'), h('small', {}, 'Tekan "Berikutnya" untuk ke layar terakhir.')];
  },
  state2() {
    const S = Wizard.S, e = Wizard.el2; if (!e) return; const off = !S.useMargins;
    const dis = (el, v) => { const x = el.matches && el.matches('input,button') ? el : el.querySelector('input'); x.disabled = v; if (el.style) el.style.opacity = v ? 0.45 : 1; };
    dis(e.edge, off || S.advOn); dis(e.gap, off || S.advOn); dis(e.advOn, off); dis(e.advBtn, off || !S.advOn); dis(e.marks, off); dis(e.markBtn, off || !S.marks); dis(e.frames, off);
    const gap = S.advOn ? S.adv.gapX : S.gap;
    e.hint.textContent = off || !S.marks ? 'Garis potong nonaktif.' : gap > 0 ? `Jarak ${gap} mm: di antara halaman akan ada 2 garis potong bantu (satu di tepi tiap halaman).` : 'Jarak 0: di antara halaman hanya ada 1 garis potong bantu di tengah.';
  },
  advDialog() {
    const S = Wizard.S, a = { ...S.adv }, f = (k, label) => Wizard.lab(label, Wizard.num('a' + k, () => a[k], (v) => { a[k] = v; }, { after: () => {} }), h('small', {}, 'mm'));
    modal('Margin dan jarak lanjutan', [h('div', { class: 'hint' }, 'Atur margin tiap sisi lembar dan jarak horizontal/vertikal antar halaman.'), f('left', 'Margin kiri'), f('right', 'Margin kanan'), f('top', 'Margin atas'), f('bottom', 'Margin bawah'), f('gapX', 'Jarak horizontal antar halaman'), f('gapY', 'Jarak vertikal antar halaman')],
      [{ label: 'Batal', run: (c) => c() }, { label: 'OK', primary: true, run: (c) => { S.adv = a; c(); Wizard.refresh(); } }]);
  },
  markDialog() {
    const S = Wizard.S, cur = { ...S.mark }, lbl = h('b', {}, String(cur.style)), vals = {};
    const inp = (k) => (vals[k] = h('input', { type: 'number', step: 0.1, value: cur[k], style: { width: '90px' } }));
    const col = h('select', {}, [['reg', 'Registrasi (semua tinta)'], ['black', 'Hitam (K 100%)']].map(([v, l]) => h('option', { value: v, selected: v === cur.color }, l)));
    const setDefaults = () => { const d = Wizard.DEF().mark; vals.dist.value = d.dist; vals.len.value = d.len; vals.width.value = d.width; col.value = d.color; cur.style = d.style; lbl.textContent = d.style; };
    modal('Garis potong kustom', [h('div', { class: 'hint' }, 'Garis potong dibuat otomatis dan tidak menimpa halaman, kecuali jarak diisi negatif. Nilai bawaan cocok untuk kebanyakan pekerjaan.'),
      Wizard.lab('Gaya saat ini', lbl, h('button', { onclick: () => Wizard.styleDialog(cur, (s) => { cur.style = s; lbl.textContent = s; }) }, 'Ganti gaya…')),
      Wizard.lab('Jarak tanda dari tepi halaman', inp('dist'), h('small', {}, 'mm')), h('small', { style: { paddingLeft: '4px' } }, 'Angka positif (mis. 0.1) = tanda di luar halaman. Angka negatif (mis. -0.1) = tanda di dalam halaman.'),
      Wizard.lab('Panjang tanda', inp('len'), h('small', {}, 'mm')), Wizard.lab('Tebal garis', inp('width'), h('small', {}, 'mm (0 = tipis standar)')), Wizard.lab('Warna garis', col),
      h('div', { class: 'in' }, h('button', { onclick: setDefaults }, 'Nilai bawaan'))],
      [{ label: 'Batal', run: (c) => c() }, { label: 'OK', primary: true, run: (c) => { S.mark = { style: cur.style, dist: parseFloat(vals.dist.value) || 0, len: Math.abs(parseFloat(vals.len.value) || 5), width: Math.max(0, parseFloat(vals.width.value) || 0), color: col.value }; c(); Wizard.refresh(); } }]);
  },
  styleDialog(cur, onOk) {
    let s = cur.style; const cv = h('canvas', { width: 330, height: 250, style: { background: '#fff', border: '1px solid var(--line)', justifySelf: 'center' } }), lab = h('div', {}), name = h('div', { class: 'hint' });
    const draw = () => {
      lab.textContent = `Gaya ${s} dari 5`; name.textContent = Wizard.STYLES[s - 1];
      const c = cv.getContext('2d'); c.clearRect(0, 0, 330, 250); const rects = [];
      for (let r = 0; r < 2; r++) for (let q = 0; q < 2; q++) rects.push({ x: 96 + q * 72, y: 134 - r * 62, w: 56, h: 46 }); // y ke atas, satuan piksel
      c.fillStyle = '#e4e4e4'; c.strokeStyle = '#000'; c.lineWidth = 2; rects.forEach((r) => { c.fillRect(r.x, 250 - r.y - r.h, r.w, r.h); c.strokeRect(r.x, 250 - r.y - r.h, r.w, r.h); });
      const g = KT.gangMarks(rects, { style: s, dist: 2, len: 4 }); c.lineWidth = 1; // pratinjau: jarak dan panjang tetap agar mudah dibaca
      g.segments.forEach((q) => { c.setLineDash(q.dash ? [3, 2] : []); c.beginPath(); c.moveTo(q.x1, 250 - q.y1); c.lineTo(q.x2, 250 - q.y2); c.stroke(); }); c.setLineDash([]);
    };
    modal('Pilih gaya garis potong', [h('div', {}, 'Pilih gaya garis potong yang diinginkan. Tekan "Berikutnya >>" untuk melihat gaya lain, lalu OK. Batal membiarkan tidak berubah.'), lab, cv, name,
      h('div', { class: 'in' }, h('button', { onclick: () => { s = (s % 5) + 1; draw(); } }, 'Berikutnya >>'))],
      [{ label: 'Batal', run: (c) => c() }, { label: 'OK', primary: true, run: (c) => { onOk(s); c(); } }]); draw();
  },

  // ---------- langkah 3 ----------
  item() { const S = Wizard.S, sz = curSizePt(Wizard.id === 'step' ? S.pages : 'semua'); if (!sz) return null; return +S.rotate === 90 || +S.rotate === 270 ? [sz[1], sz[0]] : sz; },
  scaleMode: () => (!Wizard.S.scaleYes ? 'none' : Wizard.id === 'step' ? 'pct' : 'fit'),
  compute() {
    const S = Wizard.S, it = Wizard.item(); if (!it) return { ok: false, error: 'Buka dokumen PDF dulu.' };
    try { return KT.gangLayout({ sheet: S.sheet, item: it, orient: S.orient, maxCols: S.maxCols, maxRows: S.maxRows, align: S.align, scaleMode: Wizard.scaleMode(), scalePct: S.scalePct, trim: S.trim, useMargins: S.useMargins, edge: S.edge, gap: S.gap, adv: S.advOn ? S.adv : null, marks: S.marks, mark: S.mark, frames: S.frames }); }
    catch (e) { return { ok: false, error: e.message }; }
  },
  opts() {
    const S = Wizard.S; return { mode: Wizard.id, pages: S.pages, sheet: S.sheet, orient: S.orient, maxCols: S.maxCols, maxRows: S.maxRows, align: S.align, scale: Wizard.scaleMode(), scalePct: S.scalePct, trim: S.trim, useMargins: S.useMargins,
      edge: S.edge, gap: S.gap, adv: S.advOn ? S.adv : null, marks: S.marks, mark: S.mark, frames: S.frames, pair: S.pair && Wizard.id === 'step', order: S.order, rotate: +S.rotate };
  },
  setAlign(v) { Wizard.S.align = v; Wizard.refresh(); },
  alignDialog() {
    const S = Wizard.S; let pick = S.align;
    const grid = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '6px' } }, Wizard.ALIGN.map(([k, l]) => h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center', padding: '6px', border: '1px solid var(--line)', borderRadius: '6px' } }, h('input', { type: 'radio', name: 'al', checked: k === pick, onchange: () => { pick = k; } }), l)));
    modal('Perataan susunan pada lembar', [h('div', { class: 'hint' }, 'Menentukan posisi susunan halaman bila tidak mengisi seluruh lembar.'), grid], [{ label: 'Batal', run: (c) => c() }, { label: 'OK', primary: true, run: (c) => { Wizard.setAlign(pick); c(); } }]);
  },
  step3() {
    const S = Wizard.S, st = Wizard.id === 'step', e = (Wizard.el3 = {});
    const paper = buildField({ k: 'sheet', type: 'paper', v: S.sheet, extra: [['auto', 'Otomatis (pas susunan)']] });
    paper.node.forEach((n) => n.addEventListener && (n.addEventListener('change', () => { S.sheet = paper.get(); Wizard.refresh(); }), n.addEventListener('input', () => { S.sheet = paper.get(); Wizard.refresh(); })));
    const orient = (v, l) => Wizard.radio('or', S.orient === v, l, () => { S.orient = v; Wizard.refresh(); });
    e.alignLbl = h('span', {}); e.info = h('div', { class: 'hint', style: { whiteSpace: 'pre-line' } }); e.err = h('div', { class: 'err' });
    e.cv = h('canvas', { width: 230, height: 290, style: { background: 'var(--panel)', borderRadius: '6px', border: '1px solid var(--line)' } });
    const extra = [];
    if (S.scaleYes && st) extra.push(Wizard.lab('Skala', Wizard.num('pct', () => S.scalePct, (v) => { S.scalePct = v || 100; Wizard.refresh(); }, { min: 1 }), h('small', {}, '%')));
    if (S.scaleYes && !st) extra.push(h('small', {}, 'Halaman diskalakan agar pas di tiap sel bila kolom dan baris maksimum keduanya diisi.'));
    extra.push(Wizard.lab('Halaman yang diproses', h('input', { type: 'text', value: S.pages, style: { width: '120px' }, oninput: (ev) => { S.pages = ev.target.value || 'semua'; Wizard.refresh(); } }), h('small', {}, 'mis. semua, 1-3')));
    extra.push(Wizard.lab('Putar halaman', h('select', { onchange: (ev) => { S.rotate = ev.target.value; Wizard.refresh(); } }, [['0', 'Tidak'], ['90', '90°'], ['180', '180°'], ['270', '270°']].map(([v, l]) => h('option', { value: v, selected: v === String(S.rotate) }, l)))));
    if (st) extra.push(Wizard.check(S.pair, 'Halaman genap = sisi belakang (cetak bolak-balik)', (v) => { S.pair = v; Wizard.refresh(); }));
    else extra.push(Wizard.lab('Urutan halaman', h('select', { onchange: (ev) => { S.order = ev.target.value; Wizard.refresh(); } }, [['lr', 'Kiri→kanan, atas→bawah'], ['tb', 'Atas→bawah, kiri→kanan'], ['rl', 'Kanan→kiri (RTL)']].map(([v, l]) => h('option', { value: v, selected: v === S.order }, l)))));
    const left = h('div', { style: { display: 'grid', gap: '8px', alignContent: 'start' } },
      h('div', { style: { display: 'flex', gap: '12px' } }, Wizard.icon(), h('div', {}, `Pilih ukuran dan bentuk lembar, lalu atur bagaimana halaman ditempatkan. Informasi di bawah berubah saat Anda mengetik. Tekan "Selesai" untuk membuat ${S.newDoc ? 'dokumen baru' : 'hasilnya'}.`)),
      h('div', { class: 'box' }, h('b', {}, 'Ukuran dan bentuk lembar'), Wizard.lab('Ukuran lembar', ...paper.node), h('div', { class: 'in' }, orient('portrait', 'Potret'), orient('landscape', 'Lanskap'), orient('auto', 'Paling pas (otomatis)'))),
      h('div', { class: 'box' }, h('div', {}, h('b', {}, 'Tata letak halaman')), h('small', {}, 'Isi jumlah maksimum kolom dan baris; angka 0 berarti bebas (dihitung otomatis).'),
        Wizard.lab('Kolom maksimum', Wizard.num('maxCols', () => S.maxCols, (v) => { S.maxCols = v; Wizard.refresh(); }), h('small', {}, 'ke samping')), Wizard.lab('Baris maksimum', Wizard.num('maxRows', () => S.maxRows, (v) => { S.maxRows = v; Wizard.refresh(); }), h('small', {}, 'ke bawah')),
        Wizard.lab('Perataan', h('button', { onclick: () => Wizard.alignDialog() }, 'Atur…'), e.alignLbl)),
      h('details', {}, h('summary', {}, 'Opsi tambahan'), h('div', { style: { display: 'grid', gap: '8px', marginTop: '6px' } }, ...extra)));
    return [h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 250px', gap: '14px' } }, left, h('div', { style: { display: 'grid', gap: '8px', alignContent: 'start' } }, h('b', {}, 'Pratinjau satu lembar'), e.cv, e.info, e.err))];
  },
  draw3() {
    const S = Wizard.S, e = Wizard.el3; if (!e) return; const lay = Wizard.compute(), fin = document.getElementById('wz-finish'), d = Docs.cur;
    e.alignLbl.textContent = (Wizard.ALIGN.find((a) => a[0] === S.align) || [0, 'Tengah'])[1];
    const c = e.cv.getContext('2d'); c.clearRect(0, 0, 230, 290);
    if (!lay.ok) { e.err.textContent = lay.error; e.info.textContent = ''; if (fin) fin.disabled = true; return; }
    e.err.textContent = ''; if (fin) fin.disabled = false;
    const it = Wizard.item(), mmv = (v) => Math.round((v * 25.4) / 72), n = d ? KT.parseRange(S.pages, d.n).length : 0, st = Wizard.id === 'step';
    const sheets = st ? n : Math.ceil(n / lay.perSheet), placed = st ? n * lay.perSheet : n;
    const sheetName = S.sheet === 'auto' ? 'sesuai susunan' : S.sheet, oName = lay.orient === 'portrait' ? 'potret' : 'lanskap';
    const lines = [`Tata letak: ${lay.cols} kolom, ${lay.rows} baris`, `Halaman per lembar: ${lay.perSheet}`, `Jumlah lembar hasil: ${sheets}`, `Total halaman ditempatkan: ${placed}`, '',
      `Penjelasan: halaman asli ${mmv(it[0])} × ${mmv(it[1])} mm ${st ? 'digandakan' : 'disusun'} pada lembar ${sheetName} ${oName} (${mmv(lay.SW)} × ${mmv(lay.SH)} mm${S.trim ? ', dipangkas' : ''}).`];
    if (lay.portrait && lay.landscape && lay.auto) lines.push(`Perbandingan: potret ${lay.portrait.count} per lembar · lanskap ${lay.landscape.count} per lembar.`);
    if (lay.fit) lines.push('Halaman diskalakan agar pas di sel.'); e.info.textContent = lines.join('\n');
    const k = Math.min(210 / lay.SW, 270 / lay.SH), ox = (230 - lay.SW * k) / 2, oy = (290 - lay.SH * k) / 2, Y = (y) => oy + (lay.SH - y) * k;
    c.fillStyle = '#fff'; c.fillRect(ox, oy, lay.SW * k, lay.SH * k); c.strokeStyle = '#778'; c.lineWidth = 1; c.strokeRect(ox, oy, lay.SW * k, lay.SH * k);
    c.fillStyle = '#cfd8e6'; c.strokeStyle = '#456'; lay.rects.forEach((r) => { c.fillRect(ox + r.x * k, Y(r.y + r.h), r.w * k, r.h * k); c.strokeRect(ox + r.x * k, Y(r.y + r.h), r.w * k, r.h * k); });
    const g = KT.gangMarks(lay.rects, { ...S.mark, marks: S.useMargins && S.marks, frames: S.useMargins && S.frames }); c.strokeStyle = '#d8483b';
    g.segments.forEach((q) => { c.setLineDash(q.dash ? [3, 2] : []); c.beginPath(); c.moveTo(ox + q.x1 * k, Y(q.y1)); c.lineTo(ox + q.x2 * k, Y(q.y2)); c.stroke(); }); c.setLineDash([]);
  },

  async finish() {
    const S = Wizard.S, d = Docs.cur, o = Wizard.opts(), m = Wizard.m, label = Wizard.title();
    try {
      m.el.classList.add('busy'); await nextFrame();
      if (S.newDoc) { await Docs.flush(d); const b = await KT.gang(d.bytes, o); await Docs.open(b, stripExt(d.name) + (Wizard.id === 'step' ? '_stepnrepeat' : '_nup') + '.pdf'); Shell.show('doc'); }
      else await Docs.apply(label, (b) => KT.gang(b, o));
      Docs.last = { tool: Wizard.id, values: o }; const { pages: _p, ...keep } = S; store.set('wizard.' + Wizard.id, keep); m.close(); toast(`${label}: selesai (${Docs.cur.n} halaman)`);
    } catch (e) { console.error(e); toast(e.message || String(e), true); m.el.classList.remove('busy'); }
  },
};
