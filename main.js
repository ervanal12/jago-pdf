// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Cetakin PDF - Electron main process. TODO brand: replace product name if needed.
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');

if (process.argv.includes('--thumb-render')) {
  require('./thumb-worker.js').runThumbWorker(process.argv);
  return;
}

const OK_EXT = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.bmp', '.gif', '.csv', '.xlsx']);
const WRITE_EXT = new Set(['.pdf', '.png', '.jpg', '.csv', '.html', '.zip']);
let win = null, splash = null, splashPct = 0, splashText = 'Memulai…', splashReady = false, splashShownAt = 0, splashDone = false, splashTimer = null, splashFallback = null, mainReady = false;
let pending = null, timer = null, rendererReady = false, queue = [], allowClose = false, closeTimer = null;

function pushSplash() {
  if (!splash || splash.isDestroyed() || !splashReady) return;
  splash.webContents.executeJavaScript(`window.jagoSplash && window.jagoSplash.setProgress(${splashPct}, ${JSON.stringify(splashText)})`).catch(() => {});
}
function finishSplash() {
  if (splashDone) return;
  splashDone = true;
  if (splashTimer) { clearTimeout(splashTimer); splashTimer = null; }
  if (splashFallback) { clearTimeout(splashFallback); splashFallback = null; }
  if (win && !win.isDestroyed()) { win.show(); win.focus(); }
  if (splash && !splash.isDestroyed()) splash.close();
  splash = null;
}
function setSplashProgress(pct, text) {
  if (splashDone) return;
  const p = Math.max(splashPct, Math.min(100, Number(pct) || 0));
  if (text) splashText = String(text);
  if (p >= 100) {
    splashPct = Math.max(splashPct, 99);
    if (!mainReady) { pushSplash(); return; }
    const wait = Math.max(0, 1200 - (splashShownAt ? Date.now() - splashShownAt : 0));
    if (splashTimer) clearTimeout(splashTimer);
    splashTimer = setTimeout(() => {
      splashPct = 100;
      pushSplash();
    }, wait);
    return;
  }
  splashPct = p;
  pushSplash();
}
function createSplash() {
  splashPct = 0; splashText = 'Memulai…'; splashReady = false; splashShownAt = Date.now(); splashDone = false; mainReady = false;
  splash = new BrowserWindow({
    width: 640, height: 400, frame: false, center: true, skipTaskbar: true, resizable: false, backgroundColor: '#ffffff', show: false,
    webPreferences: { preload: path.join(__dirname, 'splash-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  splash.once('ready-to-show', () => { splashShownAt = Date.now(); if (splash && !splash.isDestroyed()) splash.show(); });
  splash.webContents.once('did-finish-load', () => { splashReady = true; pushSplash(); });
  splash.loadFile(path.join(__dirname, 'renderer', 'assets', 'splash', 'splash.html'), { query: { manual: '1' } });
  splash.on('closed', () => { splash = null; });
  splashFallback = setTimeout(() => finishSplash(), 12000);
}

// "--cmd=merge file1 file2" style requests; several launches within 700 ms are batched
// (Windows starts one process per selected file from the context menu).
function parseArgs(argv) {
  const cmdArg = argv.find((a) => a.startsWith('--cmd='));
  const cmd = cmdArg ? cmdArg.slice(6) : 'open';
  const files = argv.slice(1).filter((a) => !a.startsWith('-') && OK_EXT.has(path.extname(a).toLowerCase()) && fs.existsSync(a));
  return { cmd, files };
}
function dispatch(req) {
  if (!req.files.length && req.cmd === 'open') return;
  if (pending && pending.cmd === req.cmd) pending.files.push(...req.files); else pending = { cmd: req.cmd, files: [...req.files] };
  clearTimeout(timer);
  timer = setTimeout(() => {
    const r = pending; pending = null;
    r.files = [...new Set(r.files)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (win && rendererReady) { win.webContents.send('launch', r); if (win.isMinimized()) win.restore(); win.focus(); } else queue.push(r);
  }, 700);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 840, minWidth: 900, minHeight: 600, backgroundColor: '#2b2f33', title: 'Jago PDF', icon: path.join(__dirname, 'build', 'icon.png'), show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { mainReady = true; if (splashPct >= 99) setSplashProgress(100, splashText); });
  win.webContents.once('dom-ready', () => setSplashProgress(25, 'Memuat mesin PDF…'));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  setSplashProgress(10, 'Menyiapkan jendela utama…');
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // tombol X: tanyakan dulu ke renderer (daftar dokumen terbuka). Bila renderer macet/crash, jendela tetap bisa ditutup (paksa setelah 3 dtk).
  allowClose = false;
  win.on('close', (e) => {
    if (allowClose) return;
    e.preventDefault(); if (closeTimer) return;
    win.webContents.send('close-request');
    closeTimer = setTimeout(() => { closeTimer = null; allowClose = true; if (win) win.close(); }, 3000);
  });
  win.on('closed', () => { win = null; rendererReady = false; });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv) => dispatch(parseArgs(argv)));
  app.whenReady().then(() => {
    createSplash();
    createWindow();
    dispatch(parseArgs(process.argv));
    if (process.platform === 'win32' && !process.env.KT_NO_AUTO_THUMB) {
      setTimeout(() => {
        ThumbDiag.autoRepairIfNeeded({ appPath: app.getAppPath(), resourcesPath: process.resourcesPath }).catch(() => {});
      }, 4000);
    }
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) { createSplash(); createWindow(); } });
  });
  app.on('window-all-closed', () => app.quit());
}
app.on('open-file', (e, p) => { e.preventDefault(); dispatch({ cmd: 'open', files: [p] }); });

