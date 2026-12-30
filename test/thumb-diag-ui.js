// Uji dialog Diagnosa & Perbaikan Pratinjau PDF (mock IPC, aman tanpa mengubah Registry/Explorer): npx electron test/thumb-diag-ui.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'thumb-diag-shots');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1200, height: 840, show: true,
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true },
  });
  const logs = [];
  win.webContents.on('console-message', (e, lv, msg) => { if (lv >= 2) logs.push(msg); });

  let repairCalled = false;
  let lastRepairOpts = null;

  ipcMain.handle('ready', () => []);
  ipcMain.handle('splash-progress', () => {});
  ipcMain.handle('recovery-list', () => []);
  ipcMain.handle('recovery-write', () => 'x');
  ipcMain.handle('recovery-delete', () => {});
  ipcMain.handle('recovery-clear', () => {});
  ipcMain.handle('places', () => ({ Beranda: out }));
  ipcMain.handle('list', () => []);
  ipcMain.handle('fonts', () => []);
  ipcMain.handle('update-check', () => ({ ok: false, offline: true }));

  ipcMain.handle('thumb-diagnose', () => ({
    ok: true,
    supported: true,
    platform: 'win32',
    healthy: false,
    windowsVersion: '10.0.19045.0',
    is64Bit: true,
    net4Release: 533325,
    dllExpected: 'C:\\Program Files\\Jago PDF\\resources\\win-thumb\\JagoPdfThumb.dll',
    dllExists: true,
    registered: true,
    regCodeBase: 'file:///C:/Program%20Files/Jago%20PDF/resources/win-thumb/JagoPdfThumb.dll',
    regMatchesCurrent: false,
    hasEncodedSpace: true,
    blockedMotw: true,
    shellExPdf: '{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}',
    userChoiceProgId: 'MSEdgePDF',
    shellExProgId: '',
    iconsOnly: 1,
    canLoadHandler: false,
    loadError: 'The system cannot find the file specified. (0x80070002)',
    recentLog: '2026-12-25 19:00:00 [Fallback(PDF.js)] Antrean fallback PDF.js penuh',
    issues: [
      'Format lokasi DLL (CodeBase) memuat %20 sehingga tidak terbaca oleh Windows (.NET COM).',
      'Berkas JagoPdfThumb.dll diblokir Windows (Zone.Identifier / Mark of the Web).',
      'Pengaturan Windows "Always show icons, never thumbnails" (IconsOnly) sedang aktif.',
      'Aplikasi default .pdf (MSEdgePDF) belum memiliki pendaftaran pratinjau Jago PDF.',
    ],
  }));

  ipcMain.handle('thumb-repair', (_e, opts) => {
    repairCalled = true;
    lastRepairOpts = opts;
    return {
      ok: true,
      report: {
        ok: true,
        supported: true,
        platform: 'win32',
        healthy: true,
        windowsVersion: '10.0.19045.0',
        is64Bit: true,
        net4Release: 533325,
        dllExpected: 'C:\\Program Files\\Jago PDF\\resources\\win-thumb\\JagoPdfThumb.dll',
        dllExists: true,
        registered: true,
        regCodeBase: 'file:///C:/Program Files/Jago PDF/resources/win-thumb/JagoPdfThumb.dll',
        regMatchesCurrent: true,
        hasEncodedSpace: false,
        blockedMotw: false,
        shellExPdf: '{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}',
        userChoiceProgId: 'MSEdgePDF',
        shellExProgId: '{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}',
        iconsOnly: 0,
        canLoadHandler: true,
        loadError: '',
        recentLog: '',
        issues: [],
      },
    };
  });

  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await sleep(900);
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`).then((r) => { if (typeof r === 'string' && /^ERR /.test(r)) console.log('RUN-ERR', r.slice(0, 300)); return r; });
  const shot = async (n) => { await sleep(300); fs.writeFileSync(path.join(out, `${n}.png`), (await win.webContents.capturePage()).toPNG()); };
  let bad = 0;
  const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra) : ''); };

  await run(`localStorage.clear()`);

  // 1. Cek menu Bantuan memuat "Diagnosa pratinjau PDF"
  const hasMenu = await run(`return Shell.cmds.some(c => /Bantuan: Diagnosa pratinjau PDF/.test(c.l))`);
  expect('menu Bantuan memuat Diagnosa pratinjau PDF', hasMenu);

  // 2. Buka dialog dengan skenario bermasalah
  await run(`await ThumbDiagUI.open()`);
  await sleep(300);
  const status1 = await run(`return (document.querySelector('[data-k="td-status"]')||{}).innerText || ''`);
  expect('dialog menampilkan daftar masalah yang terdeteksi', /Ditemukan 4 masalah/.test(status1) && /%20/.test(status1) && /diblokir/i.test(status1), status1.replace(/\s+/g, ' '));
  await shot('td1-issues');

  // 3. Klik Perbaiki sekarang -> IPC dipanggil -> status berubah normal
  await run(`document.querySelector('[data-k="td-repair"]').click()`);
  for (let t = 0; t < 20; t++) { await sleep(150); if (repairCalled) break; }
  await sleep(250);
  const status2 = await run(`return (document.querySelector('[data-k="td-status"]')||{}).innerText || ''`);
  expect('IPC thumb-repair dipanggil dengan clearThumbCache=false', repairCalled && lastRepairOpts && lastRepairOpts.clearThumbCache === false, JSON.stringify(lastRepairOpts));
  expect('setelah perbaikan status berubah menjadi normal', /kondisi normal/i.test(status2), status2);
  await shot('td2-repaired');

  // 4. Klik Salin laporan -> tidak ada error konsol
  await run(`document.querySelector('[data-k="td-copy"]').click()`);
  await sleep(250);
  expect('tidak ada error di konsol', logs.length === 0, logs.join(' | '));

  console.log(bad ? `GAGAL ${bad}` : 'SEMUA OK (thumb-diag-ui)');
  app.exit(bad ? 1 : 0);
});
