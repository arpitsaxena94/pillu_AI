const { app, BrowserWindow, shell, ipcMain, Notification, Tray, Menu, nativeImage, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

const { spawn } = require('child_process');

function writeDiagnostic(label, detail) {
  try {
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'pillu-electron.log');
    const value = detail instanceof Error ? (detail.stack || detail.message) : (typeof detail === 'string' ? detail : JSON.stringify(detail));
    fs.appendFileSync(file, '[' + new Date().toISOString() + '] ' + label + ': ' + value + '\\r\\n');
  } catch (_) {}
}
process.on('uncaughtException', (error) => {
  writeDiagnostic('UNCAUGHT_EXCEPTION', error);
  try { require('electron').dialog.showErrorBox('Pillu AI error', String(error?.stack || error)); } catch (_) {}
});
process.on('unhandledRejection', (reason) => writeDiagnostic('UNHANDLED_REJECTION', reason));

const APP_URL = 'https://pillu-ai.onrender.com/';
const API_URL = APP_URL.replace(/\/$/, '');
const isBackgroundMode = process.argv.includes('--background');
let mainWindow = null;
let tray = null;
let quitting = false;
let workerTimer = null;
let workerBusy = false;
let workerStarted = false;
let authToken = null;
let authExpiry = 0;
let dreamoriaBridgeToken = null;
let dreamoriaBridgeExpiry = 0;

app.setAppUserModelId('com.pilluai.desktop');

function configPath() { return path.join(app.getPath('userData'), 'pillu-desktop-config.json'); }
function statePath() { return path.join(app.getPath('userData'), 'pillu-background-state.json'); }
function readJson(file, fallback = {}) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2), { mode: 0o600 });
}
function readConfig() { return readJson(configPath(), {}); }
function saveConfig(value) { writeJson(configPath(), value); }

function showWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) { createWindow(); return; }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createTray() {
  if (tray) return;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 192 192"><rect width="192" height="192" rx="42" fill="#163b75"/><path d="M44 78 31 31l48 25q17-7 34 0l48-25-13 47q12 17 5 39-12 40-61 40T31 117q-6-22 13-39Z" fill="#f3c96f"/><circle cx="68" cy="103" r="8" fill="#17315a"/><circle cx="124" cy="103" r="8" fill="#17315a"/><path d="M83 124q13 13 26 0" fill="none" stroke="#17315a" stroke-width="7" stroke-linecap="round"/></svg>';
  const icon = nativeImage.createFromDataURL('data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'));
  tray = new Tray(icon);
  tray.setToolTip('Pillu AI — background alerts enabled');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Pillu AI', click: showWindow },
    { type: 'separator' },
    { label: 'Close Pillu window (alerts continue)', click: () => mainWindow?.hide() },
    { label: 'Quit Pillu window', click: () => { quitting = true; app.quit(); } }
  ]));
  tray.on('double-click', showWindow);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 920, minWidth: 900, minHeight: 650,
    show: true, title: 'Pillu AI', autoHideMenuBar: true,
    backgroundColor: '#f7f8fc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false, contextIsolation: true, sandbox: true,
      backgroundThrottling: false
    }
  });
  // Use a normal Chrome-on-Windows user agent. Some CDN/security layers reject Electron's default UA.
  mainWindow.webContents.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    const info = { errorCode, errorDescription, validatedURL, isMainFrame };
    console.error('Pillu Chromium navigation diagnostic:', info);
    writeDiagnostic('DID_FAIL_LOAD', info);
  });
  mainWindow.webContents.on('render-process-gone', (_event, details) => writeDiagnostic('RENDER_PROCESS_GONE', details));
  mainWindow.webContents.on('console-message', (_event, details) => {
    if (details.level >= 2) writeDiagnostic('RENDERER_CONSOLE', details);
  });
  mainWindow.webContents.on('did-finish-load', () => writeDiagnostic('DID_FINISH_LOAD', mainWindow.webContents.getURL()));
  mainWindow.webContents.on('did-start-loading', () => writeDiagnostic('DID_START_LOADING', mainWindow.webContents.getURL()));
  app.on('child-process-gone', (_event, details) => writeDiagnostic('CHILD_PROCESS_GONE', details));
  // Show a usable window immediately; never leave the app invisible while Render wakes up.
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3 || !mainWindow || mainWindow.isDestroyed()) return;
    console.error('Pillu page load failed:', errorCode, errorDescription, validatedURL);
    const retryUrl = APP_URL.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    const page = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pillu AI</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f8fc;color:#18345e;font:16px Segoe UI,Arial}.box{max-width:520px;padding:36px;text-align:center;background:white;border-radius:22px;box-shadow:0 12px 40px #18345e18}button{border:0;border-radius:12px;padding:13px 24px;background:#2456a6;color:white;font-weight:600;cursor:pointer}p{color:#66758d;line-height:1.6}</style></head><body><div class="box"><h1>Pillu AI</h1><p>Server se connection nahi ho pa raha. Internet check karein; Render server start hone mein thoda samay lag sakta hai.</p><button onclick="location.href=' + JSON.stringify(retryUrl) + '">Retry connection</button><p>Window open rahegi. Aap dobara Retry kar sakte hain.</p></div><script>setTimeout(()=>{location.href=' + JSON.stringify(retryUrl) + '},15000)</script></body></html>';
    mainWindow.loadURL('data:text/html;charset=UTF-8,' + encodeURIComponent(page)).catch(err => console.error('Pillu recovery page failed:', err));
    mainWindow.show();
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.loadURL(APP_URL).catch(error => console.error('Pillu window navigation failed:', error));
  mainWindow.show();
}
function showNativeNotification(title, body) {
  if (!Notification.isSupported()) throw new Error('Windows notifications are not supported.');
  const notification = new Notification({ title: String(title || 'Pillu AI').slice(0, 120), body: String(body || '').slice(0, 500), silent: true });
  notification.on('click', showWindow);
  notification.show();
}

