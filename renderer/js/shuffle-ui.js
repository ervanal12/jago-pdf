// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Dialog Acak Halaman untuk Imposisi (meniru Shuffle Pages Adobe Acrobat / Quite Imposing + Preset Cepat Jago PDF).
const ShuffleUI = {
  _state: null,

  // Ikon 8 kotak warna-warni (5-4-3-6 / 7*-2*-1*-8*) seperti di dialog Shuffle Pages
  makeIcon() {
    const cells = [
      ['5', '#ef4444', '#fff', 0], ['4', '#06b6d4', '#111', 0], ['3', '#2563eb', '#fff', 0], ['6', '#22c55e', '#111', 0],
      ['7', '#eab308', '#111', 180], ['2', '#dc2626', '#fff', 180], ['1', '#ffffff', '#111', 180], ['8', '#111827', '#fff', 180],
    ];
    return h('div', {
      style: {
        display: 'grid', gridTemplateColumns: 'repeat(4, 11px)', gridTemplateRows: 'repeat(2, 14px)',
        width: '44px', height: '28px', flex: 'none', border: '1px solid #111', borderRadius: '2px', overflow: 'hidden',
        fontSize: '10px', fontWeight: '700', lineHeight: '14px', textAlign: 'center', userSelect: 'none',
      },
    }, cells.map(([n, bg, fg, rot]) => h('span', {
      style: { background: bg, color: fg, display: 'block', transform: rot ? `rotate(${rot}deg)` : '' },
    }, n)));
  },

  // Menggambar 1 kotak lembar simulasi (Kolom x Baris) dengan nomor halaman & garis bawah arah halaman
  drawSheetBox(cols, rows, cells, pageCount, label) {
    const cw = Math.max(36, Math.min(58, Math.floor(170 / cols)));
    const ch = Math.max(42, Math.min(64, Math.floor(180 / rows)));
    const grid = h('div', {
      style: {
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, ${cw}px)`,
        gridTemplateRows: `repeat(${rows}, ${ch}px)`,
        gap: '4px', padding: '5px', background: '#fff', border: '2px solid #111', borderRadius: '2px',
      },
    });
    for (let i = 0; i < cols * rows; i++) {
      const it = cells[i] || { page: 0, rot: 0, blank: true };
      const isBlank = it.blank || !it.page;
      const over = !isBlank && pageCount > 0 && it.page > pageCount;
      const inner = h('div', {
        style: {
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          width: '100%', height: '100%',
          transform: it.rot ? `rotate(${it.rot}deg)` : '',
        },
      },
        h('span', { style: { fontSize: Math.min(20, Math.max(12, Math.floor(cw * 0.42))) + 'px', fontWeight: '600', color: over ? '#dc2626' : isBlank ? '#94a3b8' : '#111', lineHeight: '1.1' } }, isBlank ? 'X' : String(it.page)),
        !isBlank && h('span', { style: { width: '62%', height: '1.5px', background: over ? '#dc2626' : '#111', marginTop: '3px', display: 'block' } }));
      grid.append(h('div', { style: { border: '1px solid #334155', background: isBlank ? '#f8fafc' : '#fff', overflow: 'hidden' } }, inner));
    }
    return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' } },
      grid,
      label && h('small', { style: { color: 'var(--mute)' } }, label));
  },

  groupSummary(docPages, groupSize) {
    const g = Math.max(1, parseInt(groupSize, 10) || 1);
    const groups = Math.max(1, Math.ceil(docPages / g));
    const added = groups * g - docPages;
    if (added === 0) return `Asli ${docPages} halaman. Tepat ${groups} grup.`;
    return `Asli ${docPages} halaman. ${groups} grup. ${added} halaman kosong akan ditambahkan untuk melengkapi grup terakhir.`;
  },

  open() {
    if (!Docs.cur) return toast('Buka dokumen PDF dulu.', true);
    const docPages = Docs.cur.n;
    const S = ShuffleUI._state || {
      newDoc: true,
      groupSize: 4,
      repeat: 'duplex-cutstack',
      rules: '1 3 2 4',
      cols: 1,
      rows: 2,
      presetId: '',
    };
    ShuffleUI._state = S;

    // Dropdown Preset Cepat (Jago PDF)
    const presetSel = h('select', { 'data-k': 'preset', style: { flex: '1', minWidth: '0' } },
      h('option', { value: '' }, '— Pilih Preset Cepat Jago PDF (opsional) —'));
    const groupsMap = new Map();
    KT.SHUFFLE_PRESETS.forEach((p) => {
      if (!groupsMap.has(p.group)) groupsMap.set(p.group, []);
      groupsMap.get(p.group).push(p);
    });
    for (const [grpName, list] of groupsMap.entries()) {
      const og = h('optgroup', { label: grpName });
      list.forEach((p) => og.append(h('option', { value: p.id, selected: p.id === S.presetId }, p.label)));
      presetSel.append(og);
    }

    const chkNewDoc = h('input', { type: 'checkbox', 'data-k': 'newDoc', checked: !!S.newDoc });
    const inpGroup = h('input', { type: 'number', 'data-k': 'groupSize', min: 1, max: 512, value: S.groupSize, style: { width: '78px' } });
    const grpInfo = h('div', { 'data-k': 'grpInfo', style: { fontSize: '12.5px', color: 'var(--mute)' } });
    const repLabel = h('span', { 'data-k': 'repLabel', style: { fontWeight: '500' } });
    const txtRules = h('textarea', {
      'data-k': 'rules', rows: 3,
      style: { width: '100%', fontFamily: 'Consolas, monospace', fontSize: '13px', resize: 'vertical' },
    }, S.rules);
    txtRules.value = S.rules;

    const errBox = h('div', { 'data-k': 'err', style: { display: 'none', color: '#dc2626', fontSize: '12.5px' } });

    const syncUI = () => {
      S.groupSize = Math.max(1, parseInt(inpGroup.value, 10) || 1);
      S.rules = txtRules.value;
      S.newDoc = chkNewDoc.checked;
      grpInfo.textContent = ShuffleUI.groupSummary(docPages, S.groupSize);
      repLabel.textContent = KT.shuffleRepeatLabel(S.repeat);
      errBox.style.display = 'none';
    };

    presetSel.onchange = () => {
      const pr = KT.SHUFFLE_PRESETS.find((p) => p.id === presetSel.value);
      S.presetId = presetSel.value;
      if (!pr) return;
      S.groupSize = pr.groupSize;
      S.repeat = pr.repeat;
      S.rules = pr.rules;
      S.cols = pr.cols;
      S.rows = pr.rows;
      inpGroup.value = pr.groupSize;
      txtRules.value = pr.rules;
      syncUI();
    };
    inpGroup.oninput = () => { S.presetId = ''; presetSel.value = ''; syncUI(); };
    txtRules.oninput = () => { S.presetId = ''; presetSel.value = ''; syncUI(); };
    chkNewDoc.onchange = syncUI;

    const btnAssist = h('button', { type: 'button', 'data-k': 'assist', onclick: () => ShuffleUI.openAssistant(docPages, S, (res) => {
      S.groupSize = res.groupSize; S.repeat = res.repeat; S.rules = res.rules; S.cols = res.cols; S.rows = res.rows; S.presetId = '';
      presetSel.value = ''; inpGroup.value = res.groupSize; txtRules.value = res.rules;
      syncUI();
    }) }, 'Asisten acak…');

    const btnRepeat = h('button', { type: 'button', 'data-k': 'repeatBtn', onclick: () => ShuffleUI.openRepeat(S.repeat, (rep) => {
      S.repeat = rep; S.presetId = ''; presetSel.value = ''; syncUI();
    }) }, 'Ulangi…');

    const header = h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } },
      ShuffleUI.makeIcon(),
      h('div', { style: { fontSize: '12.5px', lineHeight: '1.4' } }, 'Mengatur ulang urutan halaman dokumen ini. Biasanya dilakukan sebelum imposisi buku, booklet, atau N-up bolak-balik.'));

    const presetRow = h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', padding: '8px 10px', borderRadius: '6px', background: 'var(--accent-soft)' } },
      h('b', { style: { fontSize: '12.5px', whiteSpace: 'nowrap' } }, 'Preset Cepat:'),
      presetSel);

    const groupBox = h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
      h('b', {}, 'Ukuran grup'),
      h('div', { style: { fontSize: '12.5px', color: 'var(--mute)' } }, 'Dokumen dibagi menjadi satu atau beberapa grup halaman, lalu tiap grup diacak dengan aturan yang sama. Halaman kosong otomatis ditambahkan bila grup terakhir kurang.'),
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } },
        h('span', {}, 'Jumlah halaman tiap grup:'), inpGroup),
      grpInfo,
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', marginTop: '2px' } }, btnRepeat, repLabel));

    const rulesBox = h('div', { class: 'box', style: { display: 'grid', gap: '6px' } },
      h('b', {}, 'Aturan'),
      h('div', { style: { fontSize: '12.5px', color: 'var(--mute)', lineHeight: '1.45' } },
        'Masukkan aturan pengurutan. Tulis nomor tiap halaman di grup pertama, pisahkan dengan spasi. Tambahkan ',
        h('b', {}, '*'), ' (bintang) untuk memutar terbalik 180°, ',
        h('b', {}, '>'), ' untuk putar 90° searah jarum jam, ',
        h('b', {}, '<'), ' untuk putar 90° berlawanan, dan ',
        h('b', {}, 'X'), ' untuk menambah halaman kosong.'),
      h('div', { style: { fontSize: '12px', color: 'var(--mute)' } }, 'Contoh untuk ikon di atas (grup 8): ', h('code', {}, '5 4 3 6 7* 2* 1* 8*')),
      txtRules);

    const doRun = async (close) => {
      syncUI();
      try {
        KT.shufflePlan(docPages, { groupSize: S.groupSize, repeat: S.repeat, rules: S.rules });
      } catch (e) {
        errBox.textContent = e.message || String(e);
        errBox.style.display = 'block';
        return;
      }
      close();
      const opts = { groupSize: S.groupSize, repeat: S.repeat, rules: S.rules };
      try {
        if (S.newDoc) {
          await Docs.flush();
          status('Mengacak halaman…'); await nextFrame();
          const outBytes = await KT.shuffleAdvanced(Docs.cur.bytes, opts);
          status('Siap');
          await Docs.open(outBytes, 'Acak_' + Docs.cur.name);
          Shell.show('doc');
          toast(`Acak halaman selesai: dokumen baru (${Docs.cur.n} halaman)`);
        } else {
          await Docs.apply('Acak halaman untuk imposisi', (b) => KT.shuffleAdvanced(b, opts));
          V.goto(0);
          toast(`Acak halaman selesai (${Docs.cur.n} halaman)`);
        }
      } catch (e) {
        status('Siap');
        toast(e.message || String(e), true);
      }
    };

    const m = modal('Acak halaman untuk imposisi', [
      header,
      presetRow,
      h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' } }, chkNewDoc, 'Buat dokumen baru (tidak mengubah dokumen ini)'),
      h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' } },
        btnAssist, h('small', { style: { color: 'var(--mute)' } }, 'Klik untuk menyusun aturan secara otomatis untuk tata letak umum')),
      groupBox,
      rulesBox,
      errBox,
    ], [
      {
        label: 'Pratinjau…',
        run: () => {
          syncUI();
          try {
            KT.shufflePlan(docPages, { groupSize: S.groupSize, repeat: S.repeat, rules: S.rules });
          } catch (e) {
            errBox.textContent = e.message || String(e);
            errBox.style.display = 'block';
            return;
          }
          ShuffleUI.openPreview(docPages, S);
        },
      },
      { label: 'OK', primary: true, run: doRun },
      { label: 'Batal', run: (c) => c() },
    ]);
    m.back.querySelector('.dlg').dataset.dlg = 'shuffle';
    syncUI();
  },

  // ---------- Sub-dialog Ulangi (Repeat) ----------
  openRepeat(current, onPick) {
    let val = current || 'normal';
    const items = KT.SHUFFLE_REPEATS.map((r) => {
      const inp = h('input', { type: 'radio', name: 'sh-rep', value: r.id, checked: r.id === val, onchange: () => { val = r.id; } });
      return h('label', { style: { display: 'flex', gap: '8px', alignItems: 'flex-start', padding: '6px 8px', border: '1px solid var(--line)', borderRadius: '6px', cursor: 'pointer' } },
        inp,
        h('div', {}, h('b', {}, r.label), h('div', { style: { fontSize: '12px', color: 'var(--mute)' } }, r.desc)));
    });
    const m = modal('Aturan pengulangan grup (Ulangi)', items, [
      { label: 'Batal', run: (c) => c() },
      { label: 'OK', primary: true, run: (c) => { c(); onPick(val); } },
    ]);
    m.back.querySelector('.dlg').dataset.dlg = 'shuffle-repeat';
  },

  // ---------- Sub-dialog Asisten Acak (2 langkah) ----------
  openAssistant(docPages, S, onFinish) {
    const A = {
      step: 1,
      cols: Math.max(1, S.cols || 1),
      rows: Math.max(1, S.rows || 2),
      pageCount: Math.max(2, docPages),
      frontSlots: [],
      sideways: false,
      turnBack: false,
    };

    const initSlots = () => {
      const K = A.cols * A.rows;
      const groups = Math.max(1, Math.ceil(A.pageCount / (2 * K)));
      const stackSize = 2 * groups;
      A.frontSlots = [];
      for (let i = 0; i < K; i++) {
        A.frontSlots.push({ page: i * stackSize + 1, flip: false });
      }
    };
    initSlots();

    const titleEl = h('h2', {}, 'Asisten acak - 1');
    const bodyEl = h('div', { class: 'body' });
    const btnNext = h('button', { class: 'primary', 'data-k': 'ast-next' }, 'Berikutnya');
    const btnBack = h('button', { 'data-k': 'ast-back', disabled: true }, 'Kembali');
    const btnCancel = h('button', { 'data-k': 'ast-cancel' }, 'Batal');
    const back = h('div', { class: 'back' },
      h('div', { class: 'dlg', 'data-dlg': 'shuffle-assistant' },
        titleEl, bodyEl,
        h('div', { class: 'foot' }, btnNext, btnBack, btnCancel)));
    document.body.append(back);

    const close = () => back.remove();
    btnCancel.onclick = close;

    const renderStep = () => {
      clear(bodyEl);
      if (A.step === 1) {
        titleEl.textContent = 'Asisten acak - 1';
        btnNext.textContent = 'Berikutnya';
        btnBack.disabled = true;

        const inpCols = h('input', { type: 'number', 'data-k': 'ast-cols', min: 1, max: 8, value: A.cols, style: { width: '74px' } });
        const inpRows = h('input', { type: 'number', 'data-k': 'ast-rows', min: 1, max: 8, value: A.rows, style: { width: '74px' } });
        const inpPages = h('input', { type: 'number', 'data-k': 'ast-pages', min: 1, max: 2000, value: A.pageCount, style: { width: '84px' } });

        inpCols.oninput = () => { A.cols = Math.max(1, Math.min(8, parseInt(inpCols.value, 10) || 1)); initSlots(); };
        inpRows.oninput = () => { A.rows = Math.max(1, Math.min(8, parseInt(inpRows.value, 10) || 1)); initSlots(); };
        inpPages.oninput = () => { A.pageCount = Math.max(1, parseInt(inpPages.value, 10) || 1); initSlots(); };

        bodyEl.append(
          h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } },
            ShuffleUI.makeIcon(),
            h('div', { style: { fontSize: '12.5px', lineHeight: '1.4' } }, 'Asisten ini membantu menyusun aturan acak halaman untuk tata letak imposisi umum. Anda cukup menentukan isi sisi depan lembar pertama.')),
          h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
            h('b', {}, 'Tata letak lembar'),
            h('div', { style: { display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' } },
              h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Kolom:', inpCols),
              h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Baris:', inpRows))),
          h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
            h('b', {}, 'Jumlah halaman'),
            h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, 'Jumlah halaman:', inpPages),
            h('div', { style: { fontSize: '12px', color: 'var(--mute)' } }, 'Jumlah halaman dalam tata letak lengkap. Bila ada halaman kurang, halaman kosong akan ditambahkan otomatis saat mengacak. Halaman pertama bernomor 1.')));
      } else {
        titleEl.textContent = 'Asisten acak - 2';
        btnNext.textContent = 'Selesai';
        btnBack.disabled = false;

        const prevWrap = h('div', { 'data-k': 'ast-preview', style: { display: 'flex', justifyContent: 'center', gap: '18px', alignItems: 'center', padding: '10px', flexWrap: 'wrap' } });
        const ruleHint = h('div', { 'data-k': 'ast-rule-hint', style: { fontSize: '12px', color: 'var(--mute)', textAlign: 'center' } });

        const redrawPreview = () => {
          const sol = KT.shuffleAssistantSolve(A);
          clear(prevWrap);
          prevWrap.append(
            ShuffleUI.drawSheetBox(A.cols, A.rows, sol.sheet1Front, A.pageCount, 'Lembar 1 (Depan)'),
            ShuffleUI.drawSheetBox(A.cols, A.rows, sol.sheet1Back, A.pageCount, 'Lembar 1 (Belakang)'));
          ruleHint.textContent = `Grup ${sol.groupSize} · ${KT.shuffleRepeatLabel(sol.repeat)} · Aturan: ${sol.rules}`;
        };

        const gridInputs = h('div', {
          style: {
            display: 'grid',
            gridTemplateColumns: `repeat(${A.cols}, minmax(82px, 110px))`,
            gap: '8px',
          },
        });
        A.frontSlots.forEach((slot, i) => {
          const inp = h('input', { type: 'number', 'data-slot': i, min: 0, max: 2000, value: slot.page, style: { width: '74px' } });
          const chk = h('input', { type: 'checkbox', 'data-slot-flip': i, checked: !!slot.flip });
          inp.oninput = () => { slot.page = parseInt(inp.value, 10) || 0; redrawPreview(); };
          chk.onchange = () => { slot.flip = chk.checked; redrawPreview(); };
          gridInputs.append(h('div', { style: { border: '1px solid var(--line)', borderRadius: '6px', padding: '6px', display: 'grid', gap: '4px', background: 'var(--panel)' } },
            inp,
            h('label', { style: { display: 'flex', gap: '4px', alignItems: 'center', fontSize: '12px' } }, chk, '180°')));
        });

        const chkSide = h('input', { type: 'checkbox', 'data-k': 'ast-sideways', checked: A.sideways, onchange: () => { A.sideways = chkSide.checked; redrawPreview(); } });
        const chkBack = h('input', { type: 'checkbox', 'data-k': 'ast-turnback', checked: A.turnBack, onchange: () => { A.turnBack = chkBack.checked; redrawPreview(); } });

        bodyEl.append(
          h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } },
            ShuffleUI.makeIcon(),
            h('div', { style: { fontSize: '12.5px', lineHeight: '1.4' } }, 'Masukkan nomor halaman yang ingin tampil di sisi depan lembar pertama. Centang kotak 180° di bawah nomor bila halaman ingin dibalik.')),
          h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
            h('b', {}, 'Lembar 1 (depan)'),
            gridInputs,
            h('div', { style: { display: 'flex', gap: '18px', flexWrap: 'wrap', marginTop: '4px' } },
              h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center', fontSize: '12.5px' } }, chkSide, 'Halaman menyamping (90°)'),
              h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center', fontSize: '12.5px' } }, chkBack, 'Balik sisi belakang 180°'))),
          h('div', { class: 'box', style: { display: 'grid', gap: '6px' } },
            h('b', {}, 'Pratinjau'),
            prevWrap,
            ruleHint));
        redrawPreview();
      }
    };

    btnNext.onclick = () => {
      if (A.step === 1) {
        A.step = 2;
        renderStep();
      } else {
        const sol = KT.shuffleAssistantSolve(A);
        close();
        onFinish(sol);
      }
    };
    btnBack.onclick = () => {
      if (A.step === 2) {
        A.step = 1;
        renderStep();
      }
    };

    renderStep();
  },

  // ---------- Sub-dialog Pratinjau (Preview) ----------
  openPreview(docPages, S) {
    const P = { cols: Math.max(1, S.cols || 1), rows: Math.max(1, S.rows || 2), pageCount: Math.max(1, docPages), pairIdx: 0 };

    const inpCols = h('input', { type: 'number', 'data-k': 'prv-cols', min: 1, max: 8, value: P.cols, style: { width: '70px' } });
    const inpRows = h('input', { type: 'number', 'data-k': 'prv-rows', min: 1, max: 8, value: P.rows, style: { width: '70px' } });
    const inpPages = h('input', { type: 'number', 'data-k': 'prv-pages', min: 1, max: 2000, value: P.pageCount, style: { width: '80px' } });
    const sumEl = h('div', { style: { fontSize: '12.5px', lineHeight: '1.5' } });
    const btnPrev = h('button', { type: 'button', 'data-k': 'prv-prev' }, '<< 2 lembar sebelumnya');
    const btnNext = h('button', { type: 'button', 'data-k': 'prv-next' }, '2 lembar berikutnya >>');
    const sheetsWrap = h('div', { 'data-k': 'prv-sheets', style: { display: 'flex', justifyContent: 'center', gap: '18px', alignItems: 'flex-start', padding: '10px', flexWrap: 'wrap' } });

    const draw = () => {
      P.cols = Math.max(1, Math.min(8, parseInt(inpCols.value, 10) || 1));
      P.rows = Math.max(1, Math.min(8, parseInt(inpRows.value, 10) || 1));
      P.pageCount = Math.max(1, parseInt(inpPages.value, 10) || 1);
      S.cols = P.cols; S.rows = P.rows;

      const plan = KT.shufflePlan(P.pageCount, { groupSize: S.groupSize, repeat: S.repeat, rules: S.rules });
      const perSide = P.cols * P.rows;
      const totalSides = Math.max(1, Math.ceil(plan.items.length / perSide));
      const totalPairs = Math.max(1, Math.ceil(totalSides / 2));
      P.pairIdx = Math.max(0, Math.min(totalPairs - 1, P.pairIdx));

      clear(sumEl);
      sumEl.append(
        h('div', {}, `Jumlah halaman tiap grup: `, h('b', {}, String(plan.groupSize))),
        h('div', {}, ShuffleUI.groupSummary(P.pageCount, plan.groupSize)),
        h('div', { style: { marginTop: '4px' } }, 'Ulangi: ', h('b', {}, KT.shuffleRepeatLabel(plan.repeat))),
        h('div', { style: { fontFamily: 'Consolas, monospace', marginTop: '2px' } }, S.rules));

      btnPrev.disabled = P.pairIdx <= 0;
      btnNext.disabled = P.pairIdx >= totalPairs - 1;

      const s1 = P.pairIdx * 2;
      const s2 = s1 + 1;
      const slice1 = plan.items.slice(s1 * perSide, (s1 + 1) * perSide);
      const slice2 = s2 < totalSides ? plan.items.slice(s2 * perSide, (s2 + 1) * perSide) : null;

      clear(sheetsWrap);
      sheetsWrap.append(ShuffleUI.drawSheetBox(P.cols, P.rows, slice1, P.pageCount, `Lembar ${s1 + 1} (Depan)`));
      if (slice2) sheetsWrap.append(ShuffleUI.drawSheetBox(P.cols, P.rows, slice2, P.pageCount, `Lembar ${s2 + 1} (Belakang)`));
    };

    inpCols.oninput = () => { P.pairIdx = 0; draw(); };
    inpRows.oninput = () => { P.pairIdx = 0; draw(); };
    inpPages.oninput = () => { P.pairIdx = 0; draw(); };
    btnPrev.onclick = () => { P.pairIdx--; draw(); };
    btnNext.onclick = () => { P.pairIdx++; draw(); };

    const m = modal('Acak halaman - pratinjau', [
      h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } },
        ShuffleUI.makeIcon(),
        h('div', { style: { fontSize: '12.5px', lineHeight: '1.4' } }, 'Menampilkan simulasi susunan halaman jika dokumen ini nanti disusun N-up. Atur jumlah kolom dan baris tiap lembar untuk mengecek posisi depan & belakang.')),
      h('div', { class: 'box', style: { display: 'grid', gap: '8px' } },
        h('b', {}, 'Pengacakan saat ini'),
        sumEl,
        h('div', { style: { display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap', marginTop: '4px' } },
          h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Kolom:', inpCols),
          h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Baris:', inpRows),
          h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, 'Jumlah halaman:', inpPages))),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
        h('div', { style: { display: 'flex', gap: '8px' } }, btnPrev, btnNext)),
      sheetsWrap,
    ], [{ label: 'OK', primary: true, run: (c) => c() }]);
    m.back.querySelector('.dlg').dataset.dlg = 'shuffle-preview';
    draw();
  },
};
