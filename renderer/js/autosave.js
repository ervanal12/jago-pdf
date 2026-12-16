// Jago PDF - cadangan otomatis dokumen yang belum tersimpan + pemulihan setelah aplikasi tertutup tak terduga.
const Autosave = {
  sid: Math.random().toString(36).slice(2, 10), every: 15000, written: new Map(), timer: null,
  start() { clearInterval(Autosave.timer); Autosave.timer = setInterval(() => Autosave.tick().catch((e) => console.warn('autosave', e)), Autosave.every); },
  sig(d) { return d.rev + ':' + JSON.stringify(d.ovl, (k, v) => (k === 'data' || k === 'url' ? undefined : v)); },
  async tick() {
    for (const d of Docs.list) {
      const key = Autosave.sid + '-' + d.id, hasOvl = Object.values(d.ovl).some((a) => a.length);
      if (!d.dirty && !hasOvl) { if (Autosave.written.has(d.id)) { Autosave.written.delete(d.id); await kt.recoveryDelete(key); } continue; }
      const sig = Autosave.sig(d); if (Autosave.written.get(d.id) === sig) continue;
      let bytes = d.bytes; if (hasOvl) { const by = {}; for (const [k, v] of Object.entries(d.ovl)) if (v.length) by[k] = v; bytes = await KT.burn(d.bytes, by); } // salinan saja; keadaan dokumen tidak diubah
      await kt.recoveryWrite({ id: key, session: Autosave.sid, name: d.name, path: d.path, savedAt: Date.now() }, bytes); Autosave.written.set(d.id, sig);
    }
    for (const id of [...Autosave.written.keys()]) if (!Docs.list.some((d) => d.id === id)) { Autosave.written.delete(id); await kt.recoveryDelete(Autosave.sid + '-' + id); } // dokumen sudah ditutup
  },
  async checkRecovery() {
    const old = (await kt.recoveryList()).filter((x) => x.session !== Autosave.sid); if (!old.length) return;
    const checks = old.map((x) => ({ x, cb: h('input', { type: 'checkbox', checked: true }) }));
    const rows = checks.map(({ x, cb }) => h('div', { class: 'in', style: { padding: '6px 8px', border: '1px solid var(--line)', borderRadius: '6px', alignItems: 'flex-start' } }, cb,
      h('div', {}, h('b', {}, x.name), h('div', {}, h('small', { style: { color: 'var(--mute)' } }, `Dicadangkan ${new Date(x.savedAt).toLocaleString('id-ID')} · ${fmtSize(x.size)}${x.path ? ' · asal: ' + x.path : ''}`)))));
    const drop = async (list) => { for (const { x } of list) await kt.recoveryDelete(x.id); };
    modal('Pulihkan dokumen?', [h('div', {}, 'Jago PDF menemukan dokumen yang belum sempat disimpan pada pemakaian sebelumnya (aplikasi kemungkinan tertutup tak terduga).'), ...rows,
      h('div', { class: 'hint' }, 'Dokumen yang dipulihkan dibuka sebagai dokumen baru. Gunakan "Simpan sebagai" untuk menyimpannya.')],
      [{ label: 'Nanti saja', run: (c) => c() }, { label: 'Buang semua', run: async (c) => { c(); await drop(checks); } },
       { label: 'Pulihkan yang dicentang', primary: true, run: async (c) => {
         c(); for (const it of checks) { try { if (it.cb.checked) { const b = await kt.recoveryRead(it.x.id); await Docs.open(b, stripExt(it.x.name) + ' (dipulihkan).pdf'); } } catch (e) { toast('Gagal memulihkan ' + it.x.name + ': ' + e.message, true); } }
         await drop(checks.filter((it) => it.cb.checked)); Shell.show('doc'); toast('Dokumen dipulihkan'); } }], { esc: false });
  },
};
