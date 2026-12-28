import fs from 'node:fs';
import path from 'node:path';
import type { PaperSizeOption } from './security';

export interface DesktopWindowBounds {
  width: number;
  height: number;
  x?: number;
  y?: number;
  isMaximized?: boolean;
}

export interface DesktopPreferences {
  windowBounds: DesktopWindowBounds;
  minimizeToTray: boolean;
  launchOnStartup: boolean;
  receiptPrinter: string;
  kitchenPrinter: string;
  reportPrinter: string;
  receiptPaperSize: PaperSizeOption;
  silentPrintEnabled: boolean;
  nativeNotificationsEnabled: boolean;
  soundEnabled: boolean;
}

export const DEFAULT_DESKTOP_PREFERENCES: DesktopPreferences = {
  windowBounds: { width: 1366, height: 840 },
  minimizeToTray: true,
  launchOnStartup: false,
  receiptPrinter: '',
  kitchenPrinter: '',
  reportPrinter: '',
  receiptPaperSize: '80mm',
  silentPrintEnabled: false,
  nativeNotificationsEnabled: true,
  soundEnabled: true,
};

export function loadDesktopPreferences(userDataDir: string): DesktopPreferences {
  const filePath = path.join(userDataDir, 'desktop-preferences.json');
  try {
    if (!fs.existsSync(filePath)) return { ...DEFAULT_DESKTOP_PREFERENCES };
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<DesktopPreferences>;
    return {
      ...DEFAULT_DESKTOP_PREFERENCES,
      ...raw,
      windowBounds: {
        ...DEFAULT_DESKTOP_PREFERENCES.windowBounds,
        ...(raw.windowBounds ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_DESKTOP_PREFERENCES };
  }
}

export function saveDesktopPreferences(
  userDataDir: string,
  patch: Partial<DesktopPreferences>
): DesktopPreferences {
  const current = loadDesktopPreferences(userDataDir);
  const next: DesktopPreferences = {
    ...current,
    ...patch,
    windowBounds: {
      ...current.windowBounds,
      ...(patch.windowBounds ?? {}),
    },
  };
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(path.join(userDataDir, 'desktop-preferences.json'), JSON.stringify(next, null, 2), 'utf8');
  return next;
}
