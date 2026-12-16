# RestroPilot — Database Design

**Status:** Day 2 Schema & Migrations Created (29 Tables, RLS Enabled Deny-by-Default)

See [DATABASE_ERD.md](DATABASE_ERD.md) for the Mermaid ER diagram and [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) for local application and type regeneration commands.

## 1. Engineering Standards

- UUID primary keys with `gen_random_uuid()`
- Explicit tenant-scoped `restaurant_id` columns and composite tenant foreign keys `(restaurant_id, id)` to prevent cross-tenant linking
- `TIMESTAMPTZ` stored in UTC, default restaurant timezone `Asia/Kolkata`
- `BIGINT` integer paise for all monetary amounts; `NUMERIC(12, 3)` for exact inventory quantities
- `updated_at` triggers via `public.set_updated_at()` with `SET search_path = public, pg_temp`

## 2. Key Business Constraints Enforced

- **One active dining session per table:** `idx_one_active_session_per_table` partial unique index on `table_sessions(table_id)`
- **Maximum one final invoice per dining session:** `idx_one_final_invoice_per_session` partial unique index on `invoices(session_id) WHERE status <> 'VOID'`
- **Unique invoice numbers per restaurant:** `UNIQUE (restaurant_id, invoice_number)`
- **Idempotency:** Restaurant-scoped partial unique indexes on `orders`, `invoices`, and `payments`
- **Immutable snapshots:** `order_items` price/name snapshots; `invoices` historical `merchant_upi_id_snapshot`, `merchant_payee_name_snapshot`, and `upi_uri_snapshot`
- **Non-negative inventory:** `CHECK (current_quantity >= 0)` and `CHECK (balance_after >= 0)`

## 4. Day 3 Profile Foundation

- `20261216001100_auth_profile_foundation.sql` adds `public.handle_new_user()` trigger on `auth.users`, idempotent backfill for existing users, and a narrowly scoped `profiles_select_own` RLS policy (`auth.uid() = id`). Operational tables remain deny-by-default until Day 4.
