// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Dialog Ubin Halaman (Tile pages) meniru Quite Imposing / Adobe Acrobat.
const TileUI = {
  _state: null,

  open() {
    if (!Docs.cur) return toast('Buka dokumen PDF dulu.', true);
    const docPages = Docs.cur.n;
    const curPage = typeof V !== 'undefined' ? (V.cur || 0) : 0;

    const S = TileUI._state || {
      newDoc: false,
      cols: 2,
      rows: 1,
      overlap: 0,
      overlapAsBleed: false,
      onlyWide: false,
      scope: 'all',
      from: 1,
      to: docPages,
    };
    S.to = Math.min(docPages, Math.max(1, S.to || docPages));
    S.from = Math.min(S.to, Math.max(1, S.from || 1));
    TileUI._state = S;

    const chkNew = h('input', { type: 'checkbox', 'data-k': 'tl-newdoc', checked: !!S.newDoc, onchange: () => { S.newDoc = chkNew.checked; } });
    const inpCols = h('input', { type: 'number', 'data-k': 'tl-cols', min: 1, max: 32, value: S.cols, style: { width: '74px' }, oninput: () => { S.cols = Math.max(1, Math.min(32, parseInt(inpCols.value, 10) || 1)); } });
    const inpRows = h('input', { type: 'number', 'data-k': 'tl-rows', min: 1, max: 32, value: S.rows, style: { width: '74px' }, oninput: () => { S.rows = Math.max(1, Math.min(32, parseInt(inpRows.value, 10) || 1)); } });
    const inpOv = h('input', { type: 'number', 'data-k': 'tl-ov', min: 0, step: 0.5, value: S.overlap, style: { width: '74px' }, oninput: () => { S.overlap = Math.max(0, +inpOv.value || 0); syncUI(); } });

    const chkBleed = h('input', { type: 'checkbox', 'data-k': 'tl-bleed', checked: !!S.overlapAsBleed, onchange: () => { S.overlapAsBleed = chkBleed.checked; } });
    const bleedLbl = h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } }, chkBleed, 'Jadikan tumpang tindih sebagai bleed');
    const chkWide = h('input', { type: 'checkbox', 'data-k': 'tl-wide', checked: !!S.onlyWide, onchange: () => { S.onlyWide = chkWide.checked; } });

    const inpFrom = h('input', { type: 'number', 'data-k': 'tl-from', min: 1, max: docPages, value: S.from, style: { width: '68px' }, oninput: () => { S.from = Math.max(1, Math.min(docPages, parseInt(inpFrom.value, 10) || 1)); } });
    const inpTo = h('input', { type: 'number', 'data-k': 'tl-to', min: 1, max: docPages, value: S.to, style: { width: '68px' }, oninput: () => { S.to = Math.max(1, Math.min(docPages, parseInt(inpTo.value, 10) || docPages)); } });
    const mkScope = (v, ...kids) => h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer', flexWrap: 'wrap' } },
      h('input', { type: 'radio', name: 'tl-scope', value: v, checked: S.scope === v, onchange: () => { S.scope = v; syncUI(); } }), ...kids);

    const errBox = h('div', { 'data-k': 'tl-err', style: { display: 'none', color: '#dc2626', fontSize: '12.5px' } });

    const syncUI = () => {
      const hasOv = S.overlap > 0;
      chkBleed.disabled = !hasOv;
      bleedLbl.style.opacity = hasOv ? '1' : '0.5';
      inpFrom.disabled = S.scope !== 'range';
      inpTo.disabled = S.scope !== 'range';
      errBox.style.display = 'none';
    };

    const doRun = async (close) => {
      errBox.style.display = 'none';
      const opts = { ...S, currentPage: curPage };
      try {
        if (S.newDoc) {
          await Docs.flush();
          const srcBytes = Docs.cur.bytes, base = Docs.cur.name;
          close();
          status('Memecah halaman (ubin)…'); await nextFrame();
          const outBytes = await KT.tileAdvanced(srcBytes, opts);
          status('Siap');
          await Docs.open(outBytes, 'Ubin_' + base);
          Shell.show('doc');
          toast(`Ubin halaman selesai di dokumen baru (${Docs.cur.n} halaman)`);
        } else {
          close();
          await Docs.apply('Ubin halaman (Tile pages)', (b) => KT.tileAdvanced(b, opts));
          V.goto(0);
          toast(`Ubin halaman selesai (${Docs.cur.n} halaman)`);
        }
      } catch (e) {
        status('Siap');
        errBox.textContent = e.message || String(e);
        errBox.style.display = 'block';
      }
    };

    const row = (lbl, inp, tail) => h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
      h('span', { style: { width: '115px' } }, lbl), inp, h('small', { style: { color: 'var(--mute)' } }, tail));

    const m = modal('Ubin halaman (Tile pages)', [
      h('div', { style: { fontSize: '12.5px', lineHeight: '1.45' } },
        'Memecah setiap halaman dokumen ini menjadi beberapa halaman yang lebih kecil (masing-masing bagian dari halaman asli). Berguna untuk memecah spread buku menjadi halaman tunggal atau memecah poster besar, tanpa mengubah urutan halaman.'),
      h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } }, chkNew, 'Buat dokumen baru (tidak mengubah dokumen ini)'),
      h('div', { style: { display: 'grid', gap: '8px' } },
        row('Kolom:', inpCols, '(mendatar)'),
        row('Baris:', inpRows, '(menurun)'),
        row('Tumpang tindih:', inpOv, 'mm')),
      h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
        h('b', {}, 'Lanjutan'),
        bleedLbl,
        h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } }, chkWide, 'Pecah hanya halaman lebar (lebar > tinggi)')),
      h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
        h('b', {}, 'Halaman yang diproses'),
        mkScope('current', `Halaman saat ini (hal. ${curPage + 1})`),
        mkScope('all', `Seluruh dokumen (${docPages} halaman)`),
        mkScope('range', 'Dari halaman', inpFrom, 'sampai', inpTo, `dari ${docPages}`)),
      errBox,
    ], [
      { label: 'OK', primary: true, run: doRun },
      { label: 'Batal', run: (c) => c() },
    ]);
    m.back.querySelector('.dlg').dataset.dlg = 'tile';
    syncUI();
  },
};
