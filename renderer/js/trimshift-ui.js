// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Dialog 3 langkah Pangkas & Geser (Trim and Shift) gaya Adobe Acrobat / Quite Imposing + kemudahan 4 sisi sekaligus + Asisten Creep.
const TrimShiftUI = {
  _state: null,

  // Ikon kotak halaman dengan garis putus-putus kiri + panah merah ke kiri (seperti Trim and Shift di Quite Imposing)
  makeIcon() {
    return h('div', {
      style: {
        position: 'relative', width: '34px', height: '30px', flex: 'none', background: '#fff',
        border: '1.5px solid #111', borderRadius: '2px', boxSizing: 'border-box', userSelect: 'none',
      },
    },
      h('div', { style: { position: 'absolute', left: '6px', top: '2px', bottom: '2px', borderLeft: '1.5px dashed #111' } }),
      h('div', { style: { position: 'absolute', left: '12px', top: '12px', width: '16px', height: '4px', background: '#dc2626' } }),
      h('div', {
        style: {
          position: 'absolute', left: '6px', top: '8px', width: '0', height: '0',
          borderTop: '6px solid transparent', borderBottom: '6px solid transparent', borderRight: '7px solid #dc2626',
        },
      }));
  },

  open() {
    if (!Docs.cur) return toast('Buka dokumen PDF dulu.', true);
    const docPages = Docs.cur.n;
    const curPage = typeof V !== 'undefined' ? (V.cur || 0) : 0;
    const vp0 = (typeof V !== 'undefined' && V.vp && V.vp[curPage]) ? V.vp[curPage] : [595.28, 841.89];
    const baseWmm = +(vp0[0] * 25.4 / 72).toFixed(1);
    const baseHmm = +(vp0[1] * 25.4 / 72).toFixed(1);

    const S = TrimShiftUI._state || {
      newDoc: true,
      scope: 'all',
      from: 1,
      to: docPages,
      parity: 'all',
      trimMode: 'none',
      top: 0, bottom: 0, left: 0, right: 0,
      uniformTarget: 'largest', uniformAlign: 'center', customW: 210, customH: 297,
      shiftMode: 'none',
      shiftX: 0, shiftY: 0,
      sigMode: 'whole', sigSize: 32, amountMode: 'total', thicknessMm: 0.1, totalMm: 2, what: 'inside',
    };
    S.to = Math.min(docPages, Math.max(1, S.to || docPages));
    S.from = Math.min(S.to, Math.max(1, S.from || 1));
    TrimShiftUI._state = S;

    let step = 1;
    const titleEl = h('h2', {}, 'Pangkas dan geser 1 - pilih halaman');
    const bodyEl = h('div', { class: 'body' });
    const errEl = h('div', { 'data-k': 'ts-err', style: { display: 'none', color: '#dc2626', fontSize: '12.5px', padding: '0 16px 6px' } });
    const btnNext = h('button', { class: 'primary', 'data-k': 'ts-next' }, 'Berikutnya');
    const btnBack = h('button', { 'data-k': 'ts-back', disabled: true }, 'Kembali');
    const btnCancel = h('button', { 'data-k': 'ts-cancel' }, 'Batal');

    const back = h('div', { class: 'back' },
      h('div', { class: 'dlg', 'data-dlg': 'trimshift' },
        titleEl, bodyEl, errEl,
        h('div', { class: 'foot' }, btnNext, btnBack, btnCancel)));
    document.body.append(back);

    const close = () => back.remove();
    btnCancel.onclick = close;

    const render = () => {
      clear(bodyEl);
      errEl.style.display = 'none';
      btnBack.disabled = step === 1;
      btnNext.textContent = step === 3 ? 'Selesai' : 'Berikutnya';

      if (step === 1) {
        titleEl.textContent = 'Pangkas dan geser 1 - pilih halaman';
        const chkNew = h('input', { type: 'checkbox', 'data-k': 'ts-newdoc', checked: !!S.newDoc, onchange: () => { S.newDoc = chkNew.checked; } });
        const inpFrom = h('input', { type: 'number', 'data-k': 'ts-from', min: 1, max: docPages, value: S.from, style: { width: '68px' }, oninput: () => { S.from = Math.max(1, Math.min(docPages, parseInt(inpFrom.value, 10) || 1)); } });
        const inpTo = h('input', { type: 'number', 'data-k': 'ts-to', min: 1, max: docPages, value: S.to, style: { width: '68px' }, oninput: () => { S.to = Math.max(1, Math.min(docPages, parseInt(inpTo.value, 10) || docPages)); } });
        const syncRange = () => {
          const isR = S.scope === 'range';
          inpFrom.disabled = !isR;
          inpTo.disabled = !isR;
        };
        const mkScope = (val, ...kids) => h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer', flexWrap: 'wrap' } },
          h('input', { type: 'radio', name: 'ts-scope', value: val, checked: S.scope === val, onchange: () => { S.scope = val; syncRange(); } }), ...kids);
        const mkParity = (val, lbl) => h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center', cursor: 'pointer' } },
          h('input', { type: 'radio', name: 'ts-par', value: val, checked: S.parity === val, onchange: () => { S.parity = val; } }), lbl);

        bodyEl.append(
          h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } },
            TrimShiftUI.makeIcon(),
            h('div', { style: { fontSize: '12.5px', lineHeight: '1.45' } },
              'Fungsi ini dapat mengubah ukuran halaman dengan memangkas tepi atau menambah ruang kosong, serta menggeser isi halaman secara tetap, bolak-balik, atau kompensasi lipatan jilid ("Creep").')),
          h('div', { style: { fontSize: '12.5px', color: 'var(--mute)' } }, 'Pilih halaman yang akan diproses, lalu klik Berikutnya.'),
          h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } }, chkNew, 'Buat dokumen baru (tidak mengubah dokumen ini)'),
          h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
            h('b', {}, 'Halaman yang diproses'),
            mkScope('current', `Halaman saat ini (hal. ${curPage + 1})`),
            mkScope('all', `Seluruh dokumen (${docPages} halaman)`),
            mkScope('range', 'Dari halaman', inpFrom, 'sampai', inpTo, `dari ${docPages}`),
            h('div', { style: { display: 'flex', gap: '16px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid var(--line)' } },
              mkParity('all', 'Semua halaman dalam rentang'),
              mkParity('odd', 'Hanya ganjil'),
              mkParity('even', 'Hanya genap'))));
        syncRange();
      } else if (step === 2) {
        titleEl.textContent = 'Pangkas dan geser 2 - opsi pangkas / tambah ruang';
        const edgesBox = h('div', { 'data-k': 'ts-edges', class: 'box', style: { display: 'grid', gap: '8px' } });
        const uniBox = h('div', { 'data-k': 'ts-uni', class: 'box', style: { display: 'grid', gap: '8px' } });
        const sizeHint = h('div', { 'data-k': 'ts-size-hint', style: { fontSize: '12px', color: 'var(--mute)' } });

        const mkNum = (k, lbl) => {
          const inp = h('input', { type: 'number', 'data-k': 'ts-' + k, step: 0.5, min: 0, value: S[k], style: { width: '74px' }, oninput: () => { S[k] = Math.max(0, +inp.value || 0); updateHint(); } });
          return h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, h('span', { style: { width: '50px' } }, lbl), inp, 'mm');
        };
        const updateHint = () => {
          if (S.trimMode === 'trim') {
            const w = Math.max(0, +(baseWmm - S.left - S.right).toFixed(1));
            const hh = Math.max(0, +(baseHmm - S.top - S.bottom).toFixed(1));
            sizeHint.textContent = `Perkiraan ukuran halaman: ${baseWmm} × ${baseHmm} mm → ${w} × ${hh} mm`;
          } else if (S.trimMode === 'pad') {
            const w = +(baseWmm + S.left + S.right).toFixed(1);
            const hh = +(baseHmm + S.top + S.bottom).toFixed(1);
            sizeHint.textContent = `Perkiraan ukuran halaman: ${baseWmm} × ${baseHmm} mm → ${w} × ${hh} mm`;
          }
        };

        const edgesTitle = h('b', {}, 'Sisi yang diatur (boleh isi 4 sisi sekaligus)');
        edgesBox.append(
          edgesTitle,
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
            mkNum('top', 'Atas'), mkNum('bottom', 'Bawah'), mkNum('left', 'Kiri'), mkNum('right', 'Kanan')),
          sizeHint);

        const uniSel = h('select', { 'data-k': 'ts-uni-target', onchange: () => { S.uniformTarget = uniSel.value; syncStep2(); } }, [
          ['largest', 'Ikuti halaman terbesar'], ['smallest', 'Ikuti halaman terkecil'], ['first', 'Ikuti halaman 1'], ['custom', 'Ukuran khusus (mm)'],
        ].map(([v, l]) => h('option', { value: v, selected: S.uniformTarget === v }, l)));
        const alignSel = h('select', { onchange: () => { S.uniformAlign = alignSel.value; } }, [
          ['center', 'Tengah'], ['top-left', 'Kiri atas'],
        ].map(([v, l]) => h('option', { value: v, selected: S.uniformAlign === v }, l)));
        const inpCw = h('input', { type: 'number', min: 10, value: S.customW, style: { width: '76px' }, oninput: () => { S.customW = Math.max(10, +inpCw.value || 210); } });
        const inpCh = h('input', { type: 'number', min: 10, value: S.customH, style: { width: '76px' }, oninput: () => { S.customH = Math.max(10, +inpCh.value || 297); } });
        const customRow = h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' } },
          h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Lebar:', inpCw, 'mm'),
          h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Tinggi:', inpCh, 'mm'));
        uniBox.append(
          h('b', {}, 'Pengaturan samakan ukuran'),
          h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' } },
            h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Target:', uniSel),
            h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Perataan:', alignSel)),
          customRow);

        const syncStep2 = () => {
          edgesBox.style.display = (S.trimMode === 'trim' || S.trimMode === 'pad') ? 'grid' : 'none';
          edgesTitle.textContent = S.trimMode === 'trim' ? 'Ukuran pangkas tiap sisi (bisa isi 4 sisi sekaligus)' : 'Ruang kosong tambahan tiap sisi (bisa isi 4 sisi sekaligus)';
          uniBox.style.display = S.trimMode === 'uniform' ? 'grid' : 'none';
          customRow.style.display = S.uniformTarget === 'custom' ? 'flex' : 'none';
          updateHint();
        };

        const modes = [
          ['none', 'Biarkan ukuran semua halaman tetap'],
          ['trim', 'Pangkas tepi (crop) halaman terpilih'],
          ['pad', 'Tambah ruang kosong di tepi halaman terpilih'],
          ['uniform', 'Samakan ukuran semua halaman (pangkas/tambah ruang otomatis)'],
        ];
        bodyEl.append(
          h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } },
            TrimShiftUI.makeIcon(),
            h('div', { style: { fontSize: '12.5px', lineHeight: '1.45' } },
              'Tentukan apakah ingin memangkas tepi, menambah ruang kosong, atau menyamakan ukuran halaman. Klik Berikutnya untuk mengatur pergeseran isi halaman.')),
          h('div', { style: { display: 'grid', gap: '8px' } }, modes.map(([v, l]) =>
            h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } },
              h('input', { type: 'radio', name: 'ts-trim', value: v, checked: S.trimMode === v, onchange: () => { S.trimMode = v; syncStep2(); } }), l))),
          edgesBox, uniBox);
        syncStep2();
      } else {
        titleEl.textContent = 'Pangkas dan geser 3 - opsi geser isi halaman';
        const shiftBox = h('div', { 'data-k': 'ts-shift-box', class: 'box', style: { display: 'grid', gap: '8px' } });
        const creepBox = h('div', { 'data-k': 'ts-creep-box', class: 'box', style: { display: 'grid', gap: '8px' } });

        const inpSx = h('input', { type: 'number', 'data-k': 'ts-sx', step: 0.5, value: S.shiftX, style: { width: '78px' }, oninput: () => { S.shiftX = +inpSx.value || 0; } });
        const inpSy = h('input', { type: 'number', 'data-k': 'ts-sy', step: 0.5, value: S.shiftY, style: { width: '78px' }, oninput: () => { S.shiftY = +inpSy.value || 0; } });
        const shiftNote = h('small', { style: { color: 'var(--mute)' } });
        shiftBox.append(
          h('b', {}, 'Jarak geser isi halaman'),
          h('div', { style: { display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap' } },
            h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Horizontal (X):', inpSx, 'mm'),
            h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Vertikal (Y):', inpSy, 'mm')),
          shiftNote);

        const creepSummary = h('div', { 'data-k': 'ts-creep-sum', style: { fontSize: '12.5px', color: 'var(--mute)' } });
        const updateCreepSum = () => {
          const sigTxt = S.sigMode === 'sig' ? `Per signature (${S.sigSize} hal.)` : 'Seluruh dokumen jadi 1 lipatan';
          const amtTxt = S.amountMode === 'thickness' ? `Tebal kertas ${S.thicknessMm} mm` : `Total geseran ${S.totalMm} mm`;
          const whTxt = S.what === 'inside' ? 'Halaman tengah paling banyak digeser' : 'Halaman luar/sampul paling banyak digeser';
          creepSummary.textContent = `${sigTxt} · ${amtTxt} · ${whTxt}`;
        };
        const btnCreep = h('button', { type: 'button', 'data-k': 'ts-creep-btn', onclick: () => TrimShiftUI.openCreepAssistant(S, updateCreepSum) }, 'Asisten Creep…');
        creepBox.append(
          h('b', {}, 'Pengaturan Creep (lipatan booklet)'),
          creepSummary,
          h('div', {}, btnCreep));

        const syncStep3 = () => {
          const isShift = S.shiftMode === 'fixed' || S.shiftMode === 'alternate';
          shiftBox.style.display = isShift ? 'grid' : 'none';
          shiftNote.textContent = S.shiftMode === 'alternate'
            ? 'Positif = halaman ganjil geser kanan, halaman genap otomatis geser kiri (cocok untuk margin jilid bolak-balik).'
            : 'Positif X = ke kanan, negatif X = ke kiri · Positif Y = ke atas, negatif Y = ke bawah.';
          creepBox.style.display = S.shiftMode === 'creep' ? 'grid' : 'none';
          updateCreepSum();
        };

        const modes = [
          ['none', 'Jangan geser isi halaman'],
          ['fixed', 'Geser isi tiap halaman terpilih secara tetap'],
          ['alternate', 'Geser isi halaman bolak-balik (ganjil / genap cermin)'],
          ['creep', 'Geser isi halaman untuk lipatan booklet ("Creep")'],
        ];
        bodyEl.append(
          h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } },
            TrimShiftUI.makeIcon(),
            h('div', { style: { fontSize: '12.5px', lineHeight: '1.45' } },
              'Pilih apakah isi tiap halaman ingin digeser. Klik Selesai untuk menerapkan perubahan.')),
          h('div', { style: { display: 'grid', gap: '8px' } }, modes.map(([v, l]) =>
            h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } },
              h('input', { type: 'radio', name: 'ts-shift', value: v, checked: S.shiftMode === v, onchange: () => { S.shiftMode = v; syncStep3(); } }), l))),
          shiftBox, creepBox);
        syncStep3();
      }
    };

    btnBack.onclick = () => { if (step > 1) { step--; render(); } };
    btnNext.onclick = async () => {
      if (step < 3) { step++; render(); return; }
      const opts = { ...S, currentPage: curPage };
      try {
        KT.trimSelectPages(docPages, opts);
      } catch (e) {
        errEl.textContent = e.message || String(e);
        errEl.style.display = 'block';
        return;
      }
      close();
      try {
        if (S.newDoc) {
          await Docs.flush();
          status('Memangkas & menggeser halaman…'); await nextFrame();
          const outBytes = await KT.trimShiftAdvanced(Docs.cur.bytes, opts);
          status('Siap');
          await Docs.open(outBytes, 'PangkasGeser_' + Docs.cur.name);
          Shell.show('doc');
          toast(`Pangkas & geser selesai di dokumen baru (${Docs.cur.n} halaman)`);
        } else {
          await Docs.apply('Pangkas dan geser', (b) => KT.trimShiftAdvanced(b, opts));
          V.goto(0);
          toast(`Pangkas & geser selesai (${Docs.cur.n} halaman)`);
        }
      } catch (e) {
        status('Siap');
        toast(e.message || String(e), true);
      }
    };

    render();
  },

  // ---------- Sub-dialog Asisten Creep (persis Screenshot 5) ----------
  openCreepAssistant(S, onDone) {
    const C = { sigMode: S.sigMode, sigSize: S.sigSize, amountMode: S.amountMode, thicknessMm: S.thicknessMm, totalMm: S.totalMm, what: S.what };
    const inpSig = h('input', { type: 'number', 'data-k': 'cr-sigsize', min: 4, step: 4, value: C.sigSize, style: { width: '74px' }, oninput: () => { C.sigSize = Math.max(4, parseInt(inpSig.value, 10) || 32); } });
    const inpThick = h('input', { type: 'number', 'data-k': 'cr-thick', min: 0, step: 0.02, value: C.thicknessMm, style: { width: '74px' }, oninput: () => { C.thicknessMm = Math.max(0, +inpThick.value || 0); } });
    const inpTotal = h('input', { type: 'number', 'data-k': 'cr-total', min: 0, step: 0.5, value: C.totalMm, style: { width: '74px' }, oninput: () => { C.totalMm = Math.max(0, +inpTotal.value || 0); } });

    const sync = () => {
      inpSig.disabled = C.sigMode !== 'sig';
      inpThick.disabled = C.amountMode !== 'thickness';
      inpTotal.disabled = C.amountMode !== 'total';
    };

    const m = modal('Asisten Creep', [
      h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } },
        TrimShiftUI.makeIcon(),
        h('div', { style: { fontSize: '12.5px', lineHeight: '1.45' } },
          'Saat lembar kertas dilipat menjadi buku tebal, ketebalan kertas membuat halaman bagian dalam sedikit terdorong keluar. Creep menggeser halaman sebelum imposisi agar tepi halaman tetap sejajar setelah dipotong.')),
      h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
        h('b', {}, 'Signature (lipatan)'),
        h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } },
          h('input', { type: 'radio', name: 'cr-sig', value: 'whole', checked: C.sigMode === 'whole', onchange: () => { C.sigMode = 'whole'; sync(); } }),
          'Seluruh dokumen dilipat dan dijilid jadi satu'),
        h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer', flexWrap: 'wrap' } },
          h('input', { type: 'radio', name: 'cr-sig', value: 'sig', checked: C.sigMode === 'sig', onchange: () => { C.sigMode = 'sig'; sync(); } }),
          'Dokumen dijilid per grup (signature) · Ukuran signature:', inpSig, 'halaman')),
      h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
        h('b', {}, 'Besar geseran'),
        h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } },
          h('input', { type: 'radio', name: 'cr-amt', value: 'thickness', checked: C.amountMode === 'thickness', onchange: () => { C.amountMode = 'thickness'; sync(); } }),
          'Ketebalan kertas:', inpThick, 'mm'),
        h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } },
          h('input', { type: 'radio', name: 'cr-amt', value: 'total', checked: C.amountMode === 'total', onchange: () => { C.amountMode = 'total'; sync(); } }),
          'Total geseran yang dibutuhkan:', inpTotal, 'mm')),
      h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
        h('b', {}, 'Bagian yang paling banyak digeser'),
        h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } },
          h('input', { type: 'radio', name: 'cr-wh', value: 'inside', checked: C.what === 'inside', onchange: () => { C.what = 'inside'; } }),
          'Halaman dalam (tengah) paling banyak digeser'),
        h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } },
          h('input', { type: 'radio', name: 'cr-wh', value: 'outside', checked: C.what === 'outside', onchange: () => { C.what = 'outside'; } }),
          'Halaman luar (sampul) paling banyak digeser')),
    ], [
      { label: 'OK', primary: true, run: (c) => { Object.assign(S, C); c(); onDone && onDone(); } },
      { label: 'Batal', run: (c) => c() },
    ]);
    m.back.querySelector('.dlg').dataset.dlg = 'creep-assistant';
    sync();
  },
};
