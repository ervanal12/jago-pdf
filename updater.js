// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Pemeriksa & pengunduh pembaruan Jago PDF dari GitHub Releases (tanpa dependency eksternal).
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { URL } = require('url');
const { spawn } = require('child_process');

const DEFAULT_REPO = 'ervanal12/jago-pdf';

function parseSemver(v) {
  const m = String(v || '').trim().replace(/^v/i, '').match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!m) return [0, 0, 0];
  return [parseInt(m[1], 10) || 0, parseInt(m[2], 10) || 0, parseInt(m[3], 10) || 0];
}

function compareVersions(a, b) {
  const pa = parseSemver(a), pb = parseSemver(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

function pickAsset(assets, platform = process.platform) {
  if (!Array.isArray(assets) || !assets.length) return null;
  const list = assets.filter((a) => a && a.name && a.browser_download_url);
  let hit = null;
  if (platform === 'win32') {
    hit = list.find((a) => /\.exe$/i.test(a.name));
  } else if (platform === 'linux') {
    hit = list.find((a) => /\.AppImage$/i.test(a.name)) || list.find((a) => /\.deb$/i.test(a.name));
  } else {
    hit = list.find((a) => /\.dmg$/i.test(a.name));
  }
  if (!hit) return null;
  return { name: String(hit.name), url: String(hit.browser_download_url), size: Number(hit.size) || 0 };
}

function isAutoNotifyReady(res) {
  return Boolean(res && res.ok && res.hasUpdate && res.asset && typeof res.asset.url === 'string' && res.asset.url.length > 0);
}

function isAllowedUrl(urlStr) {
  let u;
  try { u = new URL(urlStr); } catch (_) { return false; }
  if (u.protocol === 'https:') return true;
  if (u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.hostname === 'localhost')) return true;
  return false;
}

function httpGetFollow(urlStr, opts = {}, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) return reject(new Error('Terlalu banyak pengalihan URL'));
    if (!isAllowedUrl(urlStr)) return reject(new Error('URL unduhan tidak diizinkan'));
    if (opts.signal && opts.signal.aborted) {
      const e = new Error('Dibatalkan'); e.code = 'ABORT_ERR'; return reject(e);
    }
    const u = new URL(urlStr);
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.get({
      hostname: u.hostname,
      port: u.port || (u.protocol === 'https:' ? 443 : 80),
      path: u.pathname + u.search,
      headers: { 'User-Agent': 'Jago-PDF-Updater', Accept: opts.accept || '*/*' },
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const nextUrl = new URL(res.headers.location, urlStr).toString();
        return httpGetFollow(nextUrl, opts, redirects + 1).then(resolve, reject);
      }
      resolve({ req, res });
    });

    const onAbort = () => {
      req.destroy();
      const e = new Error('Dibatalkan'); e.code = 'ABORT_ERR';
      reject(e);
    };
    if (opts.signal) opts.signal.addEventListener('abort', onAbort, { once: true });

    if (opts.timeoutMs) {
      req.setTimeout(opts.timeoutMs, () => {
        req.destroy();
        const e = new Error('Koneksi melebihi batas waktu'); e.code = 'ETIMEDOUT';
        reject(e);
      });
    }
    req.on('error', (err) => {
      if (opts.signal) opts.signal.removeEventListener('abort', onAbort);
      reject(err);
    });
    req.on('response', () => {
      if (opts.signal) opts.signal.removeEventListener('abort', onAbort);
    });
  });
}

