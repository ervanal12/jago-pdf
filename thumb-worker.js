// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Proses Electron senyap (--thumb-render <pdfMasuk> <pngKeluar> [maxDim])
// Dipakai sebagai mesin cadangan oleh JagoPdfThumb.dll saat Windows.Data.Pdf gagal merender PDF.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

function parseThumbArgs(argv) {
  const idx = argv.indexOf('--thumb-render');
  if (idx < 0) return null;
  const inPdf = argv[idx + 1];
  const outPng = argv[idx + 2];
  const maxDim = Math.max(32, Math.min(1024, parseInt(argv[idx + 3], 10) || 256));
  if (!inPdf || !outPng) return { invalid: true };
  return { inPdf, outPng, maxDim };
}

function runThumbWorker(argv) {
  const req = parseThumbArgs(argv);
  if (!req) return false;

  const tmpUd = path.join(os.tmpdir(), `jago-pdf-thumb-ud-${process.pid}-${Date.now()}`);
  const cleanup = () => { try { fs.rmSync(tmpUd, { recursive: true, force: true }); } catch (_) {} };
  const finish = (code, errMsg) => {
    if (errMsg) { try { process.stderr.write(String(errMsg) + '\n'); } catch (_) {} }
    cleanup();
    app.exit(code);
  };

  if (req.invalid || !fs.existsSync(req.inPdf)) {
    finish(1, 'Argumen --thumb-render tidak valid atau berkas PDF tidak ditemukan.');
    return true;
  }

  // Pisahkan folder userData agar tidak bentrok dengan jendela Jago PDF yang sedang terbuka
  try {
    fs.mkdirSync(tmpUd, { recursive: true });
    app.setPath('userData', tmpUd);
  } catch (_) {}

  // Matikan akselerasi GPU agar proses cepat, ringan, dan bebas layar hitam di latar belakang
  app.disableHardwareAcceleration();
  if (app.dock && typeof app.dock.hide === 'function') app.dock.hide();

  const killTimer = setTimeout(() => finish(2, 'Batas waktu render thumbnail habis.'), 20000);
  killTimer.unref();

  let done = false;
  const complete = (code, errMsg) => {
    if (done) return;
    done = true;
    clearTimeout(killTimer);
    finish(code, errMsg);
  };

  ipcMain.handle('thumb-load', async () => {
    const buf = await fs.promises.readFile(req.inPdf);
    return { bytes: new Uint8Array(buf), maxDim: req.maxDim };
  });

  ipcMain.handle('thumb-done', async (_e, pngBytes) => {
    try {
      const buf = Buffer.from(pngBytes);
      if (buf.length < 64) throw new Error('PNG hasil render kosong');
      fs.mkdirSync(path.dirname(path.resolve(req.outPng)), { recursive: true });
      const tmpOut = req.outPng + '.tmp.' + process.pid;
      fs.writeFileSync(tmpOut, buf);
      try { fs.renameSync(tmpOut, req.outPng); }
      catch (_) { fs.writeFileSync(req.outPng, buf); try { fs.unlinkSync(tmpOut); } catch (__) {} }
      complete(0);
    } catch (err) {
      complete(1, err && err.message ? err.message : String(err));
    }
  });

  ipcMain.handle('thumb-fail', async (_e, msg) => {
    complete(1, msg || 'Gagal merender PDF');
  });

  app.whenReady().then(() => {
    const w = new BrowserWindow({
      width: 64,
      height: 64,
      show: false,
      skipTaskbar: true,
      frame: false,
      focusable: false,
      webPreferences: {
        preload: path.join(__dirname, 'thumb-preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
      },
    });
    w.webContents.on('render-process-gone', () => complete(1, 'Proses render berhenti tiba-tiba'));
    w.webContents.on('did-fail-load', (_e, code, desc) => complete(1, `Gagal memuat halaman render: ${code} ${desc}`));
    w.loadFile(path.join(__dirname, 'renderer', 'thumb-render.html')).catch((err) => complete(1, err && err.message));
  }).catch((err) => complete(1, err && err.message));

  return true;
}

module.exports = { runThumbWorker, parseThumbArgs };
