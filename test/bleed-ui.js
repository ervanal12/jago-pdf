// Uji dialog Tentukan / Hapus Informasi Bleed ala Adobe Acrobat: npx electron test/bleed-ui.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'bleed-shots');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1200, height: 840, show: true,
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
  const shot = async (n) => { await sleep(280); fs.writeFileSync(path.join(out, `${n}.png`), (await win.webContents.capturePage()).toPNG()); };
  let bad = 0;
  const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra) : ''); };

  await run(`localStorage.clear()`);
  await run(`const b=await KT.sample({count:24,size:'A5',color:false}); await Docs.open(b,'buku-24hal.pdf'); Shell.show('doc')`);
  await sleep(900);

  // 1. Buka dialog Tentukan bleed lewat Tools.run('bleed')
  await run(`Tools.run('bleed')`);
  await sleep(250);
  const init = await run(`return JSON.stringify({
    title: (document.querySelector('[data-dlg="bleed"] h2')||{}).textContent,
    modes: document.querySelectorAll('input[name="bl-mode"]').length,
    btns: [...document.querySelectorAll('[data-dlg="bleed"] .foot button')].map(b=>b.textContent.trim())
  })`);
  expect('dialog Tentukan bleed tampil dengan 5 mode & tombol Terapkan / Tutup',
    init === '{"title":"Tentukan / hapus informasi bleed","modes":5,"btns":["Terapkan","Tutup"]}', init);
  await shot('bl1-main');

  // 2. Pilih mode 3 (4 tepi terpisah) + centang Bleed di luar area terlihat -> tangkap layar -> Terapkan
  await run(`
    const r=document.querySelector('input[name="bl-mode"][value="separate"]'); r.checked=true; r.dispatchEvent(new Event('change',{bubbles:true}));
    const c=document.querySelector('[data-k="bl-outside"]'); c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true}));
  `);
  await sleep(250);
  const vis = await run(`return JSON.stringify({sep:document.querySelector('[data-k="bl-sep"]').style.display, fill:document.querySelector('[data-k="bl-fill-row"]').style.display})`);
  expect('mode 3 menampilkan input 4 tepi & centang outside menampilkan opsi isi bleed', vis === '{"sep":"grid","fill":"flex"}', vis);
  await shot('bl2-separate-outside');

  await run(`[...document.querySelectorAll('[data-dlg="bleed"] button')].find(b=>b.textContent.trim()==='Terapkan').click()`);
  for (let t = 0; t < 30; t++) { await sleep(200); if ((await run(`return Docs.cur.history.length`)) >= 1) break; }
  const hist = await run(`return JSON.stringify({hist:Docs.cur.history.length, n:Docs.cur.n})`);
  expect('Terapkan berhasil memproses bleed ke dokumen (bisa di-undo)', hist === '{"hist":1,"n":24}', hist);
  expect('tidak ada error di konsol', logs.length === 0, logs.join(' | '));

  console.log(bad ? `GAGAL ${bad}` : 'SEMUA OK (bleed-ui)');
  app.exit(bad ? 1 : 0);
});
