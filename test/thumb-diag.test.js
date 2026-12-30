// Uji modul diagnosa & perbaikan thumbnail Windows Explorer (thumb-diag.js): node test/thumb-diag.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ThumbDiag = require('../thumb-diag.js');
const root = path.join(__dirname, '..');

(async () => {
  // 1. Format laporan teks (jalan di Windows maupun Linux)
  const sampleReport = ThumbDiag.formatReport({
    supported: true,
    healthy: false,
    windowsVersion: '10.0.19045.0',
    is64Bit: true,
    net4Release: 533325,
    dllExpected: 'C:\\Program Files\\Jago PDF\\resources\\win-thumb\\JagoPdfThumb.dll',
    dllExists: true,
    registered: true,
    regCodeBase: 'file:///C:/Program%20Files/Jago%20PDF/resources/win-thumb/JagoPdfThumb.dll',
    hasEncodedSpace: true,
    blockedMotw: true,
    iconsOnly: 1,
    userChoiceProgId: 'Dokumen PDF',
    canLoadHandler: false,
    loadError: 'FileNotFoundException',
    issues: ['Format CodeBase memuat %20', 'Berkas DLL diblokir Windows (Zone.Identifier)', 'Pengaturan IconsOnly aktif'],
  });
  assert.ok(/Jago PDF/.test(sampleReport) && /%20/.test(sampleReport) && /IconsOnly/.test(sampleReport));
  console.log('ok   formatReport menghasilkan laporan ringkas yang jelas');

  // 2. Analisis masalah (evaluateIssues) jalan di semua OS
  const issues = ThumbDiag.evaluateIssues({
    dllExists: false,
    registered: false,
    regMatchesCurrent: false,
    hasEncodedSpace: true,
    blockedMotw: true,
    iconsOnly: 1,
    disableProcessIsolation: true,
    approvedRegistered: false,
    disableThumbnailsPolicy: 1,
    shellExPdf: '{00000000-0000-0000-0000-000000000000}',
    userChoiceProgId: 'MSEdgePDF',
    shellExProgId: '',
    missingProgIds: ['MSEdgePDF', 'AcroExch.Document'],
    canLoadHandler: false,
    loadError: '0x80070002',
  });
  assert.ok(issues.length >= 10, `Harus mendeteksi >=10 masalah, dapat ${issues.length}`);
  assert.ok(issues.some((x) => /tidak ditemukan/i.test(x)));
  assert.ok(issues.some((x) => /belum terdaftar/i.test(x)));
  assert.ok(issues.some((x) => /%20/.test(x)));
  assert.ok(issues.some((x) => /diblokir/i.test(x)));
  assert.ok(issues.some((x) => /always show icons/i.test(x) || /ikon/i.test(x)));
  assert.ok(issues.some((x) => /DisableProcessIsolation/i.test(x) || /dllhost/i.test(x)));
  assert.ok(issues.some((x) => /Approved/i.test(x)));
  assert.ok(issues.some((x) => /DisableThumbnails/i.test(x) || /kebijakan/i.test(x)));
  assert.ok(issues.some((x) => /MSEdgePDF/.test(x)));
  assert.ok(issues.some((x) => /AcroExch\.Document/.test(x) || /ProgID/i.test(x)));
  assert.ok(issues.some((x) => /0x80070002/.test(x)));
  console.log(`ok   evaluateIssues mendeteksi ${issues.length} masalah dengan akurat`);

  // 3. Cek installer.nsh, install.ps1, dan thumb-diag.js sudah menyertakan perbaikan lengkap
  const nsh = fs.readFileSync(path.join(root, 'build', 'installer.nsh'), 'utf8');
  const ips = fs.readFileSync(path.join(root, 'build', 'win-thumb', 'install.ps1'), 'utf8');
  const tdSrc = fs.readFileSync(path.join(root, 'thumb-diag.js'), 'utf8');
  assert.ok(nsh.includes('Zone.Identifier'), 'installer.nsh harus menghapus Zone.Identifier pada DLL');
  assert.ok(nsh.includes('UserChoice'), 'installer.nsh harus mendaftarkan ShellEx pada ProgId UserChoice aktif');
  assert.ok(nsh.includes('thumbcache_*.db'), 'installer.nsh harus membersihkan thumbcache_*.db');
  assert.ok(ips.includes('Unblock-File'), 'install.ps1 harus memanggil Unblock-File pada DLL');
  assert.ok(ips.includes('UserChoice'), 'install.ps1 harus mendaftarkan ShellEx pada ProgId UserChoice aktif');
  assert.ok(tdSrc.includes('IconsOnly') && /Set-ItemProperty[^\n]*IconsOnly/.test(tdSrc), 'thumb-diag.js repair harus mengembalikan IconsOnly ke 0');
  assert.ok(tdSrc.includes('Shell Extensions\\\\Approved') || tdSrc.includes('Shell Extensions\\Approved'), 'thumb-diag.js harus memeriksa/mendaftarkan Approved');
  assert.ok(tdSrc.includes('OpenWithProgids'), 'thumb-diag.js harus memindai OpenWithProgids');
  assert.ok(tdSrc.includes('PurgeExplorerThumbnailCache'), 'thumb-diag.js repair harus memanggil PurgeExplorerThumbnailCache');
  assert.ok(/Remove-ItemProperty[^\n]*DisableProcessIsolation/.test(tdSrc), 'thumb-diag.js repair harus menghapus DisableProcessIsolation');
  console.log('ok   installer.nsh, install.ps1, & thumb-diag.js mencakup semua perbaikan multi-PC');

  // 4. Di Windows: jalankan diagnosa sungguhan (hanya baca)
  if (process.platform === 'win32') {
    const diag = await ThumbDiag.diagnose({ appPath: root });
    assert.strictEqual(diag.ok, true);
    assert.strictEqual(diag.supported, true);
    assert.strictEqual(typeof diag.registered, 'boolean');
    assert.strictEqual(typeof diag.canLoadHandler, 'boolean');
    assert.ok(Array.isArray(diag.issues));
    console.log(`ok   diagnose() di Windows selesai (registered=${diag.registered}, canLoad=${diag.canLoadHandler}, issues=${diag.issues.length})`);
  } else {
    const diag = await ThumbDiag.diagnose({ appPath: root });
    assert.strictEqual(diag.supported, false);
    console.log('ok   diagnose() di Linux mengembalikan supported=false dengan rapi');
  }

  console.log('SEMUA OK (thumb-diag)');
})();
