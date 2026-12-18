// Uji jendela splash screen Jago PDF: npx electron test/splash.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'splash-shots');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  let bad = 0;
  const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra) : ''); };

  const splash = new BrowserWindow({
    width: 640, height: 400, frame: false, center: true, skipTaskbar: true, resizable: false, backgroundColor: '#ffffff', show: true,
    webPreferences: { preload: path.join(__dirname, '..', 'splash-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  let doneAt = 0;
  ipcMain.once('splash-done', () => { doneAt = Date.now(); });

  await splash.loadFile(path.join(__dirname, '..', 'renderer', 'assets', 'splash', 'splash.html'), { query: { manual: '1' } });
  const shownAt = Date.now();
  await sleep(250);

  const [w, h] = splash.getSize();
  expect('ukuran jendela splash 640x400 & tidak bisa di-resize', w === 640 && h === 400 && !splash.isResizable(), `${w}x${h}`);

  // Uji progress naik dan tidak bisa turun
  await splash.webContents.executeJavaScript(`jagoSplash.setProgress(65, 'Menyiapkan menu dan Beranda…')`);
  await sleep(600);
  const p65 = await splash.webContents.executeJavaScript(`({ pct: document.getElementById('pct').textContent, lbl: document.getElementById('label').textContent })`);
  expect('progress naik ke ~65% dengan teks status', parseInt(p65.pct, 10) >= 55 && /Beranda/.test(p65.lbl), `${p65.pct} | ${p65.lbl}`);
  fs.writeFileSync(path.join(out, 'splash-65.png'), (await splash.webContents.capturePage()).toPNG());

  await splash.webContents.executeJavaScript(`jagoSplash.setProgress(20, 'Tidak boleh turun')`);
  await sleep(250);
  const pAfter = await splash.webContents.executeJavaScript(`parseInt(document.getElementById('pct').textContent, 10)`);
  expect('progress tidak turun saat nilai lebih kecil dikirim', pAfter >= 55, pAfter);

  // Tunggu sampai minimal 1,2 dtk lalu kirim 100% dan tunggu splash:done
  const wait = Math.max(0, 1200 - (Date.now() - shownAt));
  if (wait) await sleep(wait);
  await splash.webContents.executeJavaScript(`jagoSplash.setProgress(100, 'Siap!')`);
  for (let i = 0; i < 40 && !doneAt; i++) await sleep(100);
  expect('splash mengirim event splash:done setelah 100% dan fade out', doneAt > 0 && (doneAt - shownAt) >= 1200, `durasi=${doneAt ? doneAt - shownAt : 0}ms`);

  splash.close();
  console.log(bad ? 'ADA YANG GAGAL' : 'SEMUA OK (splash)');
  app.exit(bad ? 1 : 0);
}).catch((e) => { console.error(e); app.exit(1); });
