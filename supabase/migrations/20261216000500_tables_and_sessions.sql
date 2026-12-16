-- Migration 0005: Restaurant Tables and Dining Sessions
-- Tables: restaurant_tables, table_sessions

CREATE TABLE public.restaurant_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_code TEXT NOT NULL CHECK (char_length(trim(table_code)) >= 1),
  display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) >= 1),
  capacity INTEGER NOT NULL DEFAULT 4 CHECK (capacity > 0),
  qr_token TEXT NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  status public.table_status NOT NULL DEFAULT 'AVAILABLE',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, table_code)
);

CREATE TRIGGER trg_restaurant_tables_updated_at
  BEFORE UPDATE ON public.restaurant_tables
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.table_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id UUID NOT NULL,
  opened_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_count INTEGER NOT NULL DEFAULT 1 CHECK (guest_count > 0),
  status public.session_status NOT NULL DEFAULT 'ACTIVE',
  opened_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  FOREIGN KEY (restaurant_id, table_id)
    REFERENCES public.restaurant_tables(restaurant_id, id) ON DELETE RESTRICT
);

-- Enforce strictly one active dining session per restaurant table.
CREATE UNIQUE INDEX idx_one_active_session_per_table
  ON public.table_sessions (table_id)
  WHERE status IN ('ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING');

CREATE TRIGGER trg_table_sessions_updated_at
  BEFORE UPDATE ON public.table_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