function runWindowsAudio(preferences, message) {
  const soundOn = preferences.soundOn !== false;
  const voiceOn = preferences.voiceOn !== false;
  if (!soundOn && !voiceOn) return;
  const ringtonePath = preferences.ringtonePath && fs.existsSync(preferences.ringtonePath) ? preferences.ringtonePath : '';
  const soundScript = soundOn
    ? (ringtonePath
      ? "$p=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('" + Buffer.from(ringtonePath).toString('base64') + "')); try { Add-Type -AssemblyName PresentationCore; $m=New-Object System.Windows.Media.MediaPlayer; $m.Open([Uri]::new($p)); Start-Sleep -Milliseconds 500; $m.Play(); Start-Sleep -Seconds 12; $m.Close() } catch { [System.Media.SystemSounds]::Asterisk.Play() }"
      : "[System.Media.SystemSounds]::Asterisk.Play()")
    : '';
  const text64 = Buffer.from(String(message || 'Pillu AI reminder')).toString('base64');
  const gender = preferences.voiceStyle === 'anime-boy' ? 'Male' : 'Female';
  const voiceScript = voiceOn
    ? "$t=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('" + text64 + "')); try { Add-Type -AssemblyName System.Speech -ErrorAction Stop; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; $v=$s.GetInstalledVoices() | Where-Object {$_.Enabled -and $_.VoiceInfo.Gender.ToString() -eq '" + gender + "'} | Select-Object -First 1; if($v){$s.SelectVoice($v.VoiceInfo.Name)}; $s.Rate=" + (gender === 'Female' ? '1' : '-1') + "; $s.Volume=100; $s.Speak($t); $s.Dispose() } catch { try { $sp=New-Object -ComObject SAPI.SpVoice; $sp.Volume=100; $sp.Speak($t) | Out-Null } catch { [System.Media.SystemSounds]::Exclamation.Play() } }"
    : '';
  const script = [soundScript, voiceScript].filter(Boolean).join('; ');
  if (!script) return;
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script], { windowsHide: true, detached: true, stdio: 'ignore' });
  child.on('error', (error) => console.error('Pillu audio process failed to start:', error));
  child.unref();
}

async function loginForWorker(credentials) {
  const response = await fetch(API_URL + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials), signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error('Pillu login failed (HTTP ' + response.status + ').');
  const data = await response.json();
  authToken = data.token;
  authExpiry = Date.now() + Math.max(60, Number(data.expiresIn || 43200) - 120) * 1000;
  return authToken;
}

