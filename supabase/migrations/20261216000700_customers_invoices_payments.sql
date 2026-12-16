-- Migration 0007: Customers, Invoices, Payments, and Feedback
-- Tables: customers, invoices, invoice_items, payments, feedback

CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 1),
  phone TEXT,
  email TEXT,
  consent_marketing BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id)
);

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  customer_id UUID,
  invoice_number TEXT NOT NULL CHECK (char_length(trim(invoice_number)) >= 1),
  status public.invoice_status NOT NULL DEFAULT 'DRAFT',
  subtotal_paise BIGINT NOT NULL CHECK (subtotal_paise >= 0),
  tax_paise BIGINT NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  discount_paise BIGINT NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  total_paise BIGINT NOT NULL CHECK (total_paise >= 0),
  merchant_upi_id_snapshot TEXT,
  merchant_payee_name_snapshot TEXT,
  upi_uri_snapshot TEXT,
  idempotency_key TEXT,
  issued_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, invoice_number),
  FOREIGN KEY (restaurant_id, session_id)
    REFERENCES public.table_sessions(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, customer_id)
    REFERENCES public.customers(restaurant_id, id) ON DELETE SET NULL
);

-- Maximum one non-void final invoice per dining session.
CREATE UNIQUE INDEX idx_one_final_invoice_per_session
  ON public.invoices (session_id)
  WHERE status <> 'VOID';

CREATE UNIQUE INDEX idx_invoices_restaurant_idempotency
  ON public.invoices (restaurant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TRIGGER trg_invoices_updated_at
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL,
  order_item_id UUID,
  item_name_snapshot TEXT NOT NULL CHECK (char_length(trim(item_name_snapshot)) >= 1),
  unit_price_paise BIGINT NOT NULL CHECK (unit_price_paise >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_paise BIGINT NOT NULL CHECK (line_total_paise = unit_price_paise * quantity),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, invoice_id)
    REFERENCES public.invoices(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, order_item_id)
    REFERENCES public.order_items(restaurant_id, id) ON DELETE SET NULL
);

CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL,
  method public.payment_method NOT NULL,
  status public.payment_status NOT NULL DEFAULT 'PENDING',
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  reference_number TEXT,
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, invoice_id)
    REFERENCES public.invoices(restaurant_id, id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX idx_payments_restaurant_idempotency
  ON public.payments (restaurant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  session_id UUID,
  customer_id UUID,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, session_id)
    REFERENCES public.table_sessions(restaurant_id, id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id, customer_id)
    REFERENCES public.customers(restaurant_id, id) ON DELETE SET NULL
);
