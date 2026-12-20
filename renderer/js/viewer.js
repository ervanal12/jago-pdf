// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Viewer: continuous scroll, lazy canvas + text layer, thumbnails (drag reorder), zoom, find.
const V = { zoom: 1, fit: 'width', doc: null, rev: -1, sel: new Set(), cur: 0, vp: [], io: null, tio: null, find: null };
const ZF = () => (V.zoom * 96) / 72; // pt -> css px
const dprc = () => Math.min(window.devicePixelRatio || 1, 2);
const pagesEl = () => $('#pages');

V.show = async (d, keepPage) => {
  V.doc = d; V.rev = d.rev;
  const keep = keepPage ? V.cur : 0;
  V.io && V.io.disconnect(); V.tio && V.tio.disconnect();
  V.vp = [];
  for (let i = 1; i <= d.n; i++) { const p = await d.pdf.getPage(i), vp = p.getViewport({ scale: 1 }); V.vp.push([vp.width, vp.height]); }
  if (typeof Settings !== 'undefined') { const dz = Settings.get().defaultZoom; if (dz === 'width' || dz === 'page') V.fit = dz; else if (+dz > 0) { V.fit = null; V.zoom = +dz / 100; } }
  if (V.fit) V.applyFit(true);
  const root = $('#v-doc');
  V.io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? V.render(e.target) : V.free(e.target))), { root, rootMargin: '1200px 0px' });
  clear(pagesEl());
  V.vp.forEach((_, i) => {
    const el = h('div', { class: 'page', 'data-i': i }, h('canvas'), h('div', { class: 'textLayer' }), h('div', { class: 'ovl' }), h('div', { class: 'page-lbl' }, `${i + 1} / ${d.n}`));
    pagesEl().append(el); V.io.observe(el);
  });
  V.size(); V.thumbs(); V.goto(Math.min(keep, d.n - 1), true); V.updateNav();
};
V.size = () => {
  [...pagesEl().children].forEach((el) => {
    const [w, hh] = V.vp[+el.dataset.i]; el.style.width = w * ZF() + 'px'; el.style.height = hh * ZF() + 'px'; el.style.marginBottom = '14px';
    el.style.setProperty('--scale-factor', ZF()); el.dataset.tok = '';
    Editor.refreshPage(el);
  });
  V.io && [...pagesEl().children].forEach((el) => { V.io.unobserve(el); V.io.observe(el); });
};
V.free = (el) => { if (el._task) { try { el._task.cancel(); } catch (e) { /* done */ } } const c = el.firstChild; if (c && c.width > 1) { c.width = 1; c.height = 1; } el.dataset.tok = ''; clear(el.querySelector('.textLayer')); };
V.render = async (el) => {
  const d = V.doc, i = +el.dataset.i, tok = `${d.rev}:${V.zoom}`;
  if (!d || el.dataset.tok === tok) return; el.dataset.tok = tok;
  if (el._task) { try { el._task.cancel(); } catch (e) { /* already done */ } }
  try {
    const page = await d.pdf.getPage(i + 1), vp = page.getViewport({ scale: ZF() * dprc() }), c = h('canvas');
    c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const task = (el._task = page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp, background: '#ffffff' }));
    await task.promise;
    if (el.dataset.tok !== tok) return;
    el.firstChild.replaceWith(c);
    const tl = el.querySelector('.textLayer'); clear(tl);
    const tc = await page.getTextContent();
    if (el.dataset.tok !== tok) return;
    await pdfjsLib.renderTextLayer({ textContentSource: tc, container: tl, viewport: page.getViewport({ scale: ZF() }), textDivs: [] }).promise;
    V.markHits(el);
  } catch (e) { if (!(e && e.name === 'RenderingCancelledException') && el.dataset.tok === tok) console.warn('render', i, e); }
};
V.applyFit = (silent) => {
  const root = $('#v-doc'), mw = Math.max(...V.vp.map((p) => p[0])), mh = Math.max(...V.vp.map((p) => p[1]));
  const aw = root.clientWidth - 44, ah = root.clientHeight - 40;
  if (V.fit === 'width') V.zoom = Math.max(0.1, aw / ((mw * 96) / 72)); else if (V.fit === 'page') V.zoom = Math.max(0.1, Math.min(aw / ((mw * 96) / 72), ah / ((mh * 96) / 72)));
  if (!silent) V.size();
  V.updateNav();
};
V.setZoom = (z, fit) => { V.fit = fit || null; if (fit) V.applyFit(); else { V.zoom = Math.min(8, Math.max(0.1, z)); V.size(); } V.updateNav(); };
V.goto = (i, instant) => {
  const el = pagesEl().children[i]; if (!el) return;
  V.cur = i; $('#v-doc').scrollTo({ top: el.offsetTop - 10, behavior: 'auto' }); V.updateNav(); V.markCur();
};
V.pageAtTop = () => {
  const top = $('#v-doc').scrollTop + 60, kids = pagesEl().children; let lo = 0;
  for (let i = 0; i < kids.length; i++) { if (kids[i].offsetTop - 14 <= top) lo = i; else break; }
  return lo;
};
V.updateNav = () => {
  const pi = $('#tb-page'); if (pi && document.activeElement !== pi) pi.value = V.cur + 1;
  const pn = $('#tb-pages'); if (pn && V.doc) pn.textContent = '/ ' + V.doc.n;
  const z = $('#tb-zoom'); if (z) { const v = V.fit === 'width' ? 'lebar' : V.fit === 'page' ? 'halaman' : Math.round(V.zoom * 100) + '%'; if (![...z.options].some((o) => o.value === v)) z.append(new Option(v, v)); z.value = v; }
  $('#st-info').textContent = V.doc ? `${V.doc.n} hal. · ${V.vp[V.cur] ? (typeof Settings !== 'undefined' ? Settings.formatDims(V.vp[V.cur][0], V.vp[V.cur][1]) : (V.vp[V.cur][0] * 25.4 / 72).toFixed(0) + '×' + (V.vp[V.cur][1] * 25.4 / 72).toFixed(0) + ' mm') : ''} · ${fmtSize(V.doc.bytes.length)}` : '';
};
V.markCur = () => document.querySelectorAll('.th').forEach((t) => t.classList.toggle('cur', +t.dataset.i === V.cur));