async function apiForWorker(endpoint, credentials) {
  if (!authToken || Date.now() >= authExpiry) await loginForWorker(credentials);
  let response = await fetch(API_URL + endpoint, {
    headers: { Authorization: 'Bearer ' + authToken },
    signal: AbortSignal.timeout(12000)
  });
  if (response.status === 401) {
    await loginForWorker(credentials);
    response = await fetch(API_URL + endpoint, {
      headers: { Authorization: 'Bearer ' + authToken },
      signal: AbortSignal.timeout(12000)
    });
  }
  if (!response.ok) throw new Error(endpoint + ' returned HTTP ' + response.status);
  return response.status === 204 ? null : response.json();
}

function isDue(value) {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) && d.getTime() <= Date.now();
}

function taskDueAt(date) {
  if (!date) return null;
  const d = new Date(String(date).slice(0, 10) + 'T09:00:00');
  return Number.isNaN(d.getTime()) ? null : d;
}

async function processDueItems(config, credentials) {
  const [reminders, tasks, events, notes] = await Promise.all([
    apiForWorker('/api/reminders', credentials),
    apiForWorker('/api/tasks', credentials),
    apiForWorker('/api/events', credentials),
    apiForWorker('/api/notes', credentials)
  ]);
  const state = readJson(statePath(), { fired: {} });
  if (!state.fired || typeof state.fired !== 'object') state.fired = {};
  const fired = state.fired;
  const now = Date.now();
  const staleCutoff = now - 24 * 60 * 60 * 1000;

  async function fire(key, title, body, voice) {
    if (fired[key]) return false;
    fired[key] = new Date().toISOString();
    const keys = Object.keys(fired);
    if (keys.length > 1000) for (const old of keys.slice(0, keys.length - 1000)) delete fired[old];
    writeJson(statePath(), state);
    showNativeNotification(title, body);
    if (!config.bluetoothOnly || config.bluetoothConnected) runWindowsAudio(config, voice || body || title);
    return true;
  }

  for (const reminder of reminders || []) {
    if (reminder.enabled === false || reminder.completed) continue;
    // The server's mobile-push scheduler may already have advanced a repeating reminder.
    // lastTriggeredAt preserves that occurrence so the Windows helper can still announce it.
    const triggerValue = reminder.lastTriggeredAt || reminder.remindAt;
    if (!isDue(triggerValue)) continue;
    const when = new Date(triggerValue).getTime();
    const serverAlreadyAdvanced = Boolean(reminder.lastTriggeredAt && reminder.remindAt && new Date(reminder.remindAt).getTime() > when);
    const key = 'reminder:' + reminder.id + ':' + when;
    if (await fire(key, 'Pillu Reminder 🔔', reminder.title, reminder.voiceMessage || reminder.title)) {
      const repeat = String(reminder.repeatType || 'NONE').toUpperCase();
      try {
        if (['FIVE_MINUTES', 'HOURLY', 'DAILY', 'WEEKLY'].includes(repeat)) {
          if (!serverAlreadyAdvanced) {
            const interval = repeat === 'FIVE_MINUTES' ? 300000 : repeat === 'HOURLY' ? 3600000 : repeat === 'DAILY' ? 86400000 : 604800000;
            let next = when + interval;
            while (next <= Date.now()) next += interval;
            const response = await fetch(API_URL + '/api/reminders/' + reminder.id, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + authToken },
              body: JSON.stringify({ title: reminder.title, remindAt: new Date(next).toISOString(), repeatType: repeat, voiceMessage: reminder.voiceMessage || '', linkedType: reminder.linkedType || '', linkedId: reminder.linkedId == null ? '' : String(reminder.linkedId) }),
              signal: AbortSignal.timeout(12000)
            });
            if (!response.ok) throw new Error('Could not reschedule reminder (HTTP ' + response.status + ')');
          }
        } else {
          const response = await fetch(API_URL + '/api/reminders/' + reminder.id + '/complete', {
            method: 'PATCH', headers: { Authorization: 'Bearer ' + authToken }, signal: AbortSignal.timeout(12000)
          });
          if (!response.ok) throw new Error('Could not complete reminder (HTTP ' + response.status + ')');
        }
      } catch (error) {
        delete fired[key];
        writeJson(statePath(), state);
        throw error;
      }
    }
  }

  for (const task of tasks || []) {
    if (task.completed || !task.dueDate) continue;
    const due = taskDueAt(task.dueDate);
    if (!due || due.getTime() > now || due.getTime() < staleCutoff) continue;
    await fire('task:' + task.id + ':' + task.dueDate, 'Pillu Task due ✅', task.title, 'Task reminder: ' + task.title);
  }
  for (const event of events || []) {
    if (!event.startsAt || !isDue(event.startsAt)) continue;
    const due = new Date(event.startsAt).getTime();
    if (due < staleCutoff) continue;
    await fire('event:' + event.id + ':' + due, 'Pillu Calendar event 📅', event.title, 'Calendar event: ' + event.title);
  }
  for (const note of notes || []) {
    if (!note.reminderAt || !isDue(note.reminderAt)) continue;
    const due = new Date(note.reminderAt).getTime();
    if (due < staleCutoff) continue;
    await fire('note:' + note.id + ':' + due, 'Pillu Note reminder 📝', note.title || 'Your note', 'Note reminder: ' + (note.title || note.content || 'Your note'));
  }
}

