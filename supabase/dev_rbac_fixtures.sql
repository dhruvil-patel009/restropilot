-- RestroPilot — Development-Only RBAC Membership Bootstrap Script
-- DO NOT run in production. Run manually in a disposable dev DB after creating Auth users.
-- Replace the placeholder UUIDs below with actual auth.users.id UUIDs from Supabase Auth.

BEGIN;

-- Fictional dev restaurants from Day 2 seed.sql:
-- Restaurant A: 11111111-1111-4111-8111-111111111111 (Emerald Spice Kitchen)
-- Restaurant B: 22222222-2222-4222-8222-222222222222 (Saffron Courtyard Bistro)

-- Example psql variables (override with -v or replace UUID literals before running):
-- 1. Platform Administrator
-- INSERT INTO public.platform_admins (user_id, is_active)
-- VALUES ('00000000-0000-4000-8000-000000000001', true)
-- ON CONFLICT (user_id) DO UPDATE SET is_active = EXCLUDED.is_active;

-- 2. Restaurant A Staff (Admin, Manager, Cashier, Waiter, Kitchen Staff)
-- INSERT INTO public.restaurant_members (restaurant_id, user_id, role, is_active)
-- VALUES
--   ('11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000002', 'RESTAURANT_ADMIN', true),
--   ('11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000003', 'MANAGER', true),
--   ('11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000004', 'CASHIER', true),
--   ('11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000005', 'WAITER', true),
--   ('11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000006', 'KITCHEN_STAFF', true),
--   -- 3. Restaurant B Administrator
--   ('22222222-2222-4222-8222-222222222222', '00000000-0000-4000-8000-000000000007', 'RESTAURANT_ADMIN', true),
--   -- 4. Multi-restaurant user with different roles in A (WAITER) and B (MANAGER)
--   ('11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000008', 'WAITER', true),
--   ('22222222-2222-4222-8222-222222222222', '00000000-0000-4000-8000-000000000008', 'MANAGER', true),
--   -- 5. User 00000000-0000-4000-8000-000000000009 intentionally has NO membership
--   -- 6. Inactive membership
--   ('11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000010', 'WAITER', false)
-- ON CONFLICT (restaurant_id, user_id) DO UPDATE
--   SET role = EXCLUDED.role, is_active = EXCLUDED.is_active;

-- Safe cleanup snippet (when resetting dev test memberships):
-- DELETE FROM public.restaurant_members WHERE restaurant_id IN ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222');

COMMIT;
