// Tes tema UI (Jago PDF): jalankan `npx electron test/theme.js` (Windows) atau `xvfb-run -a node_modules/.bin/electron test/theme.js --no-sandbox --disable-gpu` (Linux).
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const out = path.join(__dirname, 'out', 'theme');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (cond, msg) => { if (!cond) throw new Error('GAGAL: ' + msg); };

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    show: true,
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, sandbox: true },
  });
  const logs = [];
  win.webContents.on('console-message', (_e, lv, msg, line, src) => {
    if (lv >= 2) logs.push(`[${lv}] ${msg} (${path.basename(src)}:${line})`);
  });
  ipcMain.handle('ready', () => []);
  ipcMain.handle('recovery-list', () => []);
  ipcMain.handle('recovery-write', () => 'x');
  ipcMain.handle('recovery-delete', () => {});
  ipcMain.handle('recovery-clear', () => {});
  ipcMain.handle('places', () => ({ Beranda: __dirname }));
  ipcMain.handle('list', () => []);

  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await sleep(700);

  const run = (code) => win.webContents.executeJavaScript(`(async()=>{try{${code}}catch(e){return {__err:e.stack||String(e)}}})()`);
  const shot = async (name) => {
    await sleep(250);
    fs.writeFileSync(path.join(out, name + '.png'), (await win.webContents.capturePage()).toPNG());
  };

  try {
    const init = await run(`
      const cs = getComputedStyle(document.documentElement);
      return {
        hasTheme: typeof Theme !== 'undefined',
        themes: typeof Theme !== 'undefined' ? Theme.LIST.map((t) => t.id) : [],
        accent: cs.getPropertyValue('--accent').trim(),
        bg: cs.getPropertyValue('--bg').trim(),
        hasMenu: [...document.querySelectorAll('.drop button')].some((b) => b.textContent.includes('Tema')),
      };
    `);
    if (init && init.__err) throw new Error(init.__err);
    assert(init.hasTheme, 'Objek Theme belum ada');
    assert(init.themes.includes('light') && init.themes.includes('dark') && init.themes.length >= 5, 'Daftar tema harus memuat light, dark, dan tema tambahan');
    assert(init.hasMenu, 'Menu Tampilan harus memiliki item Tema');
    assert(!['#0f766e', '#2dd4bf'].includes(init.accent.toLowerCase()), 'Warna aksen masih hijau tosca lama: ' + init.accent);

    const seenBg = new Set();
    for (const id of init.themes.filter((x) => x !== 'system')) {
      const res = await run(`
        Theme.set(${JSON.stringify(id)});
        const cs = getComputedStyle(document.documentElement);
        return {
          attr: document.documentElement.dataset.theme,
          saved: store.get('theme'),
          bg: cs.getPropertyValue('--bg').trim(),
          accent: cs.getPropertyValue('--accent').trim(),
        };
      `);
      if (res && res.__err) throw new Error(res.__err);
      assert(res.attr === id, `data-theme tidak berubah ke ${id}`);
      assert(res.saved === id, `Tema ${id} tidak tersimpan di store`);
      seenBg.add(res.bg);
      await shot('t-' + id + '-home');
      console.log('ok theme', id, 'bg=' + res.bg, 'accent=' + res.accent);
    }
    assert(seenBg.size >= 4, 'Tema harus memiliki variasi warna latar yang berbeda');

    const dlg = await run(`
      Theme.set('light');
      Theme.open();
      return {
        title: document.querySelector('.dlg h2')?.textContent || '',
        cards: document.querySelectorAll('.dlg .theme-card').length,
      };
    `);
    if (dlg && dlg.__err) throw new Error(dlg.__err);
    assert(dlg.cards >= 5, 'Dialog tema harus menampilkan kartu pilihan tema');
    await shot('t-dialog-light');

    await run(`Theme.set('dark');`);
    await shot('t-dialog-dark');

    assert(logs.length === 0, 'Ada error konsol: ' + logs.join(' | '));
    console.log('SEMUA OK (theme)');
    app.exit(0);
  } catch (err) {
    console.error(err.message || err);
    app.exit(1);
  }
});
