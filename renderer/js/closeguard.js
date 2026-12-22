// Jago PDF - konfirmasi saat tombol X ditekan: daftar dokumen terbuka, simpan atau keluar tanpa menyimpan.
// Dokumen baru yang belum punya lokasi memunculkan "Simpan sebagai" satu per satu.
const CloseGuard = {
  open: false,
  init() { kt.onCloseRequest(() => CloseGuard.ask().catch((e) => { console.error(e); })); },
  async ask() {
    await kt.closeAck();
    if (CloseGuard.open) return;
    const docs = Docs.list.slice(), dirty = docs.filter((d) => d.dirty || Object.values(d.ovl).some((a) => a.length));
    if (!dirty.length) { await kt.recoveryClear(Autosave.sid); return kt.closeNow(); }
    CloseGuard.open = true;
    const checks = new Map();
    const rows = docs.map((d) => {
      const isDirty = dirty.includes(d), cb = h('input', { type: 'checkbox', checked: isDirty, disabled: !isDirty }); checks.set(d, cb);
      return h('div', { class: 'in', style: { padding: '6px 8px', border: '1px solid var(--line)', borderRadius: '6px', alignItems: 'flex-start' } }, cb,
        h('div', { style: { flex: 1 } }, h('b', {}, d.name), h('div', {}, h('small', { style: { color: isDirty ? 'var(--warn)' : 'var(--mute)', fontWeight: isDirty ? 600 : 400 } }, isDirty ? 'Ada perubahan yang belum disimpan' : 'Tidak ada perubahan')),
          h('small', { style: { color: 'var(--mute)' } }, d.path || '(dokumen baru, belum punya lokasi — akan ditanya lokasi simpan)')));
    });
    const done = () => { CloseGuard.open = false; };
    const exit = async () => { await kt.recoveryClear(Autosave.sid); await kt.closeNow(); };
    const buttons = [{ label: 'Batal', run: (c) => { c(); done(); } }];
    if (dirty.length) buttons.push({ label: 'Keluar tanpa menyimpan', run: async (c) => { c(); done(); await exit(); } });
    buttons.push({ label: dirty.length ? 'Simpan yang dicentang & keluar' : 'Keluar', primary: true, run: async (c, back) => {
      const dlg = back.firstChild; dlg.classList.add('busy');
      try {
        for (const d of dirty) {
          if (!checks.get(d).checked) continue;
          await Docs.flush(d); let p = d.path;
          if (!p) { p = await kt.saveDialog({ name: stripExt(d.name) + '.pdf' }); if (!p) { toast('Keluar dibatalkan: penyimpanan "' + d.name + '" dibatalkan.', true); dlg.classList.remove('busy'); return; } }
          await kt.write(p, d.bytes); d.path = p; d.name = baseName(p); d.dirty = false;
        }
        c(); done(); await exit();
      } catch (e) { console.error(e); toast('Gagal menyimpan: ' + (e.message || e), true); dlg.classList.remove('busy'); }
    } });
    modal('Keluar dari Jago PDF', [h('div', {}, docs.length === 1 ? 'Ada 1 dokumen yang masih terbuka:' : `Ada ${docs.length} dokumen yang masih terbuka:`), ...rows,
      dirty.length ? h('div', { class: 'hint' }, 'Dokumen bercentang akan disimpan ke lokasinya saat ini (menimpa berkas asli). Hilangkan centang untuk tidak menyimpan dokumen itu.') : null], buttons, { esc: false });
  },
};