async function loginDreamoriaForWorker(config) {
  if (!config.encryptedDreamoriaCredentials || !safeStorage.isEncryptionAvailable()) return null;
  let credentials;
  try { credentials = JSON.parse(safeStorage.decryptString(Buffer.from(config.encryptedDreamoriaCredentials, 'base64'))); }
  catch { throw new Error('Saved Dreamoria credentials could not be decrypted. Sign in again in Pillu.'); }
  const base = String(credentials.baseUrl || config.dreamoriaBaseUrl || '').replace(/\/+$/, '');
  if (!base || !credentials.username || !credentials.password) return null;
  const response = await fetch(base + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: credentials.username, password: credentials.password }),
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error('Dreamoria sign-in failed (HTTP ' + response.status + ').');
  const data = await response.json();
  if (!data.bridgeToken) throw new Error('Dreamoria did not return a bridge token.');
  dreamoriaBridgeToken = data.bridgeToken;
  dreamoriaBridgeExpiry = Date.now() + 25 * 60 * 1000;
  return { base, token: dreamoriaBridgeToken };
}

async function processDreamoriaNotifications(config) {
  if (config.dreamoriaAlertsEnabled === false || !config.encryptedDreamoriaCredentials) return;
  let connection = null;
  if (!dreamoriaBridgeToken || Date.now() >= dreamoriaBridgeExpiry) connection = await loginDreamoriaForWorker(config);
  else {
    let credentials;
    try { credentials = JSON.parse(safeStorage.decryptString(Buffer.from(config.encryptedDreamoriaCredentials, 'base64'))); }
    catch { return; }
    connection = { base: String(credentials.baseUrl || config.dreamoriaBaseUrl || '').replace(/\/+$/, ''), token: dreamoriaBridgeToken };
  }
  if (!connection?.base || !connection.token) return;
  const headers = { Authorization: 'Bearer ' + connection.token, Accept: 'application/json' };
  const request = async (path) => {
    let response = await fetch(connection.base + path, { headers, signal: AbortSignal.timeout(12000) });
    if (response.status === 401) {
      connection = await loginDreamoriaForWorker(config);
      if (!connection) return null;
      headers.Authorization = 'Bearer ' + connection.token;
      response = await fetch(connection.base + path, { headers, signal: AbortSignal.timeout(12000) });
    }
    if (!response.ok) throw new Error('Dreamoria notifications returned HTTP ' + response.status + '.');
    return response.json();
  };
  const state = readJson(statePath(), { fired: {} });
  if (state.dreamoriaCursor == null) {
    const latest = await request('/api/pillu-bridge/notifications/latest');
    state.dreamoriaCursor = Number(latest?.latestId) || 0;
    writeJson(statePath(), state);
    return;
  }
  const events = await request('/api/pillu-bridge/notifications?afterId=' + Number(state.dreamoriaCursor || 0));
  let cursor = Number(state.dreamoriaCursor || 0);
  for (const event of Array.isArray(events) ? events : []) {
    cursor = Math.max(cursor, Number(event.id) || 0);
    if (config.dreamoriaCharacterId && String(event.characterId) !== String(config.dreamoriaCharacterId)) continue;
    const name = String(event.characterName || 'Dreamoria character');
    const body = String(event.body || 'A new story moment is waiting.').slice(0, 240);
    showNativeNotification(name + ' · ' + String(event.title || 'Dreamoria update'), body);
    if (!config.bluetoothOnly || config.bluetoothConnected) runWindowsAudio(config, name + ' says: ' + body);
  }
  if (cursor > Number(state.dreamoriaCursor || 0)) {
    state.dreamoriaCursor = cursor;
    writeJson(statePath(), state);
  }
}