const okRead = (p) => typeof p === 'string' && path.isAbsolute(p) && OK_EXT.has(path.extname(p).toLowerCase());
ipcMain.handle('ready', () => { rendererReady = true; const q = queue; queue = []; return q; });
ipcMain.handle('splash-progress', (_e, pct, text) => setSplashProgress(pct, text));
ipcMain.on('splash-done', () => finishSplash());
ipcMain.handle('open-dialog', async (_e, o = {}) => {
  const r = await dialog.showOpenDialog(win, { properties: o.dir ? ['openDirectory'] : ['openFile', ...(o.multi ? ['multiSelections'] : [])], filters: o.dir ? [] : o.filters || [{ name: 'PDF dan gambar', extensions: ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }] });
  return r.canceled ? [] : r.filePaths;
});
ipcMain.handle('save-dialog', async (_e, o = {}) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: o.name, filters: o.filters || [{ name: 'PDF', extensions: ['pdf'] }] });
  return r.canceled ? null : r.filePath;
});
ipcMain.handle('read', async (_e, p) => { if (!okRead(p)) throw new Error('Berkas tidak diizinkan'); return new Uint8Array(await fs.promises.readFile(p)); });
ipcMain.handle('write', async (_e, p, data) => {
  if (typeof p !== 'string' || !path.isAbsolute(p) || !WRITE_EXT.has(path.extname(p).toLowerCase())) throw new Error('Lokasi simpan tidak valid');
  await fs.promises.writeFile(p, Buffer.from(data)); return p;
});
ipcMain.handle('exists', (_e, p) => fs.existsSync(p));
ipcMain.handle('list', async (_e, dir) => {
  const out = [];
  for (const d of await fs.promises.readdir(dir, { withFileTypes: true })) {
    if (d.name.startsWith('.')) continue;
    const full = path.join(dir, d.name), ext = path.extname(d.name).toLowerCase();
    if (!d.isDirectory() && !OK_EXT.has(ext)) continue;
    try { const st = await fs.promises.stat(full); out.push({ name: d.name, path: full, dir: d.isDirectory(), ext, size: st.size, mtime: st.mtimeMs }); } catch (e) { /* unreadable */ }
  }
  return out;
});
ipcMain.handle('places', () => {
  const g = (n) => { try { return app.getPath(n); } catch (e) { return null; } };
  return { Beranda: g('home'), Dokumen: g('documents'), Unduhan: g('downloads'), Desktop: g('desktop'), Gambar: g('pictures') };
});
ipcMain.handle('reveal', (_e, p) => { shell.showItemInFolder(p); });
ipcMain.handle('dirname', (_e, p) => path.dirname(p));
ipcMain.handle('uniquePath', (_e, dir, name) => {
  const ext = path.extname(name), base = path.basename(name, ext); let p = path.join(dir, name), i = 1;
  while (fs.existsSync(p)) p = path.join(dir, `${base} (${i++})${ext}`);
  return p;
});
ipcMain.handle('print-html', async (_e, html) => { // receipt printing in a hidden window
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  w.webContents.print({ silent: false, printBackground: true }, () => w.close());
});

