// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Direct PDF editing without conversion: overlay objects, burned into the PDF on save/next operation.
// "Edit teks" = cover-and-replace (white box + new text); it does not delete the hidden original text layer.
const FONT_CSS = { Helvetica: 'Helvetica, Arial, "Liberation Sans", sans-serif', Times: '"Times New Roman", Times, "Liberation Serif", serif', Courier: '"Courier New", Courier, "Liberation Mono", monospace' };
const Editor = {
  tool: 'hand', sel: null, pending: null, sysFonts: [], fontsLoaded: false,
  p: { color: '#c00000', size: 14, font: 'Helvetica', bold: false, italic: false, underline: false, width: 1.5 },
  TOOLS: [['hand', '✋ Tangan'], ['select', '↖ Pilih'], ['text', 'T Teks'], ['edit', '✎ Edit teks'], ['white', '▭ Tutup putih'], ['rect', '□ Kotak'], ['hl', '▬ Sorot'], ['line', '╱ Garis'], ['img', '🖼 Gambar'], ['sig', '✍ Tanda tangan']],
};
Editor.fontCss = (name) => FONT_CSS[name] || (name ? `"${String(name).replace(/"/g, '')}", sans-serif` : FONT_CSS.Helvetica);
Editor.loadFonts = () => {
  if (Editor._fontPromise) return Editor._fontPromise;
  Editor._fontPromise = (async () => {
    try {
      const list = kt.fonts ? await kt.fonts() : [];
      const std = new Set(Object.keys(FONT_CSS));
      Editor.sysFonts = (Array.isArray(list) ? list : []).filter((f) => f && !std.has(f));
      if (Shell.view === 'doc') Editor.drawBar();
    } catch (e) { /* abaikan bila tidak tersedia */ }
    return Editor.sysFonts;
  })();
  return Editor._fontPromise;
};
const pt = (px) => px / ZF();
const objs = (i) => (Docs.cur.ovl[i] = Docs.cur.ovl[i] || []);
const pageEl = (i) => pagesEl().children[i];

