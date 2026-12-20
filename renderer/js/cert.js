// Jago PDF - Tools Sertifikat Massal (+ Tambah Teks bebas, Input Langsung dinamis, Impor CSV / Excel .xlsx, Tanda tangan, ekspor 1 PDF atau pecah ke ZIP).
const Cert = {
  async open() {
    const d = Docs.cur; if (!d) return toast('Buka template sertifikat (PDF) dulu.', true);
    await Docs.flush(d);
    if (!Editor._fontPromise) Editor.loadFonts();
    const pg1 = await d.pdf.getPage(1), vp1 = pg1.getViewport({ scale: 1 });
    const PW = vp1.width, PH = vp1.height;

    let seq = 0;
    const newField = (col, idx) => ({
      id: 'f' + (++seq), col, on: true,
      x: Math.round(PW * 0.1), y: Math.round(Math.min(PH * 0.85, PH * (0.40 + (idx % 6) * 0.09))), w: Math.round(PW * 0.8),
      size: idx === 0 ? 24 : 16, color: idx === 0 ? '#1d0f66' : '#222222',
      font: 'Helvetica', bold: idx === 0, italic: false, underline: false, align: 'center',
    });

    const firstField = newField('Teks 1', 0);
    const S = {
      d, PW, PH, rows: [],
      fields: [firstField], sigs: [], overrides: {},
      curRow: 0, selId: firstField.id, scope: 'all', // 'all' | 'one'
      exportMode: 'pdf', nameCol: firstField.col, prefix: 'Sertifikat',
      bgCanvas: null, drag: null,
    };

    // Render latar halaman 1 template PDF sekali untuk pratinjau cepat
    const CW = 470, CH = 340, PAD = 10;
    const sc = Math.min((CW - 2 * PAD) / PW, (CH - 2 * PAD) / PH);
    const ox = (CW - PW * sc) / 2, oy = (CH - PH * sc) / 2;
    const bg = h('canvas', { width: Math.ceil(PW * sc * 2), height: Math.ceil(PH * sc * 2) });
    await pg1.render({ canvasContext: bg.getContext('2d', { alpha: false }), viewport: pg1.getViewport({ scale: sc * 2 }), background: '#ffffff' }).promise;
    S.bgCanvas = bg;

    const E = {};
    const rowBox = (extra, ...kids) => h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', ...(extra || {}) } }, ...kids);
    const headers = () => S.fields.map((f) => f.col);
    const getBase = (id) => S.fields.find((f) => f.id === id) || S.sigs.find((s) => s.id === id);
    const getEff = (id, rIdx = S.curRow) => {
      const b = getBase(id); if (!b) return null;
      const ov = (S.overrides[rIdx] && S.overrides[rIdx][id]) || null;
      return ov ? { ...b, ...ov } : { ...b };
    };
    const patchItem = (id, patch) => {
      const b = getBase(id); if (!b) return;
      if (S.scope === 'one' && S.rows.length >= 2) {
        S.overrides[S.curRow] = S.overrides[S.curRow] || {};
        S.overrides[S.curRow][id] = { ...(S.overrides[S.curRow][id] || {}), ...patch };
      } else {
        Object.assign(b, patch);
      }
    };

    // ---------- 1. Data Peserta (Impor CSV/Excel + Input Langsung dinamis) ----------
    E.dataInfo = h('small', { style: { color: 'var(--mute)' } });
    const importData = async () => {
      const [p] = await kt.openDialog({ filters: [{ name: 'Tabel Peserta (CSV / Excel)', extensions: ['csv', 'xlsx'] }] });
      if (!p) return;
      try {
        const raw = await kt.read(p);
        const parsed = /\.xlsx$/i.test(p) ? await KT.parseXlsx(raw) : KT.parseCsv(new TextDecoder('utf-8').decode(raw));
        if (!parsed.rows.length) throw new Error('Tidak ada baris data peserta di dalam tabel.');
        S.rows = parsed.rows;
        S.fields = parsed.headers.map((col, i) => newField(col, i));
        S.overrides = {}; S.curRow = 0; S.scope = 'all';
        S.selId = S.fields[0] ? S.fields[0].id : null; S.nameCol = S.fields[0] ? S.fields[0].col : '';
        rebuildLists(); draw();
        toast(`Berhasil memuat ${S.rows.length} peserta dari ${baseName(p)}`);
      } catch (e) { toast(e.message || String(e), true); }
    };

    const openDirectInput = () => {
      const cols = headers();
      if (!cols.length) return toast('Tambahkan minimal 1 kotak teks dulu (+ Tambah Teks).', true);
      const draft = S.rows.length ? S.rows.map((r) => ({ ...r })) : [Object.fromEntries(cols.map((c) => [c, '']))];
      const tb = h('tbody');
      const renderTable = (focusLast) => {
        clear(tb);
        let firstNew = null;
        draft.forEach((r, idx) => {
          const inputs = cols.map((col, ci) => {
            const inp = h('input', {
              type: 'text', value: r[col] ?? '', placeholder: col,
              style: { width: '100%', minWidth: '120px' },
              'data-row': idx, 'data-col': col,
              oninput: () => { r[col] = inp.value; },
            });
            if (focusLast && idx === draft.length - 1 && ci === 0) firstNew = inp;
            return h('td', {}, inp);
          });
          tb.append(h('tr', {},
            h('td', { style: { width: '32px', color: 'var(--mute)' } }, String(idx + 1)),
            ...inputs,
            h('td', { style: { width: '36px' } }, h('button', {
              class: 'ghost', title: 'Hapus peserta',
              onclick: () => { if (draft.length <= 1) { cols.forEach((c) => { r[c] = ''; }); } else draft.splice(idx, 1); renderTable(false); },
            }, '✕'))));
        });
        if (firstNew) firstNew.focus();
      };
      const addRowBtn = h('button', { 'data-k': 'add_row', onclick: () => { draft.push(Object.fromEntries(cols.map((c) => [c, '']))); renderTable(true); } }, '+ Tambah Peserta');
      const tblWrap = h('div', { style: { maxHeight: '360px', overflow: 'auto', border: '1px solid var(--line)', borderRadius: '6px' } },
        h('table', { class: 't' },
          h('thead', {}, h('tr', {}, h('th', {}, '#'), ...cols.map((c) => h('th', {}, c)), h('th', {}, ''))),
          tb));
      renderTable(false);
      modal('Input Data Peserta Langsung', [
        h('div', { class: 'hint' }, `Kolom otomatis mengikuti kotak teks yang Anda buat (${cols.join(', ')}). Klik "+ Tambah Peserta" untuk menambah baris baru.`),
        tblWrap,
        rowBox({}, addRowBtn, h('small', { style: { color: 'var(--mute)' } }, 'Baris yang kosong semua akan diabaikan.')),
      ], [
        { label: 'Batal', run: (c) => c() },
        { label: 'Simpan Data', primary: true, run: (c) => {
          const clean = draft.filter((r) => cols.some((col) => String(r[col] || '').trim() !== ''));
          S.rows = clean;
          S.curRow = Math.min(S.curRow, Math.max(0, S.rows.length - 1));
          if (S.rows.length < 2) S.scope = 'all';
          if (!cols.includes(S.nameCol)) S.nameCol = cols[0] || '';
          rebuildLists(); draw(); c();
          toast(S.rows.length ? `${S.rows.length} data peserta tersimpan` : 'Data peserta dikosongkan');
        } },
      ], { wide: true });
    };

    const dataCard = h('div', { class: 'box', style: { display: 'grid', gap: '6px', padding: '10px' } },
      h('b', {}, '1. Data Peserta'),
      rowBox({},
        h('button', { 'data-k': 'import', onclick: importData }, '📂 Impor CSV / Excel…'),
        h('button', { 'data-k': 'direct_input', onclick: openDirectInput }, '✏ Input Langsung…')),
      E.dataInfo);

    // ---------- 2. Elemen & Gaya (+ Tambah Teks, + Tanda tangan) ----------
    const addTextBox = () => {
      let n = S.fields.length + 1, name = `Teks ${n}`;
      while (S.fields.some((f) => f.col === name)) name = `Teks ${++n}`;
      const f = newField(name, S.fields.length);
      S.fields.push(f); S.selId = f.id;
      if (!S.nameCol) S.nameCol = f.col;
      rebuildLists(); draw();
    };
    const addSignature = async () => {
      const sig = await Sig.pick(); if (!sig) return;
      const w = Math.min(150, PW * 0.28), hPt = (w * sig.h) / sig.w;
      const item = { id: 's' + (Date.now() % 100000), label: `Tanda tangan ${S.sigs.length + 1}`, x: Math.round((PW - w) / 2), y: Math.round(PH * 0.72), w: Math.round(w), h: Math.round(hPt), data: sig.data, mime: 'image/png', img: null };
      item.img = await createImageBitmap(new Blob([sig.data], { type: 'image/png' }));
      S.sigs.push(item); S.selId = item.id; rebuildLists(); draw();
    };

    E.elemList = h('div', { style: { display: 'grid', gap: '4px', maxHeight: '125px', overflow: 'auto' } });
    E.scopeAll = h('input', { type: 'radio', name: 'cscope', checked: true, 'data-k': 'scope_all', onchange: () => { S.scope = 'all'; syncStylePanel(); } });
    E.scopeOne = h('input', { type: 'radio', name: 'cscope', checked: false, 'data-k': 'scope_one', onchange: () => { S.scope = 'one'; syncStylePanel(); } });
    E.scopeOneLbl = h('span', {}, 'Hanya peserta ini');
    E.resetOneBtn = h('button', { class: 'ghost', style: { fontSize: '11px', padding: '2px 6px' }, onclick: () => { delete S.overrides[S.curRow]; syncStylePanel(); draw(); } }, 'Reset peserta ini');
    E.scopeRow = rowBox({ fontSize: '12px', borderTop: '1px solid var(--line)', paddingTop: '6px' },
      h('label', { style: { display: 'flex', gap: '4px', alignItems: 'center' } }, E.scopeAll, 'Edit massal (semua)'),
      h('label', { style: { display: 'flex', gap: '4px', alignItems: 'center' } }, E.scopeOne, E.scopeOneLbl),
      E.resetOneBtn);
    E.styleWrap = h('div', { style: { display: 'grid', gap: '6px' } });

    const elemCard = h('div', { class: 'box', style: { display: 'grid', gap: '6px', padding: '10px' } },
      rowBox({ justifyContent: 'space-between' }, h('b', {}, '2. Elemen & Gaya'),
        rowBox({},
          h('button', { 'data-k': 'add_text', onclick: addTextBox }, '+ Tambah Teks'),
          h('button', { 'data-k': 'addsig', onclick: addSignature }, '✍ + Tanda tangan'))),
      E.elemList, E.scopeRow, E.styleWrap);

    // ---------- 3. Opsi Ekspor ----------
    E.expPdf = h('input', { type: 'radio', name: 'cexp', checked: true, 'data-k': 'exp_pdf', onchange: () => { S.exportMode = 'pdf'; syncExpState(); } });
    E.expZip = h('input', { type: 'radio', name: 'cexp', checked: false, 'data-k': 'exp_zip', onchange: () => { S.exportMode = 'zip'; syncExpState(); } });
    E.nameColSel = h('select', { 'data-k': 'nameCol', onchange: () => { S.nameCol = E.nameColSel.value; } });
    E.prefixIn = h('input', { type: 'text', value: S.prefix, style: { width: '110px' }, oninput: () => { S.prefix = E.prefixIn.value || 'Sertifikat'; } });
    E.zipRow = rowBox({ paddingLeft: '18px', fontSize: '12px' }, h('small', {}, 'Awalan:'), E.prefixIn, h('small', {}, 'Nama dari kolom:'), E.nameColSel);
    const exportCard = h('div', { class: 'box', style: { display: 'grid', gap: '5px', padding: '10px' } },
      h('b', {}, '3. Mode Ekspor'),
      h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, E.expPdf, 'Gabung jadi 1 PDF (siap cetak)'),
      h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, E.expZip, 'Pecah 1 PDF per peserta → ekspor .zip (e-sertifikat)'),
      E.zipRow);

    // ---------- 4. Pratinjau interaktif (kanan) ----------
    E.cv = h('canvas', { width: CW, height: CH, style: { background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: '6px', display: 'block', margin: '0 auto', touchAction: 'none' } });
    E.rowPrev = h('button', { class: 'ghost', onclick: () => gotoRow(S.curRow - 1) }, '◀');
    E.rowNext = h('button', { class: 'ghost', onclick: () => gotoRow(S.curRow + 1) }, '▶');
    E.rowLbl = h('span', { style: { fontSize: '12px', fontWeight: 600 } });
    E.err = h('div', { class: 'err' });
    const rightCol = h('div', { class: 'box', style: { display: 'grid', gap: '6px', padding: '10px', alignContent: 'start' } },
      rowBox({ justifyContent: 'space-between' }, h('b', {}, 'Pratinjau Sertifikat'), rowBox({}, E.rowPrev, E.rowLbl, E.rowNext)),
      E.cv,
      h('div', { class: 'hint' }, 'Tambahkan kotak teks sesuai kebutuhan (mis. Nama, No Absen), geser langsung di pratinjau, lalu isi peserta lewat "Input Langsung…" atau "Impor CSV / Excel…".'));

    // ---------- sinkronisasi UI ----------
    const syncExpState = () => { E.zipRow.style.display = S.exportMode === 'zip' ? 'flex' : 'none'; };
    const gotoRow = (idx) => {
      if (!S.rows.length) return;
      S.curRow = Math.max(0, Math.min(S.rows.length - 1, idx));
      syncStylePanel(); draw();
    };
    const renameField = (f, nextName) => {
      const clean = nextName.trim(); if (!clean || clean === f.col) return;
      const old = f.col; f.col = clean;
      S.rows.forEach((r) => { if (old in r) { r[clean] = r[old]; delete r[old]; } });
      if (S.nameCol === old) S.nameCol = clean;
      syncDataInfo(); draw();
    };
    const syncDataInfo = () => {
      const cols = headers();
      E.dataInfo.textContent = S.rows.length
        ? `${S.rows.length} peserta · ${cols.length} kotak teks (${cols.join(', ')})`
        : `Belum ada data peserta · ${cols.length} kotak teks (${cols.join(', ') || 'kosong'})`;
      clear(E.nameColSel);
      cols.forEach((col) => E.nameColSel.append(h('option', { value: col, selected: col === S.nameCol }, col)));
    };
    const rebuildLists = () => {
      syncDataInfo();
      clear(E.elemList);
      if (!S.fields.length && !S.sigs.length) {
        E.elemList.append(h('small', { style: { color: 'var(--mute)' } }, 'Belum ada elemen. Klik "+ Tambah Teks" atau "+ Tanda tangan".'));
      }
      S.fields.forEach((f, idx) => {
        const sel = S.selId === f.id;
        const nameIn = h('input', {
          type: 'text', value: f.col, title: 'Ganti nama kolom teks', 'data-field-name': idx,
          style: { flex: 1, minWidth: '80px', padding: '2px 6px', fontSize: '12px' },
          onclick: (ev) => { ev.stopPropagation(); if (!sel) { S.selId = f.id; rebuildLists(); draw(); } },
          onchange: () => renameField(f, nameIn.value),
        });
        const delBtn = h('button', {
          class: 'ghost', title: 'Hapus kotak teks',
          onclick: (ev) => {
            ev.stopPropagation();
            S.fields.splice(idx, 1);
            if (S.selId === f.id) S.selId = (S.fields[0] && S.fields[0].id) || (S.sigs[0] && S.sigs[0].id) || null;
            rebuildLists(); draw();
          },
        }, '✕');
        E.elemList.append(h('div', {
          style: { display: 'flex', alignItems: 'center', gap: '6px', padding: '3px 6px', borderRadius: '4px', cursor: 'pointer', background: sel ? 'var(--accent-soft)' : 'transparent', border: sel ? '1px solid var(--accent)' : '1px solid transparent' },
          onclick: () => { S.selId = f.id; rebuildLists(); draw(); },
        }, h('span', { style: { fontSize: '11px', color: 'var(--mute)' } }, 'T'), nameIn, h('small', { style: { color: 'var(--mute)', whiteSpace: 'nowrap' } }, `${getEff(f.id).size} pt`), delBtn));
      });
      S.sigs.forEach((s, idx) => {
        const sel = S.selId === s.id;
        E.elemList.append(h('div', {
          style: { display: 'flex', alignItems: 'center', gap: '6px', padding: '3px 6px', borderRadius: '4px', cursor: 'pointer', background: sel ? 'var(--accent-soft)' : 'transparent', border: sel ? '1px solid var(--accent)' : '1px solid transparent' },
          onclick: () => { S.selId = s.id; rebuildLists(); draw(); },
        }, h('span', { style: { flex: 1, fontSize: '12px' } }, '✍ ' + s.label),
          h('button', { class: 'ghost', title: 'Hapus tanda tangan', onclick: (ev) => { ev.stopPropagation(); S.sigs.splice(idx, 1); if (S.selId === s.id) S.selId = (S.fields[0] && S.fields[0].id) || null; rebuildLists(); draw(); } }, '✕')));
      });
      syncStylePanel();
    };

    const syncStylePanel = () => {
      const multi = S.rows.length >= 2;
      if (!multi) S.scope = 'all';
      E.scopeRow.style.display = multi ? 'flex' : 'none';
      E.scopeAll.checked = S.scope === 'all'; E.scopeOne.checked = S.scope === 'one';
      const r = S.rows[S.curRow] || {}, hasOv = !!(S.overrides[S.curRow] && Object.keys(S.overrides[S.curRow]).length);
      const firstCol = S.fields[0] && S.fields[0].col, firstVal = firstCol ? (r[firstCol] || '') : '';
      E.rowLbl.textContent = S.rows.length
        ? `Peserta ${S.curRow + 1}/${S.rows.length}${firstVal ? ' · ' + firstVal.slice(0, 18) : ''}${hasOv ? ' ★' : ''}`
        : 'Mode tata letak (0 peserta)';
      E.rowPrev.disabled = S.curRow <= 0 || !S.rows.length; E.rowNext.disabled = S.curRow >= S.rows.length - 1 || !S.rows.length;
      E.scopeOneLbl.textContent = `Hanya peserta #${S.curRow + 1}`;
      E.resetOneBtn.style.display = hasOv ? '' : 'none';
      clear(E.styleWrap);
      const cur = S.selId && getEff(S.selId);
      if (!cur) return;
      if (cur.data) {
        const wIn = h('input', { type: 'number', min: 20, max: Math.round(PW), value: Math.round(cur.w), style: { width: '74px' }, oninput: () => { const nw = Math.max(20, +wIn.value || 60); patchItem(cur.id, { w: nw, h: Math.round((nw * cur.h) / cur.w) }); draw(); } });
        E.styleWrap.append(rowBox({}, h('small', {}, 'Lebar tanda tangan:'), wIn, h('small', {}, 'pt')));
        return;
      }
      const fSel = h('select', { style: { maxWidth: '155px' }, onchange: () => { patchItem(cur.id, { font: fSel.value }); draw(); } },
        h('optgroup', { label: 'Font standar PDF' }, Object.keys(FONT_CSS).map((fn) => h('option', { value: fn, selected: fn === cur.font }, fn))),
        Editor.sysFonts.length ? h('optgroup', { label: `Font komputer (${Editor.sysFonts.length})` }, Editor.sysFonts.map((fn) => h('option', { value: fn, selected: fn === cur.font }, fn))) : null);
      const szIn = h('input', { type: 'number', min: 6, max: 160, value: cur.size, style: { width: '62px' }, 'data-k': 'fsize', oninput: () => { patchItem(cur.id, { size: Math.max(6, +szIn.value || 14) }); rebuildLists(); draw(); } });
      const colIn = h('input', { type: 'color', value: cur.color || '#000000', onchange: () => { patchItem(cur.id, { color: colIn.value }); draw(); } });
      const alSel = h('select', { onchange: () => { patchItem(cur.id, { align: alSel.value }); draw(); } },
        [['left', 'Kiri'], ['center', 'Tengah'], ['right', 'Kanan']].map(([v, l]) => h('option', { value: v, selected: v === (cur.align || 'center') }, l)));
      E.styleWrap.append(
        rowBox({}, fSel, szIn, colIn),
        rowBox({},
          h('button', { class: cur.bold ? 'on' : '', onclick: () => { patchItem(cur.id, { bold: !cur.bold }); syncStylePanel(); draw(); } }, 'B'),
          h('button', { class: cur.italic ? 'on' : '', style: { fontStyle: 'italic' }, onclick: () => { patchItem(cur.id, { italic: !cur.italic }); syncStylePanel(); draw(); } }, 'I'),
          h('button', { class: cur.underline ? 'on' : '', style: { textDecoration: 'underline' }, onclick: () => { patchItem(cur.id, { underline: !cur.underline }); syncStylePanel(); draw(); } }, 'U'),
          h('small', {}, 'Rata:'), alSel));
    };

    // ---------- gambar pratinjau ----------
    const itemBoxPx = (m) => {
      if (m.data) return { x: ox + m.x * sc, y: oy + m.y * sc, w: m.w * sc, h: m.h * sc };
      return { x: ox + m.x * sc, y: oy + m.y * sc, w: (m.w || 160) * sc, h: Math.max(16, (m.size || 18) * 1.25 * sc) };
    };
    const draw = () => {
      const c = E.cv.getContext('2d'); c.clearRect(0, 0, CW, CH);
      c.fillStyle = '#fff'; c.fillRect(ox, oy, PW * sc, PH * sc);
      c.drawImage(S.bgCanvas, ox, oy, PW * sc, PH * sc);
      c.strokeStyle = '#9aa0b8'; c.lineWidth = 1; c.strokeRect(ox, oy, PW * sc, PH * sc);
      const row = S.rows[S.curRow] || null;
      for (const f of S.fields) {
        const m = getEff(f.id), bx = itemBoxPx(m);
        const txt = row ? String(row[m.col] ?? '') : `[${m.col}]`;
        c.save();
        c.font = `${m.italic ? 'italic ' : ''}${m.bold ? '700 ' : '400 '}${Math.max(6, m.size * sc)}px ${Editor.fontCss(m.font)}`;
        c.fillStyle = row ? (m.color || '#000') : 'rgba(61,31,209,0.55)'; c.textBaseline = 'top';
        const tw = c.measureText(txt).width;
        const tx = m.align === 'center' ? bx.x + (bx.w - tw) / 2 : m.align === 'right' ? bx.x + bx.w - tw : bx.x;
        c.fillText(txt, tx, bx.y + 1);
        if (m.underline && tw > 0) {
          c.strokeStyle = c.fillStyle; c.lineWidth = Math.max(1, m.size * sc * 0.065);
          c.beginPath(); c.moveTo(tx, bx.y + m.size * sc * 1.06); c.lineTo(tx + tw, bx.y + m.size * sc * 1.06); c.stroke();
        }
        const sel = S.selId === f.id;
        c.strokeStyle = sel ? '#ff5c39' : 'rgba(61,31,209,0.35)'; c.lineWidth = sel ? 1.6 : 1;
        c.setLineDash(sel ? [] : [3, 2]); c.strokeRect(bx.x, bx.y, bx.w, bx.h); c.setLineDash([]);
        if (sel) { c.fillStyle = '#ff5c39'; c.fillRect(bx.x + bx.w - 4, bx.y + bx.h / 2 - 4, 8, 8); }
        c.restore();
      }
      for (const s of S.sigs) {
        const m = getEff(s.id), bx = itemBoxPx(m), sel = S.selId === s.id;
        if (s.img) c.drawImage(s.img, bx.x, bx.y, bx.w, bx.h);
        c.save(); c.strokeStyle = sel ? '#ff5c39' : 'rgba(61,31,209,0.35)'; c.lineWidth = sel ? 1.6 : 1;
        c.strokeRect(bx.x, bx.y, bx.w, bx.h);
        if (sel) { c.fillStyle = '#ff5c39'; c.fillRect(bx.x + bx.w - 4, bx.y + bx.h - 4, 8, 8); }
        c.restore();
      }
    };

    // ---------- geser & ubah ukuran dengan mouse ----------
    const cPt = (ev) => { const r = E.cv.getBoundingClientRect(); return [(ev.clientX - r.left) * (CW / r.width), (ev.clientY - r.top) * (CH / r.height)]; };
    E.cv.addEventListener('pointerdown', (ev) => {
      const [cx, cy] = cPt(ev), items = [...S.sigs, ...S.fields].reverse();
      for (const it of items) {
        const m = getEff(it.id), bx = itemBoxPx(m);
        if (S.selId === it.id) {
          const hx = bx.x + bx.w, hy = m.data ? bx.y + bx.h : bx.y + bx.h / 2;
          if (Math.abs(cx - hx) <= 9 && Math.abs(cy - hy) <= 9) {
            S.drag = { id: it.id, kind: 'resize', sx: cx, sy: cy, orig: m }; E.cv.setPointerCapture(ev.pointerId); return;
          }
        }
        if (cx >= bx.x && cx <= bx.x + bx.w && cy >= bx.y && cy <= bx.y + bx.h) {
          S.selId = it.id; S.drag = { id: it.id, kind: 'move', sx: cx, sy: cy, orig: m };
          E.cv.setPointerCapture(ev.pointerId); rebuildLists(); draw(); return;
        }
      }
    });
    E.cv.addEventListener('pointermove', (ev) => {
      if (!S.drag) return;
      const [cx, cy] = cPt(ev), dx = (cx - S.drag.sx) / sc, dy = (cy - S.drag.sy) / sc, o = S.drag.orig;
      if (S.drag.kind === 'move') patchItem(S.drag.id, { x: Math.round(o.x + dx), y: Math.round(o.y + dy) });
      else if (o.data) { const nw = Math.max(20, Math.round(o.w + dx)); patchItem(S.drag.id, { w: nw, h: Math.round((nw * o.h) / o.w) }); }
      else patchItem(S.drag.id, { w: Math.max(40, Math.round(o.w + dx)) });
      draw();
    });
    const endDrag = () => { if (S.drag) { S.drag = null; syncStylePanel(); } };
    E.cv.addEventListener('pointerup', endDrag); E.cv.addEventListener('pointercancel', endDrag);

    const rasterizeSys = async (o) => {
      const imgObj = await Editor.rasterizeText(o);
      if (o.w && o.align === 'center') imgObj.x = o.x + (o.w - imgObj.w) / 2;
      else if (o.w && o.align === 'right') imgObj.x = o.x + (o.w - imgObj.w);
      return imgObj;
    };

    // ---------- eksekusi Buat Sertifikat ----------
    const runBuild = async (close, back) => {
      const dlg = back.firstChild; E.err.textContent = '';
      if (!S.rows.length) { E.err.textContent = 'Belum ada data peserta. Klik "Input Langsung…" atau "Impor CSV / Excel…" dulu.'; return; }
      try {
        dlg.classList.add('busy'); await nextFrame();
        const opts = { rows: S.rows, fields: S.fields, overrides: S.overrides, sigs: S.sigs, rasterize: rasterizeSys, nameCol: S.nameCol, prefix: S.prefix };
        if (S.exportMode === 'pdf') {
          status(`Membuat ${S.rows.length} halaman sertifikat…`); await nextFrame();
          const pdf = await KT.buildCertPdf(d.bytes, opts);
          await Docs.open(pdf, stripExt(d.name) + '_sertifikat.pdf'); Shell.show('doc');
          status('Siap'); close(); toast(`Sertifikat selesai (${S.rows.length} halaman siap cetak)`);
        } else {
          const p = await kt.saveDialog({ name: `${KT.safeCertName(S.prefix)}_${S.rows.length}orang.zip`, filters: [{ name: 'Arsip ZIP', extensions: ['zip'] }] });
          if (!p) { dlg.classList.remove('busy'); return; }
          const { zip, files } = await KT.buildCertZip(d.bytes, { ...opts, onProgress: (a, b) => status(`Membuat e-sertifikat ${a}/${b}…`) });
          await kt.write(p, zip);
          status('Siap'); close(); toast(`${files.length} e-sertifikat disimpan ke ${baseName(p)}`);
        }
      } catch (e) { console.error(e); E.err.textContent = e.message || String(e); dlg.classList.remove('busy'); status('Siap'); }
    };

    const leftCol = h('div', { style: { display: 'grid', gap: '8px', alignContent: 'start' } }, dataCard, elemCard, exportCard);
    const body = h('div', { style: { display: 'grid', gridTemplateColumns: '400px 1fr', gap: '12px', alignItems: 'start' } }, leftCol, rightCol);
    const m = modal('Buat Sertifikat Massal', [body, E.err], [
      { label: 'Batal', run: (c) => c() },
      { label: 'Buat Sertifikat', primary: true, run: runBuild },
    ], { wide: true });
    Cert._cur = { S, E, draw, gotoRow, rebuildLists, syncStylePanel, openDirectInput, addTextBox };
    rebuildLists(); syncExpState(); draw();
    return m;
  },
};