// ---------- cetak: halaman dirender di renderer (JPEG), dicetak lewat sistem cetak Chromium ----------
const PRINT_TMP = path.join(os.tmpdir(), 'jago-pdf-print');
const inTmp = (p) => typeof p === 'string' && path.resolve(p).startsWith(PRINT_TMP + path.sep);
ipcMain.handle('printers', async () => (win ? (await win.webContents.getPrintersAsync()).map((p) => ({ name: p.name, displayName: p.displayName || p.name, description: p.description || '', status: p.status ?? 0, isDefault: !!p.isDefault })) : []));
ipcMain.handle('printer-props', async (_e, name) => {
  if (!win || !name || name === '__pdf') return { ok: false, reason: 'Pilih printer fisik terlebih dahulu.' };
  const list = await win.webContents.getPrintersAsync();
  const hit = list.find((p) => p.name === name);
  if (!hit) return { ok: false, reason: 'Printer tidak ditemukan: ' + name };
  const { execFile } = require('child_process');
  if (process.platform === 'win32') {
    execFile('rundll32.exe', ['printui.dll,PrintUIEntry', '/e', '/n', hit.name], () => {});
    return { ok: true };
  }
  execFile('system-config-printer', [], (err) => { if (err) shell.openExternal('http://localhost:631/printers/').catch(() => {}); });
  return { ok: true };
});
let _sysFonts = null;
ipcMain.handle('fonts', async () => {
  if (_sysFonts) return _sysFonts;
  const { execFile } = require('child_process'), run = (cmd, args) => new Promise((res) => execFile(cmd, args, { maxBuffer: 4 * 1024 * 1024, timeout: 6000 }, (_e, so) => res(String(so || ''))));
  const set = new Set();
  if (process.platform === 'win32') {
    const keys = ['HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts', 'HKCU\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts'];
    const suffix = /\s+(?:Bold|Italic|Oblique|Regular|Medium|Light|Thin|Black|Heavy|Semibold|SemiBold|Demibold|DemiBold|Extrabold|ExtraBold|Extralight|ExtraLight|Ultralight|UltraLight|Condensed|Narrow|Expanded|Extended|Book|Roman|Display|Text|UI|Pro|Std|MT|MS|W\d+|Variable)\b.*$/i;
    for (const k of keys) {
      const out = await run('reg', ['query', k]);
      for (const line of out.split(/\r?\n/)) {
        const m = /^\s+(.+?)\s+REG_SZ\s+/i.exec(line); if (!m) continue;
        let name = m[1].replace(/\s*\([^)]*\)\s*/g, '').replace(/\s*&\s*.*$/, '').replace(suffix, '').trim();
        if (name && name.length >= 2 && !/^[.@]/.test(name)) set.add(name);
      }
    }
  } else {
    const out = await run('fc-list', [':', 'family']);
    for (const line of out.split(/\r?\n/)) for (const p of line.split(',')) { const n = p.trim(); if (n && n.length >= 2) set.add(n); }
  }
  _sysFonts = [...set].sort((a, b) => a.localeCompare(b));
  return _sysFonts;
});
ipcMain.handle('temp-write', async (_e, data) => {
  await fs.promises.mkdir(PRINT_TMP, { recursive: true });
  const f = path.join(PRINT_TMP, crypto.randomUUID() + '.jpg'); await fs.promises.writeFile(f, Buffer.from(data)); return f;
});
ipcMain.handle('temp-clear', async () => { await fs.promises.rm(PRINT_TMP, { recursive: true, force: true }); });
ipcMain.handle('print-job', async (_e, job) => {
  const num = (v, lo, hi) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) throw new Error('Nilai cetak tidak valid'); return n; };
  if (!job || !Array.isArray(job.pages) || !job.pages.length || job.pages.length > 2000) throw new Error('Tidak ada halaman untuk dicetak');
  const pages = job.pages.map((p) => { if (!inTmp(p.path)) throw new Error('Berkas cetak tidak valid'); return { path: path.resolve(p.path), sw: num(p.sheetW, 10, 3000), sh: num(p.sheetH, 10, 3000), x: num(p.x, -3000, 3000), y: num(p.y, -3000, 3000), w: num(p.w, 1, 6000), h: num(p.h, 1, 6000) }; });
  const sizes = [...new Set(pages.map((p) => `${p.sw.toFixed(2)}x${p.sh.toFixed(2)}`))];
  const css = sizes.map((z, i) => { const [a, b] = z.split('x'); return `@page p${i}{size:${a}mm ${b}mm;margin:0}.s${i}{page:p${i};width:${a}mm;height:${b}mm}`; }).join('');
  const body = pages.map((p) => `<div class="pg s${sizes.indexOf(`${p.sw.toFixed(2)}x${p.sh.toFixed(2)}`)}"><img src="${require('url').pathToFileURL(p.path).href}" style="left:${p.x}mm;top:${p.y}mm;width:${p.w}mm;height:${p.h}mm"></div>`).join('');
  const rawTitle = String((job && job.title) || '').replace(/[\r\n\t\x00-\x1f]+/g, ' ').trim().slice(0, 180);
  const jobTitle = !rawTitle ? 'Jago PDF.pdf' : (/\.pdf$/i.test(rawTitle) ? rawTitle : rawTitle + '.pdf');
  const escTitle = jobTitle.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const html = `<!doctype html><meta charset="utf-8"><title>${escTitle}</title><style>html,body{margin:0;padding:0}.pg{position:relative;overflow:hidden;break-after:page;page-break-after:always}.pg:last-child{break-after:auto;page-break-after:auto}img{position:absolute;display:block}${css}</style>${body}`;
  await fs.promises.mkdir(PRINT_TMP, { recursive: true });
  const hf = path.join(PRINT_TMP, crypto.randomUUID() + '.html'); await fs.promises.writeFile(hf, html);
  const w = new BrowserWindow({ show: false, title: jobTitle, webPreferences: { sandbox: true, javascript: false } });
  try {
    await w.loadFile(hf);
    if (job.toPdf) return { ok: true, pdf: new Uint8Array(await w.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true, margins: { marginType: 'none' } })) };
    const names = (await w.webContents.getPrintersAsync()).map((p) => p.name);
    if (!names.includes(job.printer)) throw new Error('Printer tidak ditemukan: ' + job.printer);
    const first = pages[0], land = first.sw > first.sh, lo = Math.min(first.sw, first.sh), hi = Math.max(first.sw, first.sh);
    const opts = { silent: true, deviceName: job.printer, copies: Math.round(num(job.copies || 1, 1, 999)), color: job.color !== false, printBackground: true, landscape: land, margins: { marginType: 'none' }, pageSize: { width: Math.round(lo * 1000), height: Math.round(hi * 1000) } };
    if (['simplex', 'shortEdge', 'longEdge'].includes(job.duplex)) opts.duplexMode = job.duplex;
    return await new Promise((resolve) => w.webContents.print(opts, (ok, reason) => resolve({ ok, reason: ok ? '' : reason || 'gagal' })));
  } finally { w.destroy(); fs.promises.rm(hf, { force: true }).catch(() => {}); }
});

