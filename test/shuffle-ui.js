// Uji dialog Acak Halaman untuk Imposisi (utama, Preset Cepat, Asisten 2 langkah, Pratinjau, & hasil): npx electron test/shuffle-ui.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'shuffle-shots');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1200, height: 860, show: true,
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
  await run(`const b=await KT.sample({count:24,size:'A5',color:false}); await Docs.open(b,'buku-24hal.pdf'); Shell.show('doc')`);
  await sleep(900);

  // 1. Buka dialog Acak halaman untuk imposisi lewat Tools.run('shuffle')
  await run(`Tools.run('shuffle')`);
  await sleep(300);
  const mainInfo = await run(`return JSON.stringify({
    title: (document.querySelector('[data-dlg="shuffle"] h2')||{}).textContent,
    grpInfo: (document.querySelector('[data-k="grpInfo"]')||{}).textContent,
    rep: (document.querySelector('[data-k="repLabel"]')||{}).textContent,
    rules: (document.querySelector('[data-k="rules"]')||{}).value,
    presets: document.querySelectorAll('[data-k="preset"] option').length
  })`);
  expect('dialog utama Acak halaman tampil dengan Preset Cepat, Ukuran grup & Aturan',
    /Acak halaman/.test(mainInfo) && /Tepat 6 grup/.test(mainInfo) && /Tumpukan potong bolak-balik/.test(mainInfo) && /1 3 2 4/.test(mainInfo),
    mainInfo);
  await shot('sh1-main');

  // 2. Uji Asisten acak (2 langkah) -> cols=1, rows=2, pageCount=24 -> step 2: [1, 13] -> Selesai
  await run(`document.querySelector('[data-k="assist"]').click()`);
  await sleep(250);
  await run(`document.querySelector('[data-k="ast-next"]').click()`);
  await sleep(250);
  const astHint = await run(`return (document.querySelector('[data-k="ast-rule-hint"]')||{}).textContent`);
  expect('Asisten acak langkah 2 menampilkan pratinjau & aturan 1 3 2 4', /Grup 4.*Tumpukan potong bolak-balik.*1 3 2 4/.test(astHint), astHint);
  await shot('sh2-assistant-2');
  await run(`document.querySelector('[data-k="ast-next"]').click()`);
  await sleep(200);

  // 3. Pilih Preset Cepat: A5 -> A3 / A3+ (2x2 bolak-balik) -> buka Pratinjau
  await run(`const s=document.querySelector('[data-k="preset"]'); s.value='a5-a3-duplex'; s.dispatchEvent(new Event('change',{bubbles:true}));`);
  await sleep(200);
  const afterPreset = await run(`return JSON.stringify({g:document.querySelector('[data-k="groupSize"]').value, r:document.querySelector('[data-k="rules"]').value})`);
  expect('Preset A5 -> A3+ mengisi grup 8 dan aturan 1 3 5 7 4 2 8 6', afterPreset === '{"g":"8","r":"1 3 5 7 4 2 8 6"}', afterPreset);

  await run(`[...document.querySelectorAll('[data-dlg="shuffle"] button')].find(b=>b.textContent.trim()==='Pratinjau…').click()`);
  await sleep(300);
  const prvSheets = await run(`return (document.querySelector('[data-k="prv-sheets"]')||{}).innerText.replace(/\\s+/g,' ')`);
  expect('Pratinjau menampilkan Lembar 1 Depan (1,7,13,19) & Belakang (8,2,20,14)', /1 7 13 19.*8 2 20 14/.test(prvSheets), prvSheets);
  await shot('sh3-preview');
  await run(`[...document.querySelectorAll('[data-dlg="shuffle-preview"] button')].find(b=>b.textContent.trim()==='OK').click()`);
  await sleep(200);

  // 4. Klik OK di dialog utama -> buat dokumen baru hasil acak 24 halaman
  await run(`[...document.querySelectorAll('[data-dlg="shuffle"] button')].find(b=>b.textContent.trim()==='OK').click()`);
  await sleep(800);
  const docRes = await run(`return JSON.stringify({count:Docs.list.length, name:Docs.cur.name, pages:Docs.cur.n})`);
  expect('OK membuat dokumen baru Acak_buku-24hal.pdf (24 halaman)', docRes === '{"count":2,"name":"Acak_buku-24hal.pdf","pages":24}', docRes);
  expect('tidak ada error di konsol', logs.length === 0, logs.join(' | '));

  console.log(bad ? `GAGAL ${bad}` : 'SEMUA OK (shuffle-ui)');
  app.exit(bad ? 1 : 0);
});
