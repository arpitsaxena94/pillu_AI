const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pilluDesktop', {
  isElectron: true,
  platform: 'windows',
  notificationsSupported: () => ipcRenderer.invoke('pillu:notifications-supported'),
  showNotification: (title, body) => ipcRenderer.invoke('pillu:show-notification', { title, body }),
  testVoice: (text, voiceStyle) => ipcRenderer.invoke('pillu:test-voice', { text, voiceStyle }),
  testAlert: (payload) => ipcRenderer.invoke('pillu:test-alert', payload),
  showWindow: () => ipcRenderer.send('pillu:show-window'),
  saveDreamoriaAccount: (baseUrl, username, password) => ipcRenderer.invoke('pillu:save-dreamoria-account', { baseUrl, username, password }),
  saveDreamoriaPreferences: (preferences) => ipcRenderer.invoke('pillu:save-dreamoria-preferences', preferences),
  clearDreamoriaAccount: () => ipcRenderer.invoke('pillu:clear-dreamoria-account'),
  saveAccount: (username, password) => ipcRenderer.invoke('pillu:save-account', { username, password }),
  clearAccount: () => ipcRenderer.invoke('pillu:clear-account'),
  savePreferences: (preferences) => ipcRenderer.invoke('pillu:save-preferences', preferences),
  saveRingtone: (name, base64) => ipcRenderer.invoke('pillu:save-ringtone', { name, base64 }),
  enableBackground: () => ipcRenderer.invoke('pillu:enable-background'),
  disableBackground: () => ipcRenderer.invoke('pillu:disable-background')
});
