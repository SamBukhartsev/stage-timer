const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('stageOverlay', {
  resize: (w, h) => ipcRenderer.send('resize', +w, +h),
  getUrl: () => ipcRenderer.invoke('get-url'),
  setUrl: u => ipcRenderer.invoke('set-url', String(u)),
  site: () => ipcRenderer.invoke('site'),
});
