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
supabase db push
```
