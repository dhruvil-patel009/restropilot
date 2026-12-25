# RestroPilot — Migration & Type Generation Guide

## 1. Migration Sequence (`supabase/migrations/`)

1. `20261216000100_extensions_enums_common.sql` — `pgcrypto`, domain enums, `set_updated_at()` trigger function
2. `20261216000200_platform_and_tenants.sql` — `restaurants`, `profiles`, `platform_admins`, `restaurant_members`, `subscriptions`
3. `20261216000300_restaurant_settings.sql` — `restaurant_settings`, `restaurant_payment_settings`
4. `20261216000400_menu_management.sql` — `menu_categories`, `menu_items`, `menu_item_variants`
5. `20261216000500_tables_and_sessions.sql` — `restaurant_tables`, `table_sessions` (enforces 1 active session per table)
6. `20261216000600_orders_and_items.sql` — `orders`, `order_items`, `order_status_history`
7. `20261216000700_customers_invoices_payments.sql` — `customers`, `invoices`, `invoice_items`, `payments`, `feedback`
8. `20261216000800_inventory_suppliers_expenses.sql` — `inventory_items`, `stock_movements`, `suppliers`, `purchases`, `purchase_items`, `expenses`
9. `20261216000900_notifications_and_audit.sql` — `notifications`, `push_subscriptions`, `audit_logs`
10. `20261216001000_indexes_and_security_foundation.sql` — Performance indexes + `ENABLE ROW LEVEL SECURITY` on all 29 tables
11. `20261216001100_auth_profile_foundation.sql` — Auth profile trigger & self-read policy
12. `20261216001200_rbac_permissions_and_helpers.sql` — Role-permission matrix & authorization helpers
13. `20261216001300_rls_policies_day4.sql` — Scoped read RLS policies
14. `20261217000100_day5_onboarding_subscriptions.sql` — Subscription plans, history, and invitations
15. `20261217000200_day5_transactional_rpcs_rls.sql` — Day 5 transactional RPCs & suspension enforcement
16. `20261217000300_day6_restaurant_settings_studio.sql` — Business Studio settings & operating hours
17. `20261217000400_day6_storage_and_settings_rpcs.sql` — Private `restaurant-assets` bucket & settings RPCs
18. `20261218000100_day7_menu_management_schema.sql` — Menu categories hierarchy, dishes, variants, add-on groups, item images & menu schedules
19. `20261218000200_day7_menu_rls_storage_rpcs.sql` — Menu RLS policies, storage menu policies, and audited menu/validation RPCs

## 2. Applying Migrations Locally (Disposable Dev DB Only)

```bash
# 1. Start local Supabase stack (requires Docker + Supabase CLI)
supabase start

# 2. Reset local database and apply all migrations + development seed.sql
supabase db reset
```

> **Warning:** Never run `supabase db reset` against staging or production databases, and never run `supabase/seed.sql` in production.

## 3. Regenerating Shared TypeScript Database Types

After modifying migrations and applying them locally:

```bash
pnpm exec supabase gen types typescript --local > packages/types/src/database.ts
```

## 4. Pushing to Remote (Only With Explicit Approval)

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push --remote
```

### Day 8 Edge Function & Production QR Origin

After pushing `20261219000100_day8_table_floor_qr_schema.sql` and `20261219000200_day8_table_floor_qr_rls_rpcs.sql`:

1. Deploy `resolve-qr-token`: `pnpm exec supabase functions deploy resolve-qr-token --project-ref YOUR_PROJECT_REF`
2. Set `VITE_CUSTOMER_APP_URL` to your public HTTPS Customer App domain (e.g. `https://menu.yourdomain.com`) before building production bundles so printed QR codes never reference `localhost`.

### Day 9 Customer Digital Menu Migration & Edge Function

After pushing `20261219000100_day8_table_floor_qr_schema.sql`, `20261219000200_day8_table_floor_qr_rls_rpcs.sql`, and `20261220000100_day9_customer_digital_menu.sql`:

1. Ensure `supabase db push --remote` completes successfully **before** generating remote database types. On Windows PowerShell 5.1, write generated types to a temporary UTF-8 file (`pnpm exec supabase gen types typescript --remote | Set-Content -Encoding utf8 supabase/types.generated.tmp.ts`) and diff/merge new tables and RPCs into `packages/types/src/database.ts` rather than overwriting `packages/types/src/database.ts` with `>` (which writes UTF-16LE and removes curated `Db*` / `TableDef` aliases).
2. Deploy `public-menu`: `pnpm exec supabase functions deploy public-menu --project-ref YOUR_PROJECT_REF`
3. Confirm `VITE_CUSTOMER_APP_URL` matches your deployed `apps/customer-web` URL (local dev port is `3001` as configured in `.env.example` and `apps/customer-web/vite.config.ts`).

### Day 10 Ordering Migrations & Edge Function

After pushing `20261221000100_day10_ordering_sessions_schema.sql` and `20261221000200_day10_ordering_rls_rpcs.sql`:

1. Push migrations cleanly: `pnpm exec supabase db push --remote` (note: both Day 9 `20261220000100` and Day 10 `20261221000100` + `20261221000200` must be applied in order).
2. Regenerate remote database types into a UTF-8 temporary file (`pnpm exec supabase gen types typescript --remote | Set-Content -Encoding utf8 supabase/types.generated.tmp.ts`) and verify alignment with `packages/types/src/database.ts`.
3. Deploy the customer ordering Edge Function: `pnpm exec supabase functions deploy customer-ordering --project-ref YOUR_PROJECT_REF` (and confirm `public-menu` & `resolve-qr-token` are deployed).
4. In **Business Studio -> Order & Dining Policies (`/settings/orders`)**, explicitly enable QR self-ordering and choose `STAFF_ACTIVATED_SESSION` or `SHORT_LIVED_QR_TOKEN` before expecting guest QR checkout (defaults securely to `DISABLED`).

