// Uji dialog Acak Halaman Ganjil/Genap ala Adobe Acrobat: npx electron test/evenodd-ui.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'evenodd-shots');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1200, height: 820, show: true,
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true },
  });
  const logs = [];
  win.webContents.on('console-message', (e, lv, msg) => { if (lv >= 2) logs.push(msg); });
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

  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await sleep(900);
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`).then((r) => { if (typeof r === 'string' && /^ERR /.test(r)) console.log('RUN-ERR', r.slice(0, 300)); return r; });
  const shot = async (n) => { await sleep(300); fs.writeFileSync(path.join(out, `${n}.png`), (await win.webContents.capturePage()).toPNG()); };
  let bad = 0;
  const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra) : ''); };

  await run(`localStorage.clear()`);
  await run(`const b=await KT.sample({count:6,size:'A5',color:false}); await Docs.open(b,'dokumen-6hal.pdf'); Shell.show('doc')`);
  await sleep(900);

  // 1. Buka dialog Acak halaman ganjil/genap lewat Tools.run('evenodd')
  await run(`Tools.run('evenodd')`);
  await sleep(300);
  const init = await run(`return JSON.stringify({
    title: (document.querySelector('[data-dlg="evenodd"] h2')||{}).textContent,
    radios: document.querySelectorAll('[data-dlg="evenodd"] input[type="radio"]').length,
    checks: document.querySelectorAll('[data-dlg="evenodd"] input[type="checkbox"]').length
  })`);
  expect('dialog Acak halaman ganjil/genap tampil dengan 4 opsi radio & 3 kotak centang', init === '{"title":"Acak halaman ganjil/genap","radios":4,"checks":3}', init);
  await shot('eo1-dialog');

  // 2. Pilih Opsi 3 (Pisah jadi 2 dokumen: ganjil & genap) lalu OK
  await run(`const r=document.querySelector('[data-dlg="evenodd"] input[value="split"]'); r.checked=true; r.dispatchEvent(new Event('change',{bubbles:true}));`);
  await sleep(150);
  await run(`[...document.querySelectorAll('[data-dlg="evenodd"] button')].find(b=>b.textContent.trim()==='OK').click()`);
  for (let t = 0; t < 30; t++) { await sleep(200); if ((await run(`return Docs.list.length`)) >= 3) break; }
  const splitRes = await run(`return JSON.stringify(Docs.list.map(d=>({name:d.name, n:d.n})))`);
  expect('Opsi 3 menghasilkan dokumen Ganjil (3 hal) dan Genap (3 hal)',
    /dokumen-6hal_Ganjil\.pdf.*"n":3/.test(splitRes) && /dokumen-6hal_Genap\.pdf.*"n":3/.test(splitRes),
    splitRes);

  // 3. Buka lagi -> pilih Opsi 4 (Gabung berselang-seling) + centang putar 180° -> tangkapan layar -> OK
  await run(`Tools.run('evenodd')`);
  await sleep(250);
  await run(`
    const r=document.querySelector('[data-dlg="evenodd"] input[value="merge"]'); r.checked=true; r.dispatchEvent(new Event('change',{bubbles:true}));
    const sels=document.querySelectorAll('[data-k="eo-merge-box"] select');
    sels[0].value='doc:'+Docs.list.find(d=>/Ganjil/.test(d.name)).id;
    sels[1].value='doc:'+Docs.list.find(d=>/Genap/.test(d.name)).id;
    const f=document.querySelector('[data-k="eo-flip"]'); f.checked=true; f.dispatchEvent(new Event('change',{bubbles:true}));
  `);
  await sleep(250);
  await shot('eo2-merge-picker');
  await run(`[...document.querySelectorAll('[data-dlg="evenodd"] button')].find(b=>b.textContent.trim()==='OK').click()`);
  for (let t = 0; t < 30; t++) { await sleep(200); if ((await run(`return Docs.list.length`)) >= 4) break; }
  const mergeRes = await run(`return JSON.stringify({name:Docs.cur.name, n:Docs.cur.n})`);
  expect('Opsi 4 menggabungkan kembali menjadi Gabung_GanjilGenap.pdf (6 halaman)', mergeRes === '{"name":"Gabung_GanjilGenap.pdf","n":6}', mergeRes);

  // 4. Balik urutan halaman -> tampilkan dialog pilihan (Dokumen Baru / Dokumen Ini / Batal)
  await run(`Tools.reverse()`);
  await sleep(250);
  const revDlg = await run(`return JSON.stringify({
    title: (document.querySelector('[data-dlg="reverse"] h2')||{}).textContent,
    btns: [...document.querySelectorAll('[data-dlg="reverse"] .foot button')].map(b=>b.textContent.trim())
  })`);
  expect('Balik urutan halaman menampilkan dialog Dokumen Baru / Dokumen Ini / Batal',
    revDlg === '{"title":"Balik urutan halaman","btns":["Dokumen Baru","Dokumen Ini","Batal"]}', revDlg);
  await shot('eo3-reverse-dialog');
  await run(`[...document.querySelectorAll('[data-dlg="reverse"] button')].find(b=>b.textContent.trim()==='Dokumen Baru').click()`);
  for (let t = 0; t < 30; t++) { await sleep(200); if ((await run(`return Docs.list.length`)) >= 5) break; }
  const revNew = await run(`return JSON.stringify({count:Docs.list.length, name:Docs.cur.name, n:Docs.cur.n})`);
  expect('klik Dokumen Baru membuat salinan terbalik Balik_Gabung_GanjilGenap.pdf',
    revNew === '{"count":5,"name":"Balik_Gabung_GanjilGenap.pdf","n":6}', revNew);

  expect('tidak ada error di konsol', logs.length === 0, logs.join(' | '));

  console.log(bad ? `GAGAL ${bad}` : 'SEMUA OK (evenodd-ui)');
  app.exit(bad ? 1 : 0);
});
