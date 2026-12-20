// Uji tutup dokumen terakhir otomatis kembali ke Beranda: npx electron test/close-home.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'close-home-shots');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1200, height: 800, show: true,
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

  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await sleep(900);
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`).then((r) => { if (typeof r === 'string' && /^ERR /.test(r)) console.log('RUN-ERR', r.slice(0, 300)); return r; });
  const shot = async (n) => { await sleep(350); fs.writeFileSync(path.join(out, `${n}.png`), (await win.webContents.capturePage()).toPNG()); };
  let bad = 0;
  const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra) : ''); };

  await run(`localStorage.clear()`);
  // Buka 2 dokumen (dirty=false agar langsung tutup tanpa dialog konfirmasi)
  await run(`
    const b1=await KT.sample({count:1,size:'A4',color:true});
    const b2=await KT.sample({count:2,size:'A5',color:false});
    const d1=await Docs.open(b1,'dokumen-1.pdf','/tmp/dokumen-1.pdf'); d1.dirty=false;
    const d2=await Docs.open(b2,'dokumen-2.pdf','/tmp/dokumen-2.pdf'); d2.dirty=false;
    Shell.show('doc');
  `);
  await sleep(800);

  // 1. Tutup dokumen-2 lewat tombol ✕ di tab -> masih di dokumen-1
  await run(`const btns=[...document.querySelectorAll('#tabs .tab i')]; btns[btns.length-1].click()`);
  await sleep(500);
  const mid = await run(`return JSON.stringify({view:Shell.view, cur:Docs.cur && Docs.cur.name, list:Docs.list.length})`);
  expect('tutup doc ke-2 tetap di tampilan dokumen (dokumen-1)', mid === '{"view":"doc","cur":"dokumen-1.pdf","list":1}', mid);

  // 2. Tutup dokumen terakhir (dokumen-1) lewat tombol ✕ di tab -> otomatis kembali ke Beranda
  await run(`const btns=[...document.querySelectorAll('#tabs .tab i')]; btns[btns.length-1].click()`);
  await sleep(500);
  const after = await run(`return JSON.stringify({
    view: Shell.view,
    homeVisible: !document.querySelector('#v-home').hidden,
    docHidden: document.querySelector('#v-doc').hidden,
    activeTab: document.querySelector('#tabs .tab.on span') && document.querySelector('#tabs .tab.on span').textContent,
    pages: document.querySelector('#pages').children.length,
    thumbs: document.querySelector('#thumbs').children.length,
    vDocNull: V.doc === null,
    stInfo: document.querySelector('#st-info').textContent
  })`);
  expect('tutup dokumen terakhir otomatis pindah ke Beranda & bersihkan viewer',
    after === '{"view":"home","homeVisible":true,"docHidden":true,"activeTab":"Beranda","pages":0,"thumbs":0,"vDocNull":true,"stInfo":""}',
    after);
  await shot('close-home');

  // 3. Buka 1 dokumen lagi lalu tutup lewat Docs.close(Docs.cur) (jalur Ctrl+W / menu Berkas)
  await run(`
    const b=await KT.sample({count:1,size:'A4',color:true});
    const d=await Docs.open(b,'dokumen-3.pdf','/tmp/dokumen-3.pdf'); d.dirty=false;
    Shell.show('doc');
  `);
  await sleep(500);
  await run(`await Docs.close(Docs.cur)`);
  await sleep(400);
  const after2 = await run(`return JSON.stringify({view:Shell.view, homeVisible:!document.querySelector('#v-home').hidden, vDocNull:V.doc===null})`);
  expect('tutup dokumen terakhir via Docs.close juga kembali ke Beranda', after2 === '{"view":"home","homeVisible":true,"vDocNull":true}', after2);

  expect('tidak ada error di konsol', logs.length === 0, logs.join(' | '));
  console.log(bad ? `GAGAL ${bad}` : 'SEMUA LULUS');
  app.exit(bad ? 1 : 0);
});
