// Uji cetak di Electron (jalur "Simpan sebagai PDF" = layout yang sama dengan printer): xvfb-run electron test/print.js --no-sandbox
const { app, BrowserWindow, ipcMain } = require('electron'); const path = require('path'); const fs = require('fs');
const out = '/tmp/shots'; fs.mkdirSync(out, { recursive: true }); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// handler yang sama dengan main.js (di-require agar yang diuji adalah kode asli)
app.whenReady().then(async () => {
  process.argv.push('--no-sandbox');
  const win = new BrowserWindow({ width: 1300, height: 900, show: true, webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true } });
  global.__win = win;
  const logs = []; win.webContents.on('console-message', (e, lv, msg) => { if (lv >= 2) logs.push(msg); });
  ipcMain.handle('ready', () => []); ipcMain.handle('recovery-list', () => []); ipcMain.handle('recovery-write', () => 'x'); ipcMain.handle('recovery-delete', () => {}); ipcMain.handle('recovery-clear', () => {}); ipcMain.handle('places', () => ({ Beranda: '/tmp' })); ipcMain.handle('list', () => []);
  ipcMain.handle('save-dialog', () => '/tmp/hasil-cetak.pdf'); ipcMain.handle('write', (_e, p, d) => { fs.writeFileSync(p, Buffer.from(d)); return p; });
  // muat handler cetak dari main.js dengan win palsu
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8'), start = mainSrc.indexOf('// ---------- cetak:');
  const fsm = require('fs'), os = require('os'), crypto = require('crypto');
  new Function('ipcMain', 'BrowserWindow', 'fs', 'path', 'os', 'crypto', 'require', 'win', mainSrc.slice(start, mainSrc.indexOf('// ---------- tombol X')))(ipcMain, BrowserWindow, fsm, path, os, crypto, require, win);
  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html')); await sleep(800);
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`);
  const shot = async (n) => { await sleep(600); fs.writeFileSync(`${out}/${n}.png`, (await win.webContents.capturePage()).toPNG()); };
  const setSel = (label, val) => run(`const r=[...document.querySelectorAll('.dlg .fld')].find(x=>x.firstChild&&x.firstChild.textContent==='${label}'); const s=r.querySelector('select,input'); s.value='${val}'; s.dispatchEvent(new Event('change',{bubbles:true}))`);
  const doPrint = async () => { fs.rmSync('/tmp/hasil-cetak.pdf', { force: true }); await run(`[...document.querySelectorAll('.dlg .foot button')].find(b=>b.textContent==='Cetak').click()`); for (let i = 0; i < 60 && !fs.existsSync('/tmp/hasil-cetak.pdf'); i++) await sleep(500); await sleep(300); };
  let bad = 0; const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra || ''); };
  await run(`const b=await KT.sample({count:3,size:'A4',color:true}); await Docs.open(b,'contoh-a4.pdf'); Shell.show('doc')`); await sleep(1200);
  await run(`Print.open()`); await sleep(1500); await shot('p1-dialog');
  expect('printer PDF tersedia', await run(`return [...document.querySelectorAll('.dlg select option')].some(o=>o.value==='__pdf')`));
  await setSel('Printer', '__pdf'); await setSel('Halaman', 'all'); await setSel('Warna', 'native'); await setSel('Ukuran kertas', 'A3+'); await sleep(900); await shot('p2-a3plus-fit');
  await doPrint();
  const info = require('child_process').execSync('pdfinfo -f 1 -l 3 /tmp/hasil-cetak.pdf').toString();
  expect('3 halaman, kertas A3+ (329x483)', /Pages:\s+3/.test(info) && /Page\s+1 size:\s+932\.\d+ x 1368\.\d+/.test(info), info.split('\n').filter((l) => /Pages|size/.test(l)).join(' | '));
  await run(`Print.open()`); await sleep(1200); await setSel('Printer', '__pdf'); await setSel('Ukuran kertas', 'auto'); await setSel('Warna', 'gray'); await setSel('Halaman', 'cur'); await sleep(900); await shot('p3-gray');
  await doPrint();
  require('child_process').execSync('pdftoppm -r 40 -png -f 1 -l 1 /tmp/hasil-cetak.pdf /tmp/shots/pg');
  const py = require('child_process').execSync(`python3 -c "from PIL import Image; im=Image.open('/tmp/shots/pg-1.png').convert('RGB'); px=list(im.getdata()); print(sum(1 for r,g,b in px if max(r,g,b)-min(r,g,b)>6), len(px))"`).toString().trim();
  expect('hitam putih: tidak ada piksel berwarna', /^0 /.test(py), py);
  await run(`Print.open()`); await sleep(1200); await setSel('Printer', '__pdf'); await setSel('Ukuran kertas', 'auto'); await setSel('Warna', 'cmyk'); await setSel('Halaman', 'cur'); await sleep(900); await shot('p4-cmyk');
  await doPrint(); const info2 = require('child_process').execSync('pdfinfo /tmp/hasil-cetak.pdf').toString();
  expect('simulasi CMYK menghasilkan 1 halaman A4 (ikuti halaman)', /Pages:\s+1/.test(info2) && /Page size:\s+(595|594)/.test(info2), info2.split('\n').filter((l) => /Pages|Page size/.test(l)).join(' | '));
  console.log('ERROR KONSOL:', logs.length ? logs.join(' | ') : 'tidak ada'); console.log(bad ? 'ADA YANG GAGAL' : 'SEMUA OK (cetak)'); app.exit(0);
});
