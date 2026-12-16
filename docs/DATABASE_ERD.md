# RestroPilot — Database Entity Relationship Diagram (ERD)

**Total Tables:** 29 (defined across 10 ordered migrations in `supabase/migrations/`)

## Mermaid ER Diagram

```mermaid
erDiagram
  restaurants ||--o{ restaurant_members : has
  restaurants ||--o{ subscriptions : has
  restaurants ||--|| restaurant_settings : configures
  restaurants ||--|| restaurant_payment_settings : configures
  restaurants ||--o{ menu_categories : owns
  restaurants ||--o{ menu_items : owns
  restaurants ||--o{ restaurant_tables : owns
  restaurants ||--o{ table_sessions : hosts
  restaurants ||--o{ orders : records
  restaurants ||--o{ invoices : issues
  restaurants ||--o{ inventory_items : tracks
  restaurants ||--o{ suppliers : works_with
  restaurants ||--o{ expenses : logs
  restaurants ||--o{ notifications : sends
  restaurants ||--o{ audit_logs : audits

  menu_categories ||--o{ menu_items : contains
  menu_items ||--o{ menu_item_variants : has

  restaurant_tables ||--o{ table_sessions : opens
  table_sessions ||--o{ orders : groups
  table_sessions ||--o| invoices : settles

  orders ||--o{ order_items : contains
  orders ||--o{ order_status_history : tracks
  invoices ||--o{ invoice_items : snapshots
  invoices ||--o{ payments : receives

  inventory_items ||--o{ stock_movements : records
  suppliers ||--o{ purchases : supplies
  purchases ||--o{ purchase_items : contains
  inventory_items ||--o{ purchase_items : restocks
```

## Table Dictionary (29 Tables)

| Domain | Tables |
| --- | --- |
| Core (5) | `restaurants`, `profiles`, `platform_admins`, `restaurant_members`, `subscriptions` |
| Settings (2) | `restaurant_settings`, `restaurant_payment_settings` |
| Menu (3) | `menu_categories`, `menu_items`, `menu_item_variants` |
| Tables (2) | `restaurant_tables`, `table_sessions` |
| Orders (3) | `orders`, `order_items`, `order_status_history` |
| Billing & Customers (5) | `customers`, `invoices`, `invoice_items`, `payments`, `feedback` |
| Inventory & Expenses (6) | `inventory_items`, `stock_movements`, `suppliers`, `purchases`, `purchase_items`, `expenses` |
| System (3) | `notifications`, `push_subscriptions`, `audit_logs` |
