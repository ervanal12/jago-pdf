// Uji dialog Tools Sertifikat Massal (+ Tambah Teks, Input Langsung dinamis, override 1 peserta, ekspor PDF & ZIP): npx electron test/cert-ui.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'out', 'cert-shots');
fs.mkdirSync(out, { recursive: true });
const zipOut = path.join(out, 'hasil-esertifikat.zip');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1280, height: 880, show: true,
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
  ipcMain.handle('fonts', () => ['Arial', 'Georgia', 'Times New Roman']);
  ipcMain.handle('save-dialog', () => zipOut);
  ipcMain.handle('write', (_e, p, d) => { fs.writeFileSync(p, Buffer.from(d)); return p; });

  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await sleep(900);
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`).then((r) => { if (typeof r === 'string' && /^ERR /.test(r)) console.log('RUN-ERR', r.slice(0, 300)); return r; });
  const shot = async (n) => { await sleep(450); fs.writeFileSync(path.join(out, `${n}.png`), (await win.webContents.capturePage()).toPNG()); };
  let bad = 0;
  const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra) : ''); };

  await run(`localStorage.clear()`);
  await run(`let b=await KT.sample({count:1,size:'A4',color:true}); b=await KT.pageTool(b,{action:'rotate',pages:'1',deg:90}); await Docs.open(b,'template-sertifikat.pdf'); Shell.show('doc')`);
  await sleep(1000);

  await run(`await Cert.open()`);
  await sleep(500);

  // 1. Awal buka: 0 peserta, 1 kotak teks umum (bukan checkbox Nama/Juara/Nomor)
  const initState = await run(`return JSON.stringify({rows:Cert._cur.S.rows.length, cols:Cert._cur.S.fields.map(f=>f.col)})`);
  expect('awal buka tanpa data contoh, hanya 1 kotak Teks 1', initState === '{"rows":0,"cols":["Teks 1"]}', initState);

  // 2. Ganti nama Teks 1 -> Nama, lalu klik "+ Tambah Teks" & ganti -> No Absen
  await run(`
    const f0=document.querySelector('[data-field-name="0"]'); f0.value='Nama'; f0.dispatchEvent(new Event('change',{bubbles:true}));
    document.querySelector('[data-k="add_text"]').click();
    const f1=document.querySelector('[data-field-name="1"]'); f1.value='No Absen'; f1.dispatchEvent(new Event('change',{bubbles:true}));
  `);
  await sleep(250);
  const colsNow = await run(`return JSON.stringify(Cert._cur.S.fields.map(f=>f.col))`);
  expect('+ Tambah Teks dan ubah label menjadi Nama & No Absen', colsNow === '["Nama","No Absen"]', colsNow);

  // 3. Buka "Input Langsung…" -> kolom otomatis hanya 2 (Nama & No Absen), isi 2 peserta
  await run(`document.querySelector('[data-k="direct_input"]').click()`);
  await sleep(300);
  const colHeaders = await run(`return JSON.stringify([...[...document.querySelectorAll('.dlg')].pop().querySelectorAll('thead th')].map(t=>t.textContent).filter(Boolean))`);
  expect('dialog Input Langsung otomatis menampilkan 2 kolom sesuai kotak teks', colHeaders === '["#","Nama","No Absen"]', colHeaders);
  await run(`
    const dlg=[...document.querySelectorAll('.dlg')].pop();
    const set=(r,c,v)=>{ const i=dlg.querySelector('input[data-row="'+r+'"][data-col="'+c+'"]'); i.value=v; i.dispatchEvent(new Event('input',{bubbles:true})); };
    set(0,'Nama','Ahmad Fauzi'); set(0,'No Absen','01');
    dlg.querySelector('[data-k="add_row"]').click();
    set(1,'Nama','Siti Rahmawati Putri'); set(1,'No Absen','02');
  `);
  await sleep(250);
  await shot('cert1-input-langsung');
  await run(`[...[...document.querySelectorAll('.dlg')].pop().querySelectorAll('.foot button')].find(b=>b.textContent.trim()==='Simpan Data').click()`);
  await sleep(300);

  // 4. Override khusus peserta #2 -> ukuran font 15 pt, peserta #1 tetap 24 pt
  await run(`Cert._cur.gotoRow(1); document.querySelector('[data-k="scope_one"]').click(); const i=document.querySelector('[data-k="fsize"]'); i.value='15'; i.dispatchEvent(new Event('input',{bubbles:true}));`);
  await sleep(250);
  await shot('cert2-dialog-baru');

  // 5. Ekspor gabung 1 PDF -> 2 halaman
  await run(`[...document.querySelectorAll('.dlg .foot button')].find(b=>b.textContent.trim()==='Buat Sertifikat').click()`);
  for (let t = 0; t < 30; t++) { await sleep(250); if (!(await run(`return !!document.querySelector('.dlg')`))) break; }
  await sleep(700);
  const docPages = await run(`return Docs.cur.n + '|' + Docs.cur.name`);
  expect('ekspor 1 PDF menghasilkan 2 halaman', /^2\|.*_sertifikat\.pdf$/.test(docPages), docPages);

  // 6. Ekspor pecah .zip
  fs.rmSync(zipOut, { force: true });
  await run(`Docs.activate(Docs.list[0]); Shell.show('doc'); await Cert.open()`);
  await sleep(350);
  await run(`Cert._cur.S.rows=[{ 'Teks 1': 'Ahmad Fauzi' }, { 'Teks 1': 'Siti Rahmawati' }]; document.querySelector('[data-k="exp_zip"]').click();`);
  await run(`[...document.querySelectorAll('.dlg .foot button')].find(b=>b.textContent.trim()==='Buat Sertifikat').click()`);
  for (let t = 0; t < 30; t++) { await sleep(250); if (fs.existsSync(zipOut)) break; }
  const zipOk = fs.existsSync(zipOut) && fs.statSync(zipOut).size > 1500;
  expect('ekspor pecah per peserta menghasilkan .zip valid', zipOk, zipOk ? fs.statSync(zipOut).size + ' byte' : 'tidak ada');

  console.log('ERROR KONSOL:', logs.length ? logs.join(' | ') : 'tidak ada');
  console.log(bad ? 'ADA YANG GAGAL' : 'SEMUA OK (cert-ui)');
  app.exit(bad ? 1 : 0);
}).catch((e) => { console.error(e); app.exit(1); });
