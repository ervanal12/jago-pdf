// Uji dialog Cetak gaya Adobe Acrobat + tombol Properti printer: npx electron test/print-acrobat.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'print-shots');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1280, height: 880, show: true,
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true },
  });
  const logs = [];
  win.webContents.on('console-message', (e, lv, msg) => { if (lv >= 2) logs.push(msg); });
  let propsCalledWith = null;
  ipcMain.handle('ready', () => []);
  ipcMain.handle('recovery-list', () => []);
  ipcMain.handle('recovery-write', () => 'x');
  ipcMain.handle('recovery-delete', () => {});
  ipcMain.handle('recovery-clear', () => {});
  ipcMain.handle('places', () => ({ Beranda: out }));
  ipcMain.handle('list', () => []);
  ipcMain.handle('fonts', () => []);
  ipcMain.handle('splash-progress', () => {});
  ipcMain.handle('printers', () => [{ name: 'Canon G1010 series', displayName: 'Canon G1010 series', description: 'Canon G1010 series', status: 0, isDefault: true }]);
  ipcMain.handle('printer-props', (_e, name) => { propsCalledWith = name; return { ok: true }; });

  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await sleep(900);
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`);
  const shot = async (n) => { await sleep(450); fs.writeFileSync(path.join(out, `${n}.png`), (await win.webContents.capturePage()).toPNG()); };
  let bad = 0;
  const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra) : ''); };

  await run(`localStorage.clear()`);
  await run(`const b=await KT.sample({count:4,size:'A4',color:true}); await Docs.open(b,'uji-cetak.pdf'); Shell.show('doc')`);
  await sleep(1000);

  await run(`await Print.open()`);
  await sleep(1600);
  const tx = await run(`return document.querySelector('.dlg').innerText`);
  expect('dialog Cetak gaya Acrobat terbuka dengan Printer, Properti, Rentang, Penanganan, Pratinjau',
    /Printer/.test(tx) && /Properti/.test(tx) && /Rentang Cetak/.test(tx) && /Penanganan Halaman/.test(tx) && /Pratinjau: Komposit/.test(tx));
  await shot('p1-acrobat-dialog');

  // Uji tombol Properti… memanggil IPC printer-props dengan nama printer terpilih
  await run(`document.querySelector('[data-k="props"]').click()`);
  await sleep(200);
  expect('tombol Properti memanggil IPC printer-props untuk Canon G1010 series', propsCalledWith === 'Canon G1010 series', propsCalledWith);

  // Uji subset ganjil + balik urutan halaman pada 4 halaman -> [2, 0] (hal. 3 lalu hal. 1)
  const pagesRes = await run(`const s=Print._cur.S; s.subset='odd'; s.reverse=true; return JSON.stringify(Print.pages(s, Docs.cur))`);
  expect('subset ganjil + balik urutan menghasilkan [2,0]', pagesRes === '[2,0]', pagesRes);

  // Uji centang "Cetak warna sebagai hitam" mengubah judul pratinjau
  await run(`const b=document.querySelector('[data-k="printBlack"]'); b.click();`);
  await sleep(400);
  const pvTitle = await run(`return Print._cur.E.pvTitle.textContent`);
  expect('centang cetak warna sebagai hitam -> Pratinjau: Hitam putih', /Hitam putih/.test(pvTitle), pvTitle);

  // Uji tombol Lanjutan… membuka dialog DPI / CMYK / Bolak-balik
  await run(`[...document.querySelectorAll('.dlg .foot button')].find(b=>b.textContent.includes('Lanjutan')).click()`);
  await sleep(300);
  const advTx = await run(`return [...document.querySelectorAll('.dlg')].pop().innerText`);
  expect('dialog Lanjutan memuat Kualitas cetak, Mode warna, dan Bolak-balik', /Kualitas cetak/.test(advTx) && /Bolak-balik/.test(advTx));
  await shot('p2-acrobat-advanced');

  console.log('ERROR KONSOL:', logs.length ? logs.join(' | ') : 'tidak ada');
  console.log(bad ? 'ADA YANG GAGAL' : 'SEMUA OK (print-acrobat)');
  app.exit(bad ? 1 : 0);
}).catch((e) => { console.error(e); app.exit(1); });
