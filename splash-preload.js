// Preload tipis khusus jendela splash screen Jago PDF (tanpa mengubah isi splash.html).
const { ipcRenderer } = require('electron');
window.addEventListener('splash:done', () => ipcRenderer.send('splash-done'));
