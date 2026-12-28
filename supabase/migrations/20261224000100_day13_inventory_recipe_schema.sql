-- Migration 0029: Day 13 Inventory Intelligence, Procurement, Batches, Locations & Recipe Studio (Schema)
-- Constraints:
--   1. Non-destructive incremental extensions to Day 2 `inventory_items`, `stock_movements`, `suppliers`, and Day 10 `order_counters`.
--   2. Integer minor-unit `_paise` (BIGINT) for all monetary costs and prices; NUMERIC(14,4) for quantities; NUMERIC(18,6) for unit factors.
--   3. Composite `(restaurant_id, id)` foreign keys enforce strict multi-tenant relational isolation.
--   4. Append-only ledger guard prevents direct client updates/deletes on `stock_movements`.

-- 1. Extend existing stock_movement_type enum safely (literals used inside Part 2 functions)
ALTER TYPE public.stock_movement_type ADD VALUE IF NOT EXISTS 'OPENING_STOCK';
ALTER TYPE public.stock_movement_type ADD VALUE IF NOT EXISTS 'PURCHASE_RECEIPT';
ALTER TYPE public.stock_movement_type ADD VALUE IF NOT EXISTS 'RECIPE_CONSUMPTION';
ALTER TYPE public.stock_movement_type ADD VALUE IF NOT EXISTS 'SUPPLIER_RETURN';
ALTER TYPE public.stock_movement_type ADD VALUE IF NOT EXISTS 'TRANSFER_OUT';
ALTER TYPE public.stock_movement_type ADD VALUE IF NOT EXISTS 'TRANSFER_IN';
ALTER TYPE public.stock_movement_type ADD VALUE IF NOT EXISTS 'REVERSAL';
ALTER TYPE public.stock_movement_type ADD VALUE IF NOT EXISTS 'RESERVATION';
ALTER TYPE public.stock_movement_type ADD VALUE IF NOT EXISTS 'RESERVATION_RELEASE';

-- 2. New Day 13 enums
DO $$ BEGIN
  CREATE TYPE public.inventory_unit_family AS ENUM ('WEIGHT', 'VOLUME', 'COUNT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.inventory_item_type AS ENUM ('INGREDIENT', 'BEVERAGE', 'PACKAGING', 'CLEANING', 'SUPPLY');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.inventory_valuation_method AS ENUM ('WEIGHTED_AVERAGE', 'FIFO', 'FEFO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.inventory_consumption_trigger AS ENUM ('ON_PREP_START', 'ON_ORDER_ACCEPT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.inventory_shortage_policy AS ENUM ('ALLOW_SHORTAGE_WARNING', 'DEDUCT_AVAILABLE_ONLY', 'STRICT_BLOCK');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.purchase_order_status AS ENUM ('DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.inventory_batch_status AS ENUM ('AVAILABLE', 'EXPIRING_SOON', 'EXPIRED', 'QUARANTINED', 'DEPLETED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.inventory_wastage_reason AS ENUM ('EXPIRED', 'DAMAGED', 'SPOILAGE', 'PREP_WASTE', 'CANCELLED_FOOD', 'DISCREPANCY', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.inventory_count_status AS ENUM ('DRAFT', 'IN_PROGRESS', 'PENDING_APPROVAL', 'APPROVED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.inventory_alert_type AS ENUM (
    'LOW_STOCK',
    'OUT_OF_STOCK',
    'EXPIRING_SOON',
    'EXPIRED_BATCH',
    'PENDING_DELIVERY',
    'STOCK_DISCREPANCY',
    'UNMAPPED_RECIPE'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.inventory_alert_status AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3. Guard helper for append-only stock_movements ledger
CREATE OR REPLACE FUNCTION public.day13_prevent_append_only_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Stock movement ledger records are append-only and immutable' USING ERRCODE = '42501';
END;
$$;

-- 4. Extend order_counters for concurrency-safe PO, GRN & Count numbering
ALTER TABLE public.order_counters
  ADD COLUMN IF NOT EXISTS last_po_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_po_seq >= 0),
  ADD COLUMN IF NOT EXISTS last_grn_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_grn_seq >= 0),
  ADD COLUMN IF NOT EXISTS last_count_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_count_seq >= 0);

-- 5. Inventory Categories
CREATE TABLE IF NOT EXISTS public.inventory_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  slug TEXT NOT NULL CHECK (char_length(trim(slug)) BETWEEN 1 AND 80),
  description TEXT,
  item_type public.inventory_item_type NOT NULL DEFAULT 'INGREDIENT',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, slug)
);

ALTER TABLE public.inventory_categories ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_inventory_categories_updated_at ON public.inventory_categories;
CREATE TRIGGER trg_inventory_categories_updated_at
  BEFORE UPDATE ON public.inventory_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_inventory_categories_immutable_tenant ON public.inventory_categories;
