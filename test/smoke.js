// Electron smoke test: xvfb-run npx electron test/smoke.js --no-sandbox
const { app, BrowserWindow } = require('electron'); const path = require('path'); const fs = require('fs');
const out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1360, height: 840, show: true, webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true } });
  const logs = []; win.webContents.on('console-message', (e, lv, msg, line, src) => { if (lv >= 2) logs.push(`[${lv}] ${msg} (${path.basename(src)}:${line})`); });
  const { ipcMain } = require('electron'); ipcMain.handle('ready', () => []); ipcMain.handle('recovery-list', () => []); ipcMain.handle('recovery-write', () => 'x'); ipcMain.handle('recovery-delete', () => {}); ipcMain.handle('recovery-clear', () => {}); ipcMain.handle('places', () => ({ Beranda: __dirname })); ipcMain.handle('list', () => []);
  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html')); await sleep(800);
  const run = (code) => win.webContents.executeJavaScript(`(async()=>{try{${code}}catch(e){return 'ERR '+(e.stack||e)}})()`);
  const shot = async (n) => fs.writeFileSync(path.join(out, n + '.png'), (await win.webContents.capturePage()).toPNG());
  const step = async (name, code, wait = 600) => { const r = await run(code); await sleep(wait); console.log(name, '=>', typeof r === 'string' ? r : JSON.stringify(r)); };
  await shot('s0-home');
  await step('open sample', `const b=await KT.sample({count:8,size:'A5',color:true}); await Docs.open(b,'contoh.pdf'); Shell.show('doc'); return Docs.cur.n`, 1500);
  await shot('s1-doc');
  await step('textlayer spans', `return document.querySelectorAll('.textLayer span').length + ' spans; canvas ' + document.querySelector('.page canvas').width`);
  await step('booklet', `await Tools.exec('booklet',{sheet:'auto',binding:'left',sig:0,creep:0,scale:'fit',marks:true}); return Docs.cur.n`, 1500); await shot('s2-booklet');
  await step('undo', `await Docs.undo(); return Docs.cur.n`, 800);
  await step('editor text', `Editor.setTool('text'); const ov=document.querySelector('.page .ovl'); const r=ov.getBoundingClientRect(); ov.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+60,clientY:r.top+90,bubbles:true})); await new Promise(r=>setTimeout(r,200)); const t=document.querySelector('.ob.txt'); t.innerText='Halo editor'; t.dispatchEvent(new Event('input')); t.blur(); return Docs.cur.ovl[0].length`, 500);
  await step('edit orig text', `Editor.setTool('edit'); const sp=[...document.querySelectorAll('.page .textLayer span')].find(s=>s.textContent.includes('Halaman')); sp.click(); await new Promise(r=>setTimeout(r,200)); return Docs.cur.ovl[0].map(o=>o.t).join(',')`, 500);
  await shot('s3-edit');
  await step('flush burn', `await Docs.flush(); const i=await KT.info(Docs.cur.bytes); return i.pages.length + ' pages; dirty='+Docs.cur.dirty`, 1200);
  await step('stamp+peel', `await Tools.exec('stamp',{text:'No {n:3}',pos:'bottom-outer',font:'Helvetica',size:9,color:'#000000',opacity:1,margin:8,start:1,angle:0,pages:'semua',only:'all'}); const r=await KT.peel(Docs.cur.bytes,'text'); return 'peeled '+r.removed`, 800);
  await step('calc analyze', `Shell.show('calc'); await Calc.addDoc(); const T=Calc.totals(); return JSON.stringify(T.cnt)+' total '+T.total`, 1500); await shot('s4-calc');
  await step('image->pdf + compress', `
    const c=new OffscreenCanvas(2400,1600), x=c.getContext('2d'); for(let i=0;i<4000;i++){x.fillStyle='hsl('+(i*7%360)+',70%,50%)'; x.fillRect(Math.random()*2400,Math.random()*1600,60,60);}
    const jb=new Uint8Array(await (await c.convertToBlob({type:'image/jpeg',quality:0.95})).arrayBuffer());
    const pdf=await KT.mergeFiles([{bytes:jb,name:'a.jpg'}],{size:'A4',margin:5});
    const r=await KT.compress(pdf,{level:'tinggi'},Files.hooks);
    const inf=await KT.info(r.bytes); return 'jpg '+jb.length+' pdf '+pdf.length+' -> '+r.after+' imgs '+r.images+' pages '+inf.pages.length`, 2000);
  await step('home render', `Shell.show('home'); Home.entries=[{name:'x.pdf',path:'/x.pdf',dir:false,ext:'.pdf',size:1000,mtime:1}]; Home.draw(); return document.querySelectorAll('.card').length`, 400);
  await step('palette', `Shell.palette(); return document.querySelectorAll('.dlg button').length`, 400); await shot('s5-palette');
  await step('form dialog', `document.querySelector('.back').remove(); Shell.show('doc'); Tools.run('nup'); return document.querySelectorAll('.dlg .fld').length`, 400); await shot('s6-form');
  console.log('CONSOLE ERRORS:', logs.length ? '\n' + logs.join('\n') : 'none');
  app.exit(0);
});