Editor.setTool = (t) => {
  Editor.tool = t; Editor.deselect();
  $('#v-doc').classList.toggle('tool-edit', t === 'edit');
  $('#v-doc').classList.toggle('tool-hand', t === 'hand');
  Editor.activate(); Editor.drawBar();
  if (t === 'img') Editor.pickImage(); else if (t === 'sig') Editor.pickSignature();
};
Editor.drawBar = () => {
  const bar = clear($('#edbar')); bar.hidden = Shell.view !== 'doc'; if (bar.hidden) return;
  if (!Editor._fontPromise) Editor.loadFonts();
  $('#v-doc').classList.toggle('tool-hand', Editor.tool === 'hand');
  const P = Editor.p, o = Editor.sel && Editor.sel.o;
  bar.append(...Editor.TOOLS.map(([k, l]) => h('button', { class: 'ghost' + (Editor.tool === k ? ' on' : ''), onclick: () => Editor.setTool(k) }, l)), h('span', { class: 'sep' }));
  const set = (k, v) => { P[k] = v; if (o) { const map = { color: o.t === 'text' ? 'color' : o.t === 'rect' ? 'stroke' : o.t === 'hl' ? 'fill' : 'color', size: 'size', font: 'font', bold: 'bold', italic: 'italic', underline: 'underline', width: 'width' }; if (o.t === 'text' || k === 'color' || k === 'width') o[map[k]] = v; if (o.t === 'rect' && k === 'color') o.stroke = v; Editor.refreshPage(pageEl(Editor.sel.i)); Editor.reselect(); } };
  const fontSel = h('select', { title: 'Jenis huruf', style: { maxWidth: '170px' }, onchange: (e) => set('font', e.target.value) },
    h('optgroup', { label: 'Font standar PDF' }, Object.keys(FONT_CSS).map((f) => h('option', { value: f, selected: f === P.font }, f))),
    Editor.sysFonts.length ? h('optgroup', { label: `Font komputer (${Editor.sysFonts.length})` }, Editor.sysFonts.map((f) => h('option', { value: f, selected: f === P.font }, f))) : null);
  bar.append(
    fontSel,
    h('input', { type: 'number', min: 4, max: 200, value: Math.round(P.size * 10) / 10, style: { width: '58px' }, title: 'Ukuran huruf (pt)', onchange: (e) => set('size', +e.target.value || 12) }),
    h('button', { class: P.bold ? 'on' : '', title: 'Tebal (Bold)', onclick: () => { set('bold', !P.bold); Editor.drawBar(); } }, 'B'),
    h('button', { class: P.italic ? 'on' : '', title: 'Miring (Italic)', style: { fontStyle: 'italic' }, onclick: () => { set('italic', !P.italic); Editor.drawBar(); } }, 'I'),
    h('button', { class: P.underline ? 'on' : '', title: 'Garis bawah (Underline)', style: { textDecoration: 'underline' }, onclick: () => { set('underline', !P.underline); Editor.drawBar(); } }, 'U'),
    h('input', { type: 'color', value: P.color, title: 'Warna', onchange: (e) => set('color', e.target.value) }),
    h('input', { type: 'number', min: 0.5, max: 20, step: 0.5, value: P.width, style: { width: '58px' }, title: 'Tebal garis', onchange: (e) => set('width', +e.target.value || 1) }),
    h('button', { class: 'ghost', onclick: () => Editor.remove() }, '🗑 Hapus objek'), h('small', { style: { color: 'var(--mute)' } }, Editor.hint()));
};
Editor.hint = () => ({ hand: 'Seret untuk menggeser dokumen.', select: 'Klik objek untuk memilih, seret untuk memindah, Delete untuk menghapus.', text: 'Klik di halaman lalu ketik. Klik ganda objek teks untuk mengubah isinya.', edit: 'Klik teks asli di halaman untuk menggantinya (ditutup putih lalu ditulis ulang).', white: 'Seret untuk menutup area dengan warna putih.', rect: 'Seret untuk menggambar kotak.', hl: 'Seret untuk menyorot.', line: 'Seret untuk menarik garis.', img: 'Klik di halaman untuk menaruh gambar.', sig: 'Klik di halaman untuk menaruh tanda tangan.' }[Editor.tool] || '');

