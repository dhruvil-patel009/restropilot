# RestroPilot — Security & Compliance

**Status:** Day 5 Super Admin Edge Functions, Invitation Hashing & Suspension Enforcement Implemented

See [RLS_POLICIES.md](RLS_POLICIES.md), [RBAC.md](RBAC.md), [EDGE_FUNCTIONS.md](EDGE_FUNCTIONS.md), and [SECURITY_TESTING.md](SECURITY_TESTING.md).

## 1. Day 2 & Day 3 Security Controls

- **RLS Enabled Everywhere:** `ENABLE ROW LEVEL SECURITY` is active on all 29 application tables.
- **Day 3 Profile Policy:** `20261216001100_auth_profile_foundation.sql` adds only `profiles_select_own` (`TO authenticated USING (auth.uid() = id)`), plus a `SECURITY DEFINER` trigger `handle_new_user()` with `SET search_path = public, pg_temp` that never copies role metadata.
- **Safe Redirects:** `getSafeRedirectPath` rejects external URLs, `//host`, control characters, and auth-page loops.
- **No Token/Password Logging:** Credentials and tokens are never logged, never stored in Zustand/custom `localStorage`, and never displayed in UI.
- **Cache Isolation:** Query caches are cleared on logout and user identity changes.

## 2. Important Architectural Boundary

- **Route guards (`ProtectedRoute`) are UI controls, not database security boundaries.** All tenant isolation and role permissions must be enforced by PostgreSQL RLS and Edge/RPC functions (Day 4+).

## 3. Day 4 Roadmap

- Implement `is_platform_admin()` and `has_restaurant_role()` helpers and reviewed per-table RLS policies across operational tables.
