// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Antarmuka pemeriksa & pengunduh pembaruan Jago PDF di dalam aplikasi.
const Updater = {
  _busy: false,
  _dlgOpen: false,

  fmtMb(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return '0 MB';
    return (n / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
  },

  autoCheck() {
    if (!window.kt || !kt.updateCheck) return;
    if (typeof Settings !== 'undefined' && Settings.get().autoUpdate === false) return;
    setTimeout(async () => {
      if (Updater._busy || Updater._dlgOpen) return;
      try {
        const res = await kt.updateCheck();
        if (!res || !res.ok || !res.hasUpdate || !res.asset || !res.asset.url) return;
        const skipped = store.get('updateSkipVer', '');
        if (skipped && skipped === res.latestVersion) return;
        Updater.showDialog(res);
      } catch (_) { /* diam-diam saat offline/error */ }
    }, 3500);
  },

  async checkManual() {
    if (!window.kt || !kt.updateCheck) return toast('Fitur pembaruan tidak tersedia.', true);
    if (Updater._busy) return toast('Sedang memeriksa pembaruan…');
    Updater._busy = true;
    status('Memeriksa pembaruan…');
    try {
      const res = await kt.updateCheck();
      status('Siap');
      if (!res || !res.ok) {
        modal('Periksa pembaruan', [
          h('div', {}, res && res.offline
            ? 'Tidak dapat terhubung ke internet untuk memeriksa pembaruan. Pastikan komputer terhubung ke internet lalu coba lagi.'
            : 'Gagal memeriksa pembaruan: ' + ((res && res.error) || 'kesalahan tidak diketahui')),
        ], [{ label: 'Tutup', primary: true, run: (c) => c() }]);
        return;
      }
      if (!res.hasUpdate) {
        modal('Periksa pembaruan', [
          h('div', {}, h('b', {}, `Jago PDF v${res.currentVersion} sudah versi terbaru.`)),
          h('div', { style: { color: 'var(--mute)' } }, 'Tidak ada pembaruan baru saat ini.'),
        ], [{ label: 'Tutup', primary: true, run: (c) => c() }]);
        return;
      }
      Updater.showDialog(res);
    } finally {
      Updater._busy = false;
    }
  },

  showDialog(info) {
    if (Updater._dlgOpen) return;
    Updater._dlgOpen = true;
    let downloading = false;
    let unsub = null;

    const badge = h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', background: 'var(--accent-soft)' } },
      h('img', { src: 'assets/jago-pdf-icon-fit.svg', width: 32, height: 32, alt: '', style: { display: 'block', flex: 'none' } }),
      h('div', {},
        h('div', { style: { fontWeight: '600' } }, `Tersedia versi baru: Jago PDF v${info.latestVersion}`),
        h('div', { style: { fontSize: '12px', color: 'var(--mute)' } }, `Versi terpasang saat ini: v${info.currentVersion}` + (info.asset && info.asset.size ? ` · Ukuran unduhan: ${Updater.fmtMb(info.asset.size)}` : ''))));

    const notesText = info.notes || 'Perbaikan bug dan peningkatan stabilitas aplikasi.';
    const notesBox = h('div', { style: { border: '1px solid var(--line)', borderRadius: '6px', padding: '10px 12px', maxHeight: '160px', overflow: 'auto', whiteSpace: 'pre-wrap', fontSize: '12.5px', background: 'var(--panel)' } }, notesText);

    const progFill = h('div', { style: { height: '100%', width: '0%', background: 'var(--accent)', transition: 'width .12s linear' } });
    const progBar = h('div', { style: { height: '10px', borderRadius: '99px', overflow: 'hidden', background: 'var(--line)' } }, progFill);
    const progTxt = h('div', { style: { fontSize: '12px', color: 'var(--mute)' } }, 'Menyiapkan unduhan…');
    const progWrap = h('div', { style: { display: 'none', gap: '6px' } }, progBar, progTxt);
    const errTxt = h('div', { style: { display: 'none', color: '#dc2626', fontSize: '12.5px' } });

    const cleanup = () => {
      Updater._dlgOpen = false;
      if (typeof unsub === 'function') { unsub(); unsub = null; }
    };

    const btnInstall = h('button', { class: 'primary', 'data-k': 'update-now' }, info.asset ? 'Unduh & Perbarui Sekarang' : 'Buka Halaman Rilis');
    const btnLater = h('button', { 'data-k': 'update-later' }, 'Nanti saja');
    const btnSkip = h('button', { class: 'ghost', 'data-k': 'update-skip' }, 'Lewati versi ini');

    const foot = h('div', { class: 'foot', style: { justifyContent: 'space-between' } },
      btnSkip,
      h('div', { style: { display: 'flex', gap: '8px' } }, btnLater, btnInstall));

    const missingAssetNote = (!info.asset || !info.asset.url)
      ? h('div', { style: { padding: '8px 10px', borderRadius: '6px', background: '#fef3c7', border: '1px solid #fcd34d', color: '#92400e', fontSize: '12.5px' } },
        'Berkas installer untuk sistem operasi ini belum tersedia pada rilis tersebut. Silakan cek kembali beberapa saat lagi atau buka halaman rilis.')
      : null;

    const back = h('div', { class: 'back' },
      h('div', { class: 'dlg', 'data-dlg': 'updater' },
        h('h2', {}, 'Pembaruan Jago PDF tersedia'),
        h('div', { class: 'body' }, badge, ...(missingAssetNote ? [missingAssetNote] : []), h('div', { style: { fontSize: '12px', fontWeight: '600' } }, 'Yang baru di versi ini:'), notesBox, progWrap, errTxt),
        foot));
    document.body.append(back);

    const closeDlg = () => { cleanup(); back.remove(); };

    btnSkip.onclick = () => {
      if (downloading) return;
      store.set('updateSkipVer', info.latestVersion);
      closeDlg();
      toast(`Pembaruan v${info.latestVersion} dilewati.`);
    };

    btnLater.onclick = async () => {
      if (downloading) {
        btnLater.disabled = true;
        progTxt.textContent = 'Membatalkan unduhan…';
        try { await kt.updateCancel(); } catch (_) {}
        return;
      }
      closeDlg();
    };

    btnInstall.onclick = async () => {
      if (downloading) return;
      if (!info.asset || !info.asset.url) {
        if (kt.openExternal) await kt.openExternal(info.releaseUrl);
        closeDlg();
        return;
      }
      // Ingatkan bila ada dokumen dengan perubahan belum disimpan
      const dirty = (typeof Docs !== 'undefined' && Docs.list) ? Docs.list.filter((d) => d.dirty) : [];
      if (dirty.length) {
        const ok = await confirmBox(
          'Dokumen belum disimpan',
          `Ada ${dirty.length} dokumen yang belum disimpan (${dirty.map((d) => d.name).join(', ')}). Setelah unduhan selesai, Jago PDF akan ditutup untuk menjalankan installer pembaruan. Lanjutkan?`,
          'Lanjutkan unduh',
        );
        if (!ok) return;
      }

      downloading = true;
      errTxt.style.display = 'none';
      progWrap.style.display = 'grid';
      progFill.style.width = '0%';
      progTxt.textContent = 'Menghubungkan ke server…';
      btnInstall.disabled = true;
      btnSkip.disabled = true;
      btnLater.textContent = 'Batal unduh';

      if (kt.onUpdateProgress) {
        unsub = kt.onUpdateProgress((p) => {
          const pct = Math.max(0, Math.min(100, Number(p && p.percent) || 0));
          progFill.style.width = pct + '%';
          const got = Updater.fmtMb(p && p.received);
          const tot = p && p.total ? Updater.fmtMb(p.total) : '';
          progTxt.textContent = tot ? `Mengunduh… ${pct}% (${got} / ${tot})` : `Mengunduh… ${got}`;
        });
      }

      try {
        const dl = await kt.updateDownload({ url: info.asset.url, fileName: info.asset.name });
        if (!dl || !dl.ok) {
          downloading = false;
          btnInstall.disabled = false;
          btnSkip.disabled = false;
          btnLater.disabled = false;
          btnLater.textContent = 'Nanti saja';
          if (dl && dl.cancelled) {
            progWrap.style.display = 'none';
            toast('Unduhan pembaruan dibatalkan.');
          } else {
            errTxt.textContent = 'Gagal mengunduh pembaruan: ' + ((dl && dl.error) || 'koneksi terputus');
            errTxt.style.display = 'block';
          }
          if (typeof unsub === 'function') { unsub(); unsub = null; }
          return;
        }

        progFill.style.width = '100%';
        progTxt.textContent = 'Unduhan selesai! Membuka installer pembaruan…';
        const ins = await kt.updateInstall(dl.filePath);
        if (!ins || !ins.ok) {
          downloading = false;
          btnInstall.disabled = false;
          btnSkip.disabled = false;
          btnLater.disabled = false;
          btnLater.textContent = 'Nanti saja';
          errTxt.textContent = 'Gagal menjalankan installer: ' + ((ins && ins.error) || 'berkas tidak ditemukan');
          errTxt.style.display = 'block';
          return;
        }
        if (ins.shouldQuit) {
          // Di Windows: tutup aplikasi agar installer NSIS langsung bisa memperbarui file
          if (kt.closeNow) await kt.closeNow();
        } else {
          // Di Linux: folder tempat file .AppImage / .deb sudah dibuka
          closeDlg();
          toast('Pembaruan selesai diunduh. Folder berkas sudah dibuka.');
        }
      } catch (err) {
        downloading = false;
        btnInstall.disabled = false;
        btnSkip.disabled = false;
        btnLater.disabled = false;
        btnLater.textContent = 'Nanti saja';
        errTxt.textContent = 'Terjadi kesalahan: ' + (err && err.message ? err.message : String(err));
        errTxt.style.display = 'block';
      }
    };
  },
};
