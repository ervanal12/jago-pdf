// Uji autosave & pemulihan dengan main.js ASLI: xvfb-run electron test/autosave.js --no-sandbox
const { app, BrowserWindow } = require('electron'); app.setPath('userData', '/tmp/jago-ud-as-' + process.pid); require('../main.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
const expect = (n, ok, x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, x ? '=> ' + x : ''); };
app.whenReady().then(async () => {
  await sleep(2500); const win = BrowserWindow.getAllWindows()[0];
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`).catch((e) => 'REJECT ' + e.message);
  const btn = (t) => run(`const b=[...document.querySelectorAll('.dlg button')].reverse().find(x=>x.textContent.trim().startsWith(${JSON.stringify(t)})); if(!b) return 'NOBTN'; b.click(); return 'ok'`);
  await run(`await kt.recoveryClear(); const b=await KT.sample({count:3,size:'A5'}); await Docs.open(b,'Kerja.pdf'); await Docs.apply('ubah', x=>KT.reverse(x)); return 1`);
  await run(`await Autosave.tick()`); let list = await run(`return await kt.recoveryList()`);
  expect('dokumen belum tersimpan dicadangkan otomatis', Array.isArray(list) && list.length === 1 && list[0].name === 'Kerja.pdf' && list[0].size > 500, JSON.stringify(list).slice(0, 90));
  await run(`const d=Docs.cur; d.ovl[0]=[{t:'rect',x:10,y:10,w:50,h:30,fill:'#ff0000',stroke:'#000000',width:1}]; await Autosave.tick(); return 1`);
  const sizes = await run(`const l=await kt.recoveryList(); const r=await kt.recoveryRead(l[0].id); return [r.length, Docs.cur.bytes.length]`);
  expect('coretan editor yang belum diterapkan ikut dicadangkan', Array.isArray(sizes) && sizes[0] > sizes[1], JSON.stringify(sizes));
  await run(`Docs.cur.ovl={}; Docs.cur.dirty=false; await Autosave.tick(); return 1`); /* simulasi Simpan: coretan sudah diterapkan, dokumen bersih */ list = await run(`return await kt.recoveryList()`);
  expect('setelah disimpan, cadangan dihapus', list.length === 0);
  expect('cadangan sesi berjalan tidak ditawarkan sebagai pemulihan', await run(`await Docs.apply('x', b=>KT.reverse(b)); await Autosave.tick(); await Autosave.checkRecovery(); return document.querySelectorAll('.dlg').length`) === 0);
  // sesi lama (simulasi crash)
  await run(`const b=await KT.sample({count:4,size:'A4'}); await kt.recoveryWrite({id:'lama-1',session:'SESI-LAMA',name:'Lama.pdf',path:'/x/Lama.pdf',savedAt:Date.now()-120000}, b); return 1`);
  await run(`Autosave.checkRecovery(); return 1`); await sleep(500);
  const t = await run(`const d=[...document.querySelectorAll('.dlg')].pop(); return d?d.innerText:''`);
  expect('dialog pemulihan muncul saat start & memuat nama dokumen', /Lama\.pdf/.test(t) && /pulihkan/i.test(t), t.slice(0, 60).replace(/\n/g, ' '));
  require('fs').mkdirSync('/tmp/shots', { recursive: true }); require('fs').writeFileSync('/tmp/shots/c2-dialog-pulihkan.png', (await win.webContents.capturePage()).toPNG());
  await btn('Pulihkan'); await sleep(1500);
  const r2 = await run(`return [Docs.list.some(d=>d.name==='Lama (dipulihkan).pdf'), Docs.list.find(d=>d.name==='Lama (dipulihkan).pdf').n, Docs.list.find(d=>d.name==='Lama (dipulihkan).pdf').path, !(await kt.recoveryList()).some(x=>x.id==='lama-1')]`);
  expect('dokumen dipulihkan (4 halaman, tanpa lokasi -> Simpan sebagai), cadangan dibersihkan', r2[0] === true && r2[1] === 4 && r2[2] === null && r2[3] === true, JSON.stringify(r2));
  await run(`const b=await KT.sample({count:2,size:'A4'}); await kt.recoveryWrite({id:'lama-2',session:'SESI-LAMA',name:'Buang.pdf',path:null,savedAt:Date.now()}, b); Autosave.checkRecovery(); return 1`); await sleep(500);
  await btn('Buang'); await sleep(800);
  expect('Buang semua: tidak membuka dokumen dan cadangan terhapus', await run(`return !Docs.list.some(d=>/Buang/.test(d.name)) && !(await kt.recoveryList()).some(x=>x.id==='lama-2')`));
  console.log(bad ? 'ADA YANG GAGAL' : 'SEMUA OK (autosave)'); app.exit(bad ? 1 : 0);
});
setTimeout(() => { console.log('FAIL waktu habis'); app.exit(2); }, 60000);