// ---------- rendering objects ----------
Editor.refreshPage = (el) => {
  const i = +el.dataset.i, ov = el.querySelector('.ovl'); if (!ov) return; clear(ov); ov.classList.toggle('active', Editor.isCreate());
  ((Docs.cur && Docs.cur.ovl[i]) || []).forEach((o) => ov.append(Editor.mk(o, i)));
  Editor.bindOvl(el, i);
};
Editor.px = (el, o) => { const z = ZF(); el.style.left = o.x * z + 'px'; el.style.top = o.y * z + 'px'; if (o.w != null && o.t !== 'text') el.style.width = o.w * z + 'px'; if (o.h != null && o.t !== 'text') el.style.height = o.h * z + 'px'; };
Editor.mk = (o, i) => {
  const z = ZF(); let el;
  if (o.t === 'text') {
    el = h('div', { class: 'ob txt', contentEditable: 'false', spellcheck: false }, o.text);
    Object.assign(el.style, { whiteSpace: 'pre', fontSize: o.size * z + 'px', color: o.color, fontFamily: Editor.fontCss(o.font), fontWeight: o.bold ? 700 : 400, fontStyle: o.italic ? 'italic' : 'normal', textDecoration: o.underline ? 'underline' : 'none' });
    el.addEventListener('input', () => { o.text = el.innerText.replace(/\n$/, ''); });
    el.addEventListener('dblclick', () => Editor.edit(el));
    el.addEventListener('blur', () => { el.contentEditable = 'false'; o.text = el.innerText.replace(/\n$/, ''); if (!o.text.trim()) Editor.drop(o, i); else { o.w = pt(el.offsetWidth); o.h = pt(el.offsetHeight); } });
  } else if (o.t === 'line') {
    const ns = 'http://www.w3.org/2000/svg', x = Math.min(o.x1, o.x2), y = Math.min(o.y1, o.y2), w = Math.abs(o.x2 - o.x1) + 4, hh = Math.abs(o.y2 - o.y1) + 4;
    el = h('div', { class: 'ob' }); el.style.cssText = ''; Object.assign(el.style, { left: (x - 2) * z + 'px', top: (y - 2) * z + 'px', width: w * z + 'px', height: hh * z + 'px', cursor: 'move' });
    const s = document.createElementNS(ns, 'svg'); s.setAttribute('width', w * z); s.setAttribute('height', hh * z);
    const l = document.createElementNS(ns, 'line'); [['x1', o.x1 - x + 2], ['y1', o.y1 - y + 2], ['x2', o.x2 - x + 2], ['y2', o.y2 - y + 2]].forEach(([k, v]) => l.setAttribute(k, v * z));
    l.setAttribute('stroke', o.color); l.setAttribute('stroke-width', (o.width || 1) * z); s.append(l); el.append(s);
  } else if (o.t === 'img') { el = h('div', { class: 'ob', style: { cursor: 'move' } }, h('img', { src: o.url, alt: '' }), h('span', { class: 'hd' })); }
  else {
    el = h('div', { class: 'ob', style: { cursor: 'move' } }, h('span', { class: 'hd' }));
    const fill = o.t === 'white' ? '#fff' : o.fill && o.fill !== 'none' ? o.fill : 'transparent';
    Object.assign(el.style, { background: fill, opacity: o.t === 'hl' ? o.opacity ?? 0.4 : o.opacity ?? 1, border: o.stroke ? `${(o.width || 1) * z}px solid ${o.stroke}` : o.t === 'white' ? '1px dotted rgba(0,0,0,.25)' : 'none' });
  }
  if (o.t !== 'line') Editor.px(el, o);
  el._o = o; el._i = i;
  el.addEventListener('pointerdown', (e) => Editor.down(e, el, o, i));
  return el;
};
Editor.drop = (o, i) => { const a = objs(i); a.splice(a.indexOf(o), 1); Editor.sel = null; Editor.refreshPage(pageEl(i)); };
Editor.edit = (el) => { el.contentEditable = 'plaintext-only'; el.focus(); const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
Editor.select = (el, o, i) => { Editor.deselect(); Editor.sel = { el, o, i }; el.classList.add('sel'); Editor.syncProps(o); };
Editor.reselect = () => { const s = Editor.sel; if (!s) return; const el = [...pageEl(s.i).querySelectorAll('.ob')].find((e) => e._o === s.o); if (el) { Editor.sel.el = el; el.classList.add('sel'); } };
Editor.deselect = () => { if (Editor.sel) Editor.sel.el.classList.remove('sel'); Editor.sel = null; };
Editor.syncProps = (o) => { if (o.t === 'text') Object.assign(Editor.p, { color: o.color, size: o.size, font: o.font, bold: !!o.bold, italic: !!o.italic, underline: !!o.underline }); };
Editor.remove = () => { const s = Editor.sel; if (s) Editor.drop(s.o, s.i); };
Editor.touch = () => { Docs.cur.dirty = true; Shell.updateChrome(); };

// move / resize
Editor.down = (e, el, o, i) => {
  if (Editor.tool === 'hand' || Editor.tool === 'edit') return;
  if (el.contentEditable === 'plaintext-only') return;
  e.stopPropagation(); e.preventDefault(); Editor.select(el, o, i);
  const resize = e.target.classList.contains('hd'), sx = e.clientX, sy = e.clientY, ox = o.x, oy = o.y, ow = o.w, oh = o.h, o1 = o.x1, o2 = o.x2, p1 = o.y1, p2 = o.y2;
  el.setPointerCapture(e.pointerId);
  const mv = (ev) => {
    const dx = pt(ev.clientX - sx), dy = pt(ev.clientY - sy);
    if (resize) { o.w = Math.max(6, ow + dx); o.h = o.t === 'img' ? (o.w * oh) / ow : Math.max(6, oh + dy); }
    else if (o.t === 'line') { o.x1 = o1 + dx; o.x2 = o2 + dx; o.y1 = p1 + dy; o.y2 = p2 + dy; } else { o.x = ox + dx; o.y = oy + dy; }
    if (o.t === 'line') { const n = Editor.mk(o, i); el.replaceWith(n); el = n; n.classList.add('sel'); n.setPointerCapture(ev.pointerId); Editor.sel.el = n; n.addEventListener('pointermove', mv); n.addEventListener('pointerup', up); }
    else Editor.px(el, o);
  };
  const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); Editor.touch(); };
  el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
};

