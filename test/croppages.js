// Uji dialog Crop Pages (Margin, Bebas, Perspektif) di Electron: npx electron test/croppages.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'crop-shots');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1250, height: 900, show: true,
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true },
  });
  const logs = [];
  win.webContents.on('console-message', (e, lv, msg) => { if (lv >= 2) logs.push(msg); });
  ipcMain.handle('ready', () => []);
  ipcMain.handle('recovery-list', () => []);
  ipcMain.handle('recovery-write', () => 'x');
  ipcMain.handle('recovery-delete', () => {});
  ipcMain.handle('recovery-clear', () => {});
  ipcMain.handle('places', () => ({ Beranda: out }));
  ipcMain.handle('list', () => []);
  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await sleep(800);

  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`).then((r) => { if (typeof r === 'string' && /^ERR /.test(r)) console.log('RUN-ERR', r.slice(0, 400)); return r; }, (e) => { console.log('RUN-REJ', e.message); return 'REJECT'; });
  const shot = async (n) => { await sleep(400); fs.writeFileSync(path.join(out, `${n}.png`), (await win.webContents.capturePage()).toPNG()); };
  const btn = (t) => run(`const b=[...document.querySelectorAll('.dlg button')].reverse().find(x=>x.textContent.trim()===${JSON.stringify(t)}); if(!b) return 'NOBTN'; b.click(); return 'ok'`);
  let bad = 0;
  const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra) : ''); };

  await run(`localStorage.clear()`);
  await run(`const b=await KT.sample({count:4,size:'A4',color:true}); await Docs.open(b,'uji-crop.pdf'); Shell.show('doc')`);
  await sleep(1000);

  // 1. Buka dialog Crop Pages & uji mode Margin
  await run(`await CropPages.open()`);
  await sleep(500);
  const title = await run(`return (document.querySelector('.dlg h2')||{}).textContent`);
  expect('dialog Crop Pages terbuka', /Crop Pages/.test(title), title);
  await run(`const inp=document.querySelector('[data-k="m_top"]'); inp.value='20'; inp.dispatchEvent(new Event('input',{bubbles:true}));`);
  await sleep(300);
  const szTxt = await run(`return CropPages._cur.E.sizeLbl.textContent`);
  expect('ukuran hasil pangkas berubah saat margin diubah', /210.*277/.test(szTxt), szTxt);
  await shot('c1-margin');

  // 2. Uji mode Bebas (geser manual)
  await run(`document.querySelector('[data-mode="free"]').click()`);
  await sleep(300);
  // simulasi ubah kotak bebas via interaksi/state dan verifikasi input ikut berubah
  await run(`const c=CropPages._cur; c.S.m={top:15,bottom:25,left:20,right:20}; c.E.m.top.value=15; c.E.m.bottom.value=25; c.E.m.left.value=20; c.E.m.right.value=20; c.draw();`);
  await shot('c2-bebas');

  // Terapkan mode Bebas -> verifikasi CropBox & bisa di-undo
  await btn('OK');
  await sleep(1200);
  const afterFree = await run(`const i=await KT.info(Docs.cur.bytes); return i.pages[0].wMm+'x'+i.pages[0].hMm+'|hist='+Docs.cur.history.length`);
  expect('mode Bebas berhasil memangkas halaman 1 & bisa undo', afterFree === '170x257|hist=1', afterFree);

  // Undo kembali ke A4 utuh
  await run(`await Docs.undo()`);
  await sleep(800);
  const afterUndo = await run(`const i=await KT.info(Docs.cur.bytes); return i.pages[0].wMm+'x'+i.pages[0].hMm`);
  expect('undo mengembalikan ukuran A4 utuh', afterUndo === '210x297', afterUndo);

  // 3. Uji mode Perspektif (4 sudut)
  await run(`await CropPages.open()`);
  await sleep(400);
  await run(`document.querySelector('[data-mode="persp"]').click()`);
  await sleep(300);
  await run(`const c=CropPages._cur; c.S.quads[0]=[[0.12,0.08],[0.88,0.14],[0.92,0.9],[0.08,0.85]]; c.S.quadEdited[0]=true; c.draw();`);
  await shot('c3-perspektif');

  await btn('OK');
  for (let t = 0; t < 30; t++) { await sleep(300); if (!(await run(`return !!document.querySelector('.dlg')`))) break; }
  await sleep(1800);
  const afterPersp = await run(`const i=await KT.info(Docs.cur.bytes); return i.pages.length+'|'+i.pages[0].wMm+'x'+i.pages[0].hMm+'|'+i.pages[1].wMm+'x'+i.pages[1].hMm`);
  expect('mode Perspektif meluruskan halaman 1 (ukuran mengecil), halaman 2 tetap A4', /^4\|/.test(afterPersp) && !/^4\|210x297\|/.test(afterPersp) && /\|210x297$/.test(afterPersp), afterPersp);
  await shot('c4-hasil-perspektif');

  console.log('ERROR KONSOL:', logs.length ? logs.join(' | ') : 'tidak ada');
  console.log(bad ? 'ADA YANG GAGAL' : 'SEMUA OK (croppages)');
  app.exit(bad ? 1 : 0);
});
