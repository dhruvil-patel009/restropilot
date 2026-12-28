import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopPreferences } from './preferences';
import type { PrintDocumentRequest } from './security';

export interface DesktopBridgeApi {
  getAppInfo: () => Promise<{
    productName: string;
    version: string;
    creator: string;
    tagline: string;
    platform: string;
    arch: string;
    electronVersion: string;
    isPackaged: boolean;
  }>;
  getPreferences: () => Promise<DesktopPreferences>;
  savePreferences: (patch: Partial<DesktopPreferences>) => Promise<DesktopPreferences>;
  listPrinters: () => Promise<Array<{ name: string; displayName: string; isDefault: boolean; status: number }>>;
  printDocument: (request: PrintDocumentRequest) => Promise<{ ok: boolean; error?: string }>;
  sendNativeNotification: (payload: { title: string; body: string; route?: string }) => Promise<boolean>;
  openSecondaryWindow: (kind: 'kds' | 'bill-display', route: string) => Promise<boolean>;
  closeSecondaryWindows: () => Promise<void>;
  getDiagnostics: () => Promise<string[]>;
  exportDiagnostics: () => Promise<{ savedPath: string | null }>;
  checkForUpdates: () => Promise<{ configured: boolean; status: string; currentVersion: string }>;
  openExternalUrl: (url: string) => Promise<boolean>;
  onNavigate: (callback: (route: string) => void) => () => void;
}

const api: DesktopBridgeApi = {
  getAppInfo: () => ipcRenderer.invoke('desktop:get-app-info'),
  getPreferences: () => ipcRenderer.invoke('desktop:get-preferences'),
  savePreferences: (patch) => ipcRenderer.invoke('desktop:save-preferences', patch),
  listPrinters: () => ipcRenderer.invoke('desktop:list-printers'),
  printDocument: (request) => ipcRenderer.invoke('desktop:print-document', request),
  sendNativeNotification: (payload) => ipcRenderer.invoke('desktop:send-notification', payload),
  openSecondaryWindow: (kind, route) => ipcRenderer.invoke('desktop:open-secondary-window', { kind, route }),
  closeSecondaryWindows: () => ipcRenderer.invoke('desktop:close-secondary-windows'),
  getDiagnostics: () => ipcRenderer.invoke('desktop:get-diagnostics'),
  exportDiagnostics: () => ipcRenderer.invoke('desktop:export-diagnostics'),
  checkForUpdates: () => ipcRenderer.invoke('desktop:check-updates'),
  openExternalUrl: (url) => ipcRenderer.invoke('desktop:open-external', url),
  onNavigate: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, route: string) => callback(route);
    ipcRenderer.on('desktop:navigate', listener);
    return () => ipcRenderer.removeListener('desktop:navigate', listener);
  },
};

contextBridge.exposeInMainWorld('restropilotDesktop', api);