// creation on the overlay layer
Editor.bindOvl = (el, i) => {
  const ov = el.querySelector('.ovl'); if (ov._b) return; ov._b = true;
  ov.addEventListener('pointerdown', (e) => {
    if (e.target !== ov) return;
    const r = ov.getBoundingClientRect(), x = pt(e.clientX - r.left), y = pt(e.clientY - r.top), t = Editor.tool, P = Editor.p;
    if (!Docs.cur.ovl[i]) Docs.cur.ovl[i] = [];
    if (t === 'text') { const o = { t: 'text', x, y: y - P.size / 2, text: 'Teks', size: P.size, color: P.color, font: P.font, bold: P.bold, italic: P.italic, underline: P.underline }; objs(i).push(o); Editor.add(o, i, true); Editor.touch(); return; }
    if ((t === 'img' || t === 'sig') && Editor.pending) {
      const g = Editor.pending, w = t === 'sig' ? 150 : Math.min(300, g.w * 0.75), o = { t: 'img', x, y, w, h: (w * g.h) / g.w, data: g.data, mime: g.mime, url: g.url };
      objs(i).push(o); Editor.add(o, i); Editor.pending = null; Editor.touch(); Editor.setTool('select'); Editor.select(...Editor.find(o, i)); return;
    }
    if (['white', 'rect', 'hl', 'line'].includes(t)) {
      e.preventDefault(); ov.setPointerCapture(e.pointerId);
      const o = t === 'line' ? { t, x1: x, y1: y, x2: x, y2: y, color: P.color, width: P.width } : { t, x, y, w: 0, h: 0, fill: t === 'hl' ? '#ffe600' : t === 'rect' ? 'none' : undefined, stroke: t === 'rect' ? P.color : undefined, width: P.width, opacity: t === 'hl' ? 0.4 : 1 };
      let node = Editor.mk(o, i); ov.append(node);
      const mv = (ev) => { const cx = pt(ev.clientX - r.left), cy = pt(ev.clientY - r.top); if (t === 'line') { o.x2 = cx; o.y2 = cy; } else { o.x = Math.min(x, cx); o.y = Math.min(y, cy); o.w = Math.abs(cx - x); o.h = Math.abs(cy - y); } const n = Editor.mk(o, i); node.replaceWith(n); node = n; };
      const up = () => { ov.removeEventListener('pointermove', mv); ov.removeEventListener('pointerup', up); node.remove(); const big = t === 'line' ? Math.hypot(o.x2 - o.x1, o.y2 - o.y1) > 3 : o.w > 3 && o.h > 3; if (big) { objs(i).push(o); Editor.add(o, i); Editor.touch(); } };
      ov.addEventListener('pointermove', mv); ov.addEventListener('pointerup', up);
    }
  });
  ov.addEventListener('mousedown', (e) => { if (e.target === ov && Editor.tool === 'select') Editor.deselect(); });
};
Editor.find = (o, i) => { const el = [...pageEl(i).querySelectorAll('.ob')].find((e) => e._o === o); return [el, o, i]; };
Editor.add = (o, i, edit) => { const n = Editor.mk(o, i); pageEl(i).querySelector('.ovl').append(n); if (edit) { Editor.select(n, o, i); Editor.edit(n); } return n; };
// overlay layer is pointer-transparent unless a creation tool is active; objects stay interactive via select tool
Editor.isCreate = () => ['text', 'white', 'rect', 'hl', 'line'].includes(Editor.tool) || (['img', 'sig'].includes(Editor.tool) && !!Editor.pending);
Editor.activate = () => { document.querySelectorAll('.ovl').forEach((o) => o.classList.toggle('active', Editor.isCreate())); };

