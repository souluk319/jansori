'use strict';
// Electron main process: tray icon, clipboard watch, small window. Sync logic lives in src/core.
const { app, Tray, Menu, BrowserWindow, clipboard, ClipboardItem, nativeImage, safeStorage, shell, ipcMain, Notification } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { signIn, TokenManager } = require('./core/oauth');
const { DriveStore } = require('./core/drive');
const { SyncEngine } = require('./core/sync');

const WATCH_MS = 800;
const POLL_MS = 4000;
const SMOKE = process.env.CLIPSYNC_SMOKE === '1'; // headless start-up check, no network

let tray, win, engine, tokens;
let session = null; // { refreshToken, accessToken, expiresAt, email }
let timers = [];
let lastError = '';

const userFile = (name) => path.join(app.getPath('userData'), name);

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function loadSettings() {
  const s = readJson(userFile('settings.json'), {});
  const settings = { keep: 5, autoApply: true, paused: false, openAtLogin: false, ...s };
  if (!settings.deviceId) settings.deviceId = `${process.platform}-${crypto.randomBytes(4).toString('hex')}`;
  writeJson(userFile('settings.json'), settings);
  return settings;
}
let settings;

/** OAuth client from config.local.json next to the app, or in the user data folder. */
function loadClient() {
  for (const p of [userFile('config.json'), path.join(__dirname, '..', 'config.local.json')]) {
    const c = readJson(p, null);
    if (c?.clientId) return c;
  }
  return null;
}

// Refresh token stays encrypted with the OS (macOS Keychain / Windows DPAPI) via safeStorage.
function saveSession(s) {
  const file = userFile('session.bin');
  if (!s) { fs.rmSync(file, { force: true }); return; }
  if (!safeStorage.isEncryptionAvailable()) { lastError = 'OS encryption not available; not keeping the sign-in'; return; }
  fs.writeFileSync(file, safeStorage.encryptString(JSON.stringify({ refreshToken: s.refreshToken, email: s.email })));
}
function loadSession() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return null;
    return JSON.parse(safeStorage.decryptString(fs.readFileSync(userFile('session.bin'))));
  } catch { return null; }
}

// ---- clipboard ----
// Electron 44+ clipboard is async and W3C-style (read/write ClipboardItem). Images come out as
// PNG, but the same picture re-encodes to different PNG bytes after every round trip (seen on
// Linux/Xvfb), so images are keyed by their pixels; otherwise they would bounce between machines.
const pngKeys = new Map(); // sha256(png bytes) -> pixel key, small cache
function imageKey(img) {
  const { width, height } = img.getSize();
  return crypto.createHash('sha256').update(`image:${width}x${height}\0`).update(img.toBitmap()).digest('hex');
}
function pixelKeyOfPng(png) {
  const byteHash = crypto.createHash('sha256').update(png).digest('hex');
  let key = pngKeys.get(byteHash);
  if (!key) {
    key = imageKey(nativeImage.createFromBuffer(png));
    if (pngKeys.size > 20) pngKeys.clear();
    pngKeys.set(byteHash, key);
  }
  return key;
}
// Copies that password managers mark as "don't record". Raw platform format names are read through
// Electron's osclipboard type; whether each name is visible on real macOS/Windows is not tested yet.
const CONCEALED_NATIVE = process.platform === 'darwin'
  ? ['org.nspasteboard.ConcealedType', 'org.nspasteboard.TransientType']
  : process.platform === 'win32' ? ['ExcludeClipboardContentFromMonitorProcessing', 'CanIncludeInClipboardHistory'] : [];
