// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Shell: menus, tabs, toolbar, shortcuts, command palette, launch requests, drag & drop.
const Shell = { view: 'home', cmds: [] };
const tool = (id) => () => Tools.run(id);
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { console.error(e); toast(e.message || String(e), true); } };
const needDoc = (fn) => () => (Docs.cur ? fn() : toast('Buka dokumen PDF dulu.', true));
const MENUS = [
  ['Berkas', [['Buka…', 'Ctrl+O', () => Shell.openDialog()], ['Simpan', 'Ctrl+S', () => Docs.save()], ['Simpan sebagai…', 'Ctrl+Shift+S', () => Docs.save(Docs.cur, true)], ['Cetak…', 'Ctrl+P', () => Print.open()], '-',
  ['Gabungkan berkas jadi satu PDF…', '', () => Files.mergeDialog([], 'merge')], ['Ubah gambar (JPG/PNG) ke PDF…', '', () => Files.mergeDialog([], 'convert')], ['Kompres PDF…', '', () => (Docs.cur ? Files.compressDialog([], true) : Files.compressDialog([]))], '-',
  ['Tutup dokumen', 'Ctrl+W', () => Docs.cur && Docs.close(Docs.cur)]]],
  ['Edit', [['Urungkan', 'Ctrl+Z', () => Docs.undo()], ['Ulangi', 'Ctrl+Y', () => Docs.redo()], '-', ['Cari teks…', 'Ctrl+F', () => $('#tb-find') && $('#tb-find').focus()], '-',
  ['Alat: Teks', '', () => Shell.edit('text')], ['Alat: Edit teks asli', '', () => Shell.edit('edit')], ['Alat: Tutup putih', '', () => Shell.edit('white')], ['Alat: Kotak / Sorot / Garis', '', () => Shell.edit('rect')], ['Alat: Sisipkan gambar', '', () => Shell.edit('img')], ['Alat: Tanda tangan', '', () => Shell.edit('sig')]]],
  ['Tampilan', [['Perbesar', 'Ctrl++', () => V.setZoom(V.zoom * 1.15)], ['Perkecil', 'Ctrl+-', () => V.setZoom(V.zoom / 1.15)], ['Lebar halaman', '', () => V.setZoom(0, 'width')], ['Satu halaman penuh', '', () => V.setZoom(0, 'page')], ['100%', 'Ctrl+0', () => V.setZoom(1)], '-', ['Tampilkan/sembunyikan panel halaman', 'F4', () => { $('#side').dataset.userToggled = '1'; $('#side').dataset.off = $('#side').hidden ? '' : '1'; $('#side').hidden = !$('#side').hidden; }], '-', ['Tema tampilan…', '', () => Theme.open()]]],
  ['Dokumen', [['Sisipkan halaman…', '', tool('insert')], ['Hapus halaman…', '', tool('delete')], ['Putar halaman…', '', tool('rotate')], ['Ekstrak halaman…', '', () => Tools.extract()], ['Gandakan halaman…', '', tool('duplicate')], ['Crop Pages (Pangkas halaman)…', '', () => CropPages.open()], '-', ['Info dokumen…', '', () => Tools.info()]]],
  ['Imposisi', [['Panel imposisi…', '', () => Tools.panel()], ['Urutan otomatis…', '', () => Tools.automation()], ['Ulangi aksi terakhir', 'Ctrl+R', () => Tools.replay()], ['Putar ulang preset…', '', () => Tools.presetPicker()], '-',
  ['Buat booklet…', '', tool('booklet')], ['N-up halaman…', '', tool('nup')], ['Step and repeat…', '', tool('step')], ['Gabung dua halaman…', '', tool('join')], ['Imposisi manual…', '', tool('manual')], '-',
  ['Acak halaman genap/ganjil…', '', tool('evenodd')], ['Acak halaman untuk imposisi…', '', tool('shuffle')], ['Balik urutan halaman', '', () => Tools.reverse()], ['Pangkas dan geser…', '', tool('trim')], ['Tentukan bleed…', '', tool('bleed')], ['Pasang crop & registration marks…', '', tool('marks')], ['Atur ukuran halaman…', '', tool('size')], ['Ubin halaman (tile)…', '', tool('tile')], '-',
  ['Alat halaman: Cerminkan…', '', tool('mirror')], ['Crop Pages (Pangkas halaman)…', '', () => CropPages.open()], '-', ['Info atau ubah…', '', () => Tools.info()], ['Sisipkan halaman…', '', tool('insert')], ['Buat dokumen contoh…', '', () => Tools.sample()], '-',
  ['Tempel teks dan nomor…', '', tool('stamp')], ['Tempel masking tape…', '', tool('tape')], ['Lepas teks dan nomor', '', () => Tools.peel('text')], ['Lepas masking tape', '', () => Tools.peel('tape')], ['Lepas registration marks', '', () => Tools.peel('marks')]]],
  ['Alat', [['Buat Sertifikat Massal…', '', () => Cert.open()], ['Kalkulator cetak', 'Ctrl+K lalu "kalkulator"', () => Shell.show('calc')], ['Beranda (penjelajah berkas)', '', () => Shell.show('home')], '-', ['Pengaturan…', 'Ctrl+,', () => Settings.open()]]],
  ['Bantuan', [['Pintasan papan ketik', '', () => Shell.help()], ['Periksa pembaruan…', '', () => Updater.checkManual()], ['Diagnosa pratinjau PDF…', '', () => ThumbDiagUI.open()], '-', ['Tentang Jago PDF', '', () => Shell.about()]]],
];
Shell.edit = (t) => { if (!Docs.cur) return toast('Buka dokumen PDF dulu.', true); Shell.show('doc'); Editor.setTool(t); };
Shell.openDialog = async () => { const ps = await kt.openDialog({ multi: true }); await Shell.handle({ cmd: 'open', files: ps }); };
Shell.show = (v) => {
  Shell.view = v;
  ['home', 'doc', 'calc'].forEach((k) => { $('#v-' + k).hidden = k !== v; });
  if (v === 'home' && !Home.dir) Home.init(); if (v === 'calc') Calc.draw();
  if (v === 'doc' && Docs.cur && (V.doc !== Docs.cur || V.rev !== Docs.cur.rev)) V.show(Docs.cur);
  Shell.updateChrome();
};
Shell.updateChrome = () => {
  const tabs = clear($('#tabs')), mk = (id, label, on, fn, close) => h('div', { class: 'tab' + (on ? ' on' : ''), role: 'tab', 'aria-selected': on, onclick: fn }, h('span', {}, label), close && h('i', { title: 'Tutup', onclick: (e) => { e.stopPropagation(); close(); } }, '✕'));
  tabs.append(mk('home', 'Beranda', Shell.view === 'home', () => Shell.show('home')), mk('calc', 'Kalkulator cetak', Shell.view === 'calc', () => Shell.show('calc')));
  Docs.list.forEach((d) => tabs.append(mk(d.id, (d.dirty ? '● ' : '') + d.name, Shell.view === 'doc' && Docs.cur === d, () => { Docs.activate(d); Shell.show('doc'); }, () => Docs.close(d))));
  const isDoc = Shell.view === 'doc' && !!Docs.cur;
  $('#side').hidden = !isDoc || $('#side').dataset.off === '1'; $('#toolbar').hidden = false; Shell.toolbar(); Editor.drawBar();
  if (!isDoc) $('#edbar').hidden = true;
  document.title = (isDoc ? Docs.cur.name + ' — ' : '') + 'Jago PDF';
  if (Shell.view !== 'doc') $('#st-info').textContent = '';
};
Shell.toolbar = () => {
  const bar = clear($('#toolbar')), d = Docs.cur, doc = Shell.view === 'doc' && !!d;
  const b = (l, t, fn, dis) => h('button', { class: 'ghost', title: t, onclick: guard(fn), disabled: !!dis }, l);
  bar.append(b('📂 Buka', 'Buka (Ctrl+O)', () => Shell.openDialog()), b('💾 Simpan', 'Simpan (Ctrl+S)', () => Docs.save(), !doc), h('span', { class: 'sep' }), b('↶', 'Urungkan (Ctrl+Z)', () => Docs.undo(), !doc), b('↷', 'Ulangi (Ctrl+Y)', () => Docs.redo(), !doc), h('span', { class: 'sep' }));
  if (doc) {
    const zs = h('select', { id: 'tb-zoom', onchange: (e) => { const v = e.target.value; if (v === 'lebar') V.setZoom(0, 'width'); else if (v === 'halaman') V.setZoom(0, 'page'); else V.setZoom(parseInt(v) / 100); } }, [['lebar', 'Lebar halaman'], ['halaman', 'Satu halaman'], ...[50, 75, 100, 125, 150, 200, 300].map((z) => [z + '%', z + '%'])].map(([v, l]) => h('option', { value: v }, l)));
    const find = h('input', { type: 'text', id: 'tb-find', placeholder: 'Cari teks…', style: { width: '150px' }, onkeydown: (e) => { if (e.key === 'Enter') V.findText(e.target.value, e.shiftKey ? -1 : 1); } });
    bar.append(b('◀', 'Halaman sebelumnya', () => V.goto(Math.max(0, V.cur - 1))), h('input', { id: 'tb-page', class: 'tb-page', type: 'number', min: 1, max: d.n, value: V.cur + 1, onchange: (e) => V.goto(Math.min(d.n, Math.max(1, +e.target.value || 1)) - 1) }), h('span', { id: 'tb-pages' }, '/ ' + d.n), b('▶', 'Halaman berikutnya', () => V.goto(Math.min(d.n - 1, V.cur + 1))), h('span', { class: 'sep' }),
      b('−', 'Perkecil', () => V.setZoom(V.zoom / 1.15)), zs, b('+', 'Perbesar', () => V.setZoom(V.zoom * 1.15)), h('span', { class: 'sep' }), find, b('⌕', 'Cari berikutnya', () => V.findText($('#tb-find').value, 1)), h('span', { class: 'sep' }),
      b('⇆ Cerminkan', 'Cerminkan halaman', () => Tools.run('mirror')), b('✂ Crop Pages', 'Crop Pages (Pangkas halaman)', () => CropPages.open()), b('⚙ Imposisi', 'Panel imposisi', () => Tools.panel()), b('🗜 Kompres', 'Kompres PDF', () => Files.compressDialog([], true)), b('⎙ Cetak', 'Cetak (Ctrl+P)', () => Print.open()));
    V.updateNav();
  }
  const sh = $('#side-head'); if (sh) { clear(sh); if (doc) sh.append(...[['↺', 'Putar kiri', () => pageRot(270)], ['↻', 'Putar kanan', () => pageRot(90)], ['⧉', 'Gandakan', () => Docs.apply('Gandakan', (x) => KT.pageTool(x, { action: 'duplicate', pages: rangeOf(V.selPages()), count: 1 }))], ['🗑', 'Hapus', () => Docs.apply('Hapus halaman', (x) => KT.pageTool(x, { action: 'delete', pages: rangeOf(V.selPages()) }))]].map(([l, t, fn]) => h('button', { class: 'ghost', title: t, onclick: guard(fn) }, l))); }
};
const pageRot = (deg) => Docs.apply('Putar halaman', (x) => KT.pageTool(x, { action: 'rotate', pages: rangeOf(V.selPages()), deg }));

