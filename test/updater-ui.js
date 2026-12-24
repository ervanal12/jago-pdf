// Uji antarmuka notifikasi & unduh pembaruan di dalam aplikasi: npx electron test/updater-ui.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'updater-shots');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1200, height: 800, show: true,
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true },
  });
  const logs = [];
  win.webContents.on('console-message', (e, lv, msg) => { if (lv >= 2) logs.push(msg); });

  let mode = 'has-update';
  let installedPath = null;
  let closedForInstall = false;

  ipcMain.handle('ready', () => []);
  ipcMain.handle('splash-progress', () => {});
  ipcMain.handle('recovery-list', () => []);
  ipcMain.handle('recovery-write', () => 'x');
  ipcMain.handle('recovery-delete', () => {});
  ipcMain.handle('recovery-clear', () => {});
  ipcMain.handle('places', () => ({ Beranda: out }));
  ipcMain.handle('list', () => []);
  ipcMain.handle('fonts', () => []);
  ipcMain.handle('close-now', () => { closedForInstall = true; });
  ipcMain.handle('update-cancel', () => true);
  ipcMain.handle('update-check', () => {
    if (mode === 'up-to-date') return { ok: true, hasUpdate: false, currentVersion: '1.0.3', latestVersion: '1.0.3' };
    return {
      ok: true,
      hasUpdate: true,
      currentVersion: '1.0.2',
      latestVersion: '1.0.3',
      notes: '- Perbaikan thumbnail PDF Windows Explorer\n- Pemberitahuan dan unduh pembaruan langsung di dalam aplikasi\n- Perbaikan minor tampilan menu',
      releaseUrl: 'https://github.com/ervanal12/jago-pdf/releases/tag/v1.0.3',
      asset: { name: 'Jago-PDF-Setup-1.0.3.exe', url: 'https://github.com/ervanal12/jago-pdf/releases/download/v1.0.3/Jago-PDF-Setup-1.0.3.exe', size: 84 * 1024 * 1024 },
    };
  });
  ipcMain.handle('update-download', async (e) => {
    const tot = 84 * 1024 * 1024;
    for (const pct of [15, 48, 76]) {
      e.sender.send('update-progress', { received: Math.round((tot * pct) / 100), total: tot, percent: pct });
      await sleep(220);
    }
    // Tunggu sebentar di 76% agar tangkapan layar progres terlihat jelas
    await sleep(600);
    e.sender.send('update-progress', { received: tot, total: tot, percent: 100 });
    return { ok: true, filePath: path.join(out, 'Jago-PDF-Setup-1.0.3.exe'), size: tot };
  });
  ipcMain.handle('update-install', (_e, fp) => {
    installedPath = fp;
    return { ok: true, shouldQuit: true };
  });

  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await sleep(900);
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`).then((r) => { if (typeof r === 'string' && /^ERR /.test(r)) console.log('RUN-ERR', r.slice(0, 300)); return r; });
  const shot = async (n) => { await sleep(200); fs.writeFileSync(path.join(out, `${n}.png`), (await win.webContents.capturePage()).toPNG()); };
  let bad = 0;
  const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra) : ''); };

  await run(`localStorage.clear()`);

  // 1. Cek menu Bantuan -> Periksa pembaruan… & checkbox di Pengaturan
  const hasMenu = await run(`return Shell.cmds.some(c => /Periksa pembaruan/.test(c.l))`);
  expect('menu Bantuan memuat Periksa pembaruan', hasMenu);
  const autoUpdDef = await run(`return Settings.get().autoUpdate === true`);
  expect('pengaturan autoUpdate aktif secara default', autoUpdDef);

  // 2. Cek manual saat sudah versi terbaru
  mode = 'up-to-date';
  await run(`await Updater.checkManual()`);
  await sleep(250);
  const upToDateTxt = await run(`return (document.querySelector('.dlg .body')||{}).innerText || ''`);
  expect('cek manual saat versi sama menampilkan pesan sudah versi terbaru', /sudah versi terbaru/i.test(upToDateTxt), upToDateTxt);
  await run(`[...document.querySelectorAll('.dlg button')].find(b=>b.textContent.trim()==='Tutup').click()`);
  await sleep(200);

  // 3. Cek saat ada versi baru (1.0.2 -> 1.0.3) -> dialog tampil + tangkapan layar
  mode = 'has-update';
  await run(`await Updater.checkManual()`);
  await sleep(300);
  const dlgInfo = await run(`return JSON.stringify({
    title: (document.querySelector('[data-dlg="updater"] h2')||{}).textContent,
    body: (document.querySelector('[data-dlg="updater"] .body')||{}).innerText,
    btn: (document.querySelector('[data-k="update-now"]')||{}).textContent
  })`);
  expect('dialog pembaruan menampilkan v1.0.3 dan tombol Unduh & Perbarui Sekarang', /1\.0\.3/.test(dlgInfo) && /Unduh & Perbarui Sekarang/.test(dlgInfo), dlgInfo);
  await shot('u1-update-dialog');

  // 4. Klik Unduh & Perbarui Sekarang -> tangkap progres unduh lalu pastikan installer dijalankan & closeNow dipanggil
  await run(`document.querySelector('[data-k="update-now"]').click()`);
  await sleep(750);
  await shot('u2-update-progress');
  await sleep(900);
  expect('installer dipanggil dengan berkas hasil unduhan', !!installedPath && /Jago-PDF-Setup-1\.0\.3\.exe$/.test(installedPath), installedPath);
  expect('aplikasi memanggil closeNow agar installer bisa memperbarui', closedForInstall === true, closedForInstall);
  expect('tidak ada error di konsol', logs.length === 0, logs.join(' | '));

  console.log(bad ? `GAGAL ${bad}` : 'SEMUA OK (updater-ui)');
  app.exit(bad ? 1 : 0);
});