async function concealedFormats() {
  const found = [];
  for (const f of CONCEALED_NATIVE) {
    try { if (await clipboard.has(`electron application/osclipboard;format="${f}"`)) found.push(f); } catch { /* not supported */ }
  }
  return found;
}
async function readLocalClip() {
  const [item] = await clipboard.read();
  if (!item) return null;
  const formats = [...item.types, ...(await concealedFormats())];
  if (item.types.includes('image/png')) {
    const png = Buffer.from(await (await item.getType('image/png')).arrayBuffer());
    return { kind: 'image', data: png, hash: pixelKeyOfPng(png), formats };
  }
  if (item.types.includes('text/plain')) return { kind: 'text', data: await (await item.getType('text/plain')).text(), formats };
  return null; // files, html-only and other kinds are not shared in v1
}
async function writeLocalClip(clip) {
  if (clip.kind === 'image') {
    await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(clip.data)], { type: 'image/png' }) })]);
    return pixelKeyOfPng(clip.data);
  }
  await clipboard.writeText(clip.data);
  return null;
}

// ---- sync wiring ----
function startSync() {
  stopSync();
  const client = loadClient();
  tokens = new TokenManager({
    clientId: client.clientId, clientSecret: client.clientSecret, session,
    onSignedOut: () => { session = null; saveSession(null); stopSync(); notify('구글 로그인이 만료됐어요. 다시 로그인해 주세요.'); refresh(); },
  });
  const store = new DriveStore({ getToken: () => tokens.getAccessToken() });
  engine = new SyncEngine({ store, deviceId: settings.deviceId, keep: settings.keep, autoApply: settings.autoApply, applyLocal: writeLocalClip });
  engine.paused = settings.paused;
  engine.on('recent', () => sendState());
  engine.on('notice', (m) => { lastError = m; sendState(); });
  let busy = false;
  const guard = (fn) => async () => {
    if (busy) return; busy = true;
    try { await fn(); if (lastError && !lastError.startsWith('image')) lastError = ''; } catch (e) { lastError = e.message; sendState(); } finally { busy = false; }
  };
  timers.push(setInterval(guard(async () => engine.onLocal(await readLocalClip())), WATCH_MS));
  timers.push(setInterval(guard(() => engine.poll()), POLL_MS));
  guard(() => engine.poll())();
}
function stopSync() { timers.forEach(clearInterval); timers = []; engine = null; }

async function doSignIn() {
  const client = loadClient();
  if (!client) { lastError = 'config.local.json 이 없어요 (docs/google-setup.md)'; refresh(); return; }
  try {
    const s = await signIn({ clientId: client.clientId, clientSecret: client.clientSecret, openBrowser: (u) => shell.openExternal(u) });
    session = s; saveSession(s); lastError = '';
    startSync();
  } catch (e) { lastError = `로그인 실패: ${e.message}`; }
  refresh();
}
function doSignOut() { session = null; saveSession(null); stopSync(); refresh(); }

// ---- UI ----
function notify(body) { if (Notification.isSupported()) new Notification({ title: 'ClipSync', body }).show(); }

function state() {
  return {
    signedIn: !!session, email: session?.email || null, deviceId: settings.deviceId,
    paused: settings.paused, autoApply: settings.autoApply, keep: settings.keep, openAtLogin: settings.openAtLogin,
    hasClient: !!loadClient(), error: lastError,
    recent: (engine?.recent || []).map((f) => ({ id: f.id, kind: f.kind, preview: f.preview, createdTime: f.createdTime, fromHere: f.device === settings.deviceId, size: f.size })),
  };
}
function sendState() { if (win && !win.isDestroyed()) win.webContents.send('state', state()); }
function refresh() { buildMenu(); sendState(); }

function buildMenu() {
  const items = [
    { label: session ? `로그인: ${session.email || '구글'}` : '로그인 안 됨', enabled: false },
    { label: '창 열기', click: showWindow },
    { type: 'separator' },
    { label: '일시정지', type: 'checkbox', checked: settings.paused, click: (m) => setSetting('paused', m.checked) },
    session ? { label: '로그아웃', click: doSignOut } : { label: '구글로 로그인', click: doSignIn },
    { type: 'separator' },
    { label: '종료', click: () => { app.isQuitting = true; app.quit(); } },
  ];
  tray.setContextMenu(Menu.buildFromTemplate(items));
}