async function checkUpdate({ currentVersion, repo = DEFAULT_REPO, apiUrl, platform = process.platform, timeoutMs = 6000 } = {}) {
  const targetUrl = apiUrl || `https://api.github.com/repos/${repo}/releases/latest`;
  try {
    const { res } = await httpGetFollow(targetUrl, { accept: 'application/vnd.github+json', timeoutMs });
    if (res.statusCode !== 200) {
      res.resume();
      return { ok: false, offline: false, error: `Server mengembalikan status ${res.statusCode}` };
    }
    const chunks = [];
    for await (const c of res) chunks.push(c);
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const latestVersion = String(data.tag_name || '').trim().replace(/^v/i, '');
    const cur = String(currentVersion || '0.0.0').trim().replace(/^v/i, '');
    const hasUpdate = !!latestVersion && compareVersions(cur, latestVersion) < 0;
    const asset = pickAsset(data.assets, platform);
    return {
      ok: true,
      hasUpdate,
      currentVersion: cur,
      latestVersion: latestVersion || cur,
      title: String(data.name || ('v' + latestVersion)),
      notes: String(data.body || '').trim(),
      releaseUrl: String(data.html_url || `https://github.com/${repo}/releases/latest`),
      asset,
    };
  } catch (err) {
    return { ok: false, offline: true, error: err && err.message ? err.message : String(err) };
  }
}

async function downloadAsset({ url, fileName, destDir, onProgress, signal } = {}) {
  if (!url || !isAllowedUrl(url)) return { ok: false, error: 'URL unduhan tidak valid' };
  const safeName = path.basename(String(fileName || 'jago-pdf-update.bin')).replace(/[<>:"/\\|?*]/g, '_');
  const dir = destDir || path.join(os.tmpdir(), 'jago-pdf-update');
  await fs.promises.mkdir(dir, { recursive: true });
  const finalPath = path.join(dir, safeName);
  const tmpPath = finalPath + '.part.' + process.pid;
  const cleanup = () => { try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (_) {} };

  let ws = null;
  try {
    const { res } = await httpGetFollow(url, { signal, timeoutMs: 25000 });
    if (res.statusCode !== 200) {
      res.resume();
      return { ok: false, error: `Unduhan gagal (status ${res.statusCode})` };
    }
    const total = parseInt(res.headers['content-length'] || '0', 10) || 0;
    let received = 0;
    let lastEmit = 0;
    ws = fs.createWriteStream(tmpPath);

    await new Promise((resolve, reject) => {
      const fail = (err) => {
        res.destroy();
        if (ws) ws.destroy();
        reject(err);
      };
      const onAbort = () => {
        const e = new Error('Dibatalkan'); e.code = 'ABORT_ERR';
        fail(e);
      };
      if (signal) {
        if (signal.aborted) return onAbort();
        signal.addEventListener('abort', onAbort, { once: true });
      }
      res.on('data', (chunk) => {
        received += chunk.length;
        const now = Date.now();
        if (onProgress && (now - lastEmit >= 80 || (total && received >= total))) {
          lastEmit = now;
          const percent = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0;
          try { onProgress({ received, total, percent }); } catch (_) {}
        }
      });
      res.on('error', fail);
      ws.on('error', fail);
      ws.on('finish', () => {
        if (signal) signal.removeEventListener('abort', onAbort);
        resolve();
      });
      res.pipe(ws);
    });

    if (onProgress) {
      try { onProgress({ received, total: total || received, percent: 100 }); } catch (_) {}
    }
    try { if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath); } catch (_) {}
    fs.renameSync(tmpPath, finalPath);
    if (process.platform === 'linux' && /\.AppImage$/i.test(finalPath)) {
      try { fs.chmodSync(finalPath, 0o755); } catch (_) {}
    }
    return { ok: true, filePath: finalPath, size: received };
  } catch (err) {
    cleanup();
    if (err && err.code === 'ABORT_ERR') return { ok: false, cancelled: true };
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

function launchInstaller(filePath, platform = process.platform, shellMod) {
  if (!filePath || !fs.existsSync(filePath)) return { ok: false, error: 'Berkas installer tidak ditemukan.' };
  if (platform === 'win32') {
    const child = spawn(filePath, [], { detached: true, stdio: 'ignore', windowsHide: false });
    child.unref();
    return { ok: true, shouldQuit: true };
  }
  if (shellMod && typeof shellMod.showItemInFolder === 'function') shellMod.showItemInFolder(filePath);
  return { ok: true, shouldQuit: false, filePath };
}

module.exports = { DEFAULT_REPO, parseSemver, compareVersions, pickAsset, isAutoNotifyReady, checkUpdate, downloadAsset, launchInstaller };
