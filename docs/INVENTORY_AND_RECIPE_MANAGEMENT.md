# RestroPilot — Day 13: Advanced Inventory Intelligence & Recipe Management

## Overview

Day 13 delivers a production-ready, multi-tenant **Inventory Intelligence, Procurement, FEFO Batch Control & Recipe Costing Studio** built cleanly on top of Day 1–12 Orbit OS foundations without duplicating existing tables.

- **Database Migrations:**
  - [20261224000100_day13_inventory_recipe_schema.sql](../supabase/migrations/20261224000100_day13_inventory_recipe_schema.sql)
  - [20261224000200_day13_inventory_recipe_rls_rpcs.sql](../supabase/migrations/20261224000200_day13_inventory_recipe_rls_rpcs.sql)
- **Incremental Extensions:** Extends existing `inventory_items`, `stock_movements` (now guarded as an immutable append-only ledger), `suppliers`, and `order_counters` (`last_po_seq`, `last_grn_seq`, `last_count_seq`).
- **Auto-Provisioned Defaults:** `day13_ensure_restaurant_inventory_defaults(UUID)` provisions 8 system units (`g`, `kg`, `ml`, `l`, `pc`, `pkt`, `box`, `btl`), 10 starter food & non-food categories, storage zones (`Main Kitchen` default, `Dry Storage`, `Walk-in Chiller`, `Freezer`, `Beverage Station`), and `inventory_settings` for both existing restaurants and newly onboarded tenants.

## Architecture & Safeguards

### 1. Precision Monetary & Quantity Accounting
- All costs, valuation snapshots, purchase order lines, goods receipt lines, wastage estimates, and food costs are stored in **integer minor units (`BIGINT` `_paise`)**.
- Quantities use **`NUMERIC(14, 4)`** and conversion factors use **`NUMERIC(18, 6)`**.
- Weighted-average unit costs are recomputed on stock receipts via integer `round(...)` math — never floating-point arithmetic.
- Recipe profitability metrics strictly present **Ingredient Gross Margin** (`selling excl. tax − ingredient cost`), explicitly distinguishing ingredient margins from full operating net profit.

### 2. Measurement Units & Package Conversions
- Units belong to `WEIGHT`, `VOLUME`, or `COUNT` families.
- Standard same-family conversions (`1 kg = 1000 g`, `1 L = 1000 ml`) resolve automatically.
- Cross-family conversions (e.g., `Weight ↔ Volume` or `Count ↔ Volume`) are **strictly rejected** unless explicitly registered per ingredient in `inventory_item_unit_conversions` (e.g., `1 bottle = 750 ml` for syrup).

### 3. Procurement (`DRAFT -> ORDERED -> PARTIALLY_RECEIVED -> RECEIVED` / `CANCELLED`)
- Concurrency-safe numbering via `order_counters` (`PO-000001`, `GRN-000001`, `CNT-000001`).
- Submitting or approving a Purchase Order **never** increments stock balances.
- Stock only increases upon physical **Goods Receipt Note (`receive_purchase_order_goods`)**, which:
  - Enforces `received_quantity <= ordered_quantity - previously_received` (blocks over-receiving).
  - Supports partial deliveries across multiple GRNs.
  - Creates `inventory_batches` with lot numbers, manufacturing/expiry dates, and storage zone allocation.
  - Updates `average_cost_paise` and `last_purchase_cost_paise`.

### 4. FEFO/FIFO Batches, Transfers & Physical Stock Audits
- Batches follow `AVAILABLE -> EXPIRING_SOON -> EXPIRED` plus `QUARANTINED` and `DEPLETED`.
- Automatic and manual stock consumption prioritizes **FEFO** (`expiry_date ASC NULLS LAST`, then `received_date ASC`) and **never consumes `EXPIRED`, `QUARANTINED`, or `DEPLETED` batches**.
- Location transfers (`transfer_inventory_stock`) atomically deduct source balance and add destination balance (`TRANSFER_OUT` + `TRANSFER_IN`) without altering total restaurant stock.
- Physical cycle counts (`create_inventory_stock_count`, `approve_inventory_stock_count`) verify optimistic `item_version_snapshot` against live `inventory_items.version` so stale counts cannot overwrite concurrent kitchen deductions or receipts.

### 5. Versioned Recipes & Automatic Kitchen Stock Consumption
- `recipes` supports immutable versioning per `menu_item_id` so historical `inventory_consumptions` retain exact recipe versions and ingredient costs.
- `recipe_ingredients` supports:
  - `BASE`: standard dish BOM
  - `VARIANT`: `ADD` extra quantity or `REPLACE_BASE_INGREDIENT` (e.g. Vegan Tofu replacing Paneer)
  - `ADDON`: optional add-on ingredient consumption (unmapped optional add-ons do not false-block prep)
- Trigger integration hooks (`day13_on_order_insert_inventory`, `day13_on_order_update_inventory`, `day13_on_kitchen_item_prep_inventory`):
  - Respects `inventory_settings.consumption_trigger` (`ON_PREP_START` default or `ON_ORDER_ACCEPT`).
  - Optional reservation (`reserve_stock_on_order_accept`) releases cleanly on pre-prep cancellation and logs post-prep wastage alerts after kitchen prep starts.
  - Deduplicated via deterministic idempotency keys per `(order_item_id, inventory_item_id)` so multi-station KOT splits never double-deduct.
  - Authorized shortage retry (`retry_pending_order_consumption`) and audited mistake reversal (`reverse_order_consumption`).

### 6. Storage, RBAC & Multi-Tenant Security
- Ingredient images are validated (`JPEG`, `PNG`, `WEBP`, `AVIF`, max 5 MB) and scoped to `restaurant-assets/<restaurant_id>/inventory/items/*` via PostgreSQL storage RLS (`inventory.manage`).
- 10 granular Day 13 permissions govern read, adjustments, supplier privacy, purchasing, approval, recipes, sensitive costing/margins, wastage, audits, reports, and inventory settings.
- `suppliers`, `purchase_orders`, and `goods_receipts` are hidden from Waiters, Cashiers, Kitchen staff, and Customers.
- CSV exports neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR) via `escapeCsvCell` / `buildCsvContent`.