async function startBackgroundWorker() {
  if (workerStarted) return;
  if (process.platform !== 'win32') { app.quit(); return; }
  if (!safeStorage.isEncryptionAvailable()) { if (isBackgroundMode) app.quit(); return; }
  let config = readConfig();
  // The notification worker must never terminate the interactive desktop app.
  // Only a dedicated --background process may quit when background alerts are disabled.
  if (!config.encryptedCredentials || config.backgroundEnabled === false) {
    if (isBackgroundMode) app.quit();
    return;
  }
  let credentials;
  try {
    credentials = JSON.parse(safeStorage.decryptString(Buffer.from(config.encryptedCredentials, 'base64')));
  } catch { if (isBackgroundMode) app.quit(); return; }
  if (!credentials?.username || !credentials?.password) { if (isBackgroundMode) app.quit(); return; }
  const tick = async () => {
    if (workerBusy) return;
    workerBusy = true;
    try {
      config = readConfig();
      if (!config.encryptedCredentials || config.backgroundEnabled === false) {
        if (workerTimer) clearInterval(workerTimer);
        workerTimer = null;
        workerStarted = false;
        if (isBackgroundMode) app.quit();
        return;
      }
      await processDueItems(config, credentials);
      await processDreamoriaNotifications(config);
    } catch (error) {
      console.warn('Pillu background alert check failed:', error.message || error);
    } finally { workerBusy = false; }
  };
  workerStarted = true;
  await tick();
  workerTimer = setInterval(tick, 15000);
  app.on('before-quit', () => { if (workerTimer) clearInterval(workerTimer); });
}

