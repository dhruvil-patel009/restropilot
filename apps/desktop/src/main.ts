import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  net,
  Notification,
  protocol,
  session,
  shell,
  Tray,
  type IpcMainInvokeEvent,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DesktopDiagnosticsLogger } from './diagnostics';
import {
  loadDesktopPreferences,
  saveDesktopPreferences,
  type DesktopPreferences,
} from './preferences';
import {
  isAllowedExternalUrl,
  isTrustedAppUrl,
  validatePrintHtmlPayload,
} from './security';

const IS_DEV = process.env.ELECTRON_DEV === '1';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;
let splashWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
const secondaryWindows = new Set<BrowserWindow>();
let logger: DesktopDiagnosticsLogger;

function getAssetsDir(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'assets')
    : path.resolve(__dirname, '../assets');
}

function getRendererDir(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'renderer')
    : path.resolve(__dirname, '../../admin-web/dist');
}

function assertTrustedSender(event: IpcMainInvokeEvent): void {
  const url = event.senderFrame?.url ?? '';
  if (!isTrustedAppUrl(url, IS_DEV)) {
    logger?.log('WARN', 'IPC', `Rejected untrusted IPC sender: ${url}`);
    throw new Error('Unauthorized IPC sender');
  }
}

function registerAppProtocol(): void {
  const rendererDir = getRendererDir();
  protocol.handle('app', async (request) => {
    const reqUrl = new URL(request.url);
    const relPath = reqUrl.pathname === '/' ? 'index.html' : reqUrl.pathname.replace(/^\/+/, '');
    const candidate = path.normalize(path.join(rendererDir, relPath));
    const safePath = candidate.startsWith(rendererDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      ? candidate
      : path.join(rendererDir, 'index.html');
    return net.fetch(pathToFileURL(safePath).toString());
  });
}

function createSplashWindow(): void {
  splashWindow = new BrowserWindow({
    width: 440,
    height: 320,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    show: true,
    icon: path.join(getAssetsDir(), 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  void splashWindow.loadFile(path.join(getAssetsDir(), 'splash.html'));
}

function createMainWindow(): void {
  const userDataDir = app.getPath('userData');
  const prefs = loadDesktopPreferences(userDataDir);

  mainWindow = new BrowserWindow({
    width: prefs.windowBounds.width,
    height: prefs.windowBounds.height,
    x: prefs.windowBounds.x,
    y: prefs.windowBounds.y,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: 'RestroPilot Desktop',
    backgroundColor: '#090E1A',
    icon: path.join(getAssetsDir(), 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: !app.isPackaged || IS_DEV,
    },
  });

  if (prefs.windowBounds.isMaximized) {
    mainWindow.maximize();
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isTrustedAppUrl(targetUrl, IS_DEV)) {
      event.preventDefault();
      logger?.log('WARN', 'NAV', `Blocked untrusted navigation: ${targetUrl}`);
    }
  });

  const startUrl = IS_DEV ? 'http://localhost:3000/' : 'app://restropilot.local/';
  void mainWindow.loadURL(startUrl);

  mainWindow.webContents.once('did-finish-load', () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    mainWindow?.show();
    logger?.log('INFO', 'APP', `Main window loaded (${startUrl})`);
  });

  const persistBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const isMaximized = mainWindow.isMaximized();
    const bounds = mainWindow.getNormalBounds();
    saveDesktopPreferences(userDataDir, {
      windowBounds: { ...bounds, isMaximized },
    });
  };
  mainWindow.on('resized', persistBounds);
  mainWindow.on('moved', persistBounds);

  mainWindow.on('close', (event) => {
    const latestPrefs = loadDesktopPreferences(userDataDir);
    if (!isQuitting && latestPrefs.minimizeToTray) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });
}

