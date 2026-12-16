-- Migration 0006: Orders and Order Items
-- Tables: orders, order_items, order_status_history

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  table_id UUID NOT NULL,
  order_number TEXT NOT NULL CHECK (char_length(trim(order_number)) >= 1),
  source public.order_source NOT NULL,
  status public.order_status NOT NULL DEFAULT 'NEW',
  notes TEXT,
  idempotency_key TEXT,
  placed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, order_number),
  FOREIGN KEY (restaurant_id, session_id)
    REFERENCES public.table_sessions(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, table_id)
    REFERENCES public.restaurant_tables(restaurant_id, id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX idx_orders_restaurant_idempotency
  ON public.orders (restaurant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL,
  menu_item_id UUID NOT NULL,
  variant_id UUID,
  item_name_snapshot TEXT NOT NULL CHECK (char_length(trim(item_name_snapshot)) >= 1),
  variant_name_snapshot TEXT,
  unit_price_paise BIGINT NOT NULL CHECK (unit_price_paise >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_paise BIGINT NOT NULL CHECK (line_total_paise = unit_price_paise * quantity),
  special_instructions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  FOREIGN KEY (restaurant_id, order_id)
    REFERENCES public.orders(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, menu_item_id)
    REFERENCES public.menu_items(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, variant_id)
    REFERENCES public.menu_item_variants(restaurant_id, id) ON DELETE RESTRICT
);

CREATE TABLE public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL,
  from_status public.order_status,
  to_status public.order_status NOT NULL,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, order_id)
    REFERENCES public.orders(restaurant_id, id) ON DELETE CASCADE
);