function showWindow() {
  if (win && !win.isDestroyed()) { win.show(); win.focus(); return; }
  win = new BrowserWindow({
    width: 360, height: 460, resizable: false, show: false, title: 'ClipSync',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.once('ready-to-show', () => { win.show(); sendState(); });
  win.on('close', (e) => { if (!app.isQuitting) { e.preventDefault(); win.hide(); } }); // keep running in the tray
}

function setSetting(key, value) {
  settings[key] = value;
  writeJson(userFile('settings.json'), settings);
  if (key === 'paused' && engine) engine.paused = value;
  if (key === 'autoApply' && engine) engine.autoApply = value;
  if (key === 'keep' && engine) { engine.setKeep(value); settings.keep = engine.keep; }
  if (key === 'openAtLogin') app.setLoginItemSettings({ openAtLogin: !!value });
  refresh();
}

ipcMain.handle('get-state', () => state());
ipcMain.handle('sign-in', () => doSignIn());
ipcMain.handle('sign-out', () => doSignOut());
ipcMain.handle('set-setting', (_e, key, value) => {
  if (!['paused', 'autoApply', 'keep', 'openAtLogin'].includes(key)) return;
  setSetting(key, value);
});
ipcMain.handle('copy-clip', async (_e, id) => {
  const f = engine?.recent.find((x) => x.id === id);
  if (f) await engine.apply(f);
});

// ---- app ----
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', showWindow);
app.on('window-all-closed', (e) => e.preventDefault?.()); // stay alive in the tray

app.whenReady().then(() => {
  if (process.platform === 'darwin') app.dock?.hide();
  settings = loadSettings();
  const icon = process.platform === 'darwin'
    ? nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'trayTemplate.png'))
    : nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'tray-color.png'));
  if (process.platform === 'darwin') icon.setTemplateImage(true);
  tray = new Tray(icon);
  tray.setToolTip('ClipSync');
  tray.on('click', showWindow);
  session = loadSession();
  refresh();
  if (SMOKE) { runSmoke(); return; }
  if (session && loadClient()) startSync();
  else if (!session) showWindow();
});

// ---- headless start-up check (CLIPSYNC_SMOKE=1): no network, no sign-in ----
async function runSmoke() {
  const out = { tray: !!tray };
  // Clipboard round trip on this OS: text, then an image keyed by pixels.
  await clipboard.writeText('clipsync smoke 한글');
  out.text = (await readLocalClip())?.data === 'clipsync smoke 한글';
  const png = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'tray-color.png')).toPNG();
  const key = await writeLocalClip({ kind: 'image', data: png });
  const read = await readLocalClip();
  out.imageBytesChanged = !read.data.equals(png);
  out.imageKeyStable = read.kind === 'image' && read.hash === key;
  // Window, optionally with fake signed-in data to see the list view.
  if (process.env.CLIPSYNC_SMOKE_FAKE === '1') {
    session = { email: 'me@example.com' };
    engine = { recent: [
      { id: 'a', kind: 'text', preview: '회의 링크 https://meet.example.com/abc-defg-hij', createdTime: new Date().toISOString(), device: 'win-1', size: 40 },
      { id: 'b', kind: 'image', preview: '', createdTime: new Date(Date.now() - 60000).toISOString(), device: settings.deviceId, size: 182000 },
      { id: 'c', kind: 'text', preview: 'npm run build && npm test', createdTime: new Date(Date.now() - 300000).toISOString(), device: settings.deviceId, size: 25 },
    ] };
  }
  showWindow();
  setTimeout(async () => {
    out.window = !!win;
    if (process.env.CLIPSYNC_SMOKE_SHOT && win) fs.writeFileSync(process.env.CLIPSYNC_SMOKE_SHOT, (await win.webContents.capturePage()).toPNG());
    console.log(`SMOKE ${JSON.stringify(out)}`);
    app.isQuitting = true; app.quit();
  }, 2500);
}
