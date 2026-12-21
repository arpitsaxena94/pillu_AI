const { app, BrowserWindow, shell, ipcMain, Notification, Tray, Menu, nativeImage } = require('electron');

const APP_URL = 'https://pillu-ai.onrender.com/';
let mainWindow = null;
let tray = null;
let quitting = false;

app.setAppUserModelId('com.pilluai.desktop');

function showWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createTray() {
  if (tray) return;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 192 192"><rect width="192" height="192" rx="42" fill="#163b75"/><path d="M44 78 31 31l48 25q17-7 34 0l48-25-13 47q12 17 5 39-12 40-61 40T31 117q-6-22 13-39Z" fill="#f3c96f"/><circle cx="68" cy="103" r="8" fill="#17315a"/><circle cx="124" cy="103" r="8" fill="#17315a"/><path d="M83 124q13 13 26 0" fill="none" stroke="#17315a" stroke-width="7" stroke-linecap="round"/></svg>';
  const icon = nativeImage.createFromDataURL('data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'));
  tray = new Tray(icon);
  tray.setToolTip('Pillu AI — notifications active');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Pillu AI', click: showWindow },
    { type: 'separator' },
    { label: 'Quit Pillu AI', click: () => { quitting = true; app.quit(); } }
  ]));
  tray.on('double-click', showWindow);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 650,
    show: false,
    title: 'Pillu AI',
    autoHideMenuBar: true,
    backgroundColor: '#f7f8fc',
    webPreferences: {
      preload: require('path').join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('close', (event) => {
    if (!quitting && process.platform === 'win32') {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.loadURL(APP_URL);
}

ipcMain.handle('pillu:notifications-supported', () => Notification.isSupported());
ipcMain.handle('pillu:show-notification', (_event, payload = {}) => {
  if (!Notification.isSupported()) throw new Error('Windows notifications are not supported on this system.');
  const notification = new Notification({
    title: String(payload.title || 'Pillu AI').slice(0, 120),
    body: String(payload.body || '').slice(0, 500),
    silent: false
  });
  notification.on('click', showWindow);
  notification.show();
  return true;
});
ipcMain.on('pillu:show-window', showWindow);

app.whenReady().then(() => {
  createTray();
  createWindow();
  app.on('activate', showWindow);
});

app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && (process.platform !== 'win32' || quitting)) app.quit();
});