// click on original text in "edit" mode
document.addEventListener('click', (e) => {
  if (Editor.tool !== 'edit') return;
  const span = e.target.closest && e.target.closest('.textLayer span'); if (!span) return;
  const pg = span.closest('.page'), i = +pg.dataset.i, pr = pg.getBoundingClientRect(), r = span.getBoundingClientRect(), cs = getComputedStyle(span);
  const size = Math.max(4, pt(parseFloat(cs.fontSize))), fam = cs.fontFamily.toLowerCase();
  const font = /mono|courier/.test(fam) ? 'Courier' : /serif/.test(fam) && !/sans/.test(fam) ? 'Times' : 'Helvetica';
  if (!Docs.cur.ovl[i]) Docs.cur.ovl[i] = [];
  const x = pt(r.left - pr.left), y = pt(r.top - pr.top), w = pt(r.width), hh = pt(r.height);
  const cover = { t: 'white', x: x - 1.5, y: y - 1, w: w + 3, h: hh * 1.15 + 1 };
  const o = { t: 'text', x, y: y - size * 0.04, text: span.textContent, size, color: '#000000', font, bold: /bold/i.test(cs.fontWeight) || +cs.fontWeight >= 600, italic: false, underline: false };
  objs(i).push(cover, o); Editor.touch(); Editor.setTool('select'); Editor.refreshPage(pg);
  const [el] = Editor.find(o, i); Editor.select(el, o, i); Editor.drawBar(); Editor.edit(el);
});
document.addEventListener('keydown', (e) => {
  const ed = document.activeElement && document.activeElement.isContentEditable;
  if (!Editor.sel || ed || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); Editor.remove(); }
  else if (e.key.startsWith('Arrow')) { e.preventDefault(); const o = Editor.sel.o, st = e.shiftKey ? 10 : 1, k = e.key; if (o.t === 'line') { const dx = k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0, dy = k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0; o.x1 += dx; o.x2 += dx; o.y1 += dy; o.y2 += dy; } else { o.x += k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0; o.y += k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0; } const s = Editor.sel; Editor.refreshPage(pageEl(s.i)); Editor.select(...Editor.find(o, s.i)); Editor.touch(); }
  else if (e.key === 'Escape') Editor.deselect();
});

// ---------- geser dokumen dengan alat Tangan ----------
(() => {
  const root = $('#v-doc'); if (!root) return;
  let pan = null;
  root.addEventListener('pointerdown', (e) => {
    if (Editor.tool !== 'hand' || e.button !== 0) return;
    if (e.target.closest && e.target.closest('button,input,select,textarea')) return;
    pan = { id: e.pointerId, sx: e.clientX, sy: e.clientY, sl: root.scrollLeft, st: root.scrollTop };
    root.classList.add('grabbing');
    try { root.setPointerCapture(e.pointerId); } catch (er) { /* abaikan */ }
    e.preventDefault();
  });
  root.addEventListener('pointermove', (e) => {
    if (!pan) return;
    root.scrollLeft = pan.sl - (e.clientX - pan.sx);
    root.scrollTop = pan.st - (e.clientY - pan.sy);
  });
  const end = () => { if (!pan) return; pan = null; root.classList.remove('grabbing'); };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
})();

