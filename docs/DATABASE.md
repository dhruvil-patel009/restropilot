# RestroPilot — Database Design

**Status:** Planned for Day 2+ (No database tables created on Day 1)

## 1. Design Principles

- UUID primary keys
- Restaurant-scoped foreign keys (`restaurant_id`) with PostgreSQL Row Level Security (RLS)
- UTC timestamps (`timestamptz`)
- Integer paise for all monetary values (no floating-point currency)
- Exact decimal quantities for inventory stock
- Partial unique index enforcing **one active dining session per table**
- Unique constraint enforcing **one final invoice per dining session**

## 2. Planned Core Tables

- **Tenant & Auth:** `restaurants`, `restaurant_settings`, `restaurant_payment_settings`, `profiles`, `restaurant_members`, `subscriptions`
- **Menu & Tables:** `restaurant_tables`, `table_sessions`, `menu_categories`, `menu_items`, `menu_item_variants`
- **Orders & Billing:** `orders`, `order_items`, `order_status_history`, `invoices`, `invoice_items`, `payments`
- **Inventory & Operations:** `customers`, `feedback`, `inventory_items`, `stock_movements`, `suppliers`, `purchases`, `purchase_items`, `expenses`
- **Events & Audit:** `notifications`, `push_subscriptions`, `audit_logs`

## 3. Supabase Directory

- `supabase/migrations/` — Reserved for Day 2+ SQL migrations
- `supabase/functions/` — Reserved for Day 2+ Edge Functions
- `supabase/seed.sql` — Placeholder only on Day 1
