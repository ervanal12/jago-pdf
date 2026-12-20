// Uji toolbar baru, Pengaturan (satuan, tema, pintasan keyboard), alat Tangan, font sistem & Underline: npx electron test/settings-editor.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), fs = require('fs'), { execFile } = require('child_process');
const out = path.join(__dirname, 'out', 'settings-shots');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1280, height: 880, show: true,
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true },
  });
  const logs = [];
  win.webContents.on('console-message', (e, lv, msg) => { if (lv >= 2) logs.push(msg); });
  ipcMain.handle('ready', () => []);
  ipcMain.handle('recovery-list', () => []);
  ipcMain.handle('recovery-write', () => 'x');
  ipcMain.handle('recovery-delete', () => {});
  ipcMain.handle('recovery-clear', () => {});
  ipcMain.handle('places', () => ({ Beranda: out }));
  ipcMain.handle('list', () => []);
  ipcMain.handle('fonts', async () => {
    const set = new Set();
    if (process.platform === 'win32') {
      const text = await new Promise((res) => execFile('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts'], { maxBuffer: 4 * 1024 * 1024 }, (_e, so) => res(String(so || ''))));
      const suffix = /\s+(?:Bold|Italic|Oblique|Regular|Medium|Light|Thin|Black|Heavy|Semibold|SemiBold|Condensed|Narrow|UI|Pro|Std|MT|MS|Variable)\b.*$/i;
      for (const line of text.split(/\r?\n/)) { const m = /^\s+(.+?)\s+REG_SZ\s+/i.exec(line); if (!m) continue; const n = m[1].replace(/\s*\([^)]*\)\s*/g, '').replace(/\s*&\s*.*$/, '').replace(suffix, '').trim(); if (n.length >= 2) set.add(n); }
    } else { set.add('DejaVu Sans'); set.add('Liberation Sans'); }
    return [...set].sort();
  });

  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await sleep(900);
  const run = (c) => win.webContents.executeJavaScript(`(async()=>{try{${c}}catch(e){return 'ERR '+(e.stack||e)}})()`).then((r) => { if (typeof r === 'string' && /^ERR /.test(r)) console.log('RUN-ERR', r.slice(0, 300)); return r; });
  const shot = async (n) => { await sleep(350); fs.writeFileSync(path.join(out, `${n}.png`), (await win.webContents.capturePage()).toPNG()); };
  let bad = 0;
  const expect = (n, ok, extra) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, extra ? '=> ' + String(extra) : ''); };

  await run(`localStorage.clear()`);
  await run(`const b=await KT.sample({count:2,size:'A4'}); await Docs.open(b,'uji-ui.pdf'); Shell.show('doc')`);
  await sleep(1000);

  // 1. Toolbar atas: Cerminkan & Crop Pages (tanpa Booklet, N-up, Kalkulator, Pengaturan); Pengaturan di menu atas sebelah Bantuan
  const tbText = await run(`return $('#toolbar').innerText`);
  expect('toolbar memuat Cerminkan & Crop Pages tanpa Pengaturan', /Cerminkan/.test(tbText) && /Crop Pages/.test(tbText) && !/Pengaturan/.test(tbText) && !/Booklet/.test(tbText) && !/N-up/.test(tbText) && !/Kalkulator/.test(tbText), tbText.replace(/\s+/g, ' '));
  const menuNames = await run(`return JSON.stringify([...document.querySelectorAll('#menus > .menu > button')].map(b=>b.textContent.trim()))`);
  expect('menu Pengaturan ada di jajaran atas sebelah kanan Bantuan', /"Bantuan","Pengaturan"\]$/.test(menuNames), menuNames);
  const hasOldCrop = await run(`return Shell.cmds.some(c=>/Pangkas CropBox/.test(c.l))`);
  const hasNewCrop = await run(`return Shell.cmds.some(c=>/Imposisi: Crop Pages/.test(c.l))`);
  expect('menu Imposisi tidak lagi memuat Pangkas CropBox (hanya Crop Pages)', !hasOldCrop && hasNewCrop);

  // 2. Font sistem & tombol Underline (U)
  const fontCount = await run(`await Editor.loadFonts(); return Editor.sysFonts.length`);
  expect('font komputer terbaca (> 5 font)', fontCount > 5, fontCount);
  const hasU = await run(`return [...document.querySelectorAll('#edbar button')].some(b=>b.textContent.trim()==='U')`);
  expect('tombol Underline (U) ada di toolbar editor', hasU);

  // Uji tambah teks font sistem + underline lalu flush ke PDF
  const flushed = await run(`const f=Editor.sysFonts[0]||'Arial'; Editor.p.font=f; Editor.p.underline=true; Docs.cur.ovl[0]=[{t:'text',x:40,y:40,text:'Tes Font Sistem',size:18,color:'#c00000',font:f,bold:true,italic:false,underline:true}]; await Docs.flush(); return Docs.cur.history.length`);
  expect('teks font sistem + underline tersimpan ke PDF tanpa error', flushed === 1, flushed);
  await sleep(800);

  // 3. Alat Tangan (panning / geser dokumen)
  const panned = await run(`
    V.setZoom(2.5); await new Promise(r=>setTimeout(r,300));
    Editor.setTool('hand');
    const root=$('#v-doc'); root.scrollLeft=120; root.scrollTop=120;
    const before=[root.scrollLeft, root.scrollTop];
    root.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:1,clientX:400,clientY:400}));
    root.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,button:0,pointerId:1,clientX:320,clientY:300}));
    root.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:0,pointerId:1,clientX:320,clientY:300}));
    return JSON.stringify({before, after:[root.scrollLeft, root.scrollTop], cls:root.classList.contains('tool-hand')});
  `);
  const pd = JSON.parse(panned);
  expect('alat Tangan menggeser dokumen (scrollLeft & scrollTop berubah)', pd.cls && pd.after[0] > pd.before[0] && pd.after[1] > pd.before[1], panned);

  // 4. Pengaturan: buka lewat tombol menu atas "Pengaturan", ubah satuan ukuran halaman (mm -> cm)
  await run(`const b=[...document.querySelectorAll('#menus > .menu > button')].find(x=>x.textContent.trim()==='Pengaturan'); if(b) b.click(); else Settings.open('umum');`);
  await sleep(300);
  await shot('s2-pengaturan-umum');
  await run(`const s=document.querySelector('.dlg [data-k="unit"]'); s.value='cm'; s.dispatchEvent(new Event('change',{bubbles:true}));`);
  await sleep(200);
  const stCm = await run(`return $('#st-info').textContent`);
  expect('ubah satuan ke cm langsung mengubah bilah status', /21×29,7 cm/.test(stCm), stCm);

  // 5. Pengaturan: pintasan keyboard kustom
  await run(`document.querySelector('.dlg [data-tab="pintasan"]').click()`);
  await sleep(250);
  await run(`document.querySelector('.dlg [data-rec-id="mirror"]').click()`);
  await sleep(150);
  await run(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'m',ctrlKey:true,shiftKey:true,bubbles:true}));`);
  await sleep(250);
  await shot('s3-pengaturan-pintasan');
  await run(`[...document.querySelectorAll('.dlg button')].find(b=>b.textContent.trim()==='Tutup').click()`);
  await sleep(200);
  await shot('s1-toolbar');

  // Tekan Ctrl+Shift+M -> dialog Cerminkan halaman harus terbuka
  await run(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'m',ctrlKey:true,shiftKey:true,bubbles:true}));`);
  await sleep(300);
  const dlgTitle = await run(`return (document.querySelector('.dlg h2')||{}).textContent`);
  expect('pintasan kustom Ctrl+Shift+M membuka Cerminkan halaman', /Cerminkan/.test(dlgTitle), dlgTitle);

  console.log('ERROR KONSOL:', logs.length ? logs.join(' | ') : 'tidak ada');
  console.log(bad ? 'ADA YANG GAGAL' : 'SEMUA OK (settings-editor)');
  app.exit(bad ? 1 : 0);
}).catch((e) => { console.error(e); app.exit(1); });