// ---------- menus & command palette ----------
Shell.buildMenus = () => {
  const nav = $('#menus');
  MENUS.forEach(([name, items]) => {
    const m = h('div', { class: 'menu' }), btn = h('button', {}, name), drop = h('div', { class: 'drop', hidden: true });
    items.forEach((it) => { if (it === '-') return drop.append(h('hr')); const [l, k, fn] = it; Shell.cmds.push({ l: `${name}: ${l.replace('…', '')}`, fn }); drop.append(h('button', { onclick: () => { close(); guard(fn)(); } }, h('span', {}, l), h('small', {}, k))); });
    const close = () => { drop.hidden = true; m.classList.remove('open'); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); const was = !drop.hidden; document.querySelectorAll('.drop').forEach((x) => { x.hidden = true; x.parentNode.classList.remove('open'); }); if (!was) { drop.hidden = false; m.classList.add('open'); } });
    btn.addEventListener('mouseenter', () => { if (document.querySelector('.menu.open') && !m.classList.contains('open')) btn.click(); });
    m.append(btn, drop); nav.append(m);
  });
  nav.append(h('div', { class: 'menu' }, h('button', { title: 'Pengaturan (Ctrl+,)', onclick: () => { document.querySelectorAll('.drop').forEach((x) => { x.hidden = true; x.parentNode.classList.remove('open'); }); guard(() => Settings.open())(); } }, 'Pengaturan')));
  document.addEventListener('click', () => document.querySelectorAll('.drop').forEach((x) => { x.hidden = true; x.parentNode.classList.remove('open'); }));
};
Shell.palette = () => {
  const inp = h('input', { type: 'text', placeholder: 'Ketik perintah, mis. booklet, kompres, tanda tangan…', style: { width: '100%' } }), list = h('div', { style: { maxHeight: '320px', overflow: 'auto' } });
  const extra = [{ l: 'Alat: Kalkulator cetak', fn: () => Shell.show('calc') }, { l: 'Alat: Beranda', fn: () => Shell.show('home') }, { l: 'Alat: Tanda tangan', fn: () => Shell.edit('sig') }, ...Theme.LIST.map((t) => ({ l: 'Tampilan: Tema ' + t.name, fn: () => Theme.set(t.id) }))];
  const all = [...Shell.cmds, ...extra]; let idx = 0, cur = [];
  const draw = () => { clear(list); const q = inp.value.toLowerCase().trim(); cur = all.filter((c) => !q || q.split(/\s+/).every((w) => c.l.toLowerCase().includes(w))).slice(0, 30); cur.forEach((c, i) => list.append(h('button', { class: 'ghost' + (i === idx ? ' on' : ''), style: { display: 'block', width: '100%', textAlign: 'left' }, onclick: () => run(c) }, c.l))); };
  const run = (c) => { m.close(); guard(c.fn)(); };
  inp.addEventListener('input', () => { idx = 0; draw(); });
  inp.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { idx = Math.min(cur.length - 1, idx + 1); draw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); draw(); e.preventDefault(); } else if (e.key === 'Enter' && cur[idx]) run(cur[idx]); });
  const m = modal('Perintah cepat', [inp, list], [{ label: 'Tutup', run: (c) => c() }]); draw();
};
Shell.help = () => modal('Pintasan papan ketik', [h('table', { class: 't' }, h('tbody', {}, [['Ctrl+K', 'Cari perintah'], ['Ctrl+O / S / W', 'Buka / Simpan / Tutup'], ['Ctrl+Z / Y', 'Urungkan / Ulangi'], ['Ctrl+R', 'Ulangi aksi imposisi terakhir'], ['Ctrl+F', 'Cari teks'], ['Ctrl + roda mouse', 'Zoom'], ['Delete', 'Hapus objek terpilih'], ['Panah (+Shift)', 'Geser objek terpilih'], ['F4', 'Panel halaman']].map(([a, b]) => h('tr', {}, h('td', {}, h('kbd', {}, a)), h('td', {}, b)))))], [{ label: 'Tutup', primary: true, run: (c) => c() }]);
Shell.about = async () => {
  let ver = ''; try { ver = await kt.version(); } catch (e) { /* abaikan */ }
  const sec = (title, ...kids) => h('div', {}, h('b', {}, title), ...kids), li = (a) => h('ul', { style: { margin: '4px 0 0', paddingLeft: '20px' } }, a.map((x) => h('li', {}, x)));
  modal('Tentang Jago PDF', [
    h('div', { style: { background: '#ffffff', borderRadius: '12px', padding: '18px', display: 'flex', justifyContent: 'center' } }, h('img', { src: 'assets/jago-pdf-stack-fit.svg', alt: 'Jago PDF', style: { height: '170px', width: 'auto' } })),
    h('div', { style: { textAlign: 'center' } }, h('b', {}, 'Jago PDF'), ver ? ` versi ${ver}` : '', h('div', {}, h('small', {}, 'Untuk Windows dan Linux'))),
    h('div', {}, 'Jago PDF adalah pembaca dan editor PDF untuk percetakan dan perkantoran. Anda bisa membuka dan mengedit PDF langsung tanpa mengubahnya ke Word, menyisipkan tanda tangan, menyusun halaman untuk dicetak (imposisi), menggabungkan, mengubah, dan mengompres berkas, mencetak langsung, serta menghitung biaya cetak secara otomatis.'),
    sec('Fitur utama', li(['Baca dan edit langsung: teks, kotak, sorot, garis, gambar, tutup putih, dan ganti teks asli.', 'Tanda tangan: digambar, diketik, atau dari gambar, bisa disimpan untuk dipakai lagi.',
      'Imposisi: booklet, N-up dan Step & Repeat (wizard 3 langkah dengan tata letak otomatis, garis potong, dan bingkai), gabung dua halaman, imposisi manual, acak halaman, pangkas dan geser, bleed, ubin, dan ukuran halaman.',
      'Gabung berkas dan ubah JPG/PNG ke PDF tanpa kompres ulang gambar, serta kompres PDF.', 'Cetak langsung dengan pratinjau, pilihan printer, kertas, skala, warna (asli, hitam putih, simulasi CMYK), dan bolak-balik.',
      'Kalkulator cetak: memisahkan halaman hitam-putih dan tiga tingkat warna lalu menghitung harga, nota, dan CSV.', 'Beranda dengan pratinjau isi PDF sebelum dibuka, dan menu klik kanan di pengelola berkas.', 'Cadangan otomatis dan pemulihan dokumen bila aplikasi tertutup tak terduga.'])),
    sec('Privasi', h('div', {}, 'Semua proses berjalan di komputer Anda. Tidak ada berkas atau data yang dikirim ke internet.')),
    sec('Pintasan penting', li(['Ctrl+K: cari perintah · Ctrl+O: buka · Ctrl+S: simpan · Ctrl+P: cetak', 'Ctrl+Z / Ctrl+Y: urungkan / ulangi · Ctrl+R: ulangi aksi imposisi terakhir · F4: panel halaman'])),
    sec('Catatan', li(['Tanda tangan adalah tanda tangan visual (gambar), bukan tanda tangan digital bersertifikat.', '"Edit teks" bekerja dengan menutup teks lama lalu menulis teks baru; teks asli tetap ada di dalam berkas.', 'Pada cetak, simulasi CMYK hanya mengubah tampilan; pemisahan CMYK sebenarnya dilakukan driver atau RIP printer.'])),
    sec('Teknologi dan lisensi', li(['pdf-lib (lisensi MIT) untuk menyusun dan mengubah PDF.', 'PDF.js (Apache-2.0) untuk menampilkan PDF.', 'Electron dan Chromium (MIT dan lisensi terbuka lainnya) sebagai dasar aplikasi.'])),
    h('div', { style: { textAlign: 'center' } }, h('small', {}, 'Built with Clone Twist skill — dibuat oleh Ervan Alfian'))],
    [{ label: 'Tutup', primary: true, run: (c) => c() }]);
};

