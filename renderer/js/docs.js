// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Document manager: open docs, undo/redo history, commit of edits, save.
pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.min.js'.replace('pdf.min.js', 'pdf.worker.min.js');
const Docs = {
  list: [], cur: null, uid: 0, last: null, // last = {tool, values} for "repeat last action"
  async load(bytes) { return pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise; },
  async open(bytes, name, path) {
    let pdf;
    try { pdf = await Docs.load(bytes); } catch (e) { throw new Error('Gagal membuka PDF: ' + (e.message || e)); }
    const d = { id: ++Docs.uid, name, path: path || null, bytes, pdf, n: pdf.numPages, history: [], future: [], dirty: !path, ovl: {}, rev: 0 };
    Docs.list.push(d); Docs.activate(d); return d;
  },
  async openPath(p) {
    const ex = Docs.list.find((d) => d.path === p); if (ex) return Docs.activate(ex);
    status('Membuka ' + baseName(p) + '…');
    const d = await Docs.open(await kt.read(p), baseName(p), p); status('Siap'); return d;
  },
  activate(d) { Docs.cur = d; document.dispatchEvent(new CustomEvent('doc-change')); },
  // apply edit overlays into the bytes (so any later operation sees them)
  async flush(d = Docs.cur) {
    if (!d || !Object.values(d.ovl).some((a) => a.length)) return;
    const by = {};
    for (const [k, v] of Object.entries(d.ovl)) {
      if (!v.length) continue;
      by[k] = [];
      for (const o of v) {
        if (o.t === 'text' && o.font && !FONT_CSS[o.font] && typeof Editor !== 'undefined' && Editor.rasterizeText) by[k].push(await Editor.rasterizeText(o));
        else by[k].push(o);
      }
    }
    d.ovl = {}; await Docs.commit(d, await KT.burn(d.bytes, by), 'Edit');
  },
  async commit(d, bytes, label) {
    d.history.push({ bytes: d.bytes, label }); if (d.history.length > 15) d.history.shift();
    d.future = []; d.bytes = bytes; d.dirty = true; d.rev++;
    const old = d.pdf; d.pdf = await Docs.load(bytes); d.n = d.pdf.numPages; old.destroy();
    document.dispatchEvent(new CustomEvent('doc-change', { detail: { reload: true } }));
  },
  async undo(d = Docs.cur) {
    if (!d || !d.history.length) return toast('Tidak ada yang bisa dibatalkan');
    if (Object.values(d.ovl).some((a) => a.length)) { d.ovl = {}; return document.dispatchEvent(new CustomEvent('doc-change', { detail: { reload: true, keepPage: true } })); }
    const h0 = d.history.pop(); d.future.push({ bytes: d.bytes, label: h0.label }); d.bytes = h0.bytes; d.rev++;
    d.pdf = await Docs.load(d.bytes); d.n = d.pdf.numPages; document.dispatchEvent(new CustomEvent('doc-change', { detail: { reload: true } })); toast('Dibatalkan: ' + h0.label);
  },
  async redo(d = Docs.cur) {
    if (!d || !d.future.length) return;
    const f = d.future.pop(); d.history.push({ bytes: d.bytes, label: f.label }); d.bytes = f.bytes; d.rev++;
    d.pdf = await Docs.load(d.bytes); d.n = d.pdf.numPages; document.dispatchEvent(new CustomEvent('doc-change', { detail: { reload: true } }));
  },
  async save(d = Docs.cur, as) {
    if (!d) return;
    await Docs.flush(d);
    let p = d.path;
    if (as || !p) { p = await kt.saveDialog({ name: stripExt(d.name) + '.pdf' }); if (!p) return; }
    else if (!(await confirmBox('Simpan', `Timpa berkas asli "${d.name}"?`, 'Timpa'))) return;
    await kt.write(p, d.bytes); d.path = p; d.name = baseName(p); d.dirty = false;
    toast('Tersimpan: ' + d.name); document.dispatchEvent(new CustomEvent('doc-change', { detail: { tabsOnly: true } }));
    return p;
  },
  async close(d) {
    if (d.dirty && !(await confirmBox('Tutup dokumen', `"${d.name}" punya perubahan yang belum disimpan. Tutup tanpa menyimpan?`, 'Tutup'))) return;
    const i = Docs.list.indexOf(d); Docs.list.splice(i, 1); d.pdf.destroy();
    Docs.cur = Docs.cur === d ? Docs.list[Math.max(0, i - 1)] || null : Docs.cur;
    document.dispatchEvent(new CustomEvent('doc-change'));
  },
  // run a pure transform bytes->bytes|{bytes} on the current doc as one undoable step
  async apply(label, fn) {
    const d = Docs.cur; if (!d) throw new Error('Buka dokumen PDF dulu.');
    await Docs.flush(d); status(label + '…'); await nextFrame();
    const r = await fn(d.bytes); await Docs.commit(d, r.bytes || r, label); status('Siap'); return r;
  },
};
