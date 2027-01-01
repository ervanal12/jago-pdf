// Uji modul pemeriksa & pengunduh pembaruan (updater.js): node test/updater.test.js
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

const Updater = require('../updater.js');
const out = path.join(__dirname, 'out', 'updater-test');
fs.mkdirSync(out, { recursive: true });

(async () => {
  // 1. Perbandingan versi semver
  assert.strictEqual(Updater.compareVersions('1.0.2', '1.0.3'), -1);
  assert.strictEqual(Updater.compareVersions('v1.0.2', 'v1.0.2'), 0);
  assert.strictEqual(Updater.compareVersions('1.1.0', '1.0.9'), 1);
  assert.strictEqual(Updater.compareVersions('v1.0.0', 'v1.0.1'), -1);
  assert.strictEqual(Updater.compareVersions('2.0.0', '1.9.9'), 1);
  console.log('ok   compareVersions (v1.0.2 < v1.0.3, sama, lebih baru)');

  // 2. Pemilihan aset installer sesuai OS (Windows vs Linux)
  const sampleAssets = [
    { name: 'Jago-PDF-1.0.3.AppImage', browser_download_url: 'https://example.com/Jago-PDF-1.0.3.AppImage', size: 90000000 },
    { name: 'Jago-PDF-1.0.3.deb', browser_download_url: 'https://example.com/Jago-PDF-1.0.3.deb', size: 80000000 },
    { name: 'Jago-PDF-Setup-1.0.3.exe', browser_download_url: 'https://example.com/Jago-PDF-Setup-1.0.3.exe', size: 85000000 },
  ];
  assert.strictEqual(Updater.pickAsset(sampleAssets, 'win32').name, 'Jago-PDF-Setup-1.0.3.exe');
  assert.strictEqual(Updater.pickAsset(sampleAssets, 'linux').name, 'Jago-PDF-1.0.3.AppImage');
  assert.strictEqual(Updater.pickAsset([sampleAssets[1]], 'linux').name, 'Jago-PDF-1.0.3.deb');
  assert.strictEqual(Updater.pickAsset([], 'win32'), null);
  console.log('ok   pickAsset memilih .exe di Windows dan .AppImage/.deb di Linux');

  // 2b. Pengaman notifikasi otomatis: hanya muncul bila aset installer sesuai OS tersedia
  assert.strictEqual(Updater.isAutoNotifyReady({ ok: true, hasUpdate: true, asset: null }), false);
  assert.strictEqual(Updater.isAutoNotifyReady({ ok: true, hasUpdate: true, asset: { name: 'x.exe', url: '' } }), false);
  assert.strictEqual(Updater.isAutoNotifyReady({ ok: true, hasUpdate: false, asset: { name: 'x.exe', url: 'https://example.com/x.exe' } }), false);
  assert.strictEqual(Updater.isAutoNotifyReady({ ok: false, hasUpdate: true, asset: { name: 'x.exe', url: 'https://example.com/x.exe' } }), false);
  assert.strictEqual(Updater.isAutoNotifyReady({ ok: true, hasUpdate: true, asset: { name: 'Jago-PDF-Setup-1.0.6.exe', url: 'https://example.com/Jago-PDF-Setup-1.0.6.exe' } }), true);
  console.log('ok   isAutoNotifyReady mencegah notifikasi otomatis bila aset installer belum ada');

  // 3. Server HTTP lokal palsu untuk uji checkUpdate + downloadAsset (termasuk redirect 302, progres, & batal)
  const payload = Buffer.alloc(128 * 1024, 0x4A); // 128 KB
  const server = http.createServer((req, res) => {
    if (req.url === '/releases/latest') {
      const base = `http://127.0.0.1:${server.address().port}`;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        tag_name: 'v1.0.3',
        name: 'Jago PDF v1.0.3',
        body: '- Perbaikan thumbnail PDF\n- Cek pembaruan otomatis',
        html_url: 'https://github.com/ervanal12/jago-pdf/releases/tag/v1.0.3',
        assets: [
          { name: 'Jago-PDF-Setup-1.0.3.exe', browser_download_url: `${base}/download-redirect`, size: payload.length },
          { name: 'Jago-PDF-1.0.3.AppImage', browser_download_url: `${base}/download-file`, size: payload.length },
        ],
      }));
      return;
    }
    if (req.url === '/download-redirect') {
      const base = `http://127.0.0.1:${server.address().port}`;
      res.writeHead(302, { Location: `${base}/download-file` });
      res.end();
      return;
    }
    if (req.url === '/download-file') {
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': String(payload.length) });
      // Kirim dalam beberapa potongan agar event progres pasti terpanggil
      const chunk = 32 * 1024;
      let off = 0;
      const sendNext = () => {
        if (off >= payload.length) return res.end();
        res.write(payload.subarray(off, Math.min(payload.length, off + chunk)));
        off += chunk;
        setTimeout(sendNext, 10);
      };
      sendNext();
      return;
    }
    if (req.url === '/slow-file') {
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': '1000000' });
      res.write(Buffer.alloc(1024, 0x41));
      // Sengaja dibiarkan terbuka agar bisa diuji batal unduh
      return;
    }
    res.writeHead(404); res.end();
  });

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  try {
    // 3a. Ada versi baru (1.0.2 -> 1.0.3)
    const r1 = await Updater.checkUpdate({
      currentVersion: '1.0.2',
      apiUrl: `http://127.0.0.1:${port}/releases/latest`,
      platform: 'win32',
    });
    assert.strictEqual(r1.ok, true);
    assert.strictEqual(r1.hasUpdate, true);
    assert.strictEqual(r1.latestVersion, '1.0.3');
    assert.strictEqual(r1.asset.name, 'Jago-PDF-Setup-1.0.3.exe');
    assert.ok(/thumbnail/i.test(r1.notes));
    console.log('ok   checkUpdate mendeteksi versi baru 1.0.2 -> 1.0.3');

    // 3b. Sudah versi terbaru (1.0.3 -> 1.0.3)
    const r2 = await Updater.checkUpdate({
      currentVersion: '1.0.3',
      apiUrl: `http://127.0.0.1:${port}/releases/latest`,
      platform: 'win32',
    });
    assert.strictEqual(r2.ok, true);
    assert.strictEqual(r2.hasUpdate, false);
    console.log('ok   checkUpdate menyatakan sudah terbaru saat versi sama');

    // 3c. Unduh file lewat redirect 302 + cek progres & integritas byte
    const progs = [];
    const dl = await Updater.downloadAsset({
      url: r1.asset.url,
      fileName: r1.asset.name,
      destDir: out,
      onProgress: (p) => progs.push(p),
    });
    assert.strictEqual(dl.ok, true);
    assert.ok(fs.existsSync(dl.filePath));
    assert.strictEqual(fs.statSync(dl.filePath).size, payload.length);
    assert.ok(progs.length >= 2 && progs[progs.length - 1].percent === 100);
    console.log(`ok   downloadAsset lewat 302 selesai (${progs.length} laporan progres, ${payload.length} byte)`);

    // 3d. Batal unduh memakai AbortController
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 60);
    const dlCancel = await Updater.downloadAsset({
      url: `http://127.0.0.1:${port}/slow-file`,
      fileName: 'batal.exe',
      destDir: out,
      signal: ac.signal,
    });
    assert.strictEqual(dlCancel.ok, false);
    assert.strictEqual(dlCancel.cancelled, true);
    assert.ok(!fs.existsSync(path.join(out, 'batal.exe')), 'file batal harus dibersihkan');
    console.log('ok   downloadAsset mendukung batal & membersihkan file sementara');

    // 3e. Offline / koneksi gagal -> tidak throw, mengembalikan ok:false, offline:true
    const rOff = await Updater.checkUpdate({
      currentVersion: '1.0.2',
      apiUrl: 'http://127.0.0.1:1/releases/latest',
      timeoutMs: 1000,
    });
    assert.strictEqual(rOff.ok, false);
    assert.strictEqual(rOff.offline, true);
    console.log('ok   checkUpdate menangani kondisi offline dengan aman tanpa error');
  } finally {
    server.close();
  }
  console.log('SEMUA OK (updater)');
})();