CREATE TRIGGER trg_inventory_categories_immutable_tenant
  BEFORE UPDATE ON public.inventory_categories
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

CREATE INDEX IF NOT EXISTS idx_inventory_categories_rest
  ON public.inventory_categories (restaurant_id, sort_order)
  WHERE deleted_at IS NULL;

-- 6. Inventory Measurement Units
CREATE TABLE IF NOT EXISTS public.inventory_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  code TEXT NOT NULL CHECK (char_length(trim(code)) BETWEEN 1 AND 24),
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 60),
  symbol TEXT NOT NULL CHECK (char_length(trim(symbol)) BETWEEN 1 AND 16),
  unit_family public.inventory_unit_family NOT NULL,
  is_base_unit BOOLEAN NOT NULL DEFAULT false,
  base_unit_code TEXT NOT NULL CHECK (char_length(trim(base_unit_code)) BETWEEN 1 AND 24),
  conversion_factor_to_base NUMERIC(18, 6) NOT NULL DEFAULT 1 CHECK (conversion_factor_to_base > 0),
  is_system BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, code)
);

ALTER TABLE public.inventory_units ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_inventory_units_updated_at ON public.inventory_units;
CREATE TRIGGER trg_inventory_units_updated_at
  BEFORE UPDATE ON public.inventory_units
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_inventory_units_immutable_tenant ON public.inventory_units;
CREATE TRIGGER trg_inventory_units_immutable_tenant
  BEFORE UPDATE ON public.inventory_units
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 7. Storage Locations
CREATE TABLE IF NOT EXISTS public.inventory_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  code TEXT NOT NULL CHECK (char_length(trim(code)) BETWEEN 1 AND 24),
  location_type TEXT NOT NULL DEFAULT 'CUSTOM'
    CHECK (location_type IN ('MAIN_KITCHEN', 'DRY_STORAGE', 'REFRIGERATOR', 'FREEZER', 'BEVERAGE_STATION', 'CUSTOM')),
  description TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, code)
);

ALTER TABLE public.inventory_locations ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_inventory_locations_updated_at ON public.inventory_locations;
CREATE TRIGGER trg_inventory_locations_updated_at
  BEFORE UPDATE ON public.inventory_locations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_inventory_locations_immutable_tenant ON public.inventory_locations;
CREATE TRIGGER trg_inventory_locations_immutable_tenant
  BEFORE UPDATE ON public.inventory_locations
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_locations_default
  ON public.inventory_locations (restaurant_id)
  WHERE is_default = true AND deleted_at IS NULL;

-- 8. Extend existing Day 2 Suppliers
ALTER TABLE public.suppliers
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS gstin TEXT,
  ADD COLUMN IF NOT EXISTS supplied_categories TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS payment_terms TEXT,
  ADD COLUMN IF NOT EXISTS lead_time_days INTEGER CHECK (lead_time_days IS NULL OR lead_time_days BETWEEN 0 AND 365),
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_suppliers_immutable_tenant ON public.suppliers;
CREATE TRIGGER trg_suppliers_immutable_tenant
  BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

CREATE INDEX IF NOT EXISTS idx_suppliers_rest_active
  ON public.suppliers (restaurant_id, is_active)
  WHERE deleted_at IS NULL;

