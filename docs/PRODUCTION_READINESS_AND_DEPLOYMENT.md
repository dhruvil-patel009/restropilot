# RestroPilot V1.0.0 — Production Readiness, Security Audit & Deployment Guide

**Product:** RestroPilot (Orbit OS 2.0)  
**Creator:** Dhruvil Patel  
**Target Release:** V1.0.0  

---

## 1. Environment Isolation Strategy

Use three separate Supabase projects (or isolated Postgres instances) with separate keys:
1. **Development:** `.env.local` (based on `.env.example`)
2. **Staging:** `.env.staging.local` (based on `.env.staging.example`)
3. **Production:** CI/CD or hosting provider environment variables (based on `.env.production.example`)

Never commit `.env*` (except `*.example`), service-role keys, `.keystore`/`.jks` files, or Authenticode `.pfx` certificates.

---

## 2. Git Branching & Release Workflow

- `main`: Production-ready release branch
- `develop`: Integration branch for upcoming features
- `feat/*`: Feature development branches (e.g. `feat/windows-desktop-application`, `feat/android-mobile-application`)
- `release/v1.x.x`: Release candidate stabilization
- `hotfix/*`: Urgent production fixes

---

## 3. Security Audit Summary

- **Auth & Sessions:** Supabase PKCE flow (`@restropilot/auth`), chunked Android Keystore storage (`expo-secure-store`), zero passwords stored locally.
- **RBAC & RLS:** PostgreSQL Row-Level Security across all restaurant-scoped tables; UI route guards (`ProtectedRoute`, `AuthorizedRoute`) are paired with server-side RPC/RLS enforcement.
- **Client Secrets:** Zero `SUPABASE_SERVICE_ROLE_KEY` or GH tokens in web, Electron, or APK bundles.
- **Electron Hardening:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, allowlisted IPC with `assertTrustedSender`.
- **QR & Receipts:** Client QR validation rejects arbitrary external URLs; public receipts use opaque token hashes rather than sequential invoice IDs.
- **Pre-existing Issue Noted:** `packages/types/src/database.types.ts` line 2 has a CLI warning comment/character issue causing `@restropilot/types:typecheck` to fail when running full-monorepo `pnpm typecheck` (should be regenerated cleanly with `supabase gen types typescript --remote` without stdout warnings).

---

## 4. Remaining External Launch Blockers

Before opening public commercial production on a custom domain:
1. **Custom Domain & TLS Hosting:** Provision domain (e.g. `restropilot.in`) and deploy static bundles (`apps/admin-web/dist`, `customer-web`, `waiter-pwa`, `kitchen-display`, `super-admin`) to Vercel/Cloudflare/Netlify.
2. **Dedicated Production Supabase Project:** Push all migrations, configure Auth Redirect URLs for production domains, and enable PITR / automated backups.
3. **Email / SMTP Provider:** Configure custom SMTP in Supabase Auth + Edge Function email provider credentials.
4. **Push Notification Credentials:** Add `google-services.json` and FCM server credentials for production Android push delivery, plus VAPID keys for Web Push.
5. **Windows Code Signing:** Configure `CSC_LINK` and `CSC_KEY_PASSWORD` (Authenticode EV/OV certificate) before distributing signed `.exe` installers and enabling `electron-updater`.
6. **Android Release Signing:** Generate a private upload keystore (`MYAPP_UPLOAD_*`) and build a signed `.aab` (`pnpm build:aab`) for Google Play Console.
7. **Error & Uptime Monitoring:** Connect Sentry/OpenTelemetry or uptime checks on production endpoints.
