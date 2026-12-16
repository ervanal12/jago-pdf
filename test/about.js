// Tangkapan layar header berlogo baru + dialog Tentang + wizard: xvfb-run electron test/about.js --no-sandbox
const { app, BrowserWindow, ipcMain } = require('electron'); const path = require('path'); const fs = require('fs'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1250, height: 900, show: true, webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true } });
  const logs = []; win.webContents.on('console-message', (e, lv, msg) => { if (lv >= 2) logs.push(msg); });
  ipcMain.handle('ready', () => []); ipcMain.handle('recovery-list', () => []); ipcMain.handle('recovery-write', () => 'x'); ipcMain.handle('recovery-delete', () => {}); ipcMain.handle('recovery-clear', () => {}); ipcMain.handle('places', () => ({ Beranda: '/tmp' })); ipcMain.handle('list', () => []); ipcMain.handle('app-version', () => '1.0.0');
  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html')); await sleep(900);
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`);
  const shot = async (n) => { await sleep(700); fs.writeFileSync(`/tmp/shots/${n}.png`, (await win.webContents.capturePage()).toPNG()); };
  fs.mkdirSync('/tmp/shots', { recursive: true });
  console.log('logo header termuat:', await run(`const i=document.querySelector('.brand img'); return i.complete && i.naturalWidth>0`));
  await shot('a1-header-logo');
  await run(`Shell.about()`); await sleep(500); console.log('logo about termuat:', await run(`const i=document.querySelector('.dlg img'); return i.complete && i.naturalWidth>0`)); await shot('a2-tentang');
  console.log('ERROR KONSOL:', logs.length ? logs.join(' | ') : 'tidak ada'); app.exit(0);
});
