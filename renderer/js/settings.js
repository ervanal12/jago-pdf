// Jago PDF - dialog Pengaturan (satuan ukuran halaman, tema tampilan, pintasan keyboard kustom, dan preferensi umum).
const Settings = {
  UNITS: [
    ['mm', 'Milimeter (mm)', (pt) => (pt * 25.4) / 72, 0],
    ['cm', 'Sentimeter (cm)', (pt) => (pt * 2.54) / 72, 1],
    ['in', 'Inci (in)', (pt) => pt / 72, 2],
    ['pt', 'Poin (pt)', (pt) => pt, 0],
    ['px', 'Piksel (px, 96 DPI)', (pt) => (pt * 96) / 72, 0],
  ],
  ZOOMS: [['width', 'Lebar halaman'], ['page', 'Satu halaman penuh'], ['100', '100%'], ['125', '125%'], ['150', '150%']],
  ACTIONS: [
    { id: 'open', label: 'Buka dokumen…', def: 'Ctrl+O', run: () => Shell.openDialog() },
    { id: 'save', label: 'Simpan dokumen', def: 'Ctrl+S', run: () => Docs.save() },
    { id: 'saveAs', label: 'Simpan sebagai…', def: 'Ctrl+Shift+S', run: () => Docs.save(Docs.cur, true) },
    { id: 'print', label: 'Cetak…', def: 'Ctrl+P', run: () => Print.open() },
    { id: 'close', label: 'Tutup dokumen', def: 'Ctrl+W', run: () => Docs.cur && Docs.close(Docs.cur) },
    { id: 'undo', label: 'Urungkan', def: 'Ctrl+Z', run: () => Docs.undo(), noTyping: true },
    { id: 'redo', label: 'Ulangi', def: 'Ctrl+Y', run: () => Docs.redo(), noTyping: true },
    { id: 'find', label: 'Cari teks…', def: 'Ctrl+F', run: () => Shell.view === 'doc' && $('#tb-find') && $('#tb-find').focus() },
    { id: 'palette', label: 'Perintah cepat', def: 'Ctrl+K', run: () => Shell.palette() },
    { id: 'replay', label: 'Ulangi aksi imposisi terakhir', def: 'Ctrl+R', run: () => Tools.replay() },
    { id: 'settings', label: 'Pengaturan…', def: 'Ctrl+,', run: () => Settings.open() },
    { id: 'mirror', label: 'Cerminkan halaman…', def: '', run: () => Tools.run('mirror') },
    { id: 'cropPages', label: 'Crop Pages (Pangkas halaman)…', def: '', run: () => CropPages.open() },
    { id: 'booklet', label: 'Buat booklet…', def: '', run: () => Tools.run('booklet') },
    { id: 'nup', label: 'N-up halaman…', def: '', run: () => Tools.run('nup') },
    { id: 'step', label: 'Step and repeat…', def: '', run: () => Tools.run('step') },
    { id: 'panel', label: 'Panel imposisi…', def: '', run: () => Tools.panel() },
    { id: 'compress', label: 'Kompres PDF…', def: '', run: () => (Docs.cur ? Files.compressDialog([], true) : Files.compressDialog([])) },
    { id: 'calc', label: 'Kalkulator cetak', def: '', run: () => Shell.show('calc') },
    { id: 'hand', label: 'Alat: Tangan', def: '', run: () => Shell.edit('hand'), noTyping: true },
    { id: 'text', label: 'Alat: Teks', def: '', run: () => Shell.edit('text'), noTyping: true },
    { id: 'sig', label: 'Alat: Tanda tangan', def: '', run: () => Shell.edit('sig'), noTyping: true },
  ],
  DEF() {
    const sc = {}; Settings.ACTIONS.forEach((a) => { if (a.def) sc[a.id] = a.def; });
    return { unit: 'mm', defaultZoom: 'width', showThumbs: true, autoUpdate: true, shortcuts: sc, customCmds: [] };
  },
  get() {
    const def = Settings.DEF(), s = store.get('settings', {});
    return { ...def, ...s, shortcuts: { ...def.shortcuts, ...(s.shortcuts || {}) }, customCmds: Array.isArray(s.customCmds) ? s.customCmds : [] };
  },
  save(next) {
    store.set('settings', next);
    Settings.apply();
  },
  apply() {
    const s = Settings.get();
    if (typeof V !== 'undefined' && V.updateNav) V.updateNav();
    const side = $('#side');
    if (side && side.dataset.userToggled !== '1') side.dataset.off = s.showThumbs ? '' : '1';
    if (typeof Shell !== 'undefined' && Shell.updateChrome) Shell.updateChrome();
  },
  formatDims(wPt, hPt) {
    const s = Settings.get(), u = Settings.UNITS.find((x) => x[0] === s.unit) || Settings.UNITS[0];
    const fmt = (v) => (+u[2](v).toFixed(u[3])).toLocaleString('id-ID', { maximumFractionDigits: u[3] });
    return `${fmt(wPt)}×${fmt(hPt)} ${u[0]}`;
  },
  eventCombo(e) {
    const k = e.key; if (!k || ['Control', 'Shift', 'Alt', 'Meta'].includes(k)) return '';
    const parts = [];
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey && !(k.length === 1 && /[^a-zA-Z]/.test(k))) parts.push('Shift');
    let key = k.length === 1 ? k.toUpperCase() : k;
    if (key === ' ') key = 'Space';
    parts.push(key);
    return parts.join('+');
  },
  handleKey(e) {
    if (document.querySelector('.back[data-rec="1"]')) return false;
    const combo = Settings.eventCombo(e); if (!combo) return false;
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    const hasMod = e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key);
    const s = Settings.get();
    for (const a of Settings.ACTIONS) {
      if ((s.shortcuts[a.id] || '').toLowerCase() !== combo.toLowerCase()) continue;
      if (typing && (a.noTyping || !hasMod)) return false;
      e.preventDefault(); guard(a.run)(); return true;
    }
    for (const c of s.customCmds) {
      if ((c.key || '').toLowerCase() !== combo.toLowerCase()) continue;
      if (typing && !hasMod) return false;
      const cmd = (Shell.cmds || []).find((x) => x.l === c.cmd);
      if (cmd) { e.preventDefault(); guard(cmd.fn)(); return true; }
    }
    return false;
  },

  open(tabInit = 'umum') {
    const st = Settings.get();
    let tab = tabInit, recording = null;

    const panes = {};
    const tabBtns = {};
    const setTab = (id) => {
      tab = id;
      Object.entries(tabBtns).forEach(([k, b]) => b.classList.toggle('on', k === id));
      Object.entries(panes).forEach(([k, p]) => { p.style.display = k === id ? 'grid' : 'none'; });
    };

    // ---------- Tab 1: Umum ----------
    const unitSel = h('select', { 'data-k': 'unit', onchange: () => { st.unit = unitSel.value; Settings.save(st); } },
      Settings.UNITS.map(([v, l]) => h('option', { value: v, selected: v === st.unit }, l)));
    const zoomSel = h('select', { 'data-k': 'defaultZoom', onchange: () => { st.defaultZoom = zoomSel.value; Settings.save(st); } },
      Settings.ZOOMS.map(([v, l]) => h('option', { value: v, selected: v === st.defaultZoom }, l)));
    const thumbsChk = h('input', { type: 'checkbox', checked: !!st.showThumbs, onchange: () => { st.showThumbs = thumbsChk.checked; if ($('#side')) $('#side').dataset.userToggled = ''; Settings.save(st); } });
    const updChk = h('input', { type: 'checkbox', 'data-k': 'autoUpdate', checked: st.autoUpdate !== false, onchange: () => { st.autoUpdate = updChk.checked; Settings.save(st); } });
    panes.umum = h('div', { style: { display: 'grid', gap: '10px', alignContent: 'start' } },
      h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
        h('b', {}, 'Tampilan & satuan'),
        h('div', { class: 'fld' }, h('label', {}, 'Satuan ukuran halaman'), h('div', { class: 'in' }, unitSel, h('small', {}, 'Ditampilkan di bilah status bawah (mis. 80×49 mm)'))),
        h('div', { class: 'fld' }, h('label', {}, 'Zoom bawaan saat buka PDF'), h('div', { class: 'in' }, zoomSel)),
        h('div', { class: 'fld' }, h('label', {}, 'Panel halaman kiri'), h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, thumbsChk, 'Tampilkan otomatis saat membuka PDF')),
        h('div', { class: 'fld' }, h('label', {}, 'Pembaruan aplikasi'), h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, updChk, 'Periksa pembaruan otomatis saat online'))),
      h('div', { class: 'hint' }, 'Semua perubahan pengaturan langsung tersimpan otomatis di komputer ini.'));

    // ---------- Tab 2: Tema ----------
    let activeTheme = Theme.current();
    const tCards = [];
    const syncTheme = () => tCards.forEach((c) => c.classList.toggle('on', c.dataset.id === activeTheme));
    const tGrid = h('div', { class: 'theme-grid' }, Theme.LIST.map((t) => {
      const sw = h('div', { class: 'theme-swatches' }, t.colors.map((hex) => h('span', { class: 'theme-dot', style: { background: hex } })));
      const card = h('button', { type: 'button', class: 'theme-card' + (t.id === activeTheme ? ' on' : ''), 'data-id': t.id, onclick: () => { activeTheme = Theme.set(t.id); syncTheme(); } }, sw, h('b', {}, t.name), h('small', {}, t.desc));
      tCards.push(card); return card;
    }));
    panes.tema = h('div', { style: { display: 'none', gap: '10px', alignContent: 'start' } },
      h('div', { class: 'hint' }, 'Pilih tema tampilan yang paling nyaman. Tampilan langsung berubah saat diklik.'), tGrid);

    // ---------- Tab 3: Pintasan Keyboard ----------
    const scList = h('div', { style: { maxHeight: '300px', overflow: 'auto', border: '1px solid var(--line)', borderRadius: '6px' } });
    const recNote = h('div', { class: 'hint', style: { display: 'none' } });
    const stopRec = () => { recording = null; m.back.removeAttribute('data-rec'); recNote.style.display = 'none'; drawShortcuts(); };
    const startRec = (target) => {
      recording = target; m.back.setAttribute('data-rec', '1');
      recNote.textContent = `Tekan kombinasi tombol keyboard untuk "${target.label}" (mis. Ctrl+Shift+M), atau tekan Esc untuk batal…`;
      recNote.style.display = '';
      drawShortcuts();
    };
    const onRecKey = (e) => {
      if (!recording) return;
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Escape') return stopRec();
      const combo = Settings.eventCombo(e); if (!combo) return;
      // bersihkan konflik jika kombinasi sama dipakai perintah lain
      for (const k of Object.keys(st.shortcuts)) if ((st.shortcuts[k] || '').toLowerCase() === combo.toLowerCase()) st.shortcuts[k] = '';
      st.customCmds.forEach((c) => { if ((c.key || '').toLowerCase() === combo.toLowerCase()) c.key = ''; });
      if (recording.kind === 'act') st.shortcuts[recording.id] = combo;
      else recording.item.key = combo;
      Settings.save(st);
      toast(`Pintasan "${recording.label}" diatur ke ${combo}`);
      stopRec();
    };
    const drawShortcuts = () => {
      clear(scList);
      const tbl = h('table', { class: 't' }, h('thead', {}, h('tr', {}, h('th', {}, 'Perintah'), h('th', {}, 'Pintasan'), h('th', { style: { width: '150px' } }, 'Aksi'))));
      const tb = h('tbody');
      Settings.ACTIONS.forEach((a) => {
        const cur = st.shortcuts[a.id] || '';
        const isRec = recording && recording.kind === 'act' && recording.id === a.id;
        tb.append(h('tr', {},
          h('td', {}, a.label),
          h('td', {}, cur ? h('kbd', {}, cur) : h('small', { style: { color: 'var(--mute)' } }, '(kosong)')),
          h('td', {}, h('div', { class: 'in' },
            h('button', { class: isRec ? 'primary' : '', 'data-rec-id': a.id, onclick: () => startRec({ kind: 'act', id: a.id, label: a.label }) }, isRec ? 'Tekan tombol…' : 'Ubah'),
            cur ? h('button', { class: 'ghost', title: 'Hapus pintasan', onclick: () => { st.shortcuts[a.id] = ''; Settings.save(st); drawShortcuts(); } }, '✕') : null))));
      });
      st.customCmds.forEach((c, idx) => {
        const isRec = recording && recording.kind === 'custom' && recording.item === c;
        tb.append(h('tr', {},
          h('td', {}, c.cmd),
          h('td', {}, c.key ? h('kbd', {}, c.key) : h('small', { style: { color: 'var(--mute)' } }, '(kosong)')),
          h('td', {}, h('div', { class: 'in' },
            h('button', { class: isRec ? 'primary' : '', onclick: () => startRec({ kind: 'custom', item: c, label: c.cmd }) }, isRec ? 'Tekan tombol…' : 'Ubah'),
            h('button', { class: 'ghost', title: 'Hapus baris', onclick: () => { st.customCmds.splice(idx, 1); Settings.save(st); drawShortcuts(); } }, '✕')))));
      });
      tbl.append(tb); scList.append(tbl);
    };
    const addSel = h('select', { style: { flex: 1, minWidth: '220px' } },
      (Shell.cmds || []).map((c) => h('option', { value: c.l }, c.l)));
    const addBtn = h('button', { onclick: () => {
      const cmd = addSel.value; if (!cmd) return;
      let item = st.customCmds.find((x) => x.cmd === cmd);
      if (!item) { item = { cmd, key: '' }; st.customCmds.push(item); Settings.save(st); }
      startRec({ kind: 'custom', item, label: cmd });
    } }, '+ Tambah pintasan');
    const resetBtn = h('button', { onclick: () => {
      const d = Settings.DEF(); st.shortcuts = d.shortcuts; st.customCmds = []; Settings.save(st); drawShortcuts(); toast('Pintasan keyboard dikembalikan ke bawaan');
    } }, 'Kembalikan bawaan');

    panes.pintasan = h('div', { style: { display: 'none', gap: '8px', alignContent: 'start' } },
      h('div', { class: 'hint' }, 'Klik "Ubah" lalu tekan kombinasi keyboard yang diinginkan, atau tambahkan pintasan baru untuk perintah lain.'),
      recNote, scList,
      h('div', { class: 'in', style: { justifyContent: 'space-between' } },
        h('div', { class: 'in', style: { flex: 1 } }, addSel, addBtn), resetBtn));

    const tabs = h('div', { class: 'in' },
      [['umum', 'Umum & Satuan'], ['tema', 'Tema tampilan'], ['pintasan', 'Pintasan keyboard']].map(([k, l]) =>
        (tabBtns[k] = h('button', { 'data-tab': k, onclick: () => setTab(k) }, l))));

    const m = modal('Pengaturan', [tabs, panes.umum, panes.tema, panes.pintasan], [
      { label: 'Tutup', primary: true, run: (c) => { document.removeEventListener('keydown', onRecKey, true); c(); } },
    ], { wide: true });
    document.addEventListener('keydown', onRecKey, true);
    const origClose = m.close;
    m.close = () => { document.removeEventListener('keydown', onRecKey, true); origClose(); };
    drawShortcuts(); setTab(tabInit);
    return m;
  },
};
