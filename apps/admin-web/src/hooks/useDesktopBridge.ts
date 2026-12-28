import * as React from 'react';
import { useNavigate } from 'react-router-dom';

export interface DesktopBridgeGlobal {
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
  getPreferences: () => Promise<{
    minimizeToTray: boolean;
    launchOnStartup: boolean;
    receiptPrinter: string;
    kitchenPrinter: string;
    reportPrinter: string;
    receiptPaperSize: '58mm' | '80mm' | 'A4';
    silentPrintEnabled: boolean;
    nativeNotificationsEnabled: boolean;
    soundEnabled: boolean;
  }>;
  savePreferences: (patch: Record<string, unknown>) => Promise<Record<string, unknown>>;
  listPrinters: () => Promise<Array<{ name: string; displayName: string; isDefault: boolean; status: number }>>;
  printDocument: (req: {
    title: string;
    html: string;
    paperSize: '58mm' | '80mm' | 'A4';
    printerName?: string;
    silent?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  sendNativeNotification: (payload: { title: string; body: string; route?: string }) => Promise<boolean>;
  openSecondaryWindow: (kind: 'kds' | 'bill-display', route: string) => Promise<boolean>;
  closeSecondaryWindows: () => Promise<void>;
  getDiagnostics: () => Promise<string[]>;
  exportDiagnostics: () => Promise<{ savedPath: string | null }>;
  checkForUpdates: () => Promise<{ configured: boolean; status: string; currentVersion: string }>;
  openExternalUrl: (url: string) => Promise<boolean>;
  onNavigate: (cb: (route: string) => void) => () => void;
}

export function getDesktopBridge(): DesktopBridgeGlobal | null {
  if (typeof window === 'undefined') return null;
  return ((window as unknown as { restropilotDesktop?: DesktopBridgeGlobal }).restropilotDesktop) ?? null;
}

export function useDesktopIntegration() {
  const navigate = useNavigate();
  const bridge = getDesktopBridge();

  React.useEffect(() => {
    if (!bridge) return;
    return bridge.onNavigate((route) => navigate(route));
  }, [bridge, navigate]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'F2') {
        e.preventDefault();
        navigate('/orders/new');
      } else if (e.key === 'F4') {
        e.preventDefault();
        navigate('/billing/pos');
      } else if (e.key === 'F6') {
        e.preventDefault();
        navigate('/orders');
      } else if (e.key === 'F7') {
        e.preventDefault();
        navigate('/kitchen');
      } else if (e.key === 'F8') {
        e.preventDefault();
        navigate('/billing');
      } else if (e.key === 'F11') {
        e.preventDefault();
        if (document.fullscreenElement) {
          void document.exitFullscreen();
        } else {
          void document.documentElement.requestFullscreen();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  return { bridge, isDesktop: Boolean(bridge) };
}
