// Uji wizard 3 langkah Pangkas dan Geser + Asisten Creep: npx electron test/trimshift-ui.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'trimshift-shots');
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
  await run(`const b=await KT.sample({count:16,size:'A5',color:false}); await Docs.open(b,'buku-16hal.pdf'); Shell.show('doc')`);
  await sleep(900);

  // 1. Langkah 1: Pilih halaman
  await run(`Tools.run('trim')`);
  await sleep(250);
  const t1 = await run(`return (document.querySelector('[data-dlg="trimshift"] h2')||{}).textContent`);
  expect('Langkah 1 tampil (Pangkas dan geser 1 - pilih halaman)', /1 - pilih halaman/.test(t1), t1);
  await shot('ts1-step1');

  // 2. Langkah 2: Pilih Pangkas tepi + isi Bawah 53 mm + cek perkiraan ukuran
  await run(`document.querySelector('[data-k="ts-next"]').click()`);
  await sleep(250);
  await run(`
    const r=document.querySelector('input[name="ts-trim"][value="trim"]'); r.checked=true; r.dispatchEvent(new Event('change',{bubbles:true}));
    const b=document.querySelector('[data-k="ts-bottom"]'); b.value='53'; b.dispatchEvent(new Event('input',{bubbles:true}));
  `);
  await sleep(200);
  const hint2 = await run(`return (document.querySelector('[data-k="ts-size-hint"]')||{}).textContent`);
  expect('Langkah 2 menampilkan 4 sisi sekaligus & perkiraan ukuran hasil (~157 mm)', /157/.test(hint2), hint2);
  await shot('ts2-step2');

  // 3. Langkah 3: Pilih Creep -> buka Asisten Creep -> OK -> Selesai
  await run(`document.querySelector('[data-k="ts-next"]').click()`);
  await sleep(250);
  await run(`const r=document.querySelector('input[name="ts-shift"][value="creep"]'); r.checked=true; r.dispatchEvent(new Event('change',{bubbles:true}));`);
  await sleep(150);
  await run(`document.querySelector('[data-k="ts-creep-btn"]').click()`);
  await sleep(250);
  const crTitle = await run(`return (document.querySelector('[data-dlg="creep-assistant"] h2')||{}).textContent`);
  expect('Asisten Creep terbuka dari Langkah 3', crTitle === 'Asisten Creep', crTitle);
  await shot('ts3-creep');
  await run(`[...document.querySelectorAll('[data-dlg="creep-assistant"] button')].find(b=>b.textContent.trim()==='OK').click()`);
  await sleep(150);
  await run(`document.querySelector('[data-k="ts-next"]').click()`);
  for (let t = 0; t < 30; t++) { await sleep(200); if ((await run(`return Docs.list.length`)) >= 2) break; }
  const res = await run(`return JSON.stringify({count:Docs.list.length, name:Docs.cur.name, n:Docs.cur.n})`);
  expect('Selesai membuat dokumen baru PangkasGeser_buku-16hal.pdf (16 halaman)',
    res === '{"count":2,"name":"PangkasGeser_buku-16hal.pdf","n":16}', res);
  expect('tidak ada error di konsol', logs.length === 0, logs.join(' | '));

  console.log(bad ? `GAGAL ${bad}` : 'SEMUA OK (trimshift-ui)');
  app.exit(bad ? 1 : 0);
});
