# RestroPilot Desktop (Windows x64)

**Product:** RestroPilot Desktop  
**Creator:** Dhruvil Patel  
**Tagline:** The Future of Restaurant Management  
**Target OS:** Windows 10 & Windows 11 (x64)  

---

## 1. Architecture Overview

RestroPilot Desktop wraps the existing `@restropilot/admin-web` React application inside a hardened Electron main/preload shell (`apps/desktop`) without duplicating business logic or Supabase services.

- **Main Process (`apps/desktop/src/main.ts`):**
  - Enforces single-instance lock (`app.requestSingleInstanceLock()`).
  - Registers a custom `app://restropilot.local/` protocol serving bundled `apps/admin-web/dist` static assets in production (`process.resourcesPath/renderer`) and `http://localhost:3000` in development.
  - Displays a lightweight Orbit OS splash screen (`apps/desktop/assets/splash.html`) with zero artificial delay.
  - Manages System Tray, secondary windows (Kitchen Display System and restricted Customer Bill Display `/display/bill`), native OS printing (`webContents.print` / `getPrintersAsync`), and native Windows notifications.
- **Preload Bridge (`apps/desktop/src/preload.ts`):**
  - Exposes a minimal, allowlisted `window.restropilotDesktop` API via `contextBridge.exposeInMainWorld`.
- **Renderer Integration (`apps/admin-web`):**
  - `useDesktopBridge` / `useDesktopIntegration` (`apps/admin-web/src/hooks/useDesktopBridge.ts`) connects keyboard shortcuts (`F2`, `F4`, `F6`, `F7`, `F8`, `F11`) and native notification click routing.
  - Desktop Settings Studio (`/desktop`) and Customer Bill Display (`/display/bill`).

---

## 2. Security Controls

- `contextIsolation: true`
- `nodeIntegration: false`
- `sandbox: true`
- `webSecurity: true`
- Strict Content Security Policy (`default-src 'self' app: ...`)
- Allowlisted IPC channels with `assertTrustedSender` origin checks (`app://restropilot.local` in production, `http://localhost:3000` in development)
- Restricted navigation (`will-navigate`) and blocked `window.open` (`setWindowOpenHandler`), allowing only `https://` external links via `shell.openExternal`
- No `SUPABASE_SERVICE_ROLE_KEY`, database secrets, or GitHub tokens in the desktop bundle
- Sanitized rotating diagnostic logs (`apps/desktop/src/diagnostics.ts`)

---

## 3. Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+K` | Command Palette (in-app) |
| `F2` | New Order (`/orders`) |
| `F4` | Open Smart POS (`/billing/pos`) |
| `F6` | Live Orders (`/orders`) |
| `F7` | Kitchen Display System (`/kitchen`) |
| `F8` | Billing Workspace (`/billing`) |
| `F11` | Toggle Fullscreen |

---

## 4. Branding & Assets

- Provisional Orbit OS vector-rasterized icons are generated via `apps/desktop/scripts/generate-icons.mjs` into `apps/desktop/assets/icon.png`, `tray-icon.png`, and `icon.ico`.

---

## 5. Building & Packaging Windows Installers

1. Configure `.env` in the repository root with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` before building `admin-web` for production.
2. Build the web renderer and Electron main/preload:
   ```bash
   pnpm build:desktop
   ```
3. Generate the NSIS Windows installer (`RestroPilot-Setup-1.0.0.exe`):
   ```bash
   pnpm dist:win
   ```
4. Generate the Portable Windows executable (`RestroPilot-Portable-1.0.0.exe`):
   ```bash
   pnpm dist:portable
   ```

Artifacts are output to `apps/desktop/release/`.

---

## 6. Code Signing & Auto-Updates

- **Current Status:** Unsigned development/release build (`publish: null`).
- **Windows SmartScreen:** Unsigned `.exe` installers may trigger a Windows SmartScreen warning until signed with an authentic EV or OV Authenticode code-signing certificate. Do **not** instruct users to disable Windows Defender or SmartScreen.
- **Production Signing:** Configure `CSC_LINK` (path or base64 `.pfx` certificate) and `CSC_KEY_PASSWORD` in your secure CI/CD environment before running `electron-builder`.
- **Auto-Updates:** `electron-updater` is installed, but automatic updates remain disabled (`publish: null`) until signed builds and a trusted release feed are configured.