-- 9. Extend existing Day 2 Inventory Items
ALTER TABLE public.inventory_items
  ALTER COLUMN current_quantity TYPE NUMERIC(14, 4),
  ALTER COLUMN low_stock_threshold TYPE NUMERIC(14, 4),
  ADD COLUMN IF NOT EXISTS category_id UUID,
  ADD COLUMN IF NOT EXISTS item_type public.inventory_item_type NOT NULL DEFAULT 'INGREDIENT',
  ADD COLUMN IF NOT EXISTS image_path TEXT,
  ADD COLUMN IF NOT EXISTS base_unit_id UUID,
  ADD COLUMN IF NOT EXISTS purchase_unit_id UUID,
  ADD COLUMN IF NOT EXISTS purchase_unit TEXT,
  ADD COLUMN IF NOT EXISTS purchase_to_base_factor NUMERIC(18, 6) NOT NULL DEFAULT 1 CHECK (purchase_to_base_factor > 0),
  ADD COLUMN IF NOT EXISTS reserved_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  ADD COLUMN IF NOT EXISTS max_stock_level NUMERIC(14, 4) CHECK (max_stock_level IS NULL OR max_stock_level >= 0),
  ADD COLUMN IF NOT EXISTS preferred_supplier_id UUID,
  ADD COLUMN IF NOT EXISTS default_location_id UUID,
  ADD COLUMN IF NOT EXISTS track_batches BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS track_expiry BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS expiry_warning_days INTEGER NOT NULL DEFAULT 7 CHECK (expiry_warning_days BETWEEN 1 AND 365),
  ADD COLUMN IF NOT EXISTS current_unit_cost_paise BIGINT NOT NULL DEFAULT 0 CHECK (current_unit_cost_paise >= 0),
  ADD COLUMN IF NOT EXISTS average_cost_paise BIGINT NOT NULL DEFAULT 0 CHECK (average_cost_paise >= 0),
  ADD COLUMN IF NOT EXISTS last_purchase_cost_paise BIGINT NOT NULL DEFAULT 0 CHECK (last_purchase_cost_paise >= 0),
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1);

ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  ALTER TABLE public.inventory_items
    ADD CONSTRAINT fk_inventory_items_category
      FOREIGN KEY (restaurant_id, category_id)
      REFERENCES public.inventory_categories(restaurant_id, id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.inventory_items
    ADD CONSTRAINT fk_inventory_items_base_unit
      FOREIGN KEY (restaurant_id, base_unit_id)
      REFERENCES public.inventory_units(restaurant_id, id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.inventory_items
    ADD CONSTRAINT fk_inventory_items_purchase_unit
      FOREIGN KEY (restaurant_id, purchase_unit_id)
      REFERENCES public.inventory_units(restaurant_id, id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.inventory_items
    ADD CONSTRAINT fk_inventory_items_supplier
      FOREIGN KEY (restaurant_id, preferred_supplier_id)
      REFERENCES public.suppliers(restaurant_id, id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.inventory_items
    ADD CONSTRAINT fk_inventory_items_location
      FOREIGN KEY (restaurant_id, default_location_id)
      REFERENCES public.inventory_locations(restaurant_id, id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DROP TRIGGER IF EXISTS trg_inventory_items_immutable_tenant ON public.inventory_items;
CREATE TRIGGER trg_inventory_items_immutable_tenant
  BEFORE UPDATE ON public.inventory_items
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

CREATE INDEX IF NOT EXISTS idx_inventory_items_rest_active
  ON public.inventory_items (restaurant_id, is_active, item_type)
  WHERE deleted_at IS NULL;

-- 10. Custom Per-Ingredient Package Unit Conversions
CREATE TABLE IF NOT EXISTS public.inventory_item_unit_conversions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL,
  from_unit_id UUID NOT NULL,
  to_unit_id UUID NOT NULL,
  factor NUMERIC(18, 6) NOT NULL CHECK (factor > 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, inventory_item_id, from_unit_id, to_unit_id),
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, from_unit_id)
    REFERENCES public.inventory_units(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, to_unit_id)
    REFERENCES public.inventory_units(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.inventory_item_unit_conversions ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_inventory_item_conversions_updated_at ON public.inventory_item_unit_conversions;
CREATE TRIGGER trg_inventory_item_conversions_updated_at
  BEFORE UPDATE ON public.inventory_item_unit_conversions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. Location Stock Balances
CREATE TABLE IF NOT EXISTS public.inventory_stock_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL,
  location_id UUID NOT NULL,
  on_hand_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (on_hand_quantity >= 0),
  reserved_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, inventory_item_id, location_id),
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, location_id)
    REFERENCES public.inventory_locations(restaurant_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.inventory_stock_balances ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_inventory_stock_balances_updated_at ON public.inventory_stock_balances;
CREATE TRIGGER trg_inventory_stock_balances_updated_at
  BEFORE UPDATE ON public.inventory_stock_balances
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_inventory_stock_balances_lookup
  ON public.inventory_stock_balances (restaurant_id, inventory_item_id, location_id);

-- 12. Purchase Orders & Purchase Order Items
CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  po_number TEXT NOT NULL CHECK (char_length(trim(po_number)) >= 1),
  supplier_id UUID NOT NULL,
  destination_location_id UUID,
  status public.purchase_order_status NOT NULL DEFAULT 'DRAFT',
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  subtotal_paise BIGINT NOT NULL DEFAULT 0 CHECK (subtotal_paise >= 0),
  tax_paise BIGINT NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  total_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_paise >= 0),
  expected_delivery_date DATE,
  ordered_at TIMESTAMPTZ,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  received_at TIMESTAMPTZ,
  cancelled_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, po_number),
  FOREIGN KEY (restaurant_id, supplier_id)
    REFERENCES public.suppliers(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, destination_location_id)
    REFERENCES public.inventory_locations(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_purchase_orders_updated_at ON public.purchase_orders;
CREATE TRIGGER trg_purchase_orders_updated_at
  BEFORE UPDATE ON public.purchase_orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_purchase_orders_immutable_tenant ON public.purchase_orders;
CREATE TRIGGER trg_purchase_orders_immutable_tenant
  BEFORE UPDATE ON public.purchase_orders
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

CREATE INDEX IF NOT EXISTS idx_purchase_orders_status
  ON public.purchase_orders (restaurant_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  purchase_order_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL,
  ordered_quantity NUMERIC(14, 4) NOT NULL CHECK (ordered_quantity > 0),
  received_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (received_quantity >= 0),
  purchase_unit_code TEXT NOT NULL,
  base_conversion_factor NUMERIC(18, 6) NOT NULL DEFAULT 1 CHECK (base_conversion_factor > 0),
  unit_cost_paise BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost_paise >= 0),
  tax_rate_bps INTEGER NOT NULL DEFAULT 0 CHECK (tax_rate_bps BETWEEN 0 AND 10000),
  line_total_paise BIGINT NOT NULL DEFAULT 0 CHECK (line_total_paise >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (received_quantity <= ordered_quantity),
  UNIQUE (restaurant_id, id),
  FOREIGN KEY (restaurant_id, purchase_order_id)
    REFERENCES public.purchase_orders(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_purchase_order_items_updated_at ON public.purchase_order_items;
CREATE TRIGGER trg_purchase_order_items_updated_at
  BEFORE UPDATE ON public.purchase_order_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 13. Goods Receipts (GRNs)
CREATE TABLE IF NOT EXISTS public.goods_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  purchase_order_id UUID,
  supplier_id UUID NOT NULL,
  grn_number TEXT NOT NULL CHECK (char_length(trim(grn_number)) >= 1),
  total_cost_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_cost_paise >= 0),
  idempotency_key TEXT,
  notes TEXT,
  received_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, grn_number),
  FOREIGN KEY (restaurant_id, purchase_order_id)
    REFERENCES public.purchase_orders(restaurant_id, id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id, supplier_id)
    REFERENCES public.suppliers(restaurant_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.goods_receipts ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS uq_goods_receipts_idempotency
  ON public.goods_receipts (restaurant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_goods_receipts_po
  ON public.goods_receipts (restaurant_id, purchase_order_id, received_at DESC);

-- 14. Inventory Batches (FEFO / FIFO tracking)
CREATE TABLE IF NOT EXISTS public.inventory_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL,
  location_id UUID NOT NULL,
  supplier_id UUID,
  goods_receipt_id UUID,
  batch_number TEXT NOT NULL CHECK (char_length(trim(batch_number)) >= 1),
  manufacturing_date DATE,
  received_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expiry_date DATE,
  original_quantity NUMERIC(14, 4) NOT NULL CHECK (original_quantity > 0),
  remaining_quantity NUMERIC(14, 4) NOT NULL CHECK (remaining_quantity >= 0),
  reserved_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  unit_cost_paise BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost_paise >= 0),
  status public.inventory_batch_status NOT NULL DEFAULT 'AVAILABLE',
  notes TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (remaining_quantity <= original_quantity),
  CHECK (expiry_date IS NULL OR manufacturing_date IS NULL OR expiry_date >= manufacturing_date),
  UNIQUE (restaurant_id, id),
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, location_id)
    REFERENCES public.inventory_locations(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, supplier_id)
    REFERENCES public.suppliers(restaurant_id, id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id, goods_receipt_id)
    REFERENCES public.goods_receipts(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.inventory_batches ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_inventory_batches_updated_at ON public.inventory_batches;
CREATE TRIGGER trg_inventory_batches_updated_at
  BEFORE UPDATE ON public.inventory_batches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_inventory_batches_immutable_tenant ON public.inventory_batches;
CREATE TRIGGER trg_inventory_batches_immutable_tenant
  BEFORE UPDATE ON public.inventory_batches
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

CREATE INDEX IF NOT EXISTS idx_inventory_batches_fefo
  ON public.inventory_batches (restaurant_id, inventory_item_id, status, expiry_date ASC NULLS LAST, received_date ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS public.goods_receipt_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  goods_receipt_id UUID NOT NULL,
  purchase_order_item_id UUID,
  inventory_item_id UUID NOT NULL,
  location_id UUID NOT NULL,
  batch_id UUID,
  batch_number TEXT,
  manufacturing_date DATE,
  expiry_date DATE,
  received_quantity NUMERIC(14, 4) NOT NULL CHECK (received_quantity > 0),
  base_quantity NUMERIC(14, 4) NOT NULL CHECK (base_quantity > 0),
  unit_cost_paise BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost_paise >= 0),
  line_total_paise BIGINT NOT NULL DEFAULT 0 CHECK (line_total_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, goods_receipt_id)
    REFERENCES public.goods_receipts(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, purchase_order_item_id)
    REFERENCES public.purchase_order_items(restaurant_id, id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, location_id)
    REFERENCES public.inventory_locations(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, batch_id)
    REFERENCES public.inventory_batches(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.goods_receipt_items ENABLE ROW LEVEL SECURITY;

-- 15. Extend existing Day 2 stock_movements & guard append-only ledger
ALTER TABLE public.stock_movements
  ALTER COLUMN quantity_delta TYPE NUMERIC(14, 4),
  ALTER COLUMN balance_after TYPE NUMERIC(14, 4),
  ADD COLUMN IF NOT EXISTS unit_code TEXT,
  ADD COLUMN IF NOT EXISTS original_quantity NUMERIC(14, 4),
  ADD COLUMN IF NOT EXISTS previous_balance NUMERIC(14, 4),
  ADD COLUMN IF NOT EXISTS unit_cost_paise BIGINT CHECK (unit_cost_paise IS NULL OR unit_cost_paise >= 0),
  ADD COLUMN IF NOT EXISTS total_cost_paise BIGINT CHECK (total_cost_paise IS NULL OR total_cost_paise >= 0),
  ADD COLUMN IF NOT EXISTS location_id UUID,
  ADD COLUMN IF NOT EXISTS target_location_id UUID,
  ADD COLUMN IF NOT EXISTS batch_id UUID,
  ADD COLUMN IF NOT EXISTS reference_type TEXT,
  ADD COLUMN IF NOT EXISTS reference_id UUID,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT;

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  ALTER TABLE public.stock_movements
    ADD CONSTRAINT fk_stock_movements_location
      FOREIGN KEY (restaurant_id, location_id)
      REFERENCES public.inventory_locations(restaurant_id, id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.stock_movements
    ADD CONSTRAINT fk_stock_movements_target_location
      FOREIGN KEY (restaurant_id, target_location_id)
      REFERENCES public.inventory_locations(restaurant_id, id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.stock_movements
    ADD CONSTRAINT fk_stock_movements_batch
      FOREIGN KEY (restaurant_id, batch_id)
      REFERENCES public.inventory_batches(restaurant_id, id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_stock_movements_idempotency
  ON public.stock_movements (restaurant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_stock_movements_rest_created
  ON public.stock_movements (restaurant_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_stock_movements_immutable ON public.stock_movements;
CREATE TRIGGER trg_stock_movements_immutable
  BEFORE UPDATE OR DELETE ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.day13_prevent_append_only_mutation();

-- 16. Versioned Recipes & Recipe Ingredients
CREATE TABLE IF NOT EXISTS public.recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL,
  recipe_name TEXT NOT NULL CHECK (char_length(trim(recipe_name)) BETWEEN 1 AND 120),
  version_number INTEGER NOT NULL DEFAULT 1 CHECK (version_number >= 1),
  is_active BOOLEAN NOT NULL DEFAULT true,
  yield_quantity NUMERIC(12, 3) NOT NULL DEFAULT 1 CHECK (yield_quantity > 0),
  yield_unit TEXT NOT NULL DEFAULT 'serving',
  expected_prep_minutes INTEGER CHECK (expected_prep_minutes IS NULL OR expected_prep_minutes BETWEEN 1 AND 480),
  preparation_notes TEXT,
  estimated_cost_paise BIGINT NOT NULL DEFAULT 0 CHECK (estimated_cost_paise >= 0),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, menu_item_id, version_number),
  FOREIGN KEY (restaurant_id, menu_item_id)
    REFERENCES public.menu_items(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_recipes_updated_at ON public.recipes;
CREATE TRIGGER trg_recipes_updated_at
  BEFORE UPDATE ON public.recipes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_recipes_immutable_tenant ON public.recipes;
CREATE TRIGGER trg_recipes_immutable_tenant
  BEFORE UPDATE ON public.recipes
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

CREATE UNIQUE INDEX IF NOT EXISTS uq_recipes_active_menu_item
  ON public.recipes (restaurant_id, menu_item_id)
  WHERE is_active = true AND deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS public.recipe_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  recipe_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL,
  scope_type TEXT NOT NULL DEFAULT 'BASE' CHECK (scope_type IN ('BASE', 'VARIANT', 'ADDON')),
  variant_id UUID,
  addon_id UUID,
  override_mode TEXT NOT NULL DEFAULT 'ADD' CHECK (override_mode IN ('ADD', 'REPLACE_BASE_INGREDIENT')),
  replaces_inventory_item_id UUID,
  quantity NUMERIC(14, 4) NOT NULL CHECK (quantity > 0),
  unit_id UUID,
  unit_code TEXT NOT NULL,
  conversion_factor_to_base NUMERIC(18, 6) NOT NULL DEFAULT 1 CHECK (conversion_factor_to_base > 0),
  wastage_factor_pct NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (wastage_factor_pct BETWEEN 0 AND 95),
  notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (
    (scope_type = 'BASE' AND variant_id IS NULL AND addon_id IS NULL)
    OR (scope_type = 'VARIANT' AND variant_id IS NOT NULL AND addon_id IS NULL)
    OR (scope_type = 'ADDON' AND addon_id IS NOT NULL AND variant_id IS NULL)
  ),
  FOREIGN KEY (restaurant_id, recipe_id)
    REFERENCES public.recipes(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, variant_id)
    REFERENCES public.menu_item_variants(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, addon_id)
    REFERENCES public.menu_addons(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, unit_id)
    REFERENCES public.inventory_units(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.recipe_ingredients ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_recipe
  ON public.recipe_ingredients (restaurant_id, recipe_id, scope_type);

-- 17. Automatic Consumption History (linked immutably to orders & kitchen items)
CREATE TABLE IF NOT EXISTS public.inventory_consumptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL,
  order_item_id UUID NOT NULL,
  kitchen_ticket_item_id UUID,
  menu_item_id UUID NOT NULL,
  recipe_id UUID,
  recipe_version INTEGER,
  inventory_item_id UUID NOT NULL,
  location_id UUID,
  batch_id UUID,
  event_stage TEXT NOT NULL CHECK (event_stage IN ('RESERVED', 'CONSUMED', 'RELEASED', 'WASTED_AFTER_CANCEL', 'REVERSED')),
  idempotency_key TEXT NOT NULL,
  required_base_quantity NUMERIC(14, 4) NOT NULL CHECK (required_base_quantity >= 0),
  consumed_base_quantity NUMERIC(14, 4) NOT NULL CHECK (consumed_base_quantity >= 0),
  shortage_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (shortage_quantity >= 0),
  unit_cost_paise_snapshot BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost_paise_snapshot >= 0),
  total_cost_paise_snapshot BIGINT NOT NULL DEFAULT 0 CHECK (total_cost_paise_snapshot >= 0),
  stock_movement_id UUID REFERENCES public.stock_movements(id) ON DELETE SET NULL,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, idempotency_key),
  FOREIGN KEY (restaurant_id, order_id)
    REFERENCES public.orders(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, order_item_id)
    REFERENCES public.order_items(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, recipe_id)
    REFERENCES public.recipes(restaurant_id, id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id, location_id)
    REFERENCES public.inventory_locations(restaurant_id, id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id, batch_id)
    REFERENCES public.inventory_batches(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.inventory_consumptions ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_inventory_consumptions_order
  ON public.inventory_consumptions (restaurant_id, order_id, order_item_id, event_stage);

-- 18. Inventory Wastage Logs
CREATE TABLE IF NOT EXISTS public.inventory_wastage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL,
  batch_id UUID,
  location_id UUID,
  order_id UUID,
  quantity NUMERIC(14, 4) NOT NULL CHECK (quantity > 0),
  unit_code TEXT NOT NULL,
  base_quantity NUMERIC(14, 4) NOT NULL CHECK (base_quantity > 0),
  unit_cost_paise_snapshot BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost_paise_snapshot >= 0),
  estimated_cost_paise BIGINT NOT NULL DEFAULT 0 CHECK (estimated_cost_paise >= 0),
  reason public.inventory_wastage_reason NOT NULL,
  notes TEXT,
  already_consumed_in_prep BOOLEAN NOT NULL DEFAULT false,
  stock_movement_id UUID REFERENCES public.stock_movements(id) ON DELETE SET NULL,
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, batch_id)
    REFERENCES public.inventory_batches(restaurant_id, id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id, location_id)
    REFERENCES public.inventory_locations(restaurant_id, id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id, order_id)
    REFERENCES public.orders(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.inventory_wastage ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_inventory_wastage_rest_date
  ON public.inventory_wastage (restaurant_id, recorded_at DESC);

-- 19. Physical Stock Counts & Line Items (supports multi-item audits & concurrency version check)
CREATE TABLE IF NOT EXISTS public.inventory_stock_counts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  count_number TEXT NOT NULL CHECK (char_length(trim(count_number)) >= 1),
  location_id UUID,
  status public.inventory_count_status NOT NULL DEFAULT 'DRAFT',
  notes TEXT,
  started_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  submitted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  submitted_at TIMESTAMPTZ,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, count_number),
  FOREIGN KEY (restaurant_id, location_id)
    REFERENCES public.inventory_locations(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.inventory_stock_counts ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_inventory_stock_counts_updated_at ON public.inventory_stock_counts;
CREATE TRIGGER trg_inventory_stock_counts_updated_at
  BEFORE UPDATE ON public.inventory_stock_counts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.inventory_stock_count_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  stock_count_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL,
  expected_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (expected_quantity >= 0),
  counted_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (counted_quantity >= 0),
  variance_quantity NUMERIC(14, 4) GENERATED ALWAYS AS (counted_quantity - expected_quantity) STORED,
  unit_cost_paise_snapshot BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost_paise_snapshot >= 0),
  item_version_snapshot INTEGER NOT NULL DEFAULT 1,
  adjustment_reason TEXT,
  stock_movement_id UUID REFERENCES public.stock_movements(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, stock_count_id, inventory_item_id),
  FOREIGN KEY (restaurant_id, stock_count_id)
    REFERENCES public.inventory_stock_counts(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.inventory_stock_count_items ENABLE ROW LEVEL SECURITY;

-- 20. Inventory Alerts (deduplicated)
CREATE TABLE IF NOT EXISTS public.inventory_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  alert_type public.inventory_alert_type NOT NULL,
  status public.inventory_alert_status NOT NULL DEFAULT 'OPEN',
  inventory_item_id UUID,
  batch_id UUID,
  purchase_order_id UUID,
  menu_item_id UUID,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  dedup_key TEXT NOT NULL,
  acknowledged_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  acknowledged_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, batch_id)
    REFERENCES public.inventory_batches(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, purchase_order_id)
    REFERENCES public.purchase_orders(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, menu_item_id)
    REFERENCES public.menu_items(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.inventory_alerts ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_inventory_alerts_updated_at ON public.inventory_alerts;
CREATE TRIGGER trg_inventory_alerts_updated_at
  BEFORE UPDATE ON public.inventory_alerts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_alerts_active_dedup
  ON public.inventory_alerts (restaurant_id, dedup_key)
  WHERE status IN ('OPEN', 'ACKNOWLEDGED');

CREATE INDEX IF NOT EXISTS idx_inventory_alerts_status
  ON public.inventory_alerts (restaurant_id, status, created_at DESC);

-- 21. Inventory Settings per Restaurant
CREATE TABLE IF NOT EXISTS public.inventory_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
  default_location_id UUID,
  default_valuation_method public.inventory_valuation_method NOT NULL DEFAULT 'WEIGHTED_AVERAGE',
  low_stock_threshold_multiplier NUMERIC(6, 2) NOT NULL DEFAULT 1.00 CHECK (low_stock_threshold_multiplier BETWEEN 0.10 AND 5.00),
  expiry_warning_days INTEGER NOT NULL DEFAULT 7 CHECK (expiry_warning_days BETWEEN 1 AND 180),
  auto_consumption_enabled BOOLEAN NOT NULL DEFAULT true,
  consumption_trigger public.inventory_consumption_trigger NOT NULL DEFAULT 'ON_PREP_START',
  reserve_stock_on_order_accept BOOLEAN NOT NULL DEFAULT false,
  insufficient_stock_policy public.inventory_shortage_policy NOT NULL DEFAULT 'ALLOW_SHORTAGE_WARNING',
  batch_tracking_default BOOLEAN NOT NULL DEFAULT false,
  purchase_approval_required BOOLEAN NOT NULL DEFAULT false,
  notify_low_stock_enabled BOOLEAN NOT NULL DEFAULT true,
  notify_expiry_enabled BOOLEAN NOT NULL DEFAULT true,
  notify_unmapped_recipe_enabled BOOLEAN NOT NULL DEFAULT true,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, default_location_id)
    REFERENCES public.inventory_locations(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.inventory_settings ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_inventory_settings_updated_at ON public.inventory_settings;
CREATE TRIGGER trg_inventory_settings_updated_at
  BEFORE UPDATE ON public.inventory_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 22. Provision default units, categories, storage locations & settings (idempotent + auto-trigger for new restaurants)
CREATE OR REPLACE FUNCTION public.day13_ensure_restaurant_inventory_defaults(p_restaurant_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_main_loc_id UUID;
BEGIN
  IF p_restaurant_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.inventory_units (restaurant_id, code, name, symbol, unit_family, is_base_unit, base_unit_code, conversion_factor_to_base, is_system)
  VALUES
    (p_restaurant_id, 'g', 'Gram', 'g', 'WEIGHT', true, 'g', 1, true),
    (p_restaurant_id, 'kg', 'Kilogram', 'kg', 'WEIGHT', false, 'g', 1000, true),
    (p_restaurant_id, 'ml', 'Milliliter', 'ml', 'VOLUME', true, 'ml', 1, true),
    (p_restaurant_id, 'l', 'Liter', 'L', 'VOLUME', false, 'ml', 1000, true),
    (p_restaurant_id, 'pc', 'Piece', 'pc', 'COUNT', true, 'pc', 1, true),
    (p_restaurant_id, 'pkt', 'Packet', 'pkt', 'COUNT', false, 'pc', 1, true),
    (p_restaurant_id, 'box', 'Box', 'box', 'COUNT', false, 'pc', 1, true),
    (p_restaurant_id, 'btl', 'Bottle', 'btl', 'COUNT', false, 'pc', 1, true)
  ON CONFLICT (restaurant_id, code) DO NOTHING;

  INSERT INTO public.inventory_categories (restaurant_id, name, slug, item_type, sort_order)
  VALUES
    (p_restaurant_id, 'Vegetables', 'vegetables', 'INGREDIENT', 1),
    (p_restaurant_id, 'Fruits', 'fruits', 'INGREDIENT', 2),
    (p_restaurant_id, 'Dairy', 'dairy', 'INGREDIENT', 3),
    (p_restaurant_id, 'Grains', 'grains', 'INGREDIENT', 4),
    (p_restaurant_id, 'Spices', 'spices', 'INGREDIENT', 5),
    (p_restaurant_id, 'Oils', 'oils', 'INGREDIENT', 6),
    (p_restaurant_id, 'Beverages', 'beverages', 'BEVERAGE', 7),
    (p_restaurant_id, 'Frozen Products', 'frozen-products', 'INGREDIENT', 8),
    (p_restaurant_id, 'Packaging', 'packaging', 'PACKAGING', 9),
    (p_restaurant_id, 'Cleaning Supplies', 'cleaning-supplies', 'CLEANING', 10)
  ON CONFLICT (restaurant_id, slug) DO NOTHING;

  INSERT INTO public.inventory_locations (restaurant_id, name, code, location_type, is_default)
  VALUES
    (p_restaurant_id, 'Main Kitchen', 'MAIN_KITCHEN', 'MAIN_KITCHEN', true),
    (p_restaurant_id, 'Dry Storage', 'DRY_STORAGE', 'DRY_STORAGE', false),
    (p_restaurant_id, 'Refrigerator', 'REFRIGERATOR', 'REFRIGERATOR', false),
    (p_restaurant_id, 'Freezer', 'FREEZER', 'FREEZER', false),
    (p_restaurant_id, 'Beverage Station', 'BEVERAGE_STATION', 'BEVERAGE_STATION', false)
  ON CONFLICT (restaurant_id, code) DO NOTHING;

  SELECT id INTO v_main_loc_id
  FROM public.inventory_locations
  WHERE restaurant_id = p_restaurant_id AND is_default = true AND deleted_at IS NULL
  LIMIT 1;

  INSERT INTO public.inventory_settings (restaurant_id, default_location_id)
  VALUES (p_restaurant_id, v_main_loc_id)
  ON CONFLICT (restaurant_id) DO UPDATE
    SET default_location_id = COALESCE(public.inventory_settings.default_location_id, EXCLUDED.default_location_id);

  -- Backfill legacy Day 2 inventory items onto default location and system base unit if missing
  UPDATE public.inventory_items ii
  SET
    default_location_id = COALESCE(ii.default_location_id, v_main_loc_id),
    base_unit_id = COALESCE(
      ii.base_unit_id,
      (SELECT u.id FROM public.inventory_units u WHERE u.restaurant_id = p_restaurant_id AND lower(u.code) = lower(trim(ii.unit)) LIMIT 1),
      (SELECT u.id FROM public.inventory_units u WHERE u.restaurant_id = p_restaurant_id AND u.code = 'pc' LIMIT 1)
    )
  WHERE ii.restaurant_id = p_restaurant_id
    AND (ii.default_location_id IS NULL OR ii.base_unit_id IS NULL);

  IF v_main_loc_id IS NOT NULL THEN
    INSERT INTO public.inventory_stock_balances (restaurant_id, inventory_item_id, location_id, on_hand_quantity, reserved_quantity)
    SELECT ii.restaurant_id, ii.id, COALESCE(ii.default_location_id, v_main_loc_id), ii.current_quantity, ii.reserved_quantity
    FROM public.inventory_items ii
    WHERE ii.restaurant_id = p_restaurant_id
      AND NOT EXISTS (
        SELECT 1 FROM public.inventory_stock_balances sb
        WHERE sb.restaurant_id = ii.restaurant_id AND sb.inventory_item_id = ii.id
      )
    ON CONFLICT (restaurant_id, inventory_item_id, location_id) DO NOTHING;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.day13_on_restaurant_insert_defaults()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.day13_ensure_restaurant_inventory_defaults(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restaurants_day13_defaults ON public.restaurants;
CREATE TRIGGER trg_restaurants_day13_defaults
  AFTER INSERT ON public.restaurants
  FOR EACH ROW EXECUTE FUNCTION public.day13_on_restaurant_insert_defaults();

-- Backfill all existing restaurants cleanly
DO $$
DECLARE
  v_rest RECORD;
BEGIN
  FOR v_rest IN SELECT id FROM public.restaurants LOOP
    PERFORM public.day13_ensure_restaurant_inventory_defaults(v_rest.id);
  END LOOP;
END $$;
