// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Home ("Beranda"): folder browser with first-page previews so users see file contents before opening.
const Home = {
  dir: null, entries: [], sel: new Set(), last: null, places: null, cache: new Map(), q: [], active: 0, io: null,
  async init() { Home.places = await kt.places(); Home.go(store.get('lastDir', Home.places.Dokumen || Home.places.Beranda)); },
  async go(dir) {
    try { Home.entries = (await kt.list(dir)).sort((a, b) => b.dir - a.dir || a.name.localeCompare(b.name, undefined, { numeric: true })); }
    catch (e) { toast('Folder tidak bisa dibuka: ' + e.message, true); return; }
    Home.dir = dir; store.set('lastDir', dir); Home.sel = new Set(); Home.last = null; Home.draw();
  },
  parent: (d) => d.replace(/[\\/][^\\/]+[\\/]?$/, '') || d,
  async thumb(e, box) {
    const key = e.path + '|' + e.mtime;
    if (Home.cache.has(key)) return Home.show(box, Home.cache.get(key));
    if (e.size > 80e6) return;
    Home.q.push(async () => {
      let url = null;
      try {
        const b = await kt.read(e.path);
        if (e.ext === '.pdf') { const pdf = await Docs.load(b), pg = await pdf.getPage(1), v0 = pg.getViewport({ scale: 1 }), s = 300 / Math.max(v0.width, v0.height), c = document.createElement('canvas'), vp = pg.getViewport({ scale: s }); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp, background: '#fff' }).promise; url = c.toDataURL('image/jpeg', 0.8); e.pages = pdf.numPages; pdf.destroy(); }
        else { const bm = await createImageBitmap(new Blob([b]), { resizeWidth: 300 }); const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0); url = c.toDataURL('image/jpeg', 0.8); }
      } catch (err) { url = null; }
      if (url) { Home.cache.set(key, url); Home.show(box, url); }
    });
    Home.pump();
  },
  async pump() { if (Home.active >= 2) return; const t = Home.q.shift(); if (!t) return; Home.active++; try { await t(); } finally { Home.active--; Home.pump(); } },
  show(box, url) { if (box.isConnected) { clear(box); box.append(h('img', { src: url, alt: '' })); } },
  pick(e, ev) {
    if (ev.ctrlKey || ev.metaKey) Home.sel.has(e.path) ? Home.sel.delete(e.path) : Home.sel.add(e.path);
    else if (ev.shiftKey && Home.last) { const f = Home.entries.filter((x) => !x.dir), a = f.findIndex((x) => x.path === Home.last.path), b = f.findIndex((x) => x.path === e.path); f.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((x) => Home.sel.add(x.path)); }
    else Home.sel = new Set([e.path]);
    Home.last = e; Home.mark(); Home.preview(e);
  },
  mark() { document.querySelectorAll('.card[data-p]').forEach((c) => c.classList.toggle('sel', Home.sel.has(c.dataset.p))); },
  async preview(e) {
    const p = clear($('#hv-prev')); if (e.dir) return;
    p.append(h('b', {}, e.name), h('div', { class: 'hint', style: { margin: '6px 0' } }, `${fmtSize(e.size)} · ${new Date(e.mtime).toLocaleDateString('id-ID')}`));
    const box = h('div', {}, '…'); p.append(box);
    try {
      const b = await kt.read(e.path);
      if (e.ext === '.pdf') { const pdf = await Docs.load(b), pg = await pdf.getPage(1), v0 = pg.getViewport({ scale: 1 }), s = 270 / v0.width, c = h('canvas'); const vp = pg.getViewport({ scale: s * 1.5 }); c.width = vp.width; c.height = vp.height; c.style.width = '100%'; await pg.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp, background: '#fff' }).promise; clear(box).append(c); p.append(h('div', { class: 'hint', style: { marginTop: '6px' } }, `${pdf.numPages} halaman · ${(v0.width * 25.4 / 72).toFixed(0)}×${(v0.height * 25.4 / 72).toFixed(0)} mm`)); pdf.destroy(); }
      else { const bm = await createImageBitmap(new Blob([b])); clear(box).append(h('img', { src: Home.cache.get(e.path + '|' + e.mtime) || URL.createObjectURL(new Blob([b])), alt: '' })); p.append(h('div', { class: 'hint', style: { marginTop: '6px' } }, `${bm.width}×${bm.height} piksel`)); }
    } catch (err) { box.textContent = 'Pratinjau tidak tersedia'; }
  },
  paths: () => [...Home.sel],
  open(e) { if (e.dir) return Home.go(e.path); if (e.ext === '.pdf') return Docs.openPath(e.path).then(() => Shell.show('doc')).catch((x) => toast(x.message, true)); Files.mergeDialog([e.path], 'convert'); },
  menu(e, ev) {
    ev.preventDefault(); if (!Home.sel.has(e.path)) Home.pick(e, {}); const ps = Home.paths(), pdfs = ps.filter((p) => /\.pdf$/i.test(p)), imgs = ps.filter((p) => !/\.pdf$/i.test(p));
    document.querySelectorAll('.ctx').forEach((c) => c.remove());
    const item = (l, fn, off) => h('button', { disabled: !!off, onclick: () => { m.remove(); fn(); } }, l);
    const m = h('div', { class: 'ctx', style: { left: Math.min(ev.clientX, innerWidth - 250) + 'px', top: Math.min(ev.clientY, innerHeight - 220) + 'px' } },
      item('Buka', () => Home.open(e)), item(`Gabungkan ${ps.length} berkas jadi satu PDF…`, () => Files.mergeDialog(ps, 'merge'), ps.length < 1 || ps.some((p) => false)),
      item('Ubah gambar ke PDF…', () => Files.mergeDialog(imgs, 'convert'), !imgs.length), item('Kompres PDF…', () => Files.compressDialog(pdfs), !pdfs.length), item('Analisis warna (kalkulator cetak)', async () => { Shell.show('calc'); await Calc.addPaths(pdfs); }, !pdfs.length), item('Tampilkan di folder', () => kt.reveal(e.path)));
    document.body.append(m); setTimeout(() => document.addEventListener('click', () => m.remove(), { once: true }), 0);
  },
  draw() {
    const root = clear($('#v-home')), P = Home.places || {};
    const nav = h('div', { class: 'nav' }, h('b', {}, 'Lokasi'), Object.entries(P).filter(([, v]) => v).map(([k, v]) => h('button', { class: Home.dir === v ? 'on' : '', onclick: () => Home.go(v) }, k)), h('button', { onclick: async () => { const [d] = await kt.openDialog({ dir: true }); if (d) Home.go(d); } }, 'Pilih folder…'), h('hr'), h('b', {}, 'Terakhir dibuka'),
      store.get('recent', []).slice(0, 10).map((p) => h('button', { title: p, onclick: () => Docs.openPath(p).then(() => Shell.show('doc')).catch(() => toast('Berkas tidak ditemukan', true)) }, baseName(p))));
    const grid = h('div', { class: 'grid' });
    Home.io && Home.io.disconnect(); Home.q = [];
    Home.io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { Home.io.unobserve(x.target); Home.thumb(x.target._e, x.target); } }), { root: $('#v-home'), rootMargin: '300px' });
    Home.entries.forEach((e) => {
      const im = h('div', { class: 'im' }, e.dir ? '📁' : e.ext === '.pdf' ? 'PDF' : 'IMG'); im._e = e;
      const c = h('div', { class: 'card', 'data-p': e.path, title: e.name, onclick: (ev) => (e.dir ? Home.go(e.path) : Home.pick(e, ev)), ondblclick: () => !e.dir && Home.open(e), oncontextmenu: (ev) => !e.dir && Home.menu(e, ev) }, im, h('div', { class: 'nm' }, e.name), !e.dir && h('small', {}, fmtSize(e.size)));
      grid.append(c); if (!e.dir) Home.io.observe(im);
    });
    const bar = h('div', { class: 'in', style: { marginBottom: '8px' } }, h('button', { onclick: () => Home.go(Home.parent(Home.dir)) }, '↑ Naik'), h('code', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' } }, Home.dir || ''),
      h('button', { onclick: () => Files.mergeDialog(Home.paths(), 'merge'), disabled: false }, 'Gabungkan terpilih…'), h('button', { onclick: () => Files.mergeDialog(Home.paths().filter((p) => !/\.pdf$/i.test(p)), 'convert') }, 'Gambar → PDF…'), h('button', { onclick: () => Files.compressDialog(Home.paths().filter((p) => /\.pdf$/i.test(p))) }, 'Kompres…'));
    root.append(h('div', { class: 'home' }, nav, h('div', {}, bar, Home.entries.length ? grid : h('div', { class: 'empty' }, 'Folder ini tidak berisi PDF atau gambar.'), h('div', { class: 'hint', style: { marginTop: '10px' } }, 'Klik untuk pratinjau isi berkas, klik ganda untuk membuka. Ctrl/Shift+klik untuk memilih banyak berkas, klik kanan untuk menu cepat.')), h('div', { class: 'prev', id: 'hv-prev' }, h('div', { class: 'empty', style: { margin: '20px 0' } }, 'Pilih berkas untuk melihat isinya di sini.'))));
  },
};
