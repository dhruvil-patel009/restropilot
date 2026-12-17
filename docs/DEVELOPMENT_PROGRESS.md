# RestroPilot — Development Progress

## Day 1–4 (Completed)

- [x] Monorepo, 5 Vite apps (`3000`–`3004`), `apps/desktop` placeholder, 11 shared packages
- [x] 30-table PostgreSQL schema, `Emerald Command Center` UI, PKCE auth, RBAC & RLS policies

## Day 5: Super Admin, Restaurant Onboarding & Subscription Foundation (Completed)

- [x] `20261217000100_day5_onboarding_subscriptions.sql` & `20261217000200_day5_transactional_rpcs_rls.sql` (`subscription_plans`, `subscription_history`, `restaurant_invitations`, atomic RPCs, suspension enforcement)
- [x] 6 Supabase Edge Functions (`register-restaurant`, `resend-invitation`, `accept-invitation`, `manage-restaurant-status`, `manage-subscription`, `platform-dashboard`)
- [x] Super Admin Platform Command Center (`apps/super-admin`) with real DB dashboard, 4-step registration wizard, directory, 6-tab detail view, plans, subscriptions, invitations, and audit logs
- [x] Restaurant Admin invitation acceptance UI (`/accept-invitation`) in `apps/admin-web`
- [x] Documentation: `SUPER_ADMIN.md`, `RESTAURANT_ONBOARDING.md`, `INVITATION_FLOW.md`, `SUBSCRIPTION_MANAGEMENT.md`, `EDGE_FUNCTIONS.md`

## Scheduled Next (Day 6–8+)

- [ ] Restaurant Settings, Menu CRUD, Table QR management, and customer/waiter ordering RPCs
- [ ] KDS transitions, transactional invoicing, direct UPI QR, and manual payment verification