function createTray(): void {
  const trayIcon = path.join(getAssetsDir(), 'tray-icon.png');
  tray = new Tray(trayIcon);
  tray.setToolTip(`RestroPilot Desktop v${app.getVersion()}`);
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open RestroPilot Desktop',
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    {
      label: 'Desktop Settings',
      click: () => {
        mainWindow?.show();
        mainWindow?.webContents.send('desktop:navigate', '/desktop');
      },
    },
    { type: 'separator' },
    { label: `Version ${app.getVersion()}`, enabled: false },
    {
      label: 'Exit RestroPilot',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
}

function registerIpcHandlers(): void {
  const userDataDir = app.getPath('userData');

  ipcMain.handle('desktop:get-app-info', (event) => {
    assertTrustedSender(event);
    return {
      productName: 'RestroPilot Desktop',
      version: app.getVersion(),
      creator: 'Dhruvil Patel',
      tagline: 'The Future of Restaurant Management',
      platform: process.platform,
      arch: process.arch,
      electronVersion: process.versions.electron,
      isPackaged: app.isPackaged,
    };
  });

  ipcMain.handle('desktop:get-preferences', (event) => {
    assertTrustedSender(event);
    return loadDesktopPreferences(userDataDir);
  });

  ipcMain.handle('desktop:save-preferences', (event, patch: Partial<DesktopPreferences>) => {
    assertTrustedSender(event);
    const updated = saveDesktopPreferences(userDataDir, patch);
    if (typeof patch.launchOnStartup === 'boolean' && app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: patch.launchOnStartup });
    }
    return updated;
  });

  ipcMain.handle('desktop:list-printers', async (event) => {
    assertTrustedSender(event);
    if (!mainWindow) return [];
    const printers = await mainWindow.webContents.getPrintersAsync();
    return printers.map((p) => ({
      name: p.name,
      displayName: p.displayName || p.name,
      isDefault: p.isDefault,
      status: p.status,
    }));
  });

  ipcMain.handle('desktop:print-document', async (event, rawReq: unknown) => {
    assertTrustedSender(event);
    const validated = validatePrintHtmlPayload(rawReq);
    if (!validated.valid || !validated.data) {
      return { ok: false, error: validated.error };
    }
    const req = validated.data;
    const printWin = new BrowserWindow({
      show: false,
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    try {
      const encoded = `data:text/html;charset=utf-8,${encodeURIComponent(req.html)}`;
      await printWin.loadURL(encoded);
      return await new Promise<{ ok: boolean; error?: string }>((resolve) => {
        printWin.webContents.print(
          {
            silent: Boolean(req.silent && req.printerName),
            deviceName: req.printerName || undefined,
            printBackground: true,
          },
          (success, failureReason) => {
            if (!success) {
              logger?.log('ERROR', 'PRINT', `Print failed: ${failureReason}`);
              resolve({ ok: false, error: failureReason || 'Printing cancelled or failed' });
            } else {
              resolve({ ok: true });
            }
            printWin.close();
          }
        );
      });
    } catch (err) {
      printWin.close();
      return { ok: false, error: err instanceof Error ? err.message : 'Print error' };
    }
  });

  ipcMain.handle('desktop:send-notification', (event, payload: { title: string; body: string; route?: string }) => {
    assertTrustedSender(event);
    if (!Notification.isSupported()) return false;
    const note = new Notification({
      title: String(payload.title).slice(0, 100),
      body: String(payload.body).slice(0, 240),
      icon: path.join(getAssetsDir(), 'icon.png'),
    });
    note.on('click', () => {
      mainWindow?.show();
      mainWindow?.focus();
      if (payload.route) {
        mainWindow?.webContents.send('desktop:navigate', payload.route);
      }
    });
    note.show();
    return true;
  });

  ipcMain.handle('desktop:open-secondary-window', (event, args: { kind: 'kds' | 'bill-display'; route: string }) => {
    assertTrustedSender(event);
    const allowedRoute = args.kind === 'bill-display' ? '/display/bill' : '/kitchen';
    const targetUrl = IS_DEV ? `http://localhost:3000${allowedRoute}` : `app://restropilot.local${allowedRoute}`;
    const win = new BrowserWindow({
      width: 1080,
      height: 760,
      title: args.kind === 'bill-display' ? 'RestroPilot — Customer Display' : 'RestroPilot — Kitchen Display',
      backgroundColor: '#090E1A',
      icon: path.join(getAssetsDir(), 'icon.png'),
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
      },
    });
    win.on('closed', () => secondaryWindows.delete(win));
    secondaryWindows.add(win);
    void win.loadURL(targetUrl);
    return true;
  });

  ipcMain.handle('desktop:close-secondary-windows', (event) => {
    assertTrustedSender(event);
    for (const win of secondaryWindows) {
      if (!win.isDestroyed()) win.close();
    }
    secondaryWindows.clear();
  });

  ipcMain.handle('desktop:get-diagnostics', (event) => {
    assertTrustedSender(event);
    return logger.readRecentLines(150);
  });

  ipcMain.handle('desktop:export-diagnostics', async (event) => {
    assertTrustedSender(event);
    if (!mainWindow) return { savedPath: null };
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Sanitized RestroPilot Diagnostics',
      defaultPath: `restropilot-diagnostics-${new Date().toISOString().slice(0, 10)}.log`,
      filters: [{ name: 'Log Files', extensions: ['log', 'txt'] }],
    });
    if (res.canceled || !res.filePath) return { savedPath: null };
    fs.writeFileSync(res.filePath, logger.readRecentLines(500).join('\n'), 'utf8');
    return { savedPath: res.filePath };
  });

  ipcMain.handle('desktop:check-updates', (event) => {
    assertTrustedSender(event);
    return {
      configured: false,
      status: 'Auto-updates disabled until code-signing certificate & signed release feed are configured.',
      currentVersion: app.getVersion(),
    };
  });

  ipcMain.handle('desktop:open-external', (event, url: string) => {
    assertTrustedSender(event);
    if (!isAllowedExternalUrl(url)) return false;
    void shell.openExternal(url);
    return true;
  });
}

// Single-instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  void app.whenReady().then(() => {
    logger = new DesktopDiagnosticsLogger(app.getPath('userData'));
    logger.log('INFO', 'APP', `Starting RestroPilot Desktop v${app.getVersion()}`);

    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
      const trusted = isTrustedAppUrl(webContents.getURL(), IS_DEV);
      callback(trusted && permission === 'notifications');
    });

    if (!IS_DEV) {
      registerAppProtocol();
    }
    registerIpcHandlers();
    createSplashWindow();
    createMainWindow();
    createTray();
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && isQuitting) {
      app.quit();
    }
  });
}
