// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Dialog Acak Halaman Ganjil/Genap (meniru Even/odd page shuffling Adobe Acrobat / Quite Imposing).
const EvenOddUI = {
  _state: null,

  // Ikon kuning-biru dengan 2 panah merah ke bawah seperti di dialog Even/odd page shuffling
  makeIcon() {
    const box = (bg) => h('div', { style: { width: '16px', height: '16px', background: bg, border: '1px solid #111', boxSizing: 'border-box' } });
    const arrow = (left) => h('div', {
      style: {
        position: 'absolute', left: left + 'px', top: '6px', width: '4px', height: '19px',
        background: '#dc2626', pointerEvents: 'none',
      },
    }, h('div', {
      style: {
        position: 'absolute', left: '-4px', bottom: '-3px', width: '0', height: '0',
        borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderTop: '7px solid #dc2626',
      },
    }));
    return h('div', {
      style: {
        position: 'relative', display: 'grid', gridTemplateColumns: '16px 16px', gridTemplateRows: '16px 16px',
        width: '32px', height: '32px', flex: 'none', userSelect: 'none',
      },
    }, box('#fde047'), box('#2563eb'), box('#fde047'), box('#2563eb'), arrow(6), arrow(22));
  },

  open() {
    if (!Docs.cur && !Docs.list.length) return toast('Buka dokumen PDF dulu.', true);
    const S = EvenOddUI._state || { action: 'odd-then-even', copyNew: false, reverseEven: false, flipEven: false };
    EvenOddUI._state = S;

    const actions = [
      ['keep', '1. Jangan ubah urutan halaman'],
      ['odd-then-even', '2. Susun ulang dokumen ini: semua halaman ganjil di depan, lalu semua halaman genap'],
      ['split', '3. Buat dua dokumen baru: satu berisi halaman ganjil, satu berisi halaman genap'],
      ['merge', '4. (Batalkan 3) Gabungkan halaman berselang-seling dari dua dokumen menjadi satu dokumen baru'],
    ];

    const radios = [];
    const radioBox = h('div', { style: { display: 'grid', gap: '8px' } }, actions.map(([val, lbl]) => {
      const inp = h('input', { type: 'radio', name: 'eo-act', value: val, checked: S.action === val, onchange: () => { S.action = val; syncUI(); } });
      radios.push(inp);
      return h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } }, inp, h('span', {}, lbl));
    }));

    // Pemilih 2 dokumen khusus untuk Opsi 4 (Gabung berselang-seling)
    let oddFile = null, evenFile = null;
    const makeDocPicker = (label, defaultIdx, onFile) => {
      const sel = h('select', { style: { flex: '1', minWidth: '0' } });
      Docs.list.forEach((d, idx) => sel.append(h('option', { value: 'doc:' + d.id, selected: idx === defaultIdx }, d.name + ` (${d.n} hal.)`)));
      sel.append(h('option', { value: 'file' }, '— Pilih berkas PDF dari komputer… —'));
      const fileLbl = h('small', { style: { color: 'var(--mute)', display: 'none' } });
      const btnPick = h('button', {
        type: 'button', style: { display: 'none' },
        onclick: async () => {
          const ps = await kt.openDialog({ multi: false });
          if (ps && ps[0]) { onFile(ps[0]); fileLbl.textContent = baseName(ps[0]); fileLbl.style.display = 'inline'; }
        },
      }, 'Pilih PDF…');
      sel.onchange = () => {
        const isFile = sel.value === 'file';
        btnPick.style.display = isFile ? '' : 'none';
        fileLbl.style.display = isFile && fileLbl.textContent ? 'inline' : 'none';
        if (isFile && !fileLbl.textContent) btnPick.click();
      };
      return { sel, row: h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, h('span', { style: { width: '165px', fontSize: '12.5px' } }, label), sel, btnPick, fileLbl) };
    };

    const pOdd = makeDocPicker('Dokumen 1 (ganjil):', 0, (p) => { oddFile = p; });
    const pEven = makeDocPicker('Dokumen 2 (genap):', Docs.list.length > 1 ? 1 : 0, (p) => { evenFile = p; });
    const mergeBox = h('div', { 'data-k': 'eo-merge-box', class: 'box', style: { display: 'none', gap: '8px' } },
      h('b', {}, 'Pilih dua dokumen untuk digabung berselang-seling'),
      pOdd.row, pEven.row);

    const chkCopy = h('input', { type: 'checkbox', 'data-k': 'eo-copy', checked: !!S.copyNew, onchange: () => { S.copyNew = chkCopy.checked; } });
    const chkRev = h('input', { type: 'checkbox', 'data-k': 'eo-rev', checked: !!S.reverseEven, onchange: () => { S.reverseEven = chkRev.checked; } });
    const chkFlip = h('input', { type: 'checkbox', 'data-k': 'eo-flip', checked: !!S.flipEven, onchange: () => { S.flipEven = chkFlip.checked; } });
    const copyRow = h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } }, chkCopy, 'Salin ke dokumen baru (tidak mengubah dokumen ini)');

    const optBox = h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
      h('b', {}, 'Opsi'),
      copyRow,
      h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } }, chkRev, 'Balik urutan halaman genap'),
      h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } }, chkFlip, 'Putar semua halaman genap terbalik 180°'));

    const errBox = h('div', { 'data-k': 'eo-err', style: { display: 'none', color: '#dc2626', fontSize: '12.5px' } });

    const syncUI = () => {
      const alwaysNew = S.action === 'split' || S.action === 'merge';
      chkCopy.disabled = alwaysNew;
      copyRow.style.opacity = alwaysNew ? '0.5' : '1';
      mergeBox.style.display = S.action === 'merge' ? 'grid' : 'none';
      errBox.style.display = 'none';
    };

    const readDocBytes = async (selVal, filePath) => {
      if (selVal === 'file') {
        if (!filePath) throw new Error('Pilih berkas PDF terlebih dahulu.');
        return kt.read(filePath);
      }
      const id = parseInt(String(selVal).replace('doc:', ''), 10);
      const d = Docs.list.find((x) => x.id === id);
      if (!d) throw new Error('Dokumen tidak ditemukan.');
      await Docs.flush(d);
      return d.bytes;
    };

    const doRun = async (close) => {
      errBox.style.display = 'none';
      try {
        if (S.action === 'merge') {
          const b1 = await readDocBytes(pOdd.sel.value, oddFile);
          const b2 = await readDocBytes(pEven.sel.value, evenFile);
          close();
          status('Menggabungkan halaman berselang-seling…'); await nextFrame();
          const res = await KT.mergeAlternate(b1, b2, { reverseEven: S.reverseEven, flipEven: S.flipEven });
          status('Siap');
          await Docs.open(res.bytes, 'Gabung_GanjilGenap.pdf');
          Shell.show('doc');
          toast(`Berhasil menggabungkan berselang-seling (${res.count} halaman)`);
          return;
        }

        if (!Docs.cur) throw new Error('Buka dokumen PDF dulu.');
        const base = stripExt(Docs.cur.name);
        if (S.action === 'split') {
          await Docs.flush();
          const srcBytes = Docs.cur.bytes;
          close();
          status('Memisahkan halaman ganjil & genap…'); await nextFrame();
          const res = await KT.evenOddAdvanced(srcBytes, { action: 'split', reverseEven: S.reverseEven, flipEven: S.flipEven });
          status('Siap');
          await Docs.open(res.oddBytes, base + '_Ganjil.pdf');
          await Docs.open(res.evenBytes, base + '_Genap.pdf');
          Shell.show('doc');
          toast(`Dipisah jadi 2 dokumen: Ganjil (${res.oddOrder.length} hal.) & Genap (${res.evenOrder.length} hal.)`);
          return;
        }

        // Opsi 1 (keep) atau Opsi 2 (odd-then-even)
        const opts = { action: S.action, reverseEven: S.reverseEven, flipEven: S.flipEven };
        close();
        if (S.copyNew) {
          await Docs.flush();
          status('Menyusun halaman ganjil/genap…'); await nextFrame();
          const res = await KT.evenOddAdvanced(Docs.cur.bytes, opts);
          status('Siap');
          await Docs.open(res.bytes, base + '_GanjilGenap.pdf');
          Shell.show('doc');
          toast(`Selesai di dokumen baru (${Docs.cur.n} halaman)`);
        } else {
          await Docs.apply('Acak halaman ganjil/genap', async (b) => (await KT.evenOddAdvanced(b, opts)).bytes);
          V.goto(0);
          toast(`Acak halaman ganjil/genap selesai (${Docs.cur.n} halaman)`);
        }
      } catch (e) {
        status('Siap');
        errBox.textContent = e.message || String(e);
        errBox.style.display = 'block';
      }
    };

    const m = modal('Acak halaman ganjil/genap', [
      h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } },
        EvenOddUI.makeIcon(),
        h('div', { style: { fontSize: '12.5px', lineHeight: '1.45' } },
          'Anda dapat memisahkan atau mengatur ulang halaman ganjil dan genap, misalnya untuk cetak bolak-balik manual atau pemrosesan khusus. Jika dipisah dengan opsi 3, Anda bisa menggabungkannya kembali secara berselang-seling dengan opsi 4 setelah selesai diubah.')),
      radioBox,
      mergeBox,
      optBox,
      errBox,
    ], [
      { label: 'OK', primary: true, run: doRun },
      { label: 'Batal', run: (c) => c() },
    ]);
    m.back.querySelector('.dlg').dataset.dlg = 'evenodd';
    syncUI();
  },
};
