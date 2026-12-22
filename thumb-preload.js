// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Jembatan preload minimal khusus untuk mode senyap --thumb-render (sandbox aktif).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('thumbJob', {
  load: () => ipcRenderer.invoke('thumb-load'),
  done: (pngBytes) => ipcRenderer.invoke('thumb-done', pngBytes),
  fail: (msg) => ipcRenderer.invoke('thumb-fail', String(msg || 'Gagal merender PDF')),
});