// Render teks ber-font sistem ke PNG tajam (~288 DPI) agar tampil identik saat disimpan ke PDF
Editor.rasterizeText = async (o) => {
  const sc = 4, size = o.size || 12, lh = size * 1.2, lines = String(o.text || '').split('\n');
  const fontStr = `${o.italic ? 'italic ' : ''}${o.bold ? '700 ' : '400 '}${size * sc}px ${Editor.fontCss(o.font)}`;
  const mc = h('canvas', { width: 10, height: 10 }), mctx = mc.getContext('2d');
  mctx.font = fontStr;
  let maxW = 10;
  const widths = lines.map((ln) => { const w = mctx.measureText(ln).width / sc; if (w > maxW) maxW = w; return w; });
  const pad = Math.max(2, size * 0.15), wPt = Math.max(maxW, 4) + pad * 2, hPt = lines.length * lh + pad * 2;
  const cv = h('canvas', { width: Math.ceil(wPt * sc), height: Math.ceil(hPt * sc) }), ctx = cv.getContext('2d');
  ctx.font = fontStr; ctx.fillStyle = o.color || '#000000'; ctx.textBaseline = 'alphabetic';
  lines.forEach((ln, i) => {
    const y = (pad + size * 0.94 + i * lh) * sc;
    ctx.fillText(ln, pad * sc, y);
    if (o.underline && widths[i] > 0) {
      ctx.strokeStyle = o.color || '#000000'; ctx.lineWidth = Math.max(1, size * 0.065 * sc);
      ctx.beginPath(); ctx.moveTo(pad * sc, y + size * 0.12 * sc); ctx.lineTo((pad + widths[i]) * sc, y + size * 0.12 * sc); ctx.stroke();
    }
  });
  const data = await new Promise((res) => cv.toBlob((bl) => bl.arrayBuffer().then((ab) => res(new Uint8Array(ab))), 'image/png'));
  return { t: 'img', x: o.x - pad, y: o.y - pad, w: wPt, h: hPt, mime: 'image/png', data };
};

