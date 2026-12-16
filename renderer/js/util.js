// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// UI utilities. No innerHTML with dynamic data anywhere: DOM is built with h().
const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') Object.assign(e.style, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat(2)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
const clear = (el) => { while (el.firstChild) el.firstChild.remove(); return el; };
const rupiah = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const fmtSize = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
const baseName = (p) => String(p).split(/[\\/]/).pop();
const stripExt = (n) => n.replace(/\.[^.]+$/, '');
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('kt.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem('kt.' + k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } },
};
function toast(msg, err) {
  const t = h('div', { class: 'toast' + (err ? ' err' : '') }, msg);
  $('#toasts').append(t);
  setTimeout(() => t.remove(), err ? 7000 : 3500);
}
const status = (m) => { $('#st-msg').textContent = m; };
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

// ---------- modal ----------
function modal(title, body, buttons, opts = {}) {
  const back = h('div', { class: 'back' });
  const close = () => { back.remove(); document.removeEventListener('keydown', esc, true); };
  const esc = (e) => { if (e.key === 'Escape' && opts.esc !== false) { e.stopPropagation(); close(); } };
  const foot = h('div', { class: 'foot' }, buttons.map((b) => h('button', { class: b.primary ? 'primary' : '', onclick: () => b.run(close, back), disabled: !!b.disabled }, b.label)));
  const dlg = h('div', { class: 'dlg' + (opts.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('h2', {}, title), h('div', { class: 'body' }, body), foot);
  back.append(dlg);
  back.addEventListener('mousedown', (e) => { if (e.target === back && opts.esc !== false) close(); });
  document.addEventListener('keydown', esc, true);
  document.body.append(back);
  const first = dlg.querySelector('input,select,textarea'); if (first) first.focus();
  return { close, el: dlg, back };
}
const alertBox = (title, msg) => new Promise((res) => modal(title, [h('div', {}, msg)], [{ label: 'OK', primary: true, run: (c) => { c(); res(); } }]));
const confirmBox = (title, msg, ok = 'Lanjut') => new Promise((res) => modal(title, [h('div', {}, msg)], [{ label: 'Batal', run: (c) => { c(); res(false); } }, { label: ok, primary: true, run: (c) => { c(); res(true); } }]));

// ---------- form builder ----------
// field: {k,label,type:number|text|select|check|paper|color|pages|slots|textarea, v, opts:[[val,label]], min,max,step,unit,help,show(vals)}
const PAPER_OPTS = () => Object.keys(KT.PAPER).map((k) => [k, k + (KT.PAPER[k] ? ` (${KT.PAPER[k][0]}×${KT.PAPER[k][1]} mm)` : '')]);
function buildField(f) {
  let get, node;
  const t = f.type || 'text';
  if (t === 'number') { const i = h('input', { type: 'number', value: f.v ?? 0, min: f.min, max: f.max, step: f.step ?? 1 }); get = () => parseFloat(i.value); node = [i, f.unit && h('small', {}, f.unit)]; }
  else if (t === 'text' || t === 'pages') { const i = h('input', { type: 'text', value: f.v ?? (t === 'pages' ? 'semua' : ''), placeholder: f.ph || (t === 'pages' ? 'mis. 1-3,5,8-' : '') }); get = () => i.value; node = [i]; }
  else if (t === 'textarea') { const i = h('textarea', { rows: 3, value: f.v ?? '' }); get = () => i.value; node = [i]; }
  else if (t === 'color') { const i = h('input', { type: 'color', value: f.v || '#000000' }); get = () => i.value; node = [i]; }
  else if (t === 'check') { const i = h('input', { type: 'checkbox', checked: !!f.v }); get = () => i.checked; node = [i, f.unit && h('small', {}, f.unit)]; }
  else if (t === 'select') { const s = h('select', {}, f.opts.map(([v, l]) => h('option', { value: v, selected: v === f.v }, l))); get = () => s.value; node = [s]; }
  else if (t === 'paper') {
    const extra = f.extra || [], opts = [...extra, ...PAPER_OPTS(), ['__custom', 'Kustom (lebar×tinggi mm)…']];
    const s = h('select', {}, opts.map(([v, l]) => h('option', { value: v, selected: v === f.v }, l))), c = h('input', { type: 'text', placeholder: 'mis. 330x480', style: { display: 'none', width: '110px' } });
    s.addEventListener('change', () => { c.style.display = s.value === '__custom' ? '' : 'none'; });
    get = () => (s.value === '__custom' ? c.value : s.value); node = [s, c];
  } else if (t === 'info') { // teks hasil hitung otomatis (diperbarui tiap nilai berubah)
    node = [h('div', { class: 'hint', style: { whiteSpace: 'pre-line', width: '100%' } })]; get = () => null; f.wide = true;
  } else if (t === 'file') {
    let path = ''; const lbl = h('small', {}, '(belum dipilih)');
    get = () => path; node = [h('button', { onclick: async () => { const [p] = await kt.openDialog({ filters: [{ name: 'PDF', extensions: ['pdf'] }] }); if (p) { path = p; lbl.textContent = baseName(p); } } }, 'Pilih PDF…'), lbl];
  } else if (t === 'slots') {
    const rows = []; const tb = h('tbody'); const cols = [['page', 'Hal.'], ['x', 'X mm'], ['y', 'Y mm'], ['w', 'Lebar'], ['h', 'Tinggi'], ['rot', 'Putar']];
    const add = (v = {}) => { const r = {}; const tr = h('tr', {}, cols.map(([k]) => h('td', {}, (r[k] = h('input', { type: 'number', value: v[k] ?? (k === 'page' ? rows.length + 1 : 0), step: k === 'rot' ? 90 : 1 })))), h('td', {}, h('button', { class: 'ghost', onclick: () => { rows.splice(rows.indexOf(r), 1); tr.remove(); } }, '✕'))); rows.push(r); tb.append(tr); };
    (f.v || [{ page: 1, x: 10, y: 10, w: 90, h: 130 }, { page: 2, x: 105, y: 10, w: 90, h: 130 }]).forEach(add);
    get = () => rows.map((r) => Object.fromEntries(cols.map(([k]) => [k, parseFloat(r[k].value) || 0])));
    node = [h('div', { style: { width: '100%' } }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, cols.map(([, l]) => h('th', {}, l)), h('th'))), tb), h('button', { onclick: () => add() }, '+ Slot')), ];
    f.wide = true;
  }
  return { get, node };
}
// openForm({id,title,fields,hint,okLabel,run(values)}) -> resolves after run
function openForm(spec) {
  const els = {}, fl = spec.fields || [];
  const presets = store.get('presets', {}), mine = () => presets[spec.id] || {};
  const body = [];
  if (spec.hint) body.push(h('div', { class: 'hint' }, spec.hint));
  const rowEls = fl.map((f) => {
    const { get, node } = buildField(f); els[f.k] = { get, f };
    const row = h('div', { class: 'fld', style: f.wide ? { gridTemplateColumns: '1fr' } : {} }, !f.wide && h('label', {}, f.label), h('div', { class: 'in' }, node, f.help && h('small', {}, f.help)));
    row._f = f; return row;
  });
  const values = () => Object.fromEntries(Object.entries(els).map(([k, e]) => [k, e.get()]));
  const refresh = () => {
    const v = values();
    rowEls.forEach((r) => {
      r.style.display = !r._f.show || r._f.show(v) ? '' : 'none';
      if (r._f.type === 'info') { const d = r.querySelector('.hint'); try { d.textContent = r._f.calc(v); } catch (e) { d.textContent = e.message; } }
    });
  };
  const msg = h('div', { class: 'err' });
  let presetBar = null;
  if (spec.id && spec.presets !== false) {
    const sel = h('select', {}, h('option', { value: '' }, '— preset —'), Object.keys(mine()).map((n) => h('option', { value: n }, n)));
    sel.addEventListener('change', () => { const p = mine()[sel.value]; if (!p) return; for (const f of fl) { const el = rowEls[fl.indexOf(f)]; const inp = el.querySelector('input,select,textarea'); if (!inp || p[f.k] === undefined || f.type === 'slots' || f.type === 'paper') continue; if (inp.type === 'checkbox') inp.checked = !!p[f.k]; else inp.value = p[f.k]; } refresh(); });
    const nm = h('input', { type: 'text', placeholder: 'nama preset', style: { width: '120px' } });
    presetBar = h('div', { class: 'fld', style: { gridTemplateColumns: '1fr' } }, h('div', { class: 'in' }, h('small', {}, 'Preset:'), sel, nm, h('button', { onclick: () => { if (!nm.value.trim()) return; presets[spec.id] = { ...mine(), [nm.value.trim()]: values() }; store.set('presets', presets); toast('Preset disimpan'); } }, 'Simpan'), h('button', { onclick: () => { if (!sel.value) return; const m = mine(); delete m[sel.value]; presets[spec.id] = m; store.set('presets', presets); sel.querySelector(`option[value="${CSS.escape(sel.value)}"]`)?.remove(); } }, 'Hapus')));
  }
  body.push(...rowEls, presetBar, msg);
  const m = modal(spec.title, body, [
    { label: 'Batal', run: (c) => c() },
    { label: spec.okLabel || 'Terapkan', primary: true, run: async (close, back) => {
      const dlg = back.firstChild; msg.textContent = '';
      try { dlg.classList.add('busy'); await nextFrame(); const v = values(); await spec.run(v); close(); }
      catch (e) { console.error(e); msg.textContent = e.message || String(e); dlg.classList.remove('busy'); }
    } },
  ], { wide: spec.wide });
  m.el.addEventListener('input', refresh); m.el.addEventListener('change', refresh); refresh();
  return m;
}
