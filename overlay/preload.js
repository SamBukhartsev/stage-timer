const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('stageOverlay', {
  // true = the page wants the mouse (over ⚙ or while editing); false = clicks go to the apps below.
  mouse: capture => ipcRenderer.send('mouse', !!capture),
  onEdit: cb => ipcRenderer.on('edit', (e, v) => cb(!!v)),
  editState: v => ipcRenderer.send('edit-state', !!v),
  getUrl: () => ipcRenderer.invoke('get-url'),
  setUrl: u => ipcRenderer.invoke('set-url', String(u)),
  site: () => ipcRenderer.invoke('site'),
});
