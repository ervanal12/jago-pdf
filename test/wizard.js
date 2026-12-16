// Uji wizard 3 langkah di Electron: xvfb-run electron test/wizard.js --no-sandbox
const { app, BrowserWindow, ipcMain } = require('electron'); const path = require('path'); const fs = require('fs');
const out = '/tmp/shots'; fs.mkdirSync(out, { recursive: true }); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1250, height: 900, show: true, webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true } });
  const logs = []; win.webContents.on('console-message', (e, lv, msg) => { if (lv >= 2) logs.push(msg); });
  ipcMain.handle('ready', () => []); ipcMain.handle('recovery-list', () => []); ipcMain.handle('recovery-write', () => 'x'); ipcMain.handle('recovery-delete', () => {}); ipcMain.handle('recovery-clear', () => {}); ipcMain.handle('places', () => ({ Beranda: '/tmp' })); ipcMain.handle('list', () => []);
  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html')); await sleep(800);
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`).then((r) => { if (typeof r === 'string' && /^ERR /.test(r)) console.log('RUN-ERR', r.slice(0, 300)); return r; }, (e) => { console.log('RUN-REJECT', e.message.slice(0, 200), '::', c.slice(0, 120)); return 'REJECT'; });
  const shot = async (n) => { await sleep(500); fs.writeFileSync(`${out}/${n}.png`, (await win.webContents.capturePage()).toPNG()); };
  const title = () => run(`return (document.querySelector('.dlg h2')||{}).textContent`);
  const btn = (t) => run(`const b=[...document.querySelectorAll('.dlg button')].reverse().find(x=>x.textContent.trim()==='${t}'); if(!b) return 'NOBTN'; b.click(); return 'ok'`);
  const text = () => run(`return [...document.querySelectorAll('.dlg')].pop().innerText`);
  const field = (label, val) => run(`const r=[...document.querySelectorAll('.dlg .fld')].find(x=>x.firstChild&&x.firstChild.textContent.startsWith('${label}')); const s=r.querySelector('select,input'); const v=${JSON.stringify(val)}; if(s.type==='checkbox'){s.checked=!!v;} else s.value=v; s.dispatchEvent(new Event('input',{bubbles:true})); s.dispatchEvent(new Event('change',{bubbles:true})); return 'ok'`);
  let bad = 0; const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra).replace(/\n/g, ' | ').slice(0, 150) : ''); };
  await run(`localStorage.clear()`);
  await run(`const b=await KT.sample({count:8,size:'A5'}); await Docs.open(b,'contoh-a5.pdf'); Shell.show('doc')`); await sleep(1200);

  // ---- Step & repeat, dokumen baru ----
  await run(`Tools.run('step')`); await sleep(500);
  let t = await title(); expect('langkah 1 muncul', /Langkah 1 dari 3/.test(t), t); expect('teks langkah 1 berbahasa Indonesia', /halaman.*lembar/i.test(await text()));
  expect('"Buat dokumen baru" tercentang bawaan', await run(`return [...document.querySelectorAll('.dlg input[type=checkbox]')][0].checked`)); await shot('w1-langkah1');
  await btn('Berikutnya'); await sleep(300); t = await title(); expect('langkah 2 muncul', /Langkah 2 dari 3/.test(t), t); await shot('w2-langkah2');
  await run(`[...document.querySelectorAll('.dlg input[type=radio]')].find(r=>r.dataset.k==='nomargin').click()`);
  expect('tanpa margin -> isian abu-abu (disabled)', await run(`return [...document.querySelectorAll('.dlg input[type=number]')].every(i=>i.disabled) && [...document.querySelectorAll('.dlg input[type=checkbox]')].every(i=>i.disabled)`));
  await run(`[...document.querySelectorAll('.dlg input[type=radio]')].find(r=>r.dataset.k==='margin').click()`);
  expect('margin -> isian aktif', await run(`return [...document.querySelectorAll('.dlg input[type=number]')].every(i=>!i.disabled)`));
  await field('Jarak antar halaman', '3'); expect('keterangan: jarak > 0 = 2 garis', /2 garis/.test(await text()));
  await field('Jarak antar halaman', '0'); expect('keterangan: jarak 0 = 1 garis', /1 garis/.test(await text()));
  await btn('Kustom…'); await sleep(300); expect('dialog kustom garis potong terbuka', /Jarak tanda dari tepi halaman/.test(await text()), (await title())); await shot('w3-kustom');
  await field('Jarak tanda', '-0.1'); await btn('OK'); await sleep(200); expect('jarak negatif tersimpan (tanda di dalam)', await run(`return Wizard.S.mark.dist`) === -0.1);
  await btn('Kustom…'); await sleep(300); await btn('Nilai bawaan'); await sleep(100); await btn('OK'); expect('nilai bawaan mengembalikan 2.5', await run(`return Wizard.S.mark.dist`) === 2.5);
  await btn('Berikutnya'); await sleep(500); t = await title(); expect('langkah 3 muncul', /Langkah 3 dari 3/.test(t), t);
  await field('Ukuran lembar', 'A3+'); await sleep(500); let tx = await text();
  expect('ringkasan: 2 kolom, 2 baris', /Tata letak:\s*2 kolom, 2 baris/.test(tx)); expect('ringkasan: halaman per lembar 4', /Halaman per lembar:\s*4/.test(tx)); await shot('w4-langkah3');
  await run(`Wizard.setAlign('topleft')`); expect('perataan tersimpan', await run(`return Wizard.S.align`) === 'topleft');
  await field('Ukuran lembar', 'A6'); await sleep(400); expect('terlalu kecil -> pesan Tidak muat & Selesai nonaktif', /Tidak muat/.test(await text()) && await run(`return [...document.querySelectorAll('.dlg button')].find(b=>b.textContent==='Selesai').disabled`));
  await field('Ukuran lembar', 'A3+'); await sleep(400);
  await btn('Selesai'); await sleep(2500);
  expect('dokumen baru terbuka (2 dokumen), asli tak berubah', await run(`return Docs.list.length===2 && Docs.list[0].history.length===0 && Docs.list[0].n===8`));
  expect('hasil: 8 lembar A3+ 329x483', await run(`const i=await KT.info(Docs.cur.bytes); return i.pages.length+'|'+i.pages[0].wMm+'x'+i.pages[0].hMm`) === '8|329x483'); await shot('w5-hasil');

  // ---- tanpa dokumen baru -> mengubah dokumen ini (bisa di-undo) ----
  await run(`Docs.activate(Docs.list[0]); Shell.show('doc')`); await sleep(800);
  await run(`Tools.run('nup')`); await sleep(400); expect('N-up memakai wizard yang sama', /N-up.*Langkah 1 dari 3/.test(await title()), await title());
  await run(`[...document.querySelectorAll('.dlg input[type=checkbox]')][0].click()`); await btn('Berikutnya'); await sleep(200); await btn('Berikutnya'); await sleep(400);
  await field('Ukuran lembar', 'A3+'); await sleep(400); expect('N-up 8 hal A5 -> 4 per lembar', /Halaman per lembar:\s*4/.test(await text()) && /Jumlah lembar hasil:\s*2/.test(await text()), (await text()).slice(0,0));
  await btn('Selesai'); await sleep(2500);
  expect('mengubah dokumen ini: 2 halaman & riwayat undo ada', await run(`return Docs.cur===Docs.list[0] && Docs.cur.n===2 && Docs.cur.history.length===1`));
  console.log('ERROR KONSOL:', logs.length ? logs.join(' | ') : 'tidak ada'); console.log(bad ? 'ADA YANG GAGAL' : 'SEMUA OK (wizard)'); app.exit(0);
});
