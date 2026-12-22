// Uji tombol X dengan main.js ASLI: KT_SCENARIO=discard|save|cancelsave|hang|nodocs|clean|saved xvfb-run electron test/closeguard.js --no-sandbox
const { app, BrowserWindow, ipcMain } = require('electron'); const fs = require('fs');
const sc = process.env.KT_SCENARIO || 'discard'; app.setPath('userData', '/tmp/jago-ud-cg-' + process.pid);
require('../main.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let closed = false, bad = 0, saveCalls = 0;
const expect = (n, ok, x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', `[${sc}]`, n, x ? '=> ' + x : ''); };
app.whenReady().then(async () => {
  await sleep(3000); app.removeAllListeners('window-all-closed'); /* agar proses tes tidak ikut berhenti saat jendela tertutup */
  const win = BrowserWindow.getAllWindows().find((w) => /index\.html/.test(w.webContents.getURL())) || BrowserWindow.getAllWindows()[0];
  win.on('closed', () => { closed = true; });
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`).catch((e) => 'REJECT ' + e.message);
  const dlgText = () => run(`const d=[...document.querySelectorAll('.dlg')].pop(); return d? d.innerText : ''`);
  const btn = (t) => run(`const b=[...document.querySelectorAll('.dlg button')].reverse().find(x=>x.textContent.trim().startsWith(${JSON.stringify(t)})); if(!b) return 'NOBTN'; b.click(); return 'ok'`);
  ipcMain.removeHandler('save-dialog'); ipcMain.handle('save-dialog', () => { saveCalls++; return sc === 'cancelsave' ? null : '/tmp/jt-b-saved.pdf'; });
  fs.rmSync('/tmp/jt-b-saved.pdf', { force: true });
  if (sc === 'clean') {
    await run(`const mk=async()=>await KT.sample({count:2,size:'A5'});
      const a=await mk(); await kt.write('/tmp/jt-clean.pdf', a);
      await Docs.open(a,'Bersih.pdf','/tmp/jt-clean.pdf');
      return Docs.list.length`);
  } else if (sc === 'saved') {
    await run(`const mk=async()=>await KT.sample({count:2,size:'A5'});
      const a=await mk(); await kt.write('/tmp/jt-saved.pdf', a);
      const d=await Docs.open(a,'Tersimpan.pdf','/tmp/jt-saved.pdf');
      await Docs.apply('ubah', b=>KT.reverse(b));
      // Simpan langsung seperti alur Docs.save() setelah konfirmasi Timpa
      await Docs.flush(d); await kt.write(d.path, d.bytes); d.dirty=false;
      return JSON.stringify({n:Docs.list.length, dirty:d.dirty})`);
  } else if (sc !== 'nodocs') {
    await run(`const mk=async()=>await KT.sample({count:2,size:'A5'});
      const a=await mk(); await kt.write('/tmp/jt-a.pdf', a); const da=await Docs.open(a,'Dokumen-A.pdf','/tmp/jt-a.pdf'); await Docs.apply('ubah', b=>KT.reverse(b)); window.__origA = a.length;
      await Docs.open(await mk(),'Baru.pdf'); const c=await mk(); await kt.write('/tmp/jt-c.pdf', c); const dc=await Docs.open(c,'Utuh.pdf','/tmp/jt-c.pdf'); dc.dirty=false; return Docs.list.length`);
  }
  const before = sc === 'save' ? fs.readFileSync('/tmp/jt-a.pdf') : null;
  if (sc === 'hang') { run(`setTimeout(()=>{while(true){}},50); return 1`); await sleep(400); }
  win.close(); await sleep(sc === 'hang' ? 7000 : 1200);
  if (sc === 'hang') { expect('renderer macet -> jendela tetap bisa ditutup paksa', closed); return app.exit(bad ? 1 : 0); }
  if (sc === 'nodocs') { expect('tanpa dokumen: langsung tertutup', closed); return app.exit(bad ? 1 : 0); }
  if (sc === 'clean') { expect('PDF terbuka tanpa perubahan: langsung tertutup tanpa dialog', closed); return app.exit(bad ? 1 : 0); }
  if (sc === 'saved') { expect('PDF sempat diubah lalu sudah di-save: langsung tertutup tanpa dialog', closed); return app.exit(bad ? 1 : 0); }
  expect('X dengan dokumen terbuka tidak langsung menutup', !closed);
  const t = await dlgText();
  expect('dialog menyebut semua dokumen terbuka', /Dokumen-A\.pdf/.test(t) && /Baru\.pdf/.test(t) && /Utuh\.pdf/.test(t), t.slice(0, 40).replace(/\n/g, ' '));
  expect('dialog membedakan ada/tidak ada perubahan', /Ada perubahan/.test(t) && /Tidak ada perubahan/.test(t));
  if (sc === 'discard') { fs.mkdirSync('/tmp/shots', { recursive: true }); fs.writeFileSync('/tmp/shots/c1-dialog-keluar.png', (await win.webContents.capturePage()).toPNG()); }
  if (sc === 'discard') {
    await btn('Batal'); await sleep(300); expect('Batal: aplikasi tetap terbuka & dialog hilang', !closed && (await dlgText()) === '');
    win.close(); await sleep(900); await btn('Keluar tanpa menyimpan'); await sleep(2000); expect('Keluar tanpa menyimpan: tertutup', closed);
  } else if (sc === 'save') {
    await btn('Simpan'); await sleep(3500);
    expect('Simpan & keluar: tertutup', closed); expect('Dokumen baru memicu Simpan sebagai satu kali', saveCalls === 1, 'saveCalls=' + saveCalls);
    expect('dokumen berlokasi tertimpa tanpa konfirmasi tambahan', fs.existsSync('/tmp/jt-a.pdf') && !fs.readFileSync('/tmp/jt-a.pdf').equals(before));
    expect('dokumen baru tersimpan di lokasi pilihan', fs.existsSync('/tmp/jt-b-saved.pdf') && fs.statSync('/tmp/jt-b-saved.pdf').size > 500);
  } else if (sc === 'cancelsave') {
    await btn('Simpan'); await sleep(2500); expect('Simpan sebagai dibatalkan -> keluar dibatalkan, aplikasi tetap terbuka', !closed && saveCalls === 1);
  }
  console.log(bad ? 'ADA YANG GAGAL' : 'SEMUA OK (' + sc + ')'); app.exit(bad ? 1 : 0);
});
setTimeout(() => { console.log('FAIL [' + sc + '] waktu habis'); app.exit(2); }, 40000);
