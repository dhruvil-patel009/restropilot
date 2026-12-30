import * as React from 'react';
import { getSupabaseEnv } from '@restropilot/config';

export interface ReleaseArtifact {
  id: 'windows-setup' | 'windows-portable' | 'android-apk';
  platform: 'Windows 10 / 11 (x64)' | 'Android 7.0+ (SDK 24+)';
  title: string;
  filename: string;
  version: string;
  releaseDate: string;
  sizeBytes: number;
  sizeLabel: string;
  sha256: string;
  signingStatus: string;
  downloadUrl: string | null;
  requirements: string[];
  installSteps: string[];
}

export const RELEASE_ARTIFACTS: ReleaseArtifact[] = [
  {
    id: 'windows-setup',
    platform: 'Windows 10 / 11 (x64)',
    title: 'RestroPilot Desktop — Windows Installer',
    filename: 'RestroPilot-Setup-1.0.0.exe',
    version: '1.0.0',
    releaseDate: '2026-12-30',
    sizeBytes: 96993643,
    sizeLabel: '92.5 MB',
    sha256: '4BB27DF99FDB7582280AB4581B9B1B6F8348DBCCADF5A2B906E9F1E526209769',
    signingStatus: 'Unsigned local build (SmartScreen may warn until Authenticode certificate is applied)',
    downloadUrl: import.meta.env.VITE_WINDOWS_SETUP_URL || null,
    requirements: ['Windows 10 or Windows 11 (64-bit)', '4 GB RAM minimum (8 GB recommended)', '250 MB free disk space'],
    installSteps: [
      'Download RestroPilot-Setup-1.0.0.exe and verify its SHA-256 checksum.',
      'Run the installer (per-user installation, no administrator privileges required).',
      'Launch RestroPilot Desktop from the Start Menu or Desktop shortcut.',
    ],
  },
  {
    id: 'windows-portable',
    platform: 'Windows 10 / 11 (x64)',
    title: 'RestroPilot Desktop — Portable Edition',
    filename: 'RestroPilot-Portable-1.0.0.exe',
    version: '1.0.0',
    releaseDate: '2026-12-30',
    sizeBytes: 88196100,
    sizeLabel: '84.11 MB',
    sha256: '6492920E3A468032A89BAF419F1B17C0307D783FAEB73ECC89B919D66C552007',
    signingStatus: 'Unsigned local build',
    downloadUrl: import.meta.env.VITE_WINDOWS_PORTABLE_URL || null,
    requirements: ['Windows 10 or Windows 11 (64-bit)', 'USB drive or local folder with write permission'],
    installSteps: [
      'Verify the SHA-256 checksum of RestroPilot-Portable-1.0.0.exe.',
      'Run directly without installation.',
    ],
  },
  {
    id: 'android-apk',
    platform: 'Android 7.0+ (SDK 24+)',
    title: 'RestroPilot Mobile — Android APK',
    filename: 'RestroPilot-Android-1.0.0.apk',
    version: '1.0.0',
    releaseDate: '2026-12-30',
    sizeBytes: 129579713,
    sizeLabel: '123.58 MB',
    sha256: '6213C6C3954AE6287B3516FD9A303446248F8271C628342C3721BEA0BC7526FA',
    signingStatus: 'Debug-signed local APK (upload keystore required before Google Play AAB release)',
    downloadUrl: import.meta.env.VITE_ANDROID_APK_URL || null,
    requirements: ['Android 7.0 (API 24) or higher (targetSdk 34 / compileSdk 35)', '150 MB free storage', 'Camera permission optional (only for QR scanner)'],
    installSteps: [
      'Transfer RestroPilot-Android-1.0.0.apk to your Android device and verify SHA-256.',
      'Allow installation from your file manager when prompted, then tap Install.',
      'Sign in with your restaurant staff credentials (role workspaces load automatically).',
    ],
  },
];

export const SCREENSHOT_GALLERY = [
  {
    id: 'executive',
    label: 'Executive Dashboard',
    src: '/images/screenshots/executive-dashboard.png',
    caption: 'Real-time net sales, collections, table occupancy, and hourly revenue pulse.',
  },
  {
    id: 'pos',
    label: 'Smart POS',
    src: '/images/screenshots/smart-pos.png',
    caption: 'Touchscreen POS with GST calculation, discounts, and Direct UPI QR settlement.',
  },
  {
    id: 'kds',
    label: 'Kitchen KDS',
    src: '/images/screenshots/kitchen-kds.png',
    caption: 'Station-routed KOT tickets with live prep timers and partial readiness.',
  },
  {
    id: 'qr',
    label: 'Customer QR Menu',
    src: '/images/screenshots/customer-qr.png',
    caption: 'Zero-login mobile dining menu with variants, add-ons, and live order tracking.',
  },
  {
    id: 'mobile',
    label: 'Android Mobile',
    src: '/images/screenshots/mobile-owner.png',
    caption: 'Native React Native + Expo app for Owners, Managers, Waiters, Chefs, and Cashiers.',
  },
  {
    id: 'desktop',
    label: 'Windows Desktop',
    src: '/images/screenshots/desktop-printer.png',
    caption: 'Electron desktop shell with 58mm/80mm/A4 printing and native notifications.',
  },
] as const;

export function usePageSeo(title: string, description: string, canonicalPath = '/') {
  React.useEffect(() => {
    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', description);
    }
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', `${window.location.origin}${canonicalPath}`);
  }, [title, description, canonicalPath]);
}

export function getPublicEnvBadge(): string | null {
  const env = getSupabaseEnv(import.meta.env);
  if (env.appEnv === 'development' || env.appEnv === 'staging') {
    return env.appEnv.toUpperCase();
  }
  return null;
}
