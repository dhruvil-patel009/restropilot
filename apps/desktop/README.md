# RestroPilot Desktop (`apps/desktop`)

> **Status:** Day 1 Placeholder — Electron integration will be implemented in a later phase (Days 24–30).

## Planned Scope

- Windows desktop wrapper using **Electron** and **electron-builder**
- Admin & Cashier workspace (`@restropilot/admin-web`)
- Local thermal receipt printing bridge
- Security hardening: `contextIsolation: true`, `sandbox: true`, strict CSP, and minimal validated IPC
- No `SUPABASE_SERVICE_ROLE_KEY` in renderer or main bundles
