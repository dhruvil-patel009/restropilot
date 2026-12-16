# RestroPilot — Development Progress

## Day 1: Project Foundation (Completed)

- [x] Monorepo initialized with `pnpm` workspaces, `Turborepo`, 5 Vite React apps (`3000`–`3004`), `apps/desktop` placeholder, and 10 shared packages

## Day 2: Database Architecture & Premium UI Transformation (Completed)

- [x] 10 ordered PostgreSQL migrations creating all 29 tables, constraints, indexes, and deny-by-default RLS
- [x] `Emerald Command Center` design system in `@restropilot/ui` and premium UI across all 5 apps

## Day 3: Authentication & Premium Login Experience (Completed)

- [x] PKCE singleton Supabase client in `@restropilot/api-client`
- [x] Full `@restropilot/auth` package (`AuthProvider`, `ProtectedRoute`, `PublicOnlyRoute`, `LoginPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `AuthCallbackPage`, `AccessDeniedPage`, error mapper, safe redirects, Zod schemas)
- [x] Profile auto-initialization migration `20261216001100_auth_profile_foundation.sql`
- [x] Auth routes integrated across `admin-web`, `super-admin`, `waiter-pwa`, and `kitchen-display` (while keeping `customer-web` public)
- [x] Automated unit & integration tests (mocked SDK) and [docs/AUTHENTICATION.md](AUTHENTICATION.md)

## Scheduled Next (Day 4+)

- [ ] Day 4: Reviewed RBAC & multi-tenant RLS policies
- [ ] Day 8+: Menu CRUD, Table QR sessions, and ordering RPCs
- [ ] Day 16+: KDS transitions, transactional invoicing, direct UPI QR, and manual payment verification
