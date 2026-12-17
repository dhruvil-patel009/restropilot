# RestroPilot — Authentication Architecture (Day 3)

**Concept:** *RestroPilot — Service in Sync*  
**Status:** Day 3 Authentication & Login Experience Implemented (Operational RBAC/RLS arrives on Day 4)

## 1. Supabase Auth Configuration

- **Flow:** PKCE (`flowType: 'pkce'`) with `persistSession: true`, `autoRefreshToken: true`, and `detectSessionInUrl: true` in `@restropilot/api-client`.
- **Environment Variables:** `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (with `VITE_SUPABASE_ANON_KEY` fallback).
- **No Public Signup:** Staff/admin accounts are provisioned by administrators; no public signup or client-controlled role selection is exposed.

## 2. Development Redirect URLs (Supabase Dashboard → Auth → URL Configuration)

Add the following allowed redirect URLs in your Supabase project:

- `http://localhost:3000/auth/callback` (Admin Web)
- `http://localhost:3000/reset-password`
- `http://localhost:3002/auth/callback` (Waiter PWA)
- `http://localhost:3002/reset-password`
- `http://localhost:3003/auth/callback` (Kitchen Display)
- `http://localhost:3003/reset-password`
- `http://localhost:3004/auth/callback` (Super Admin)
- `http://localhost:3004/reset-password`

*(Customer Web on `:3001` remains publicly accessible without mandatory authentication.)*

## 3. Test User Creation

Create test users in **Supabase Dashboard → Authentication → Users → Add user** (with email + password). The `on_auth_user_created` trigger (`20261216001100_auth_profile_foundation.sql`) automatically creates a matching row in `public.profiles` with safe identity fields only.

## 4. Login, Session Lifecycle & Password Recovery

- **Login (`/login`):** React Hook Form + Zod (`loginSchema`), `signInWithPassword`, duplicate-submission lock, and user-friendly error mapping (`mapAuthError`).
- **Session Lifecycle:** `AuthProvider` initializes from `getSession()`, subscribes to `onAuthStateChange`, loads `public.profiles` separately, and clears TanStack Query caches on `SIGNED_OUT` or user identity change.
- **Forgot Password (`/forgot-password`):** Calls `resetPasswordForEmail` with a 60-second cooldown and non-enumerating confirmation message. Delivery is subject to Supabase SMTP/provider rate limits.
- **Auth Callback (`/auth/callback`):** Exchanges PKCE `?code=` once, handles `PASSWORD_RECOVERY` events, and strips sensitive parameters from `window.location`.
- **Reset Password (`/reset-password`):** Requires an active Supabase recovery session (`PASSWORD_RECOVERY` or valid recovery session), enforces a 12-character minimum policy, updates password via `updateUser`, and signs out before redirecting to `/login`.

## 5. Security Limitations & Browser Storage

- **UI Guards ≠ Security:** `ProtectedRoute` and `PublicOnlyRoute` are client-side UX controls only. Backend authorization is enforced exclusively by PostgreSQL RLS and server-side RPCs.
- **Browser Storage & XSS:** Supabase browser sessions persist in `localStorage`; strict XSS hygiene, CSP headers, and avoiding `dangerouslySetInnerHTML` are mandatory.
- **Day 4 Complete:** `20261216001200_rbac_permissions_and_helpers.sql` and `20261216001300_rls_policies_day4.sql` implement `TenantProvider`, `AuthorizedRoute`, `WorkspaceSelectorPage`, and role-scoped RLS policies.
