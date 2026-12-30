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
  let lastPrintJob = null;
  ipcMain.handle('ready', () => []);
  ipcMain.handle('recovery-list', () => []);
  ipcMain.handle('recovery-write', () => 'x');
  ipcMain.handle('recovery-delete', () => {});
  ipcMain.handle('recovery-clear', () => {});
  ipcMain.handle('places', () => ({ Beranda: out }));
  ipcMain.handle('list', () => []);
  ipcMain.handle('fonts', () => []);
  ipcMain.handle('splash-progress', () => {});
  ipcMain.handle('update-check', () => ({ ok: false, offline: true }));
  ipcMain.handle('temp-write', () => path.join(out, 'mock-page.jpg'));
  ipcMain.handle('temp-clear', () => {});
  ipcMain.handle('print-job', (_e, job) => { lastPrintJob = job; return { ok: true }; });
  ipcMain.handle('printers', () => [{ name: 'Canon G1010 series', displayName: 'Canon G1010 series', description: 'Canon G1010 series', status: 0, isDefault: true }]);
  ipcMain.handle('printer-props', (_e, name) => { propsCalledWith = name; return { ok: true }; });

  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await sleep(900);
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`);
  const shot = async (n) => { await sleep(450); fs.writeFileSync(path.join(out, `${n}.png`), (await win.webContents.capturePage()).toPNG()); };
  let bad = 0;
  const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra) : ''); };

  await run(`localStorage.clear()`);
  await run(`window._ujiBytes = await KT.sample({count:24,size:'A4',color:true}); const d=await Docs.open(window._ujiBytes,'uji-cetak.pdf'); d.dirty=false; Shell.show('doc')`);
  await sleep(1000);

  await run(`await Print.open()`);
  await sleep(1600);
  const tx = await run(`return document.querySelector('.dlg').innerText`);
  expect('dialog Cetak gaya Acrobat terbuka dengan Printer, Properti, Rentang, Penanganan, Pratinjau',
    /Printer/.test(tx) && /Properti/.test(tx) && /Rentang Cetak/.test(tx) && /Penanganan Halaman/.test(tx) && /Pratinjau: Komposit/.test(tx));
  const initDef = await run(`return JSON.stringify({
    range: Print._cur.S.range,
    rangeText: document.querySelector('[data-k="rangeText"]').value,
    copies: document.querySelector('[data-k="copies"]').value,
    scale: document.querySelector('[data-k="scale"]').value
  })`);
  expect('default awal 24 halaman: Semua, Halaman=1-24, Salinan=1, Skala=shrink',
    initDef === '{"range":"all","rangeText":"1-24","copies":"1","scale":"shrink"}', initDef);
  await shot('p1-acrobat-dialog');

  // Uji tombol Properti… memanggil IPC printer-props dengan nama printer terpilih
  await run(`document.querySelector('[data-k="props"]').click()`);
  await sleep(200);
  expect('tombol Properti memanggil IPC printer-props untuk Canon G1010 series', propsCalledWith === 'Canon G1010 series', propsCalledWith);

  // Uji subset ganjil + balik urutan halaman pada dokumen 4 halaman -> [2, 0] (hal. 3 lalu hal. 1)
  const pagesRes = await run(`const s={...Print._cur.S, range:'all', subset:'odd', reverse:true}; return JSON.stringify(Print.pages(s, {n:4}))`);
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
  await run(`[...document.querySelectorAll('.dlg')].pop().querySelector('.foot button').click()`);
  await sleep(150);

  // Ubah Rentang & Penanganan Halaman -> tutup dialog Cetak -> buka lagi TANPA menutup dokumen -> setting tetap bertahan
  await run(`
    document.querySelector('[data-k="range_custom"]').click();
    const rt=document.querySelector('[data-k="rangeText"]'); rt.value='2-5'; rt.dispatchEvent(new Event('input',{bubbles:true}));
    const cp=document.querySelector('[data-k="copies"]'); cp.value='3'; cp.dispatchEvent(new Event('input',{bubbles:true}));
    const sc=document.querySelector('[data-k="scale"]'); sc.value='actual'; sc.dispatchEvent(new Event('change',{bubbles:true}));
    [...document.querySelectorAll('.dlg .foot button')].find(b=>b.textContent.trim()==='Batal').click();
  `);
  await sleep(250);
  await run(`await Print.open()`);
  await sleep(500);
  const kept = await run(`return JSON.stringify({
    range: Print._cur.S.range,
    rangeText: document.querySelector('[data-k="rangeText"]').value,
    copies: document.querySelector('[data-k="copies"]').value,
    scale: document.querySelector('[data-k="scale"]').value
  })`);
  expect('selama dokumen tetap terbuka, settingan cetak bertahan (custom, 2-5, salinan 3, actual)',
    kept === '{"range":"custom","rangeText":"2-5","copies":"3","scale":"actual"}', kept);

  // Tutup dialog Cetak, tutup dokumen, lalu buka lagi dokumen yang sama -> settingan kembali ke default
  await run(`
    [...document.querySelectorAll('.dlg .foot button')].find(b=>b.textContent.trim()==='Batal').click();
    Docs.cur.dirty = false;
    await Docs.close(Docs.cur);
  `);
  await sleep(400);
  await run(`const d=await Docs.open(window._ujiBytes,'uji-cetak.pdf'); d.dirty=false; Shell.show('doc')`);
  await sleep(500);
  await run(`await Print.open()`);
  await sleep(500);
  const resetState = await run(`return JSON.stringify({
    range: Print._cur.S.range,
    rangeText: document.querySelector('[data-k="rangeText"]').value,
    copies: document.querySelector('[data-k="copies"]').value,
    scale: document.querySelector('[data-k="scale"]').value
  })`);
  expect('setelah dokumen ditutup lalu dibuka kembali, settingan reset ke default (all, 1-24, salinan 1, shrink)',
    resetState === '{"range":"all","rangeText":"1-24","copies":"1","scale":"shrink"}', resetState);

  // Tutup dialog Cetak lalu uji nama job cetak pada dokumen "Dokumen Sertifikat.pdf"
  await run(`[...document.querySelectorAll('.dlg .foot button')].find(b=>b.textContent.trim()==='Batal').click()`);
  await sleep(200);
  await run(`const b1 = await KT.sample({ count: 1, size: 'A4', color: false }); const d1 = await Docs.open(b1, 'Dokumen Sertifikat.pdf'); d1.dirty = false; Shell.show('doc')`);
  await sleep(400);
  await run(`await Print.open()`);
  await sleep(400);
  await run(`[...document.querySelectorAll('.dlg .foot button')].find(b=>b.textContent.trim()==='OK').click()`);
  for (let t = 0; t < 30; t++) { await sleep(150); if (lastPrintJob) break; }
  expect('print-job menerima title "Dokumen Sertifikat.pdf"',
    !!lastPrintJob && lastPrintJob.title === 'Dokumen Sertifikat.pdf',
    lastPrintJob ? JSON.stringify({ title: lastPrintJob.title }) : 'null');

  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  expect('main.js memasang <title> dari job.title pada HTML cetak',
    /<title>\$\{escTitle\}<\/title>/.test(mainSrc) && /job\.title/.test(mainSrc));

  // Verifikasi Chromium membaca <title> dokumen sebagai judul jendela cetak (bukan nama file .html acak)
  const hf = path.join(out, 'random-uuid-check.html');
  fs.writeFileSync(hf, '<!doctype html><meta charset="utf-8"><title>Dokumen Sertifikat.pdf</title><p>ok</p>');
  const hw = new BrowserWindow({ show: false, title: 'Dokumen Sertifikat.pdf', webPreferences: { sandbox: true, javascript: false } });
  let winTitle = '';
  try {
    await hw.loadFile(hf);
    winTitle = hw.webContents.getTitle();
  } finally {
    hw.destroy();
    fs.rmSync(hf, { force: true });
  }
  expect('jendela cetak HTML sementara memiliki judul "Dokumen Sertifikat.pdf"', winTitle === 'Dokumen Sertifikat.pdf', winTitle);

  console.log('ERROR KONSOL:', logs.length ? logs.join(' | ') : 'tidak ada');
  console.log(bad ? 'ADA YANG GAGAL' : 'SEMUA OK (print-acrobat)');
  app.exit(bad ? 1 : 0);
}).catch((e) => { console.error(e); app.exit(1); });
