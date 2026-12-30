// Uji dialog Ubin Halaman (Tile pages) ala Adobe Acrobat: npx electron test/tile-ui.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'tile-shots');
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
  await run(`let b=await KT.sample({count:2,size:'A4',color:false}); b=await KT.pageTool(b,{action:'rotate',pages:'1-2',deg:90}); await Docs.open(b,'spread-2hal.pdf'); Shell.show('doc')`);
  await sleep(900);

  // 1. Buka dialog Ubin halaman lewat Tools.run('tile')
  await run(`Tools.run('tile')`);
  await sleep(250);
  const init = await run(`return JSON.stringify({
    title: (document.querySelector('[data-dlg="tile"] h2')||{}).textContent,
    cols: document.querySelector('[data-k="tl-cols"]').value,
    rows: document.querySelector('[data-k="tl-rows"]').value,
    ov: document.querySelector('[data-k="tl-ov"]').value,
    bleedDis: document.querySelector('[data-k="tl-bleed"]').disabled
  })`);
  expect('dialog Ubin halaman tampil dengan default 2x1, overlap 0, opsi bleed nonaktif',
    init === '{"title":"Ubin halaman (Tile pages)","cols":"2","rows":"1","ov":"0","bleedDis":true}', init);
  await shot('tl1-main');

  // 2. Ubah overlap ke 6 mm -> opsi bleed aktif -> centang Buat dokumen baru & bleed -> OK
  await run(`
    const ov=document.querySelector('[data-k="tl-ov"]'); ov.value='6'; ov.dispatchEvent(new Event('input',{bubbles:true}));
    const bl=document.querySelector('[data-k="tl-bleed"]'); bl.checked=true; bl.dispatchEvent(new Event('change',{bubbles:true}));
    const nd=document.querySelector('[data-k="tl-newdoc"]'); nd.checked=true; nd.dispatchEvent(new Event('change',{bubbles:true}));
  `);
  await sleep(150);
  const bleedEnabled = await run(`return !document.querySelector('[data-k="tl-bleed"]').disabled`);
  expect('overlap > 0 mengaktifkan centang Jadikan tumpang tindih sebagai bleed', bleedEnabled === true);

  await run(`[...document.querySelectorAll('[data-dlg="tile"] button')].find(b=>b.textContent.trim()==='OK').click()`);
  for (let t = 0; t < 30; t++) { await sleep(200); if ((await run(`return Docs.list.length`)) >= 2) break; }
  const res = await run(`return JSON.stringify({count:Docs.list.length, name:Docs.cur.name, n:Docs.cur.n})`);
  expect('OK memecah 2 halaman spread 2x1 menjadi Ubin_spread-2hal.pdf (4 halaman)',
    res === '{"count":2,"name":"Ubin_spread-2hal.pdf","n":4}', res);
  expect('tidak ada error di konsol', logs.length === 0, logs.join(' | '));

  console.log(bad ? `GAGAL ${bad}` : 'SEMUA OK (tile-ui)');
  app.exit(bad ? 1 : 0);
});
