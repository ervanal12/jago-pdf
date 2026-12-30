// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Dialog Tentukan / Hapus Informasi Bleed (meniru Define/remove bleed information Adobe Acrobat / Quite Imposing).
const BleedUI = {
  _state: null,

  // Ikon halaman bleed abu-kuning-merah seperti di dialog Define/remove bleed information
  makeIcon() {
    return h('div', {
      style: {
        position: 'relative', width: '30px', height: '32px', flex: 'none',
        border: '1.5px solid #111', borderRadius: '2px', overflow: 'hidden', background: '#cbd5e1', userSelect: 'none',
      },
    },
      h('div', { style: { position: 'absolute', inset: '2px', border: '1px solid #334155', background: 'linear-gradient(168deg, #cbd5e1 0 38%, #fde047 38% 58%, #dc2626 58% 100%)' } }));
  },

  open() {
    if (!Docs.cur) return toast('Buka dokumen PDF dulu.', true);
    const docPages = Docs.cur.n;
    const curPage = typeof V !== 'undefined' ? (V.cur || 0) : 0;

    const S = BleedUI._state || {
      mode: 'all',
      bleed: 3,
      foldEdge: 'auto',
      top: 3, bottom: 3, left: 3, right: 3,
      outside: false,
      fill: 'mirror',
      scope: 'all',
      from: 1,
      to: docPages,
      parity: 'all',
    };
    S.to = Math.min(docPages, Math.max(1, S.to || docPages));
    S.from = Math.min(S.to, Math.max(1, S.from || 1));
    BleedUI._state = S;

    const modes = [
      ['all', '1. Setiap tepi halaman memiliki bleed dengan ukuran sama'],
      ['three', '2. Tiga tepi (kecuali tepi lipatan/jilid) memiliki bleed tetap'],
      ['separate', '3. Tentukan bleed untuk keempat tepi secara terpisah'],
      ['crop-media', '4. Tetapkan batas dalam bleed dari CropBox, dan batas luar dari MediaBox'],
      ['remove', '5. Hapus informasi bleed dari rentang halaman terpilih'],
    ];

    const inpBleed = h('input', { type: 'number', 'data-k': 'bl-val', step: 0.5, min: 0, value: S.bleed, style: { width: '78px' }, oninput: () => { S.bleed = Math.max(0, +inpBleed.value || 0); } });
    const foldSel = h('select', { 'data-k': 'bl-fold', onchange: () => { S.foldEdge = foldSel.value; } }, [
      ['auto', 'Otomatis (ganjil kiri, genap kanan)'], ['left', 'Kiri'], ['right', 'Kanan'], ['top', 'Atas'], ['bottom', 'Bawah'],
    ].map(([v, l]) => h('option', { value: v, selected: S.foldEdge === v }, l)));
    const foldWrap = h('label', { 'data-k': 'bl-fold-wrap', style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Tepi lipatan:', foldSel);
    const singleRow = h('div', { 'data-k': 'bl-single', style: { display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap', padding: '4px 0' } },
      h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, 'Bleed sebesar (mm):', inpBleed),
      foldWrap);

    const mkSide = (k, lbl) => {
      const inp = h('input', { type: 'number', 'data-k': 'bl-' + k, step: 0.5, min: 0, value: S[k], style: { width: '72px' }, oninput: () => { S[k] = Math.max(0, +inp.value || 0); } });
      return h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, h('span', { style: { width: '48px' } }, lbl), inp, 'mm');
    };
    const sepRow = h('div', { 'data-k': 'bl-sep', class: 'box', style: { display: 'none', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
      mkSide('top', 'Atas'), mkSide('bottom', 'Bawah'), mkSide('left', 'Kiri'), mkSide('right', 'Kanan'));

    const chkOut = h('input', { type: 'checkbox', 'data-k': 'bl-outside', checked: !!S.outside, onchange: () => { S.outside = chkOut.checked; syncUI(); } });
    const fillSel = h('select', { 'data-k': 'bl-fill', onchange: () => { S.fill = fillSel.value; } }, [
      ['mirror', 'Cerminkan tepi gambar'], ['none', 'Kosong (putih)'],
    ].map(([v, l]) => h('option', { value: v, selected: S.fill === v }, l)));
    const fillRow = h('label', { 'data-k': 'bl-fill-row', style: { display: 'none', gap: '8px', alignItems: 'center', paddingLeft: '24px', fontSize: '12.5px' } },
      'Isi area bleed tambahan:', fillSel);
    const outLabel = h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } },
      chkOut, 'Bleed berada di luar area yang terlihat saat ini (jika tidak dicentang, bleed berada di dalam tepi terlihat)');

    // Kotak Halaman yang diproses
    const inpFrom = h('input', { type: 'number', 'data-k': 'bl-from', min: 1, max: docPages, value: S.from, style: { width: '68px' }, oninput: () => { S.from = Math.max(1, Math.min(docPages, parseInt(inpFrom.value, 10) || 1)); } });
    const inpTo = h('input', { type: 'number', 'data-k': 'bl-to', min: 1, max: docPages, value: S.to, style: { width: '68px' }, oninput: () => { S.to = Math.max(1, Math.min(docPages, parseInt(inpTo.value, 10) || docPages)); } });
    const mkScope = (v, ...kids) => h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer', flexWrap: 'wrap' } },
      h('input', { type: 'radio', name: 'bl-scope', value: v, checked: S.scope === v, onchange: () => { S.scope = v; syncUI(); } }), ...kids);
    const mkParity = (v, l) => h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center', cursor: 'pointer' } },
      h('input', { type: 'radio', name: 'bl-par', value: v, checked: S.parity === v, onchange: () => { S.parity = v; } }), l);

    const pagesBox = h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
      h('b', {}, 'Halaman yang diproses'),
      mkScope('current', `Halaman saat ini (hal. ${curPage + 1})`),
      mkScope('all', `Seluruh dokumen (${docPages} halaman)`),
      mkScope('range', 'Dari halaman', inpFrom, 'sampai', inpTo, `dari ${docPages}`),
      h('div', { style: { display: 'flex', gap: '16px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid var(--line)' } },
        mkParity('all', 'Semua halaman dalam rentang'),
        mkParity('odd', 'Hanya ganjil'),
        mkParity('even', 'Hanya genap')));

    const errBox = h('div', { 'data-k': 'bl-err', style: { display: 'none', color: '#dc2626', fontSize: '12.5px' } });

    const syncUI = () => {
      const m = S.mode;
      const hasVal = m === 'all' || m === 'three';
      const hasSep = m === 'separate';
      const allowOut = hasVal || hasSep;
      singleRow.style.display = hasVal ? 'flex' : 'none';
      foldWrap.style.display = m === 'three' ? 'flex' : 'none';
      sepRow.style.display = hasSep ? 'grid' : 'none';
      chkOut.disabled = !allowOut;
      outLabel.style.opacity = allowOut ? '1' : '0.5';
      fillRow.style.display = allowOut && S.outside ? 'flex' : 'none';
      inpFrom.disabled = S.scope !== 'range';
      inpTo.disabled = S.scope !== 'range';
      errBox.style.display = 'none';
    };

    const radioBox = h('div', { style: { display: 'grid', gap: '7px' } }, modes.map(([v, l]) =>
      h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } },
        h('input', { type: 'radio', name: 'bl-mode', value: v, checked: S.mode === v, onchange: () => { S.mode = v; syncUI(); } }), l)));

    const doApply = async (close) => {
      errBox.style.display = 'none';
      const opts = { ...S, currentPage: curPage };
      try {
        await Docs.apply('Tentukan bleed', (b) => KT.bleedAdvanced(b, opts));
        close();
        toast(S.mode === 'remove' ? 'Informasi bleed dihapus.' : 'Informasi bleed berhasil diterapkan.');
      } catch (e) {
        status('Siap');
        errBox.textContent = e.message || String(e);
        errBox.style.display = 'block';
      }
    };

    const m = modal('Tentukan / hapus informasi bleed', [
      h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } },
        BleedUI.makeIcon(),
        h('div', { style: { fontSize: '12.5px', lineHeight: '1.45' } },
          'Sebelum imposisi Anda dapat menentukan "bleed" pada tiap halaman. Bleed adalah area lebih di luar batas potong normal agar hasil cetak penuh sampai tepi kertas. Perhitungan imposisi didasarkan pada batas dalam bleed (TrimBox).')),
      radioBox,
      singleRow,
      sepRow,
      h('div', { style: { display: 'grid', gap: '6px' } }, outLabel, fillRow),
      pagesBox,
      errBox,
    ], [
      { label: 'Terapkan', primary: true, run: doApply },
      { label: 'Tutup', run: (c) => c() },
    ]);
    m.back.querySelector('.dlg').dataset.dlg = 'bleed';
    syncUI();
  },
};
