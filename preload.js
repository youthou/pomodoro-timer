const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pomodoro', {
  showNotification: (title, body) => ipcRenderer.invoke('show-notification', title, body),
  setAlwaysOnTop: (flag) => ipcRenderer.invoke('set-always-on-top', flag),
  getAlwaysOnTop: () => ipcRenderer.invoke('get-always-on-top'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  updateTrayTooltip: (text) => ipcRenderer.invoke('update-tray-tooltip', text),
  onSyncAlwaysOnTop: (cb) => ipcRenderer.on('sync-always-on-top', (_, flag) => cb(flag))
});