// ---------- thumbnails with drag-reorder ----------
V.thumbs = () => {
  const box = clear($('#thumbs')), d = V.doc; V.sel = new Set([V.cur]);
  V.tio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { V.tio.unobserve(e.target); V.thumb(e.target); } }), { root: box, rootMargin: '400px' });
  V.vp.forEach((vp, i) => {
    const w = 120, hh = Math.round((w * vp[1]) / vp[0]);
    const cv = h('canvas', { width: w, height: hh, style: { width: w + 'px', height: hh + 'px' } });
    const t = h('div', { class: 'th', 'data-i': i, draggable: true }, cv, h('span', {}, String(i + 1)));
    t.addEventListener('click', (e) => {
      if (e.shiftKey) { const a = Math.min(V.cur, i), b = Math.max(V.cur, i); V.sel = new Set(); for (let k = a; k <= b; k++) V.sel.add(k); }
      else if (e.ctrlKey || e.metaKey) V.sel.has(i) ? V.sel.delete(i) : V.sel.add(i); else { V.sel = new Set([i]); V.goto(i); }
      V.markSel();
    });
    t.addEventListener('dragstart', (e) => { if (!V.sel.has(i)) { V.sel = new Set([i]); V.markSel(); } e.dataTransfer.setData('text/plain', 'pages'); e.dataTransfer.effectAllowed = 'move'; });
    t.addEventListener('dragover', (e) => { e.preventDefault(); t.classList.add('over'); });
    t.addEventListener('dragleave', () => t.classList.remove('over'));
    t.addEventListener('drop', (e) => { e.preventDefault(); t.classList.remove('over'); V.moveSel(i); });
    box.append(t); V.tio.observe(t);
  });
  V.markCur(); V.markSel();
};
V.thumb = async (t) => {
  try {
    if (!V.doc) return;
    const i = +t.dataset.i, cv = t.firstChild, page = await V.doc.pdf.getPage(i + 1), vp0 = page.getViewport({ scale: 1 }), s = cv.width / vp0.width;
    await page.render({ canvasContext: cv.getContext('2d', { alpha: false }), viewport: page.getViewport({ scale: s }), background: '#fff' }).promise;
  } catch (e) { /* cancelled */ }
};
V.markSel = () => document.querySelectorAll('.th').forEach((t) => t.classList.toggle('sel', V.sel.has(+t.dataset.i)));
V.selPages = () => (V.sel.size ? [...V.sel].sort((a, b) => a - b) : [V.cur]);
V.moveSel = async (target) => {
  const sel = V.selPages(), n = V.doc.n, rest = [...Array(n).keys()].filter((k) => !sel.includes(k));
  const pos = rest.filter((k) => k < target).length + (sel.includes(target) ? 0 : 0);
  const idx = [...rest.slice(0, pos), ...sel, ...rest.slice(pos)];
  if (idx.every((v, k) => v === k)) return;
  await Docs.apply('Pindah halaman', (b) => KT.reorder(b, idx));
};
const rangeOf = (arr) => arr.map((i) => i + 1).join(',');

