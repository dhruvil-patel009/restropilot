# RestroPilot — Development Progress

## Day 1–3 (Completed)

- [x] Monorepo, 5 Vite apps (`3000`–`3004`), `apps/desktop` placeholder, 10 shared packages
- [x] 29-table PostgreSQL schema, `Emerald Command Center` UI, PKCE authentication & profile trigger

## Day 4: Multi-Tenant Architecture, RBAC, RLS & Security (Completed)

- [x] `@restropilot/permissions` package with 25 typed permissions and `ROLE_PERMISSION_MATRIX`
- [x] `20261216001200_rbac_permissions_and_helpers.sql` (`role_permissions`, `audit_logs.request_id`, `record_audit_log`, and 6 `SECURITY DEFINER` authorization helpers)
- [x] `20261216001300_rls_policies_day4.sql` (role-scoped `SELECT` RLS policies; operational writes denied by default)
- [x] `TenantProvider`, `PermissionGuard`, `RoleGuard`, `TenantGuard`, `RequirePlatformAdmin`, `AuthorizedRoute`
- [x] `WorkspaceSelectorPage`, `NoWorkspacePage`, `AccessDeniedPage`, and real-membership `RestaurantSwitcher`
- [x] Development RBAC fixture bootstrap (`supabase/dev_rbac_fixtures.sql`) and RLS integration test suite (`tests/security/rls.integration.test.ts`)
- [x] Documentation: `MULTI_TENANCY.md`, `RBAC.md`, `RLS_POLICIES.md`, `SECURITY_TESTING.md`, `ROLE_PERMISSION_MATRIX.md`

## Scheduled Next (Day 5–8+)

- [ ] Menu management CRUD, table QR sessions, and customer/waiter ordering RPCs
- [ ] KDS transitions, transactional invoicing, direct UPI QR, and manual payment verification
