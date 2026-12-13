// Prima Draw Plus V2 for Windows: the same drawing app as the web version, in its own window.
const { app, BrowserWindow, protocol, net, shell, session, ipcMain, dialog } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

// More memory for big canvases (5000 px), and keep working at full speed when the window is in the background
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=8192');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

// The app is served from app://prima/ so its saved drawings live in one fixed place
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

const ROOT = path.join(__dirname, 'web');

function createWindow() {
  const win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 800, minHeight: 600,
    backgroundColor: '#3a3a3a', autoHideMenuBar: true, show: false,
    icon: path.join(__dirname, 'icon.png'),
    title: 'Prima Draw Plus V2',
    webPreferences: { backgroundThrottling: false, spellcheck: false, preload: path.join(__dirname, 'preload.js') }
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadURL('app://prima/index.html');
  // links to other websites open in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => { if (!url.startsWith('app://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); shell.openExternal(url); } });
  // F11 full screen, F12 tools for checking problems
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.key === 'F12') { win.webContents.toggleDevTools(); e.preventDefault(); }
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('app', (req) => {
      const u = new URL(req.url);
      let p = decodeURIComponent(u.pathname); if (p === '/' || p === '') p = '/index.html';
      const f = path.normalize(path.join(ROOT, p));
      if (!f.startsWith(ROOT)) return new Response('Not found', { status: 404 });
      return net.fetch(pathToFileURL(f).toString());
    });
    // saving a picture or video asks where to put it
    session.defaultSession.on('will-download', (e, item) => { item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('pictures'), item.getFilename()) }); });
    session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(true));
    ipcMain.on('pd-mem', e => { e.returnValue = os.totalmem(); });
    // saving a picture or a timelapse: the normal Windows Save dialog, then straight to the file
    ipcMain.handle('pd-save', async (e, name, data) => {
      const win = BrowserWindow.fromWebContents(e.sender), vid = /\.(mp4|webm)$/i.test(name || '');
      const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath(vid ? 'videos' : 'pictures'), name || 'drawing') });
      if (r.canceled || !r.filePath) return '';
      await fs.promises.writeFile(r.filePath, Buffer.from(data));
      return r.filePath;
    });
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
