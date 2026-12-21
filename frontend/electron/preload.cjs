const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pilluDesktop', {
  isElectron: true,
  platform: 'windows',
  notificationsSupported: () => ipcRenderer.invoke('pillu:notifications-supported'),
  showNotification: (title, body) => ipcRenderer.invoke('pillu:show-notification', { title, body }),
  showWindow: () => ipcRenderer.send('pillu:show-window')
});