// ---------- find ----------
V.findText = async (q, dir = 1) => {
  q = (q || '').trim().toLowerCase(); const d = V.doc; if (!d || !q) { V.find = null; document.querySelectorAll('.hit').forEach((s) => s.classList.remove('hit')); return; }
  if (!V.find || V.find.q !== q || V.find.rev !== d.rev) {
    status('Mencari…'); const pages = [];
    for (let i = 1; i <= d.n; i++) { const tc = await (await d.pdf.getPage(i)).getTextContent(); if (tc.items.map((x) => x.str).join(' ').toLowerCase().includes(q)) pages.push(i - 1); }
    V.find = { q, pages, at: -1, rev: d.rev }; status(pages.length ? `${pages.length} halaman cocok` : 'Tidak ditemukan');
  }
  const f = V.find; if (!f.pages.length) return toast('Teks tidak ditemukan');
  if (f.at < 0) { const k = f.pages.findIndex((p) => p >= V.cur); f.at = k < 0 ? 0 : k; } else f.at = (f.at + dir + f.pages.length) % f.pages.length;
  V.goto(f.pages[f.at]); const el = pagesEl().children[f.pages[f.at]]; V.render(el).then(() => V.markHits(el));
};
V.markHits = (el) => {
  const q = V.find && V.find.q; el.querySelectorAll('.textLayer span').forEach((s) => s.classList.toggle('hit', !!q && s.textContent.toLowerCase().includes(q)));
};

V.clear = () => {
  V.io && V.io.disconnect(); V.tio && V.tio.disconnect();
  [...pagesEl().children].forEach(V.free);
  V.doc = null; V.rev = -1; V.vp = []; V.sel.clear(); V.cur = 0; V.find = null;
  clear(pagesEl()); clear($('#thumbs'));
};

document.addEventListener('doc-change', async (e) => {
  const d = Docs.cur, det = (e && e.detail) || {};
  if (!d) {
    V.clear();
    if (Shell.view === 'doc') return Shell.show('home');
  }
  Shell.updateChrome();
  if (det.tabsOnly) return;
  if (d && Shell.view === 'doc' && (V.doc !== d || V.rev !== d.rev || det.reload)) await V.show(d, det.keepPage || (V.doc === d && det.reload));
});
$ && document.addEventListener('DOMContentLoaded', () => {
  const st = $('#v-doc'); let tm;
  st.addEventListener('scroll', () => { clearTimeout(tm); tm = setTimeout(() => { if (!V.doc) return; V.cur = V.pageAtTop(); V.updateNav(); V.markCur(); }, 60); });
  st.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); V.setZoom(V.zoom * (e.deltaY < 0 ? 1.1 : 0.9)); } }, { passive: false });
  let raf = 0; new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (V.fit && V.doc && Shell.view === 'doc') V.applyFit(); }); }).observe(st);
});
