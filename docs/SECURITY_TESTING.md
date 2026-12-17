# RestroPilot — Security & RLS Testing Guide

## 1. Mocked Unit & Guard Tests (`pnpm test`)

- `@restropilot/permissions` (`packages/permissions/src/index.test.ts`): Role-permission matrix boundaries.
- `@restropilot/auth` (`packages/auth/src/auth.test.tsx` & `packages/auth/src/tenant.test.tsx`): Auth initialization, PKCE callback, recovery, `TenantProvider` workspace selection, cache clearing, `PermissionGuard`, `RoleGuard`, `RequirePlatformAdmin`, and `AuthorizedRoute`.

## 2. Live PostgreSQL RLS Integration Tests (`tests/security/rls.integration.test.ts`)

1. Apply migrations `000100`–`001300` and `supabase/seed.sql` to a disposable dev/local Supabase project.
2. Create test Auth users and apply `supabase/dev_rbac_fixtures.sql`.
3. Run with anon credentials (never `service_role`):

```powershell
$env:SUPABASE_TEST_URL="https://YOUR_DEV_PROJECT.supabase.co"
$env:SUPABASE_TEST_ANON_KEY="YOUR_PUBLISHABLE_OR_ANON_KEY"
$env:TEST_REST_A_ADMIN_EMAIL="admin-a@example.com"
$env:TEST_REST_A_ADMIN_PASSWORD="your-dev-password"
pnpm exec vitest run tests/security/rls.integration.test.ts
```

When `SUPABASE_TEST_URL` is unset, the live RLS suite skips automatically so unit test runs remain deterministic.
