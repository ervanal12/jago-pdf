// Tes cetak nota kalkulator (Jago PDF): jalankan `.\node_modules\.bin\electron.cmd test\nota.js` (Windows)
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const out = path.join(__dirname, 'out', 'nota');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (cond, msg) => { if (!cond) throw new Error('GAGAL: ' + msg); };

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    show: true,
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true },
  });
  const logs = [];
  win.webContents.on('console-message', (_e, lv, msg, line, src) => {
    if (lv >= 2) logs.push(`[${lv}] ${msg} (${path.basename(src)}:${line})`);
  });
  let printedHtml = '';
  ipcMain.handle('ready', () => []);
  ipcMain.handle('recovery-list', () => []);
  ipcMain.handle('recovery-write', () => 'x');
  ipcMain.handle('recovery-delete', () => {});
  ipcMain.handle('recovery-clear', () => {});
  ipcMain.handle('places', () => ({ Beranda: __dirname }));
  ipcMain.handle('list', () => []);
  ipcMain.handle('print-html', (_e, html) => { printedHtml = html; });

  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await sleep(700);

  const run = (code) => win.webContents.executeJavaScript(`(async()=>{try{${code}}catch(e){return {__err:e.stack||String(e)}}})()`);
  const shot = async (w, name) => {
    await sleep(300);
    fs.writeFileSync(path.join(out, name + '.png'), (await w.webContents.capturePage()).toPNG());
  };

  try {
    // 1. Kondisi kosong: nama pelanggan & nama penanda tangan tidak diisi -> bawah garis harus kosong
    const emptyCase = await run(`
      const b = await KT.sample({ count: 4, size: 'A4', color: true });
      await Docs.open(b, 'brosur-promo.pdf');
      Shell.show('calc');
      await Calc.addDoc();
      Calc.s.shop = 'Percetakan Sejahtera';
      Calc.s.shopInfo = 'Jl. Diponegoro No. 12 · 0812-3456-7890';
      Calc.s.cust = '';
      Calc.s.signer = '';
      Calc.s.sigImg = '';
      Calc.s.stampImg = '';
      Calc.save();
      Calc.draw();
      await Calc.nota();
      return {
        hasFileInputs: document.querySelectorAll('#v-calc input[type="file"]').length >= 2,
      };
    `);
    if (emptyCase && emptyCase.__err) throw new Error(emptyCase.__err);
    assert(emptyCase.hasFileInputs, 'Input upload tanda tangan & stempel belum ada di Kalkulator');
    assert(!printedHtml.includes('Hormat kami / Kasir'), 'Tulisan Kasir harus dihapus (cukup Hormat kami)');
    assert(printedHtml.includes('Hormat kami'), 'Harus ada tulisan Hormat kami');
    assert(printedHtml.includes('Penerima / Pelanggan'), 'Harus ada tulisan Penerima / Pelanggan');
    const signsEmpty = printedHtml.match(/<div class="signs">[\s\S]*?<\/div><div class="foot">/)?.[0] || '';
    assert(!signsEmpty.includes('Percetakan Sejahtera'), 'Saat nama penanda tangan kosong, nama toko tidak boleh muncul di bawah garis');
    assert(!signsEmpty.includes('Umum'), 'Saat nama pelanggan kosong, tulisan Umum tidak boleh muncul di bawah garis');

    // 2. Kondisi lengkap: nama diisi + gambar tanda tangan & stempel digital diunggah
    const filledCase = await run(`
      const mkImg = async (draw) => {
        const c = new OffscreenCanvas(220, 100), g = c.getContext('2d');
        draw(g);
        const blob = await c.convertToBlob({ type: 'image/png' });
        return await Calc.readImg(new File([blob], 'ttd.png', { type: 'image/png' }));
      };
      const sigUrl = await mkImg((g) => {
        g.strokeStyle = '#1d0f66'; g.lineWidth = 4; g.beginPath();
        g.moveTo(20, 70); g.quadraticCurveTo(60, 15, 110, 65); g.quadraticCurveTo(150, 90, 200, 30); g.stroke();
      });
      const stampUrl = await mkImg((g) => {
        g.strokeStyle = '#ff5c39'; g.lineWidth = 4; g.beginPath();
        g.arc(110, 50, 40, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#ff5c39'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('LUNAS', 110, 55);
      });
      Calc.s.cust = 'Budi Santoso';
      Calc.s.signer = 'Ervan Alfian';
      Calc.s.note = 'Mohon dicek kembali sebelum diambil.';
      Calc.s.copies = 2;
      Calc.s.paper = 200;
      Calc.s.disc = 10;
      Calc.s.fixed = 5000;
      Calc.s.sigImg = sigUrl;
      Calc.s.stampImg = stampUrl;
      Calc.save();
      Calc.draw();
      await Calc.nota();
      return {
        hasPreviewBtn: [...document.querySelectorAll('#v-calc button')].some((x) => x.textContent.includes('Pratinjau')),
        hasSignerInput: [...document.querySelectorAll('#v-calc input')].some((x) => x.value === 'Ervan Alfian'),
        sigOk: sigUrl.startsWith('data:image/'),
        stampOk: stampUrl.startsWith('data:image/'),
      };
    `);
    if (filledCase && filledCase.__err) throw new Error(filledCase.__err);
    assert(filledCase.hasPreviewBtn, 'Tombol Pratinjau nota belum ada');
    assert(filledCase.hasSignerInput, 'Input Nama Hormat kami belum ada');
    assert(filledCase.sigOk && filledCase.stampOk, 'Gambar tanda tangan/stempel gagal diproses');

    const signsFilled = printedHtml.match(/<div class="signs">[\s\S]*?<\/div><div class="foot">/)?.[0] || '';
    assert(signsFilled.includes('Ervan Alfian'), 'Nama penanda tangan harus muncul di bawah garis saat diisi');
    assert(signsFilled.includes('Budi Santoso'), 'Nama pelanggan harus muncul di bawah garis saat diisi');
    assert(signsFilled.includes('sign-sig') && signsFilled.includes('sign-stamp'), 'Gambar tanda tangan & stempel harus disisipkan di area tanda tangan');

    // Verifikasi gambar logo, tanda tangan, dan stempel dimuat di data: URL
    const pw = new BrowserWindow({
      width: 820,
      height: 1000,
      show: true,
      webPreferences: { sandbox: true },
    });
    await pw.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(printedHtml));
    await sleep(400);
    const imgsOk = await pw.webContents.executeJavaScript(`(() => {
      const imgs = [...document.querySelectorAll('img')];
      return { count: imgs.length, allOk: imgs.every((i) => i.complete && i.naturalWidth > 0) };
    })()`);
    assert(imgsOk && imgsOk.count >= 3 && imgsOk.allOk, 'Logo, tanda tangan, atau stempel gagal dimuat di data URL');
    await shot(pw, 'nota-cetak');
    await pw.webContents.executeJavaScript('window.scrollTo(0, document.body.scrollHeight)');
    await shot(pw, 'nota-ttd');
    pw.close();

    // Verifikasi pratinjau modal di aplikasi
    const prev = await run(`await Nota.preview(); return { open: !!document.querySelector('.dlg .nota-frame'), imgs: document.querySelectorAll('.dlg .nf-signs img').length };`);
    if (prev && prev.__err) throw new Error(prev.__err);
    assert(prev.open && prev.imgs === 2, 'Modal pratinjau nota harus menampilkan tanda tangan dan stempel');
    await shot(win, 'nota-pratinjau');

    assert(logs.length === 0, 'Ada error konsol: ' + logs.join(' | '));
    console.log('SEMUA OK (nota)');
    app.exit(0);
  } catch (err) {
    if (logs.length) console.error('LOGS:', logs.join(' | '));
    console.error(err.message || err);
    app.exit(1);
  }
});