// ---------- tombol X dan cadangan otomatis (pemulihan setelah crash) ----------
ipcMain.handle('close-ack', () => { if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; } });
ipcMain.handle('close-now', () => { allowClose = true; if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; } if (win) win.close(); });
const recDir = () => path.join(app.getPath('userData'), 'recovery');
const recId = (s) => String(s).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80);
ipcMain.handle('recovery-write', async (_e, meta, data) => {
  const id = recId(meta && meta.id); if (!id) throw new Error('id tidak valid');
  await fs.promises.mkdir(recDir(), { recursive: true });
  const info = { id, session: String(meta.session || '').slice(0, 60), name: String(meta.name || 'dokumen.pdf').slice(0, 200), path: meta.path ? String(meta.path).slice(0, 500) : null, savedAt: Number(meta.savedAt) || Date.now(), size: data.length };
  await fs.promises.writeFile(path.join(recDir(), id + '.pdf'), Buffer.from(data)); await fs.promises.writeFile(path.join(recDir(), id + '.json'), JSON.stringify(info));
  return id;
});
ipcMain.handle('recovery-list', async () => {
  const out = []; let names = []; try { names = await fs.promises.readdir(recDir()); } catch (e) { return out; }
  for (const n of names.filter((x) => x.endsWith('.json'))) { try { const j = JSON.parse(await fs.promises.readFile(path.join(recDir(), n), 'utf8')); if (fs.existsSync(path.join(recDir(), j.id + '.pdf'))) out.push(j); } catch (e) { /* rusak: abaikan */ } }
  return out.sort((a, b) => a.savedAt - b.savedAt);
});
ipcMain.handle('recovery-read', async (_e, id) => new Uint8Array(await fs.promises.readFile(path.join(recDir(), recId(id) + '.pdf'))));
ipcMain.handle('recovery-delete', async (_e, id) => { for (const x of ['.pdf', '.json']) await fs.promises.rm(path.join(recDir(), recId(id) + x), { force: true }); });
ipcMain.handle('recovery-clear', async (_e, session) => { // hapus semua (tanpa argumen) atau hanya milik satu sesi
  let names = []; try { names = await fs.promises.readdir(recDir()); } catch (e) { return; }
  for (const n of names.filter((x) => x.endsWith('.json'))) { try { const j = JSON.parse(await fs.promises.readFile(path.join(recDir(), n), 'utf8')); if (!session || j.session === session) for (const x of ['.pdf', '.json']) await fs.promises.rm(path.join(recDir(), j.id + x), { force: true }); } catch (e) { /* abaikan */ } }
});
ipcMain.handle('app-version', () => app.getVersion());

