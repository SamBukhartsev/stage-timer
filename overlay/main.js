// Stage Timer Overlay — a fully transparent layer over a whole display, always on top of every app.
// Clicks pass through to the apps below, except over the ⚙ button or while the layout is being edited.
const { app, BrowserWindow, ipcMain, Menu, Tray, globalShortcut, nativeImage, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');

const SITE = 'https://sambukhartsev.github.io/stage-timer/';
const MAC = process.platform === 'darwin';
let cfg = { url: '', display: null, lock: false };
let win = null, setupWin = null, tray = null, editing = false, hidden = false;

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
function targetDisplay() {
  const all = screen.getAllDisplays();
  return all.find(d => d.id === cfg.display) || screen.getPrimaryDisplay();
}
function fit() {
  if (!win) return;
  const d = targetDisplay();
  win.setBounds(d.bounds);
}
function passThrough(capture) {
  if (!win) return;
  const take = !cfg.lock && (capture || editing);
  win.setIgnoreMouseEvents(!take, { forward: true });
  if (MAC) win.setFocusable(take);
}

function openOverlay() {
  const url = overlayUrl(cfg.url);
  if (!url) return openSetup();
  if (win) { win.loadURL(url); win.showInactive(); return; }
  const d = targetDisplay();
  win = new BrowserWindow({
    ...d.bounds,
    frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
    alwaysOnTop: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, focusable: false, enableLargerThanScreen: true,
    title: 'Stage Timer Overlay', icon: path.join(__dirname, 'icons', 'app.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  win.loadURL(url);
  win.webContents.setWindowOpenHandler(({ url: u }) => { if (/^https:\/\//.test(u)) shell.openExternal(u); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, u) => { if (new URL(u).origin !== new URL(url).origin) { e.preventDefault(); if (/^https:\/\//.test(u)) shell.openExternal(u); } });
  win.on('closed', () => { win = null; buildMenus(); });
  passThrough(false);
  buildMenus();
}

function openSetup() {
  if (setupWin) { setupWin.show(); setupWin.focus(); return; }
  setupWin = new BrowserWindow({
    width: 580, height: 520, resizable: false, title: 'Stage Timer Overlay',
    icon: path.join(__dirname, 'icons', 'app.png'), backgroundColor: '#0f1216',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  setupWin.setMenuBarVisibility(false);
  setupWin.loadFile(path.join(__dirname, 'setup.html'));
  setupWin.webContents.setWindowOpenHandler(({ url: u }) => { if (/^https:\/\//.test(u)) shell.openExternal(u); return { action: 'deny' }; });
  setupWin.on('closed', () => { setupWin = null; });
  if (MAC) app.focus({ steal: true });
}

function setEditing(v) {
  editing = !!v;
  if (win) { win.webContents.send('edit', editing); passThrough(editing); if (editing) { win.setFocusable(true); win.focus(); } }
  buildMenus();
}
function toggleShow() {
  if (!win) return openOverlay();
  hidden = !hidden; if (hidden) win.hide(); else win.showInactive();
  buildMenus();
}
function toggleLock() { cfg.lock = !cfg.lock; save(); passThrough(false); buildMenus(); }

function template() {
  const displays = screen.getAllDisplays();
  return [
    { label: 'Edit layout (drag the timers)', type: 'checkbox', checked: editing, accelerator: 'CmdOrCtrl+Shift+E', click: () => setEditing(!editing) },
    { label: hidden ? 'Show overlay' : 'Hide overlay', accelerator: 'CmdOrCtrl+Shift+H', click: toggleShow },
    { label: 'Lock: ignore all clicks (hides ⚙)', type: 'checkbox', checked: !!cfg.lock, accelerator: 'CmdOrCtrl+Shift+L', click: toggleLock },
    {
      label: 'Show on display', submenu: displays.map((d, i) => ({
        label: `${d.label || 'Display ' + (i + 1)} — ${d.size.width}×${d.size.height}`, type: 'radio', checked: targetDisplay().id === d.id,
        click: () => { cfg.display = d.id; save(); fit(); },
      })),
    },
    { type: 'separator' },
    { label: 'Change screen link…', click: openSetup },
    { label: 'Open admin panel in browser', click: () => shell.openExternal(adminUrl()) },
    { label: 'Reload', click: () => win && win.reload() },
    { type: 'separator' },
    { label: 'Quit Stage Timer Overlay', role: 'quit' },
  ];
}
function buildMenus() {
  if (tray) tray.setContextMenu(Menu.buildFromTemplate(template()));
  if (MAC) Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: app.name, submenu: template() }, { role: 'editMenu' }]));
  else Menu.setApplicationMenu(null);
}

ipcMain.on('mouse', (e, capture) => { if (win && e.sender === win.webContents) passThrough(!!capture); });
ipcMain.on('edit-state', (e, v) => { if (win && e.sender === win.webContents && editing !== !!v) { editing = !!v; passThrough(editing); buildMenus(); } });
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
app.on('second-instance', () => { if (win) { hidden = false; win.showInactive(); } else openSetup(); });

app.whenReady().then(() => {
  load();
  const img = nativeImage.createFromPath(path.join(__dirname, 'icons', MAC ? 'trayTemplate.png' : 'tray-win.png'));
  if (MAC) img.setTemplateImage(true);
  tray = new Tray(img); tray.setToolTip('Stage Timer Overlay');
  if (!MAC) tray.on('click', () => tray.popUpContextMenu());
  globalShortcut.register('CmdOrCtrl+Shift+E', () => setEditing(!editing));
  globalShortcut.register('CmdOrCtrl+Shift+H', toggleShow);
  globalShortcut.register('CmdOrCtrl+Shift+L', toggleLock);
  screen.on('display-metrics-changed', fit); screen.on('display-added', () => { fit(); buildMenus(); }); screen.on('display-removed', () => { fit(); buildMenus(); });
  buildMenus();
  if (cfg.url) openOverlay(); else openSetup();
});
app.on('window-all-closed', () => { /* keep running in the menu bar / tray */ });
app.on('activate', () => { if (!win) openOverlay(); });
app.on('will-quit', () => globalShortcut.unregisterAll());
