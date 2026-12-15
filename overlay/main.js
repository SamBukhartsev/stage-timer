// Stage Timer Overlay — a transparent, frameless, always-on-top window that shows a Stage Timer screen.
const { app, BrowserWindow, ipcMain, Menu, Tray, globalShortcut, nativeImage, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');

const SITE = 'https://sambukhartsev.github.io/stage-timer/';
const MAC = process.platform === 'darwin';
let cfg = { url: '', bounds: null, clickThrough: false };
let win = null, setupWin = null, tray = null;

const cfgFile = () => path.join(app.getPath('userData'), 'config.json');
function load() { try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(cfgFile(), 'utf8')) }; } catch (e) {} }
function save() { try { fs.writeFileSync(cfgFile(), JSON.stringify(cfg, null, 2)); } catch (e) {} }

// Accept a screen link (or an admin link) and turn it into a transparent screen link.
function overlayUrl(u) {
  try {
    const x = new URL(String(u).trim());
    if (!/^https?:$/.test(x.protocol)) return null;
    const m = x.hash.match(/^#\/s\/([^/]+)(\/view(\/[^/]*)?)?/);
    if (!m) return null;
    if (!m[2]) x.hash = `#/s/${m[1]}/view`;
    x.searchParams.set('clear', '1');
    return x.toString();
  } catch (e) { return null; }
}
function adminUrl() {
  try { const x = new URL(cfg.url); x.search = ''; x.hash = x.hash.replace(/\/view.*$/, ''); return x.toString(); } catch (e) { return SITE; }
}
function onScreen(b) {
  if (!b) return false;
  return screen.getAllDisplays().some(d => { const a = d.workArea; return b.x < a.x + a.width - 40 && b.x + b.width > a.x + 40 && b.y < a.y + a.height - 40 && b.y + b.height > a.y; });
}

function openOverlay() {
  const url = overlayUrl(cfg.url);
  if (!url) return openSetup();
  if (win) { win.loadURL(url); win.show(); return; }
  const b = onScreen(cfg.bounds) ? cfg.bounds : { width: 520, height: 240 };
  win = new BrowserWindow({
    ...b, minWidth: 80, minHeight: 40,
    frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
    alwaysOnTop: true, resizable: true, maximizable: false, fullscreenable: false,
    title: 'Stage Timer Overlay', icon: path.join(__dirname, 'icons', 'app.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  if (MAC) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadURL(url);
  win.webContents.setWindowOpenHandler(({ url: u }) => { if (/^https:\/\//.test(u)) shell.openExternal(u); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, u) => { if (new URL(u).origin !== new URL(url).origin) { e.preventDefault(); if (/^https:\/\//.test(u)) shell.openExternal(u); } });
  const keep = () => { if (win) { cfg.bounds = win.getBounds(); save(); } };
  win.on('moved', keep); win.on('resized', keep);
  win.on('closed', () => { win = null; buildMenus(); });
  applyClickThrough();
  buildMenus();
}

function openSetup() {
  if (setupWin) { setupWin.show(); setupWin.focus(); return; }
  setupWin = new BrowserWindow({
    width: 560, height: 500, resizable: false, title: 'Stage Timer Overlay — screen link',
    icon: path.join(__dirname, 'icons', 'app.png'), backgroundColor: '#0f1216',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  setupWin.setMenuBarVisibility(false);
  setupWin.loadFile(path.join(__dirname, 'setup.html'));
  setupWin.webContents.setWindowOpenHandler(({ url: u }) => { if (/^https:\/\//.test(u)) shell.openExternal(u); return { action: 'deny' }; });
  setupWin.on('closed', () => { setupWin = null; });
}

function applyClickThrough() {
  if (win) win.setIgnoreMouseEvents(!!cfg.clickThrough, { forward: true });
}
function toggleClickThrough() { cfg.clickThrough = !cfg.clickThrough; save(); applyClickThrough(); buildMenus(); }
function toggleShow() { if (!win) return openOverlay(); if (win.isVisible()) win.hide(); else win.showInactive(); buildMenus(); }
function resetPosition() {
  if (!win) return;
  const a = screen.getPrimaryDisplay().workArea, s = win.getSize();
  win.setBounds({ x: Math.round(a.x + (a.width - s[0]) / 2), y: Math.round(a.y + 40), width: s[0], height: s[1] });
}

function template() {
  return [
    { label: 'Change screen link…', click: openSetup },
    { type: 'separator' },
    { label: 'Click-through (lock in place)', type: 'checkbox', checked: !!cfg.clickThrough, accelerator: 'CmdOrCtrl+Shift+L', click: toggleClickThrough },
    { label: win && win.isVisible() ? 'Hide overlay' : 'Show overlay', accelerator: 'CmdOrCtrl+Shift+H', click: toggleShow },
    { label: 'Move to top centre', click: resetPosition },
    { label: 'Reload', click: () => win && win.reload() },
    { type: 'separator' },
    { label: 'Open admin panel in browser', click: () => shell.openExternal(adminUrl()) },
    { type: 'separator' },
    { label: 'Quit Stage Timer Overlay', role: 'quit' },
  ];
}
function buildMenus() {
  const t = Menu.buildFromTemplate(template());
  if (tray) tray.setContextMenu(t);
  if (MAC) Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: app.name, submenu: template() }, { role: 'editMenu' }]));
  else Menu.setApplicationMenu(null);
}

ipcMain.on('resize', (e, w, h) => {
  if (!win || e.sender !== win.webContents) return;
  w = Math.max(80, Math.min(6000, Math.round(+w || 0))); h = Math.max(40, Math.min(4000, Math.round(+h || 0)));
  const b = win.getBounds(); if (b.width === w && b.height === h) return;
  win.setBounds({ x: b.x, y: b.y, width: w, height: h }); cfg.bounds = win.getBounds(); save();
});
ipcMain.handle('get-url', () => cfg.url || '');
ipcMain.handle('set-url', (e, u) => {
  if (!overlayUrl(u)) return { ok: false, error: 'This does not look like a Stage Timer screen link. Copy it from “Share & project” in the admin panel.' };
  cfg.url = String(u).trim(); save();
  openOverlay();
  if (setupWin) setupWin.close();
  return { ok: true };
});
ipcMain.handle('site', () => SITE);

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) win.showInactive(); else openSetup(); });

app.whenReady().then(() => {
  load();
  const img = MAC
    ? nativeImage.createFromPath(path.join(__dirname, 'icons', 'trayTemplate.png'))
    : nativeImage.createFromPath(path.join(__dirname, 'icons', 'tray-win.png'));
  if (MAC) img.setTemplateImage(true);
  tray = new Tray(img); tray.setToolTip('Stage Timer Overlay');
  if (!MAC) tray.on('click', toggleShow);
  globalShortcut.register('CmdOrCtrl+Shift+L', toggleClickThrough);
  globalShortcut.register('CmdOrCtrl+Shift+H', toggleShow);
  buildMenus();
  if (cfg.url) openOverlay(); else openSetup();
});
app.on('window-all-closed', () => { /* keep running in the tray / menu bar */ });
app.on('activate', () => { if (!win) openOverlay(); });
app.on('will-quit', () => globalShortcut.unregisterAll());