// ---------- pemeriksa & pengunduh pembaruan dari GitHub Releases ----------
const UpdaterMod = require('./updater.js');
let _updateAbort = null, _updateFile = null;
ipcMain.handle('update-check', async () => UpdaterMod.checkUpdate({ currentVersion: app.getVersion(), platform: process.platform }));
ipcMain.handle('update-download', async (e, req) => {
  if (_updateAbort) { try { _updateAbort.abort(); } catch (_) {} }
  _updateAbort = new AbortController();
  _updateFile = null;
  const destDir = process.platform === 'linux' ? app.getPath('downloads') : path.join(os.tmpdir(), 'jago-pdf-update');
  const res = await UpdaterMod.downloadAsset({
    url: req && req.url,
    fileName: req && req.fileName,
    destDir,
    signal: _updateAbort.signal,
    onProgress: (p) => { try { if (!e.sender.isDestroyed()) e.sender.send('update-progress', p); } catch (_) {} },
  });
  _updateAbort = null;
  if (res && res.ok) _updateFile = res.filePath;
  return res;
});
ipcMain.handle('update-cancel', () => { if (_updateAbort) { _updateAbort.abort(); _updateAbort = null; } return true; });
ipcMain.handle('update-install', (_e, fp) => {
  if (!_updateFile || path.resolve(String(fp || '')) !== path.resolve(_updateFile)) return { ok: false, error: 'Berkas pembaruan tidak valid.' };
  return UpdaterMod.launchInstaller(_updateFile, process.platform, shell);
});
ipcMain.handle('open-external', (_e, url) => {
  if (typeof url === 'string' && /^https:\/\/github\.com\/ervanal12\/jago-pdf\b/i.test(url)) return shell.openExternal(url);
});

// ---------- diagnosa & perbaikan pratinjau thumbnail PDF Windows Explorer ----------
const ThumbDiag = require('./thumb-diag.js');
ipcMain.handle('thumb-diagnose', () => ThumbDiag.diagnose({ appPath: app.getAppPath(), resourcesPath: process.resourcesPath }));
ipcMain.handle('thumb-repair', (_e, opts) => ThumbDiag.repair({ appPath: app.getAppPath(), resourcesPath: process.resourcesPath, clearThumbCache: !!(opts && opts.clearThumbCache) }));
