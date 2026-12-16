// Mengambil tangkapan layar aplikasi sungguhan: xvfb-run electron test/screens.js --no-sandbox
const { app, BrowserWindow, ipcMain } = require('electron'); const path = require('path'); const fs = require('fs');
require('../lib/core.js'); require('../lib/impose.js'); require('../lib/tools.js');
const KT = globalThis.KT, { PDFDocument, StandardFonts, rgb } = KT.L;
const demo = '/tmp/demo', out = '/tmp/shots'; fs.mkdirSync(demo, { recursive: true }); fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function makeBook() { // 12 halaman A5: teks hitam, sedikit warna, setengah warna, full warna
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), fb = await d.embedFont(StandardFonts.HelveticaBold), [W, H] = KT.paperPt('A5');
  const kinds = ['bw', 'bw', 'low', 'bw', 'mid', 'bw', 'bw', 'full', 'low', 'bw', 'mid', 'bw'];
  kinds.forEach((k, i) => {
    const p = d.addPage([W, H]); p.drawText(`Bab ${i + 1}`, { x: 40, y: H - 70, size: 26, font: fb, color: rgb(0.1, 0.1, 0.15) });
    for (let l = 0; l < 22; l++) p.drawText('Lorem ipsum dolor sit amet, consectetur adipiscing elit sed do eiusmod tempor.'.slice(0, 58 - (l % 5) * 4), { x: 40, y: H - 110 - l * 17, size: 9.5, font: f, color: rgb(0.15, 0.15, 0.15) });
    if (k === 'low') p.drawRectangle({ x: 40, y: 40, width: 90, height: 40, color: rgb(0.1, 0.45, 0.75) });
    if (k === 'mid') p.drawRectangle({ x: 0, y: 0, width: W, height: H * 0.55, color: rgb(0.95, 0.6, 0.15) });
    if (k === 'full') p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.1, 0.55, 0.5) });
    if (k === 'full') p.drawText('Cover Warna Penuh', { x: 40, y: H / 2, size: 24, font: fb, color: rgb(1, 1, 1) });
    p.drawText(String(i + 1), { x: W / 2 - 4, y: 22, size: 9, font: f });
  });
  return d.save();
}
async function makeFlyer(title, col) { const d = await PDFDocument.create(), fb = await d.embedFont(StandardFonts.HelveticaBold), [W, H] = KT.paperPt('A4'); const p = d.addPage([W, H]); p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(...col) }); p.drawRectangle({ x: 40, y: H - 220, width: W - 80, height: 150, color: rgb(1, 1, 1) }); p.drawText(title, { x: 60, y: H - 150, size: 34, font: fb, color: rgb(...col) }); return d.save(); }
app.whenReady().then(async () => {
  fs.writeFileSync(demo + '/Buku Latihan Soal.pdf', await makeBook());
  fs.writeFileSync(demo + '/Brosur Promo.pdf', await makeFlyer('PROMO CETAK', [0.85, 0.25, 0.2]));
  fs.writeFileSync(demo + '/Undangan Pernikahan.pdf', await makeFlyer('UNDANGAN', [0.2, 0.35, 0.7]));
  fs.writeFileSync(demo + '/Kartu Nama.pdf', await KT.sample({ count: 2, size: 'Kartu nama', color: true }));
  const win = new BrowserWindow({ width: 1360, height: 820, show: true, webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true } });
  ipcMain.handle('ready', () => []); ipcMain.handle('recovery-list', () => []); ipcMain.handle('recovery-write', () => 'x'); ipcMain.handle('recovery-delete', () => {}); ipcMain.handle('recovery-clear', () => {}); ipcMain.handle('places', () => ({ Beranda: '/tmp', 'Folder Contoh': demo }));
  ipcMain.handle('list', async (_e, dir) => fs.readdirSync(dir).filter((n) => /\.(pdf|jpe?g|png)$/i.test(n)).map((n) => { const s = fs.statSync(path.join(dir, n)); return { name: n, path: path.join(dir, n), dir: false, ext: path.extname(n).toLowerCase(), size: s.size, mtime: s.mtimeMs }; }));
  ipcMain.handle('read', (_e, p) => new Uint8Array(fs.readFileSync(p))); ipcMain.handle('dirname', (_e, p) => path.dirname(p)); ipcMain.handle('openDialog', () => []);
  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html')); await sleep(900);
  const run = (code) => win.webContents.executeJavaScript(`(async()=>{try{${code}}catch(e){return 'ERR '+(e.stack||e)}})()`);
  const shot = async (n, wait = 700) => { await sleep(wait); fs.writeFileSync(`${out}/${n}.png`, (await win.webContents.capturePage()).toPNG()); console.log('ok', n); };
  const close = `document.querySelectorAll('.back,.ctx').forEach(e=>e.remove());document.querySelectorAll('.drop').forEach(x=>{x.hidden=true;x.parentNode.classList.remove('open')});`;
  // foto contoh (JPG) untuk dialog gabung
  const jb = await run(`const c=new OffscreenCanvas(1600,1100),x=c.getContext('2d');const g=x.createLinearGradient(0,0,1600,1100);g.addColorStop(0,'#1d4e89');g.addColorStop(1,'#f4a259');x.fillStyle=g;x.fillRect(0,0,1600,1100);x.fillStyle='rgba(255,255,255,.8)';x.beginPath();x.arc(1100,330,150,0,7);x.fill();const b=await c.convertToBlob({type:'image/jpeg',quality:.9});const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)`);
  fs.writeFileSync(demo + '/Foto KTP 1.jpg', Buffer.from(jb, 'base64')); fs.writeFileSync(demo + '/Foto KTP 2.jpg', Buffer.from(jb, 'base64'));
  // 01 Beranda dengan pratinjau
  await run(`Home.go('${demo}')`); await sleep(2500);
  await run(`const c=[...document.querySelectorAll('.card[data-p]')].find(x=>x.title.includes('Buku')); c.click()`); await shot('01-beranda-preview', 1500);
  // 02 dokumen
  await run(`await Docs.openPath('${demo}/Buku Latihan Soal.pdf'); Shell.show('doc'); V.setZoom(0,'page')`); await shot('02-tampilan-dokumen', 1800);
  // 03 menu imposisi
  await run(`document.querySelectorAll('.menu>button')[4].click()`); await shot('03-menu-imposisi', 400);
  await run(close);
  // 04 dialog booklet, 05 n-up
  await run(`Tools.run('booklet')`); await shot('04-dialog-booklet', 500); await run(close);
  await run(`Tools.run('nup')`); await shot('05-dialog-nup', 500); await run(close);
  // 06 mode edit (teks ditambah + ganti teks asli)
  await run(`V.setZoom(1.15); V.goto(0); Editor.setTool('edit'); await new Promise(r=>setTimeout(r,1200)); const sp=[...document.querySelectorAll('.page .textLayer span')].find(s=>s.textContent.startsWith('Bab')); sp.click(); await new Promise(r=>setTimeout(r,300)); const t=document.querySelector('.ob.txt'); t.innerText='Bab 1 - Aljabar Dasar'; t.dispatchEvent(new Event('input')); t.blur(); Editor.setTool('rect'); Editor.setTool('select')`); await shot('06-edit-langsung', 900);
  // 07 tanda tangan (ketik)
  await run(`Editor.setTool('sig')`); await sleep(400);
  await run(`const b=[...document.querySelectorAll('.dlg button')].find(x=>x.textContent==='Ketik'); b.click(); const i=document.querySelector('.dlg input[type=text]'); i.value='Ahmad Fauzi'; i.dispatchEvent(new Event('input'))`); await shot('07-tanda-tangan', 600); await run(close); await run(`Editor.setTool('hand')`);
  // 08 kalkulator
  await run(`Shell.show('calc'); await Calc.addDoc(); Calc.s.price={bw:300,low:800,mid:1500,full:2500}; Calc.s.copies=10; Calc.s.paper=200; Calc.s.fixed=5000; Calc.draw()`); await shot('08-kalkulator-cetak', 2500);
  // 09 gabung gambar
  await run(`Shell.show('home'); Files.mergeDialog(['${demo}/Foto KTP 1.jpg','${demo}/Foto KTP 2.jpg','${demo}/Brosur Promo.pdf'],'merge')`); await shot('09-gabung-berkas', 600); await run(close);
  // 10 hasil booklet (spread)
  await run(`Shell.show('doc'); await Tools.exec('booklet',{sheet:'auto',binding:'left',sig:0,creep:0,scale:'fit',marks:true}); V.setZoom(0,'page'); V.goto(0)`); await shot('10-hasil-booklet', 2000);
  // 11 perintah cepat
  await run(`Shell.palette(); const i=document.querySelector('.dlg input'); i.value='kompres'; i.dispatchEvent(new Event('input'))`); await shot('11-perintah-cepat', 500);
  app.exit(0);
});