ipcMain.handle('pillu:notifications-supported', () => Notification.isSupported());
ipcMain.handle('pillu:show-notification', (_event, payload = {}) => {
  showNativeNotification(payload.title || 'Pillu AI', payload.body || '');
  return true;
});
ipcMain.handle('pillu:test-voice', (_event, payload = {}) => {
  runWindowsAudio({ soundOn: false, voiceOn: true, voiceStyle: payload.voiceStyle || 'anime-girl' }, payload.text || 'Hello! Main Windy hoon. Ye tumhara voice test hai.');
  return true;
});
ipcMain.handle('pillu:test-alert', (_event, payload = {}) => {
  showNativeNotification(payload.title || 'Pillu AI Test', payload.body || 'Windows notification test');
  if (payload.voiceOn !== false) runWindowsAudio({ soundOn: true, voiceOn: true, voiceStyle: payload.voiceStyle || 'anime-girl' }, payload.voiceText || payload.body || 'Hello! Main Windy hoon.');
  return true;
});
ipcMain.on('pillu:show-window', showWindow);
ipcMain.handle('pillu:save-dreamoria-account', (_event, payload = {}) => {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows secure credential storage unavailable.');
  const config = readConfig();
  const account = { baseUrl: String(payload.baseUrl || '').replace(/\/+$/, ''), username: String(payload.username || ''), password: String(payload.password || '') };
  if (!account.baseUrl.startsWith('https://') || !account.username || !account.password) throw new Error('Dreamoria URL, username and password are required.');
  config.encryptedDreamoriaCredentials = safeStorage.encryptString(JSON.stringify(account)).toString('base64');
  config.dreamoriaBaseUrl = account.baseUrl;
  if (config.dreamoriaAlertsEnabled === undefined) config.dreamoriaAlertsEnabled = true;
  saveConfig(config);
  startBackgroundWorker();
  return { saved: true };
});
ipcMain.handle('pillu:save-dreamoria-preferences', (_event, payload = {}) => {
  const config = readConfig();
  if (payload.enabled !== undefined) config.dreamoriaAlertsEnabled = Boolean(payload.enabled);
  if (payload.baseUrl) config.dreamoriaBaseUrl = String(payload.baseUrl).replace(/\/+$/, '');
  if (payload.characterId !== undefined) config.dreamoriaCharacterId = String(payload.characterId || '');
  saveConfig(config);
  return { saved: true };
});
ipcMain.handle('pillu:clear-dreamoria-account', () => {
  const config = readConfig();
  delete config.encryptedDreamoriaCredentials;
  config.dreamoriaAlertsEnabled = false;
  saveConfig(config);
  dreamoriaBridgeToken = null;
  dreamoriaBridgeExpiry = 0;
  return true;
});
ipcMain.handle('pillu:save-account', (_event, payload = {}) => {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows secure credential storage unavailable.');
  const config = readConfig();
  config.encryptedCredentials = safeStorage.encryptString(JSON.stringify({ username: String(payload.username || ''), password: String(payload.password || '') })).toString('base64');
  config.backgroundEnabled = true;
  saveConfig(config);
  if (process.platform === 'win32' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, args: ['--background'] });
  startBackgroundWorker();
  return { saved: true, startupEnabled: true, workerStarted: true };
});
ipcMain.handle('pillu:clear-account', () => {
  const config = readConfig();
  delete config.encryptedCredentials;
  config.backgroundEnabled = false;
  saveConfig(config);
  if (process.platform === 'win32' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: false });
  return true;
});
ipcMain.handle('pillu:save-preferences', (_event, preferences = {}) => {
  const config = readConfig();
  for (const key of ['soundOn', 'voiceOn', 'voiceStyle', 'bluetoothOnly', 'bluetoothConnected', 'ringtone']) {
    if (preferences[key] !== undefined) config[key] = preferences[key];
  }
  saveConfig(config);
  return true;
});
ipcMain.handle('pillu:save-ringtone', (_event, payload = {}) => {
  const raw = String(payload.base64 || '');
  if (!raw || raw.length > 14 * 1024 * 1024) throw new Error('Ringtone file missing or too large (max 10 MB).');
  const ext = path.extname(String(payload.name || 'ringtone.wav')).toLowerCase();
  const allowed = ['.wav', '.mp3', '.wma'];
  if (!allowed.includes(ext)) throw new Error('Use WAV, MP3 or WMA ringtone for Windows background alerts.');
  const target = path.join(app.getPath('userData'), 'pillu-custom-ringtone' + ext);
  fs.writeFileSync(target, Buffer.from(raw, 'base64'));
  const config = readConfig();
  config.ringtonePath = target;
  config.ringtone = 'custom';
  saveConfig(config);
  return { saved: true, name: path.basename(target) };
});
ipcMain.handle('pillu:enable-background', () => {
  const config = readConfig();
  if (!config.encryptedCredentials) throw new Error('Pehle Pillu AI mein login karein.');
  config.backgroundEnabled = true;
  saveConfig(config);
  if (process.platform === 'win32' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, args: ['--background'] });
  startBackgroundWorker();
  return { enabled: true, startsWithWindows: true, workerStarted: true };
});
ipcMain.handle('pillu:disable-background', () => {
  const config = readConfig();
  config.backgroundEnabled = false;
  saveConfig(config);
  if (process.platform === 'win32' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: false });
  return { enabled: false };
});

app.on('render-process-gone', (_event, webContents, details) => writeDiagnostic('APP_RENDER_PROCESS_GONE', details));
app.on('child-process-gone', (_event, details) => writeDiagnostic('APP_CHILD_PROCESS_GONE', details));
app.whenReady().then(() => {
  writeDiagnostic('APP_READY', { isBackgroundMode, platform: process.platform, version: app.getVersion() });
  if (isBackgroundMode) { startBackgroundWorker(); return; }
  // Create the main window first. A tray/icon initialization error must never
  // prevent the desktop app from opening.
  createWindow();
  try {
    createTray();
  } catch (error) {
    console.error('Pillu tray initialization failed; continuing without tray:', error);
  }
  try {
    startBackgroundWorker();
  } catch (error) {
    console.error('Pillu background worker startup failed; main window will remain open:', error);
  }
  app.on('activate', showWindow);
}).catch(error => {
  console.error('Pillu desktop startup failed:', error);
  try {
    const { dialog } = require('electron');
    dialog.showErrorBox('Pillu AI could not start', String(error?.stack || error));
  } catch (_) {}
  app.quit();
});
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { if (process.platform !== 'darwin' && (process.platform !== 'win32' || quitting)) app.quit(); });
