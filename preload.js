// Built with Clone Twist skill — dibuat oleh Ervan Alfian
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const inv = (c) => (...a) => ipcRenderer.invoke(c, ...a);
contextBridge.exposeInMainWorld('kt', {
  ready: inv('ready'), splashProgress: inv('splash-progress'), openDialog: inv('open-dialog'), saveDialog: inv('save-dialog'), read: inv('read'), write: inv('write'),
  exists: inv('exists'), list: inv('list'), places: inv('places'), reveal: inv('reveal'), dirname: inv('dirname'),
  uniquePath: inv('uniquePath'), printHtml: inv('print-html'),
  onCloseRequest: (fn) => ipcRenderer.on('close-request', () => fn()), closeAck: inv('close-ack'), closeNow: inv('close-now'),
  recoveryWrite: inv('recovery-write'), recoveryList: inv('recovery-list'), recoveryRead: inv('recovery-read'), recoveryDelete: inv('recovery-delete'), recoveryClear: inv('recovery-clear'),
  version: inv('app-version'),
  updateCheck: inv('update-check'), updateDownload: inv('update-download'), updateCancel: inv('update-cancel'), updateInstall: inv('update-install'), openExternal: inv('open-external'),
  thumbDiagnose: inv('thumb-diagnose'), thumbRepair: inv('thumb-repair'),
  onUpdateProgress: (fn) => { const h = (_e, p) => fn(p); ipcRenderer.on('update-progress', h); return () => ipcRenderer.removeListener('update-progress', h); },
  printers: inv('printers'), printerProps: inv('printer-props'), fonts: inv('fonts'), tempWrite: inv('temp-write'), tempClear: inv('temp-clear'), printJob: inv('print-job'),
  pathFor: (f) => webUtils.getPathForFile(f),
  onLaunch: (fn) => ipcRenderer.on('launch', (_e, r) => fn(r)),
});
