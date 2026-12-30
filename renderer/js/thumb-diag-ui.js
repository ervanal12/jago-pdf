// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Dialog Diagnosa & Perbaikan Pratinjau Thumbnail PDF Windows Explorer.
const ThumbDiagUI = {
  buildReportText(d) {
    if (!d || !d.supported) {
      return 'Jago PDF — Diagnosa Pratinjau PDF\nPlatform ini bukan Windows. Pratinjau thumbnail Explorer hanya berlaku di Windows.';
    }
    const lines = [
      'Jago PDF — Laporan Diagnosa Pratinjau PDF (Windows Explorer)',
      `Status           : ${d.healthy ? 'NORMAL' : 'PERLU PERBAIKAN'}`,
      `Windows          : ${d.windowsVersion || '-'} | 64-bit: ${d.is64Bit ? 'Ya' : 'Tidak'}`,
      `.NET Framework 4 : ${d.net4Release || '-'}`,
      `Lokasi DLL       : ${d.dllExpected || '-'} (ada: ${d.dllExists ? 'Ya' : 'Tidak'})`,
      `Terdaftar        : ${d.registered ? 'Ya' : 'Tidak'}`,
      `CodeBase         : ${d.regCodeBase || '-'}${d.hasEncodedSpace ? ' [ADA %20!]' : ''}`,
      `Diblokir MOTW    : ${d.blockedMotw ? 'Ya' : 'Tidak'}`,
      `Aplikasi PDF     : ${d.userChoiceProgId || '-'}`,
      `ShellEx .pdf     : ${d.shellExPdf || '-'}`,
      `ShellEx ProgID   : ${d.shellExProgId || '-'}`,
      `Isolasi dllhost  : ${d.disableProcessIsolation ? 'Tidak (mode lama DisableProcessIsolation)' : 'Ya (COM Surrogate aman)'}`,
      `Approved list    : ${d.approvedRegistered === false ? 'Belum terdaftar' : 'Terdaftar'}`,
      `ProgID pesaing   : ${Array.isArray(d.missingProgIds) && d.missingProgIds.length ? 'Belum lengkap (' + d.missingProgIds.join(', ') + ')' : 'Lengkap'}`,
      `IconsOnly        : ${d.iconsOnly ?? 0} (1 = thumbnail dimatikan)`,
      `Kebijakan Thumb  : ${Number(d.disableThumbnailsPolicy) === 1 ? 'Diblokir (DisableThumbnails=1)' : 'Normal'}`,
      `Uji muat handler : ${d.canLoadHandler ? 'BERHASIL' : 'GAGAL' + (d.loadError ? ' -> ' + d.loadError : '')}`,
    ];
    if (Array.isArray(d.issues) && d.issues.length) {
      lines.push('', 'Masalah terdeteksi:');
      d.issues.forEach((it) => lines.push('- ' + it));
    }
    if (d.recentLog) lines.push('', 'Log error terakhir:', d.recentLog);
    return lines.join('\n');
  },

  async open() {
    if (!window.kt || !kt.thumbDiagnose) return toast('Fitur diagnosa tidak tersedia.', true);
    let currentData = null;

    const body = h('div', { class: 'body' }, h('div', { style: { color: 'var(--mute)' } }, 'Memeriksa konfigurasi pratinjau PDF…'));
    const chkCache = h('input', { type: 'checkbox', 'data-k': 'td-clear-cache' });
    const cacheRow = h('label', { style: { display: 'none', gap: '8px', alignItems: 'center', cursor: 'pointer', fontSize: '12.5px' } },
      chkCache, 'Muat ulang paksa Windows Explorer (layar berkedip 1–2 detik — opsional bila cache belum berubah otomatis)');

    const btnRepair = h('button', { class: 'primary', 'data-k': 'td-repair', disabled: true }, 'Perbaiki sekarang');
    const btnCopy = h('button', { 'data-k': 'td-copy', disabled: true }, 'Salin laporan');
    const btnClose = h('button', { 'data-k': 'td-close' }, 'Tutup');

    const foot = h('div', { class: 'foot', style: { justifyContent: 'space-between' } },
      btnCopy,
      h('div', { style: { display: 'flex', gap: '8px' } }, btnRepair, btnClose));

    const back = h('div', { class: 'back' },
      h('div', { class: 'dlg wide', 'data-dlg': 'thumb-diag', style: { width: 'min(700px, 95vw)' } },
        h('h2', {}, 'Diagnosa pratinjau PDF (Windows Explorer)'),
        body,
        foot));
    document.body.append(back);

    const close = () => back.remove();
    btnClose.onclick = close;

    const render = (d) => {
      currentData = d;
      clear(body);
      if (!d || !d.supported) {
        btnRepair.disabled = true;
        btnCopy.disabled = false;
        cacheRow.style.display = 'none';
        body.append(h('div', { style: { padding: '12px', borderRadius: '8px', background: 'var(--accent-soft)' } },
          'Diagnosa pratinjau PDF ini khusus untuk Windows Explorer. Pada Linux, pratinjau isi dokumen tersedia langsung di tab Beranda aplikasi.'));
        return;
      }

      btnRepair.disabled = false;
      btnCopy.disabled = false;
      cacheRow.style.display = 'flex';

      const okBg = d.healthy ? '#ecfdf5' : '#fef2f2';
      const okBorder = d.healthy ? '#86efac' : '#fca5a5';
      const okColor = d.healthy ? '#166534' : '#991b1b';

      const bannerKids = [
        h('div', { style: { fontWeight: '600', color: okColor } },
          d.healthy
            ? 'Pratinjau PDF di Windows Explorer dalam kondisi normal.'
            : `Ditemukan ${d.issues.length} masalah pada pratinjau PDF Windows Explorer.`),
      ];
      if (!d.healthy && Array.isArray(d.issues) && d.issues.length) {
        bannerKids.push(h('ul', { style: { margin: '6px 0 0', paddingLeft: '18px', fontSize: '12.5px', color: okColor } },
          d.issues.map((it) => h('li', {}, it))));
      }
      body.append(h('div', { 'data-k': 'td-status', style: { padding: '10px 12px', borderRadius: '8px', background: okBg, border: `1px solid ${okBorder}` } }, ...bannerKids));

      const rows = [
        ['Sistem Windows', `${d.windowsVersion || '-'} (${d.is64Bit ? '64-bit' : '32-bit'}) · .NET ${d.net4Release || '-'}`],
        ['Lokasi DLL', `${d.dllExpected || '-'} — ${d.dllExists ? 'Ditemukan' : 'Tidak ada'}`],
        ['Pendaftaran (CodeBase)', d.registered ? (d.regCodeBase || '-') + (d.hasEncodedSpace ? '  ⚠ ada %20' : '') : 'Belum terdaftar'],
        ['Status blokir (MOTW)', d.blockedMotw ? 'Diblokir Windows (perlu dibuka)' : 'Aman (tidak diblokir)'],
        ['Aplikasi default .pdf', d.userChoiceProgId || '-'],
        ...(d.disableProcessIsolation !== undefined ? [['Mode proses COM', d.disableProcessIsolation ? 'Perlu diperbarui (in-process lama)' : 'Terisolasi aman (dllhost.exe)']] : []),
        ['Pengaturan thumbnail', Number(d.iconsOnly) === 1 ? 'Nonaktif (Always show icons aktif)' : 'Aktif'],
        ['Uji muat handler COM', d.canLoadHandler ? 'BERHASIL' : 'GAGAL' + (d.loadError ? ` — ${d.loadError}` : '')],
      ];
      body.append(h('table', { class: 't', style: { fontSize: '12.5px' } },
        h('tbody', {}, rows.map(([k, v]) => h('tr', {},
          h('td', { style: { width: '175px', fontWeight: '600', color: 'var(--mute)', whiteSpace: 'nowrap' } }, k),
          h('td', { style: { overflowWrap: 'anywhere' } }, v))))));

      if (d.recentLog) {
        body.append(h('div', { style: { fontSize: '12px' } },
          h('b', {}, 'Log error terakhir:'),
          h('pre', { style: { margin: '4px 0 0', padding: '8px', borderRadius: '6px', background: 'var(--panel)', border: '1px solid var(--line)', maxHeight: '110px', overflow: 'auto', fontSize: '11px' } }, d.recentLog)));
      }

      body.append(cacheRow);
    };

    btnCopy.onclick = async () => {
      const text = ThumbDiagUI.buildReportText(currentData);
      try {
        await navigator.clipboard.writeText(text);
        toast('Laporan diagnosa disalin ke clipboard.');
      } catch (_) {
        toast('Gagal menyalin otomatis. Pilih teks di layar secara manual.', true);
      }
    };

    btnRepair.onclick = async () => {
      const clearThumbCache = !!chkCache.checked;
      if (clearThumbCache) {
        const ok = await confirmBox(
          'Bersihkan cache thumbnail',
          'Windows Explorer akan dihentikan sebentar lalu dijalankan kembali (layar taskbar berkedip 1–2 detik) untuk memuat ulang seluruh thumbnail PDF. Lanjutkan?',
          'Ya, lanjutkan',
        );
        if (!ok) return;
      }
      btnRepair.disabled = true;
      const oldLbl = btnRepair.textContent;
      btnRepair.textContent = 'Memperbaiki…';
      try {
        const res = await kt.thumbRepair({ clearThumbCache });
        if (!res || !res.ok) {
          toast('Gagal memperbaiki: ' + ((res && res.error) || 'kesalahan tidak diketahui'), true);
          return;
        }
        render(res.report);
        toast(res.report && res.report.healthy
          ? 'Pratinjau PDF berhasil diperbaiki!'
          : 'Perbaikan dijalankan. Silakan cek daftar masalah tersisa.');
      } catch (e) {
        toast(e.message || String(e), true);
      } finally {
        btnRepair.textContent = oldLbl;
        btnRepair.disabled = false;
      }
    };

    try {
      const res = await kt.thumbDiagnose();
      render(res);
    } catch (e) {
      clear(body);
      body.append(h('div', { style: { color: '#dc2626' } }, 'Gagal memeriksa pratinjau PDF: ' + (e.message || String(e))));
    }
  },
};