// ---------- launch requests & drag/drop ----------
Shell.handle = async (req) => {
  const files = req.files || []; if (!files.length && req.cmd !== 'open') return;
  const pdfs = files.filter((p) => /\.pdf$/i.test(p)), imgs = files.filter((p) => !/\.pdf$/i.test(p));
  if (req.cmd === 'merge') return Files.mergeDialog(files, 'merge');
  if (req.cmd === 'convert') return Files.mergeDialog(imgs.length ? imgs : files, 'convert');
  if (req.cmd === 'compress') return Files.compressDialog(pdfs);
  for (const p of pdfs) { try { await Docs.openPath(p); const r = store.get('recent', []).filter((x) => x !== p); r.unshift(p); store.set('recent', r.slice(0, 12)); } catch (e) { toast(e.message, true); } }
  if (pdfs.length) Shell.show('doc');
  if (imgs.length) Files.mergeDialog(imgs, 'convert');
};
document.addEventListener('keydown', (e) => {
  if (typeof Settings !== 'undefined' && Settings.handleKey(e)) return;
  const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
  if (c && (k === '=' || k === '+')) { e.preventDefault(); V.setZoom(V.zoom * 1.15); } else if (c && k === '-') { e.preventDefault(); V.setZoom(V.zoom / 1.15); } else if (c && k === '0') { e.preventDefault(); V.setZoom(1); }
  else if (e.key === 'F4') { const s = $('#side'); s.dataset.off = s.dataset.off === '1' ? '0' : '1'; Shell.updateChrome(); }
  else if (!typing && Shell.view === 'doc' && !Editor.sel) { if (e.key === 'PageDown') V.goto(Math.min(Docs.cur.n - 1, V.cur + 1)); else if (e.key === 'PageUp') V.goto(Math.max(0, V.cur - 1)); }
});
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => { e.preventDefault(); const ps = [...e.dataTransfer.files].map((f) => kt.pathFor(f)).filter(Boolean); if (ps.length) guard(() => Shell.handle({ cmd: 'open', files: ps }))(); });
window.addEventListener('error', (e) => console.error(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => { console.error(e.reason); toast(String((e.reason && e.reason.message) || e.reason), true); });

document.addEventListener('DOMContentLoaded', async () => {
  const sp = (p, t) => kt.splashProgress && kt.splashProgress(p, t).catch(() => { });
  sp(35, 'Memuat tema dan pengaturan…');
  Theme.init(); Settings.apply();
  sp(55, 'Menyiapkan menu dan Beranda…');
  Shell.buildMenus(); $('#btn-palette').addEventListener('click', Shell.palette);
  Shell.show('home'); Home.init();
  sp(78, 'Menyiapkan cadangan otomatis…');
  kt.onLaunch((r) => guard(() => Shell.handle(r))());
  CloseGuard.init(); Autosave.start();
  for (const r of await kt.ready()) await guard(() => Shell.handle(r))();
  sp(92, 'Memeriksa pemulihan dokumen…');
  await guard(() => Autosave.checkRecovery())();
  sp(100, 'Siap!');
  if (typeof Updater !== 'undefined') Updater.autoCheck();
});
