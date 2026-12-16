# RestroPilot — Security & Compliance

**Status:** Day 2 RLS Foundation Enabled (Deny-by-Default on All 29 Tables)

## 1. Day 2 Security Controls Implemented

- **RLS Enabled Everywhere:** `ENABLE ROW LEVEL SECURITY` is active on all 29 tables in `20261216001000_indexes_and_security_foundation.sql`.
- **Deny-by-Default Posture:** Zero permissive `USING (true)` policies, zero anonymous policies, and zero self-service role assignment policies exist on Day 2.
- **Platform Admin Isolation:** `platform_admins` is strictly separate from `restaurant_members`.
- **Function Hardening:** `public.set_updated_at()` sets `search_path = public, pg_temp`.
- **Frontend Credential Hygiene:** Vite apps only read `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (with `VITE_SUPABASE_ANON_KEY` fallback) via Zod validation in `@restropilot/config`. Never expose database passwords or `SUPABASE_SERVICE_ROLE_KEY`.

## 2. Known Day 2 Security Limitations

- Client queries against Supabase will return empty/denied until Day 3 Authentication and Day 4 reviewed RBAC/RLS policies are applied.

## 3. Day 3 & Day 4 Roadmap

- **Day 3 (Authentication):** Supabase Auth login/session flows, profile bootstrap, and protected route guards.
- **Day 4 (RBAC & RLS):** Helper functions (`is_platform_admin()`, `has_restaurant_role()`) and reviewed per-table RLS policies protecting `audit_logs`, `restaurant_payment_settings`, invoices, and tenant rows.
