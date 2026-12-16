-- Migration 0008: Inventory, Suppliers, Purchases, and Expenses
-- Tables: inventory_items, stock_movements, suppliers, purchases, purchase_items, expenses

CREATE TABLE public.inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  sku TEXT NOT NULL CHECK (char_length(trim(sku)) >= 1),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  unit TEXT NOT NULL CHECK (char_length(trim(unit)) >= 1),
  current_quantity NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (current_quantity >= 0),
  low_stock_threshold NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (low_stock_threshold >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, sku)
);

CREATE TRIGGER trg_inventory_items_updated_at
  BEFORE UPDATE ON public.inventory_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL,
  movement_type public.stock_movement_type NOT NULL,
  quantity_delta NUMERIC(12, 3) NOT NULL CHECK (quantity_delta <> 0),
  balance_after NUMERIC(12, 3) NOT NULL CHECK (balance_after >= 0),
  reason TEXT,
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE RESTRICT
);

CREATE TABLE public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  contact_name TEXT,
  phone TEXT,
  email TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id)
);

CREATE TRIGGER trg_suppliers_updated_at
  BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  supplier_id UUID,
  reference_number TEXT NOT NULL CHECK (char_length(trim(reference_number)) >= 1),
  total_paise BIGINT NOT NULL CHECK (total_paise >= 0),
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  FOREIGN KEY (restaurant_id, supplier_id)
    REFERENCES public.suppliers(restaurant_id, id) ON DELETE SET NULL
);

CREATE TRIGGER trg_purchases_updated_at
  BEFORE UPDATE ON public.purchases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.purchase_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  purchase_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL,
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  unit_cost_paise BIGINT NOT NULL CHECK (unit_cost_paise >= 0),
  line_total_paise BIGINT NOT NULL CHECK (line_total_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, purchase_id)
    REFERENCES public.purchases(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE RESTRICT
);

CREATE TABLE public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (char_length(trim(category)) >= 1),
  description TEXT NOT NULL CHECK (char_length(trim(description)) >= 1),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  incurred_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
