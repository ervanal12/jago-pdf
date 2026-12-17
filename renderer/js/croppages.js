// Jago PDF - dialog Crop Pages ala Adobe Acrobat + mode Bebas (geser manual) & Perspektif (4 sudut foto).
// Mesin: lib/crop.js (KT.cropPages, KT.pageBoxes, KT.warpPerspective, KT.replacePageImages).
const CropPages = {
  UNITS: [['mm', 'Milimeter (mm)', 1], ['cm', 'Sentimeter (cm)', 10], ['in', 'Inci (in)', 25.4], ['pt', 'Poin (pt)', 25.4 / 72]],
  BOXES: [['crop', 'CropBox'], ['trim', 'TrimBox'], ['bleed', 'BleedBox'], ['art', 'ArtBox']],

  async open() {
    const d = Docs.cur; if (!d) return toast('Buka dokumen PDF dulu.', true);
    await Docs.flush(d);
    const boxes = await KT.pageBoxes(d.bytes), cur = Math.min(V.cur || 0, boxes.length - 1);
    const initM = (i) => { const m = KT.cropMarginsOf(boxes[i], boxes[i].crop); return { top: +m.top.toFixed(2), bottom: +m.bottom.toFixed(2), left: +m.left.toFixed(2), right: +m.right.toFixed(2) }; };
    const fullQ = () => [[0, 0], [1, 0], [1, 1], [0, 1]];
    const S = {
      d, boxes, page: cur, mode: 'margin', // 'margin' | 'free' | 'persp'
      showAll: true, box: 'crop', unit: 'mm', constrain: false, removeWhite: false,
      m: initM(cur), init: initM(cur),
      sizeMode: 'fixed', fixedPaper: 'none', customW: 0, customH: 0, center: true, xoff: 0, yoff: 0,
      rangeMode: 'from', from: cur + 1, to: cur + 1, apply: 'all',
      quads: boxes.map(() => fullQ()), quadEdited: {}, perspDpi: 200, perspPaper: 'auto',
      cache: {}, drag: null,
    };
    const uFactor = () => (CropPages.UNITS.find((u) => u[0] === S.unit) || CropPages.UNITS[0])[2];
    const toDisp = (mmVal) => +(mmVal / uFactor()).toFixed(S.unit === 'in' ? 3 : 2);
    const fromDisp = (val) => (Number.isFinite(+val) ? +val : 0) * uFactor();
    const fmtNum = (mmVal) => toDisp(mmVal).toLocaleString('id-ID', { maximumFractionDigits: S.unit === 'in' ? 3 : 2 });

    // ---------- komponen UI ----------
    const E = {};
    const chk = (v, lbl, fn) => { const i = h('input', { type: 'checkbox', checked: !!v, onchange: () => fn(i.checked) }); return { i, el: h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, i, lbl) }; };
    const rad = (name, v, lbl, fn, k) => { const i = h('input', { type: 'radio', name, checked: !!v, 'data-k': k, onchange: () => { if (i.checked) fn(); } }); return { i, el: h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, i, lbl) }; };
    const numIn = (w = '84px', step = 0.5) => h('input', { type: 'number', step, style: { width: w } });

    // 1. Margin pangkas (kiri atas)
    E.showAll = chk(S.showAll, 'Tampilkan semua kotak', (v) => { S.showAll = v; draw(); });
    E.boxSel = h('select', { onchange: () => { S.box = E.boxSel.value; draw(); } }, CropPages.BOXES.map(([v, l]) => h('option', { value: v, selected: v === S.box }, l)));
    E.unitSel = h('select', { onchange: () => { S.unit = E.unitSel.value; syncInputs(); draw(); } }, CropPages.UNITS.map(([v, l]) => h('option', { value: v, selected: v === S.unit }, l)));
    E.constrain = chk(S.constrain, 'Kunci proporsi', (v) => { S.constrain = v; });
    E.m = {}; E.uLbls = [];
    const mRow = (k, lbl) => {
      const inp = (E.m[k] = numIn('86px', 0.5)), ul = h('small', {}, S.unit); E.uLbls.push(ul);
      inp.dataset.k = 'm_' + k;
      inp.addEventListener('input', () => {
        const val = Math.max(0, fromDisp(inp.value));
        if (S.constrain) S.m = { top: val, bottom: val, left: val, right: val };
        else S.m[k] = val;
        S.removeWhite = false; E.removeWhite.i.checked = false;
        if (S.constrain) syncMarginInputs(k);
        updateSizeLabel(); draw();
      });
      return h('div', { class: 'fld', style: { gridTemplateColumns: '68px 1fr' } }, h('label', {}, lbl), h('div', { class: 'in' }, inp, ul));
    };
    E.removeWhite = chk(S.removeWhite, 'Buang margin putih', async (v) => { S.removeWhite = v; if (v) await detectWhite(S.page); });
    E.btnZero = h('button', { onclick: () => {
      if (S.mode === 'persp') { S.quads[S.page] = fullQ(); delete S.quadEdited[S.page]; }
      else { S.m = { top: 0, bottom: 0, left: 0, right: 0 }; S.removeWhite = false; E.removeWhite.i.checked = false; syncMarginInputs(); }
      updateSizeLabel(); draw();
    } }, 'Jadikan nol');
    E.btnRevert = h('button', { onclick: () => {
      if (S.mode === 'persp') { S.quads[S.page] = fullQ(); delete S.quadEdited[S.page]; }
      else { S.m = { ...S.init }; S.removeWhite = false; E.removeWhite.i.checked = false; syncMarginInputs(); }
      updateSizeLabel(); draw();
    } }, 'Kembali ke awal');

    E.marginCard = h('div', { class: 'box', style: { display: 'grid', gap: '6px', alignContent: 'start', padding: '10px' } },
      h('b', {}, 'Margin pangkas'),
      h('div', { class: 'in', style: { justifyContent: 'space-between' } }, E.showAll.el, E.boxSel),
      h('div', { class: 'fld', style: { gridTemplateColumns: '68px 1fr' } }, h('label', {}, 'Satuan'), h('div', { class: 'in' }, E.unitSel)),
      h('div', { style: { border: '1px solid var(--line)', borderRadius: '6px', padding: '8px', display: 'grid', gap: '6px' } },
        h('small', { style: { fontWeight: 600 } }, 'Kontrol margin'),
        E.constrain.el, mRow('top', 'Atas'), mRow('bottom', 'Bawah'), mRow('left', 'Kiri'), mRow('right', 'Kanan'),
        E.removeWhite.el, h('div', { class: 'in', style: { marginTop: '2px' } }, E.btnZero, E.btnRevert)));

    // 2. Pratinjau + Mode pangkas (kanan atas)
    const CW = 290, CH = 250, PAD = 12;
    E.cv = h('canvas', { width: CW, height: CH, style: { background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: '6px', display: 'block', margin: '0 auto', touchAction: 'none' } });
    E.sizeLbl = h('div', { style: { textAlign: 'center', fontSize: '12px', color: 'var(--mute)' } });
    E.pgLbl = h('span', { style: { fontSize: '12px', minWidth: '72px', textAlign: 'center' } });
    E.pgPrev = h('button', { class: 'ghost', onclick: () => gotoPage(S.page - 1) }, '◀');
    E.pgNext = h('button', { class: 'ghost', onclick: () => gotoPage(S.page + 1) }, '▶');
    E.modeBtns = {};
    const modeBtn = (id, lbl) => (E.modeBtns[id] = h('button', { 'data-mode': id, onclick: () => setMode(id) }, lbl));
    E.perspDpi = h('select', { onchange: () => { S.perspDpi = +E.perspDpi.value; } }, [[150, '150 DPI (ringan)'], [200, '200 DPI (standar)'], [300, '300 DPI (tajam)']].map(([v, l]) => h('option', { value: v, selected: v === S.perspDpi }, l)));
    E.perspPaper = h('select', { onchange: () => { S.perspPaper = E.perspPaper.value; updateSizeLabel(); } }, [['auto', 'Otomatis (ikut bentuk)'], ...PAPER_OPTS()].map(([v, l]) => h('option', { value: v, selected: v === S.perspPaper }, l)));
    E.perspBox = h('div', { style: { display: 'none', gap: '6px', marginTop: '4px' } },
      h('div', { class: 'in', style: { justifyContent: 'center' } }, h('small', {}, 'Resolusi:'), E.perspDpi, h('small', {}, 'Ukuran:'), E.perspPaper),
      h('div', { class: 'hint' }, 'Tarik 4 titik sudut ke sudut foto/dokumen. Tiap halaman bisa punya 4 titik sendiri. Catatan: mode Perspektif mengubah halaman terpilih menjadi gambar (JPEG), sehingga teks tidak bisa diblok lagi.'));
    E.freeHint = h('div', { class: 'hint', style: { display: 'none' } }, 'Tarik sudut atau tepi kotak untuk mengatur potongan, atau geser bagian dalam kotak bebas dengan mouse.');

    const previewCard = h('div', { class: 'box', style: { display: 'grid', gap: '6px', alignContent: 'start', padding: '10px' } },
      h('div', { class: 'in', style: { justifyContent: 'space-between' } },
        h('div', { class: 'in' }, modeBtn('margin', 'Margin'), modeBtn('free', 'Bebas'), modeBtn('persp', 'Perspektif')),
        h('div', { class: 'in' }, E.pgPrev, E.pgLbl, E.pgNext)),
      E.cv, E.sizeLbl, E.freeHint, E.perspBox);

    // 3. Ubah ukuran halaman (kiri bawah)
    E.szFixed = rad('szm', S.sizeMode === 'fixed', 'Ukuran tetap', () => { S.sizeMode = 'fixed'; syncSizeState(); draw(); }, 'fixed');
    E.szCustom = rad('szm', S.sizeMode === 'custom', 'Kustom', () => { S.sizeMode = 'custom'; syncSizeState(); draw(); }, 'custom');
    E.fixedSel = h('select', { onchange: () => { S.fixedPaper = E.fixedSel.value; syncSizeState(); updateSizeLabel(); draw(); } },
      [['none', 'Tidak ada'], ...PAPER_OPTS()].map(([v, l]) => h('option', { value: v, selected: v === S.fixedPaper }, l)));
    E.cw = numIn('74px', 1); E.ch = numIn('74px', 1); E.xoff = numIn('74px', 0.5); E.yoff = numIn('74px', 0.5);
    const bindSz = (el, key) => el.addEventListener('input', () => { S[key] = fromDisp(el.value); updateSizeLabel(); draw(); });
    bindSz(E.cw, 'customW'); bindSz(E.ch, 'customH'); bindSz(E.xoff, 'xoff'); bindSz(E.yoff, 'yoff');
    E.center = chk(S.center, 'Tengah', (v) => { S.center = v; draw(); });
    E.sizeCard = h('div', { class: 'box', style: { display: 'grid', gap: '6px', alignContent: 'start', padding: '10px' } },
      h('b', {}, 'Ubah ukuran halaman'),
      h('div', { class: 'in' }, E.szFixed.el, h('small', {}, 'Ukuran kertas:'), E.fixedSel),
      h('div', { class: 'in' }, E.szCustom.el, h('small', {}, 'Lebar:'), E.cw, h('small', {}, 'Tinggi:'), E.ch),
      h('div', { class: 'in' }, E.center.el, h('small', {}, 'Geser X:'), E.xoff, h('small', {}, 'Geser Y:'), E.yoff));

    // 4. Rentang halaman (kanan bawah)
    E.rAll = rad('rng', S.rangeMode === 'all', 'Semua', () => { S.rangeMode = 'all'; syncRangeState(); }, 'all');
    E.rFrom = rad('rng', S.rangeMode === 'from', 'Dari:', () => { S.rangeMode = 'from'; syncRangeState(); }, 'from');
    E.fromIn = h('input', { type: 'number', min: 1, max: d.n, value: S.from, style: { width: '64px' }, oninput: () => { S.from = Math.max(1, Math.min(d.n, +E.fromIn.value || 1)); } });
    E.toIn = h('input', { type: 'number', min: 1, max: d.n, value: S.to, style: { width: '64px' }, oninput: () => { S.to = Math.max(1, Math.min(d.n, +E.toIn.value || 1)); } });
    E.applySel = h('select', { onchange: () => { S.apply = E.applySel.value; } },
      [['all', 'Halaman genap dan ganjil'], ['odd', 'Hanya halaman ganjil'], ['even', 'Hanya halaman genap']].map(([v, l]) => h('option', { value: v, selected: v === S.apply }, l)));
    const rangeCard = h('div', { class: 'box', style: { display: 'grid', gap: '6px', alignContent: 'start', padding: '10px' } },
      h('b', {}, 'Rentang halaman'),
      E.rAll.el,
      h('div', { class: 'in' }, E.rFrom.el, E.fromIn, h('small', {}, 'Sampai:'), E.toIn, h('small', {}, `dari ${d.n}`)),
      h('div', { class: 'in' }, h('small', {}, 'Terapkan ke:'), E.applySel));

    E.err = h('div', { class: 'err' });

    // ---------- bantuan geometri pratinjau ----------
    const geom = () => {
      const pb = S.boxes[S.page], sc = Math.min((CW - 2 * PAD) / pb.vw, (CH - 2 * PAD) / pb.vh);
      return { pb, sc, ox: (CW - pb.vw * sc) / 2, oy: (CH - pb.vh * sc) / 2 };
    };
    const cropRectCanvas = () => {
      const { pb, sc, ox, oy } = geom();
      const l = KT.mm(S.m.left), t = KT.mm(S.m.top), r = pb.vw - KT.mm(S.m.right), b = pb.vh - KT.mm(S.m.bottom);
      return { x1: ox + l * sc, y1: oy + t * sc, x2: ox + r * sc, y2: oy + b * sc, pb, sc, ox, oy };
    };
    const activePageSizeMm = () => {
      if (S.sizeMode === 'fixed' && S.fixedPaper !== 'none' && KT.PAPER[S.fixedPaper]) return { w: KT.PAPER[S.fixedPaper][0], h: KT.PAPER[S.fixedPaper][1] };
      if (S.sizeMode === 'custom' && S.customW > 0 && S.customH > 0) return { w: S.customW, h: S.customH };
      return null;
    };

    const syncMarginInputs = (skip) => { for (const k of ['top', 'bottom', 'left', 'right']) if (k !== skip) E.m[k].value = toDisp(S.m[k]); };
    const syncInputs = () => {
      syncMarginInputs(); E.uLbls.forEach((u) => { u.textContent = S.unit; });
      E.cw.value = toDisp(S.customW); E.ch.value = toDisp(S.customH); E.xoff.value = toDisp(S.xoff); E.yoff.value = toDisp(S.yoff);
      updateSizeLabel();
    };
    const syncSizeState = () => {
      const off = S.mode === 'persp', fixedNone = S.sizeMode === 'fixed' && S.fixedPaper === 'none', cust = S.sizeMode === 'custom';
      E.sizeCard.style.opacity = off ? 0.45 : 1;
      E.szFixed.i.disabled = E.szCustom.i.disabled = off;
      E.fixedSel.disabled = off || cust;
      E.cw.disabled = E.ch.disabled = off || !cust;
      E.center.i.disabled = E.xoff.disabled = E.yoff.disabled = off || fixedNone;
    };
    const syncRangeState = () => { E.fromIn.disabled = E.toIn.disabled = S.rangeMode === 'all'; };
    const setMode = (m) => {
      S.mode = m;
      Object.entries(E.modeBtns).forEach(([k, b]) => b.classList.toggle('on', k === m));
      const isP = m === 'persp';
      E.marginCard.style.opacity = isP ? 0.45 : 1;
      E.marginCard.querySelectorAll('input,select').forEach((el) => { el.disabled = isP; });
      E.freeHint.style.display = m === 'free' ? '' : 'none';
      E.perspBox.style.display = isP ? 'grid' : 'none';
      syncSizeState(); updateSizeLabel(); draw();
    };
    const updateSizeLabel = () => {
      const pb = S.boxes[S.page];
      if (S.mode === 'persp') {
        const qPt = S.quads[S.page].map(([nx, ny]) => [nx * pb.vw, ny * pb.vh]);
        const [ow, oh] = KT.perspectiveOut(qPt, 1, S.perspPaper);
        E.sizeLbl.textContent = `Ukuran hasil perspektif: ${fmtNum(KT.toMm(ow))} × ${fmtNum(KT.toMm(oh))} ${S.unit}`;
        return;
      }
      const ps = activePageSizeMm();
      const wMm = ps ? ps.w : Math.max(0, KT.toMm(pb.vw) - S.m.left - S.m.right);
      const hMm = ps ? ps.h : Math.max(0, KT.toMm(pb.vh) - S.m.top - S.m.bottom);
      E.sizeLbl.textContent = `Ukuran hasil pangkas: ${fmtNum(wMm)} × ${fmtNum(hMm)} ${S.unit}`;
    };

    // ---------- render pratinjau halaman ----------
    const renderPageImg = async (idx) => {
      if (S.cache[idx]) return S.cache[idx];
      const page = await d.pdf.getPage(idx + 1), vp1 = page.getViewport({ scale: 1 });
      const sc = Math.min(360 / vp1.width, 400 / vp1.height, 1.5), vp = page.getViewport({ scale: sc });
      const c = h('canvas', { width: Math.ceil(vp.width), height: Math.ceil(vp.height) });
      await page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp, background: '#ffffff' }).promise;
      return (S.cache[idx] = c);
    };
    const detectWhite = async (idx) => {
      const c = await renderPageImg(idx), pb = S.boxes[idx], img = c.getContext('2d').getImageData(0, 0, c.width, c.height);
      const b = KT.whiteBounds(img); if (!b) return;
      const sx = pb.crop.w / c.width, sy = pb.crop.h / c.height, pad = 2; // 2 pt ruang napas
      const rx = Math.max(0, pb.crop.x + b.x0 * sx - pad), ry = Math.max(0, pb.crop.y + b.y0 * sy - pad);
      const rx2 = Math.min(pb.vw, pb.crop.x + (b.x1 + 1) * sx + pad), ry2 = Math.min(pb.vh, pb.crop.y + (b.y1 + 1) * sy + pad);
      S.m = KT.cropMarginsOf(pb, { x: rx, y: ry, w: Math.max(2, rx2 - rx), h: Math.max(2, ry2 - ry) });
      for (const k of ['top', 'bottom', 'left', 'right']) S.m[k] = +S.m[k].toFixed(2);
      syncMarginInputs(); updateSizeLabel(); draw();
    };
    const gotoPage = async (idx) => {
      S.page = Math.max(0, Math.min(d.n - 1, idx));
      E.pgLbl.textContent = `Hal. ${S.page + 1} / ${d.n}`; E.pgPrev.disabled = S.page === 0; E.pgNext.disabled = S.page >= d.n - 1;
      await renderPageImg(S.page); updateSizeLabel(); draw();
    };

    const draw = () => {
      const ctx = E.cv.getContext('2d'); ctx.clearRect(0, 0, CW, CH);
      const { pb, sc, ox, oy } = geom(), pw = pb.vw * sc, ph = pb.vh * sc;
      // latar halaman (MediaBox)
      ctx.fillStyle = '#ffffff'; ctx.fillRect(ox, oy, pw, ph);
      const img = S.cache[S.page];
      if (img) ctx.drawImage(img, ox + pb.crop.x * sc, oy + pb.crop.y * sc, pb.crop.w * sc, pb.crop.h * sc);
      ctx.strokeStyle = '#9aa0b8'; ctx.lineWidth = 1; ctx.strokeRect(ox, oy, pw, ph);

      if (S.mode === 'persp') {
        const pts = S.quads[S.page].map(([nx, ny]) => [ox + nx * pw, oy + ny * ph]);
        // gelap di luar poligon
        ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath();
        ctx.rect(ox, oy, pw, ph); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath();
        ctx.fill('evenodd'); ctx.restore();
        // garis bantu 3x3 di dalam poligon
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
        const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        for (const t of [1 / 3, 2 / 3]) {
          const [a, b] = [lerp(pts[0], pts[1], t), lerp(pts[3], pts[2], t)], [c, e] = [lerp(pts[0], pts[3], t), lerp(pts[1], pts[2], t)];
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(c[0], c[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
        }
        ctx.setLineDash([]);
        // tepi poligon & 4 titik sudut
        ctx.strokeStyle = '#ff5c39'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.stroke();
        pts.forEach(([x, y], i) => {
          ctx.fillStyle = '#3d1fd1'; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y + 0.5);
        });
        ctx.restore();
        return;
      }

      // mode margin atau bebas
      const rc = cropRectCanvas(), cw = Math.max(0, rc.x2 - rc.x1), ch = Math.max(0, rc.y2 - rc.y1);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.rect(ox, oy, pw, ph); ctx.rect(rc.x1, rc.y1, cw, ch); ctx.fill('evenodd');
      if (S.showAll) { ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.strokeRect(ox + pb.crop.x * sc, oy + pb.crop.y * sc, pb.crop.w * sc, pb.crop.h * sc); ctx.setLineDash([]); }
      ctx.strokeStyle = S.mode === 'free' ? '#ff5c39' : '#2563eb'; ctx.lineWidth = 1.8; ctx.strokeRect(rc.x1, rc.y1, cw, ch);
      // pratinjau ubah ukuran halaman bila aktif
      const ps = activePageSizeMm();
      if (ps) {
        const PW = KT.mm(ps.w) * sc, PH = KT.mm(ps.h) * sc;
        let nx = S.center ? rc.x1 + (cw - PW) / 2 : rc.x1, ny = S.center ? rc.y1 + (ch - PH) / 2 : rc.y1;
        nx += KT.mm(S.xoff) * sc; ny -= KT.mm(S.yoff) * sc;
        ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 3]); ctx.strokeRect(nx, ny, PW, PH); ctx.setLineDash([]);
      }
      // pegangan geser di mode bebas
      if (S.mode === 'free') {
        const mx = (rc.x1 + rc.x2) / 2, my = (rc.y1 + rc.y2) / 2;
        for (const [hx, hy] of [[rc.x1, rc.y1], [mx, rc.y1], [rc.x2, rc.y1], [rc.x2, my], [rc.x2, rc.y2], [mx, rc.y2], [rc.x1, rc.y2], [rc.x1, my]]) {
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#ff5c39'; ctx.lineWidth = 1.5; ctx.fillRect(hx - 4, hy - 4, 8, 8); ctx.strokeRect(hx - 4, hy - 4, 8, 8);
        }
      }
      ctx.restore();
    };

    // ---------- interaksi mouse/pointer di pratinjau ----------
    const canvasPt = (ev) => { const r = E.cv.getBoundingClientRect(); return [(ev.clientX - r.left) * (CW / r.width), (ev.clientY - r.top) * (CH / r.height)]; };
    const hitFree = (cx, cy) => {
      const rc = cropRectCanvas(), mx = (rc.x1 + rc.x2) / 2, my = (rc.y1 + rc.y2) / 2, R = 9;
      const hs = [['tl', rc.x1, rc.y1, 'nwse-resize'], ['t', mx, rc.y1, 'ns-resize'], ['tr', rc.x2, rc.y1, 'nesw-resize'], ['r', rc.x2, my, 'ew-resize'],
        ['br', rc.x2, rc.y2, 'nwse-resize'], ['b', mx, rc.y2, 'ns-resize'], ['bl', rc.x1, rc.y2, 'nesw-resize'], ['l', rc.x1, my, 'ew-resize']];
      for (const [k, x, y, curName] of hs) if (Math.abs(cx - x) <= R && Math.abs(cy - y) <= R) return { kind: k, cur: curName };
      if (cx > rc.x1 && cx < rc.x2 && cy > rc.y1 && cy < rc.y2) return { kind: 'move', cur: 'move' };
      return { kind: 'new', cur: 'crosshair' };
    };
    const hitPersp = (cx, cy) => {
      const { pb, sc, ox, oy } = geom(), pw = pb.vw * sc, ph = pb.vh * sc;
      const pts = S.quads[S.page].map(([nx, ny]) => [ox + nx * pw, oy + ny * ph]);
      for (let i = 0; i < 4; i++) if (Math.hypot(cx - pts[i][0], cy - pts[i][1]) <= 13) return { kind: 'pt', idx: i, cur: 'grab' };
      return { kind: 'none', cur: 'default' };
    };
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    E.cv.addEventListener('pointerdown', (ev) => {
      if (S.mode === 'margin') return;
      const [cx, cy] = canvasPt(ev), { pb, sc, ox, oy } = geom();
      if (S.mode === 'persp') {
        const h0 = hitPersp(cx, cy); if (h0.kind !== 'pt') return;
        S.drag = { mode: 'persp', idx: h0.idx }; E.cv.setPointerCapture(ev.pointerId); return;
      }
      const h0 = hitFree(cx, cy), px = clamp((cx - ox) / sc, 0, pb.vw), py = clamp((cy - oy) / sc, 0, pb.vh);
      S.drag = { mode: 'free', kind: h0.kind, sx: px, sy: py, orig: { ...S.m } };
      S.removeWhite = false; E.removeWhite.i.checked = false;
      E.cv.setPointerCapture(ev.pointerId);
    });
    E.cv.addEventListener('pointermove', (ev) => {
      const [cx, cy] = canvasPt(ev), { pb, sc, ox, oy } = geom();
      if (!S.drag) {
        E.cv.style.cursor = S.mode === 'free' ? hitFree(cx, cy).cur : S.mode === 'persp' ? hitPersp(cx, cy).cur : 'default';
        return;
      }
      if (S.drag.mode === 'persp') {
        const nx = clamp((cx - ox) / (pb.vw * sc), 0, 1), ny = clamp((cy - oy) / (pb.vh * sc), 0, 1);
        S.quads[S.page][S.drag.idx] = [nx, ny]; S.quadEdited[S.page] = true; updateSizeLabel(); draw(); return;
      }
      const px = clamp((cx - ox) / sc, 0, pb.vw), py = clamp((cy - oy) / sc, 0, pb.vh), minS = 6;
      const o = S.drag.orig; let l = KT.mm(o.left), t = KT.mm(o.top), r = pb.vw - KT.mm(o.right), b = pb.vh - KT.mm(o.bottom), k = S.drag.kind;
      if (k === 'move') {
        const bw = r - l, bh = b - t, dx = clamp(px - S.drag.sx, -l, pb.vw - r), dy = clamp(py - S.drag.sy, -t, pb.vh - b);
        l += dx; r = l + bw; t += dy; b = t + bh;
      } else if (k === 'new') {
        l = Math.min(S.drag.sx, px); r = Math.max(S.drag.sx, px); t = Math.min(S.drag.sy, py); b = Math.max(S.drag.sy, py);
        if (r - l < minS) r = Math.min(pb.vw, l + minS); if (b - t < minS) b = Math.min(pb.vh, t + minS);
      } else {
        if (k.includes('l')) l = clamp(px, 0, r - minS);
        if (k.includes('r')) r = clamp(px, l + minS, pb.vw);
        if (k.includes('t')) t = clamp(py, 0, b - minS);
        if (k.includes('b')) b = clamp(py, t + minS, pb.vh);
      }
      S.m = { left: +KT.toMm(l).toFixed(2), top: +KT.toMm(t).toFixed(2), right: +KT.toMm(pb.vw - r).toFixed(2), bottom: +KT.toMm(pb.vh - b).toFixed(2) };
      syncMarginInputs(); updateSizeLabel(); draw();
    });
    const endDrag = () => { S.drag = null; };
    E.cv.addEventListener('pointerup', endDrag); E.cv.addEventListener('pointercancel', endDrag);

    // ---------- eksekusi OK ----------
    const applyCrop = async (close, back) => {
      const dlg = back.firstChild; E.err.textContent = '';
      const pagesStr = S.rangeMode === 'all' ? 'semua' : `${Math.min(S.from, S.to)}-${Math.max(S.from, S.to)}`;
      try {
        dlg.classList.add('busy'); await nextFrame();
        if (S.mode === 'persp') {
          const sel = KT.parseRange(pagesStr, d.n).filter((i) => (S.apply === 'odd' ? i % 2 === 0 : S.apply === 'even' ? i % 2 === 1 : true));
          if (!sel.length) throw new Error('Tidak ada halaman yang cocok dengan rentang dan pilihan genap/ganjil.');
          const todo = sel.filter((i) => S.quadEdited[i] || S.perspPaper !== 'auto');
          if (!todo.length) throw new Error('Geser minimal satu titik sudut di pratinjau, atau pilih ukuran kertas hasil.');
          const list = [];
          for (const i of todo) {
            const page = await d.pdf.getPage(i + 1), vp1 = page.getViewport({ scale: 1 });
            const sc = Math.min(S.perspDpi / 72, 3600 / Math.max(vp1.width, vp1.height)), vp = page.getViewport({ scale: sc });
            const c = h('canvas', { width: Math.ceil(vp.width), height: Math.ceil(vp.height) }), cx = c.getContext('2d', { alpha: false });
            await page.render({ canvasContext: cx, viewport: vp, background: '#ffffff' }).promise;
            const qPx = S.quads[i].map(([nx, ny]) => [nx * c.width, ny * c.height]);
            const [ow, oh] = KT.perspectiveOut(qPx, sc, S.perspPaper);
            const pxW = Math.min(3600, Math.max(16, Math.round(ow * sc))), pxH = Math.min(3600, Math.max(16, Math.round(oh * sc)));
            const warped = KT.warpPerspective(cx.getImageData(0, 0, c.width, c.height), qPx, pxW, pxH);
            const oc = h('canvas', { width: warped.width, height: warped.height });
            oc.getContext('2d').putImageData(new ImageData(warped.data, warped.width, warped.height), 0, 0);
            const jpg = await new Promise((res) => oc.toBlob((bl) => bl.arrayBuffer().then((ab) => res(new Uint8Array(ab))), 'image/jpeg', 0.92));
            list.push({ index: i, img: jpg, w: ow, h: oh });
          }
          await Docs.apply('Crop Perspektif', (b) => KT.replacePageImages(b, list));
          close(); toast(`Crop Perspektif selesai (${list.length} halaman)`); return;
        }
        // mode margin atau bebas
        let perPage = null;
        if (S.removeWhite) {
          perPage = {};
          const sel = KT.parseRange(pagesStr, d.n).filter((i) => (S.apply === 'odd' ? i % 2 === 0 : S.apply === 'even' ? i % 2 === 1 : true));
          for (const i of sel) {
            const c = await renderPageImg(i), pb = S.boxes[i], b = KT.whiteBounds(c.getContext('2d').getImageData(0, 0, c.width, c.height));
            if (!b) continue;
            const sx = pb.crop.w / c.width, sy = pb.crop.h / c.height, pad = 2;
            const rx = Math.max(0, pb.crop.x + b.x0 * sx - pad), ry = Math.max(0, pb.crop.y + b.y0 * sy - pad);
            const rx2 = Math.min(pb.vw, pb.crop.x + (b.x1 + 1) * sx + pad), ry2 = Math.min(pb.vh, pb.crop.y + (b.y1 + 1) * sy + pad);
            perPage[i] = KT.cropMarginsOf(pb, { x: rx, y: ry, w: Math.max(2, rx2 - rx), h: Math.max(2, ry2 - ry) });
          }
        }
        const ps = activePageSizeMm();
        const opts = {
          pages: pagesStr, apply: S.apply, box: S.box, margins: { ...S.m }, perPage,
          pageSize: ps ? { w: ps.w, h: ps.h, center: S.center, xoff: S.xoff, yoff: S.yoff } : null,
        };
        await Docs.apply('Crop Pages', (b) => KT.cropPages(b, opts));
        close(); toast('Crop Pages selesai');
      } catch (e) { console.error(e); E.err.textContent = e.message || String(e); dlg.classList.remove('busy'); }
    };

    const topGrid = h('div', { style: { display: 'grid', gridTemplateColumns: '320px 1fr', gap: '12px' } }, E.marginCard, previewCard);
    const botGrid = h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 300px', gap: '12px' } }, E.sizeCard, rangeCard);
    const m = modal('Crop Pages (Pangkas halaman)', [topGrid, botGrid, E.err], [
      { label: 'Batal', run: (c) => c() },
      { label: 'OK', primary: true, run: applyCrop },
    ], { wide: true });
    CropPages._cur = { S, E, setMode, gotoPage, draw }; // akses untuk tes otomatis
    syncInputs(); syncRangeState(); setMode('margin');
    await gotoPage(cur);
    return m;
  },
};