// ---------- images & signatures ----------
const dataUrlBytes = (u) => Uint8Array.from(atob(u.split(',')[1]), (c) => c.charCodeAt(0));
Editor.setPending = (data, mime, w, h) => { Editor.pending = { data, mime, w, h, url: URL.createObjectURL(new Blob([data], { type: mime })) }; Editor.activate(); Editor.drawBar(); toast('Klik di halaman untuk menaruh'); };
Editor.pickImage = async () => {
  const [p] = await kt.openDialog({ filters: [{ name: 'Gambar', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'] }] }); if (!p) return Editor.setTool('select');
  let b = await kt.read(p), mime = b[0] === 0xff ? 'image/jpeg' : 'image/png';
  const bmp = await createImageBitmap(new Blob([b]));
  if (!(b[0] === 0xff || (b[0] === 0x89 && b[1] === 0x50))) { b = await Files.bitmapPng(bmp); mime = 'image/png'; }
  Editor.setPending(b, mime, bmp.width, bmp.height);
};
Editor.pickSignature = async () => { const s = await Sig.pick(); if (!s) return Editor.setTool('select'); Editor.setPending(s.data, 'image/png', s.w, s.h); };

const Sig = {
  async pick() {
    return new Promise((resolve) => {
      const W = 960, H = 320, cv = h('canvas', { width: W, height: H, style: { width: '480px', height: '160px', border: '1px dashed var(--line)', background: '#fff', borderRadius: '6px', touchAction: 'none', maxWidth: '100%' } });
      const ctx = cv.getContext('2d'); let mode = 'draw', color = '#101820', drawing = false, last = null;
      const fresh = () => ctx.clearRect(0, 0, W, H);
      const pos = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height]; };
      cv.addEventListener('pointerdown', (e) => { if (mode !== 'draw') return; drawing = true; last = pos(e); cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', (e) => { if (!drawing) return; const p = pos(e); ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...p); ctx.stroke(); last = p; });
      cv.addEventListener('pointerup', () => { drawing = false; });
      const name = h('input', { type: 'text', placeholder: 'Ketik nama untuk tanda tangan', style: { width: '260px' } });
      const fonts = ['"Segoe Script","Brush Script MT","Lucida Handwriting",cursive', '"Segoe Print","Comic Sans MS",cursive', 'Georgia,"Times New Roman",serif'];
      const fsel = h('select', {}, fonts.map((f, i) => h('option', { value: f }, 'Gaya ' + (i + 1))));
      const typed = () => { fresh(); ctx.fillStyle = color; ctx.font = `italic 120px ${fsel.value}`; ctx.textBaseline = 'middle'; ctx.fillText(name.value, 30, H / 2, W - 60); };
      name.addEventListener('input', typed); fsel.addEventListener('change', typed);
      const rmw = h('input', { type: 'checkbox', checked: true }), file = h('input', { type: 'file', accept: 'image/*' });
      file.addEventListener('change', async () => { const f = file.files[0]; if (!f) return; const bm = await createImageBitmap(f), s = Math.min(W / bm.width, H / bm.height); fresh(); ctx.drawImage(bm, 0, 0, bm.width * s, bm.height * s); if (rmw.checked) { const id = ctx.getImageData(0, 0, W, H), d = id.data; for (let i = 0; i < d.length; i += 4) { const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; d[i + 3] = l > 215 ? 0 : l > 150 ? ((215 - l) / 65) * 255 : 255; } ctx.putImageData(id, 0, 0); } });
      const saved = store.get('sigs', []), keep = h('input', { type: 'checkbox', checked: true });
      const row = h('div', { class: 'in' }); const rerender = () => { clear(row); saved.forEach((u, k) => row.append(h('span', {}, h('img', { src: u, style: { height: '40px', background: '#fff', border: '1px solid var(--line)', cursor: 'pointer' }, onclick: async () => { m.close(); const bm = await createImageBitmap(await (await fetch(u)).blob()); resolve({ data: dataUrlBytes(u), w: bm.width, h: bm.height }); } }), h('button', { class: 'ghost', title: 'Hapus', onclick: () => { saved.splice(k, 1); store.set('sigs', saved); rerender(); } }, '✕')))); }; rerender();
      const tab = (k, l, ...nodes) => ({ k, l, nodes });
      const panes = { draw: h('div', { class: 'in' }, h('button', { onclick: fresh }, 'Hapus coretan'), h('small', {}, 'Gambar dengan mouse / layar sentuh / pen tablet')), type: h('div', { class: 'in' }, name, fsel), up: h('div', { class: 'in' }, file, h('label', {}, rmw, ' hapus latar putih')) };
      const tabs = h('div', { class: 'in' }, [['draw', 'Gambar'], ['type', 'Ketik'], ['up', 'Unggah gambar']].map(([k, l]) => h('button', { class: k === 'draw' ? 'on' : '', onclick: (e) => { mode = k; fresh(); [...tabs.children].forEach((b) => b.classList.remove('on')); e.target.classList.add('on'); Object.entries(panes).forEach(([kk, p]) => { p.style.display = kk === k ? '' : 'none'; }); } }, l)));
      Object.entries(panes).forEach(([k, p]) => { if (k !== 'draw') p.style.display = 'none'; });
      const cols = h('div', { class: 'in' }, h('small', {}, 'Warna tinta:'), ['#101820', '#1d3a8a', '#7f1d1d'].map((c) => h('button', { style: { background: c, width: '24px', height: '24px', padding: 0 }, onclick: () => { color = c; if (mode === 'type') typed(); } })));
      const m = modal('Tanda tangan', [tabs, panes.draw, panes.type, panes.up, cols, cv, h('div', { class: 'in' }, h('label', {}, keep, ' simpan untuk dipakai lagi')), saved.length ? h('div', {}, h('small', {}, 'Tersimpan (klik untuk pakai):'), row) : null, h('div', { class: 'hint' }, 'Ini tanda tangan visual (gambar). Bukan tanda tangan digital bersertifikat.')],
        [{ label: 'Batal', run: (c) => { c(); resolve(null); } }, { label: 'Pakai', primary: true, run: (c) => {
          const id = ctx.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (id[(y * W + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (x1 <= x0) return toast('Tanda tangan masih kosong', true);
          const pad = 6, w = x1 - x0 + 2 * pad, hh = y1 - y0 + 2 * pad, out = h('canvas', { width: w, height: hh });
          out.getContext('2d').drawImage(cv, x0 - pad, y0 - pad, w, hh, 0, 0, w, hh);
          const url = out.toDataURL('image/png'); if (keep.checked) { saved.unshift(url); store.set('sigs', saved.slice(0, 8)); }
          c(); resolve({ data: dataUrlBytes(url), w, h: hh });
        } }], { wide: false });
    });
  },
};
