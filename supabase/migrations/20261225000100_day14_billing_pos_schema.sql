-- Migration 0031: Day 14 Advanced Billing, GST Engine, Smart POS, Direct UPI QR,
-- Cash Registers, Split Billing, Refunds & Credit Notes (Schema)
-- Constraints & Safety:
--   1. Non-destructive incremental extensions to Day 2/6/10 `customers`, `restaurant_tables`,
--      `table_sessions`, `orders`, `invoices`, `invoice_items`, `payments`, `restaurant_settings`,
--      and `restaurant_payment_settings`.
--   2. Integer minor-unit `_paise` (BIGINT) for all monetary calculations; never float storage.
--   3. Composite `(restaurant_id, id)` foreign keys enforce strict multi-tenant relational isolation.
--   4. Enum additions are isolated strictly in Part 1 before Part 2 functions/triggers use them.

-- 1. Extend existing enums safely
ALTER TYPE public.invoice_status ADD VALUE IF NOT EXISTS 'FINALIZED';
ALTER TYPE public.invoice_status ADD VALUE IF NOT EXISTS 'CREDITED';

ALTER TYPE public.payment_method ADD VALUE IF NOT EXISTS 'OTHER';

ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'INITIATED';
ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'AWAITING_VERIFICATION';
ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'CONFIRMED';
ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'FAILED';
ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'CANCELLED';
ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'PARTIALLY_REFUNDED';

-- 2. New Day 14 enums
DO $$ BEGIN
  CREATE TYPE public.invoice_settlement_status AS ENUM (
    'UNPAID',
    'PARTIALLY_PAID',
    'PAID',
    'PARTIALLY_REFUNDED',
    'REFUNDED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.billing_mode AS ENUM ('DINE_IN', 'COUNTER', 'TAKEAWAY');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.tax_supply_type AS ENUM (
    'INTRA_STATE',
    'INTER_STATE',
    'EXEMPT',
    'UNREGISTERED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.discount_scope AS ENUM ('ITEM', 'INVOICE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.discount_value_type AS ENUM ('PERCENTAGE', 'FIXED_PAISE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.split_mode AS ENUM ('EQUAL', 'CUSTOM_AMOUNT', 'ITEM_WISE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.cash_register_session_status AS ENUM ('OPEN', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.cash_movement_kind AS ENUM (
    'OPENING_FLOAT',
    'CASH_SALE',
    'CASH_IN',
    'CASH_OUT',
    'CASH_REFUND',
    'CLOSING_COUNT'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.refund_status AS ENUM ('PENDING_APPROVAL', 'CONFIRMED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.receipt_print_format AS ENUM ('58mm', '80mm', 'A4');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3. Extend restaurants, restaurant_settings & restaurant_payment_settings
ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS state_name TEXT,
  ADD COLUMN IF NOT EXISTS state_code TEXT CHECK (state_code IS NULL OR char_length(trim(state_code)) BETWEEN 1 AND 4);

ALTER TABLE public.restaurant_settings
  ADD COLUMN IF NOT EXISTS financial_year_code TEXT NOT NULL DEFAULT '2026-27'
    CHECK (char_length(trim(financial_year_code)) BETWEEN 4 AND 12),
  ADD COLUMN IF NOT EXISTS invoice_rounding_mode TEXT NOT NULL DEFAULT 'NEAREST_RUPEE'
    CHECK (invoice_rounding_mode IN ('NONE', 'NEAREST_RUPEE', 'ROUND_DOWN_RUPEE')),
  ADD COLUMN IF NOT EXISTS default_hsn_sac TEXT NOT NULL DEFAULT '996331'
    CHECK (char_length(trim(default_hsn_sac)) BETWEEN 2 AND 16);

ALTER TABLE public.restaurant_payment_settings
  ADD COLUMN IF NOT EXISTS accept_other BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS other_method_label TEXT DEFAULT 'Other Authorized Method',
  ADD COLUMN IF NOT EXISTS default_payment_method TEXT NOT NULL DEFAULT 'UPI'
    CHECK (default_payment_method IN ('UPI', 'CASH', 'CARD', 'OTHER')),
  ADD COLUMN IF NOT EXISTS payment_instructions TEXT,
  ADD COLUMN IF NOT EXISTS upi_confirmed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS upi_confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1);

DROP TRIGGER IF EXISTS trg_restaurant_payment_settings_immutable_tenant ON public.restaurant_payment_settings;
CREATE TRIGGER trg_restaurant_payment_settings_immutable_tenant
  BEFORE UPDATE ON public.restaurant_payment_settings
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 4. Support parallel Counter / Takeaway POS sessions cleanly via dedicated system counter table
ALTER TABLE public.restaurant_tables
  ADD COLUMN IF NOT EXISTS is_system_counter BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.table_sessions
  ADD COLUMN IF NOT EXISTS session_kind TEXT NOT NULL DEFAULT 'DINE_IN'
    CHECK (session_kind IN ('DINE_IN', 'COUNTER', 'TAKEAWAY'));

DROP INDEX IF EXISTS public.idx_one_active_session_per_table;
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_session_per_table
  ON public.table_sessions (table_id)
  WHERE session_kind = 'DINE_IN'
    AND status IN ('ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING');

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS order_channel public.billing_mode NOT NULL DEFAULT 'DINE_IN';

-- 5. Extend Day 2 customers cleanly for billing history & optional GSTIN
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS gstin TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS visit_count INTEGER NOT NULL DEFAULT 0 CHECK (visit_count >= 0),
  ADD COLUMN IF NOT EXISTS total_spent_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_spent_paise >= 0),
  ADD COLUMN IF NOT EXISTS last_visited_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_customers_immutable_tenant ON public.customers;
CREATE TRIGGER trg_customers_immutable_tenant
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

CREATE INDEX IF NOT EXISTS idx_customers_rest_phone
  ON public.customers (restaurant_id, phone)
  WHERE deleted_at IS NULL AND phone IS NOT NULL;

-- 6. Financial Year & Concurrency-Safe Invoice / Credit Note Counters (zero client RLS access)
CREATE TABLE IF NOT EXISTS public.invoice_counters (
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  financial_year_code TEXT NOT NULL CHECK (char_length(trim(financial_year_code)) BETWEEN 4 AND 12),
  last_invoice_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_invoice_seq >= 0),
  last_credit_note_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_credit_note_seq >= 0),
  last_refund_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_refund_seq >= 0),
  last_draft_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_draft_seq >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (restaurant_id, financial_year_code)
);

ALTER TABLE public.invoice_counters ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_invoice_counters_updated_at ON public.invoice_counters;
CREATE TRIGGER trg_invoice_counters_updated_at
  BEFORE UPDATE ON public.invoice_counters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Extend Day 2 invoices & invoice_items without losing Day 2 compatibility
DROP INDEX IF EXISTS public.idx_one_final_invoice_per_session;

ALTER TABLE public.invoices
  ALTER COLUMN session_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS settlement_status public.invoice_settlement_status NOT NULL DEFAULT 'UNPAID',
  ADD COLUMN IF NOT EXISTS billing_mode public.billing_mode NOT NULL DEFAULT 'DINE_IN',
  ADD COLUMN IF NOT EXISTS financial_year_code TEXT NOT NULL DEFAULT '2026-27',
  ADD COLUMN IF NOT EXISTS table_id UUID,
  ADD COLUMN IF NOT EXISTS table_label_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS cashier_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cashier_name_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS customer_name_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS customer_phone_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS customer_gstin_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS tax_supply_type public.tax_supply_type NOT NULL DEFAULT 'INTRA_STATE',
  ADD COLUMN IF NOT EXISTS place_of_supply_state_code TEXT,
  ADD COLUMN IF NOT EXISTS supplier_state_code TEXT,
  ADD COLUMN IF NOT EXISTS gst_enabled_snapshot BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tax_inclusive_snapshot BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS supplier_gstin_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS supplier_legal_name_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS supplier_address_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS item_discount_total_paise BIGINT NOT NULL DEFAULT 0 CHECK (item_discount_total_paise >= 0),
  ADD COLUMN IF NOT EXISTS invoice_discount_total_paise BIGINT NOT NULL DEFAULT 0 CHECK (invoice_discount_total_paise >= 0),
  ADD COLUMN IF NOT EXISTS taxable_subtotal_paise BIGINT NOT NULL DEFAULT 0 CHECK (taxable_subtotal_paise >= 0),
  ADD COLUMN IF NOT EXISTS cgst_total_paise BIGINT NOT NULL DEFAULT 0 CHECK (cgst_total_paise >= 0),
  ADD COLUMN IF NOT EXISTS sgst_total_paise BIGINT NOT NULL DEFAULT 0 CHECK (sgst_total_paise >= 0),
  ADD COLUMN IF NOT EXISTS igst_total_paise BIGINT NOT NULL DEFAULT 0 CHECK (igst_total_paise >= 0),
  ADD COLUMN IF NOT EXISTS service_charge_paise BIGINT NOT NULL DEFAULT 0 CHECK (service_charge_paise >= 0),
  ADD COLUMN IF NOT EXISTS round_off_paise BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS paid_paise BIGINT NOT NULL DEFAULT 0 CHECK (paid_paise >= 0),
  ADD COLUMN IF NOT EXISTS refunded_paise BIGINT NOT NULL DEFAULT 0 CHECK (refunded_paise >= 0),
  ADD COLUMN IF NOT EXISTS outstanding_paise BIGINT NOT NULL DEFAULT 0 CHECK (outstanding_paise >= 0),
  ADD COLUMN IF NOT EXISTS overpayment_paise BIGINT NOT NULL DEFAULT 0 CHECK (overpayment_paise >= 0),
  ADD COLUMN IF NOT EXISTS public_receipt_token_hash TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS public_receipt_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS finalized_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS finalized_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS voided_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS voided_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS void_reason TEXT,
  ADD COLUMN IF NOT EXISTS reprint_count INTEGER NOT NULL DEFAULT 0 CHECK (reprint_count >= 0),
  ADD COLUMN IF NOT EXISTS last_printed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1);

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  ALTER TABLE public.invoices
    ADD CONSTRAINT fk_invoices_table_same_tenant
      FOREIGN KEY (restaurant_id, table_id)
      REFERENCES public.restaurant_tables(restaurant_id, id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_invoices_rest_session
  ON public.invoices (restaurant_id, session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_invoices_rest_status_created
  ON public.invoices (restaurant_id, status, settlement_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_invoices_receipt_token
  ON public.invoices (public_receipt_token_hash)
  WHERE public_receipt_token_hash IS NOT NULL;

DROP TRIGGER IF EXISTS trg_invoices_immutable_tenant ON public.invoices;
CREATE TRIGGER trg_invoices_immutable_tenant
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

ALTER TABLE public.invoice_items
  ADD COLUMN IF NOT EXISTS menu_item_id UUID,
  ADD COLUMN IF NOT EXISTS variant_name_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS addons_summary_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS hsn_sac_code TEXT DEFAULT '996331',
  ADD COLUMN IF NOT EXISTS tax_rate_bps INTEGER NOT NULL DEFAULT 0 CHECK (tax_rate_bps BETWEEN 0 AND 10000),
  ADD COLUMN IF NOT EXISTS tax_inclusive BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tax_exempt BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS gross_line_paise BIGINT NOT NULL DEFAULT 0 CHECK (gross_line_paise >= 0),
  ADD COLUMN IF NOT EXISTS item_discount_paise BIGINT NOT NULL DEFAULT 0 CHECK (item_discount_paise >= 0),
  ADD COLUMN IF NOT EXISTS allocated_invoice_discount_paise BIGINT NOT NULL DEFAULT 0 CHECK (allocated_invoice_discount_paise >= 0),
  ADD COLUMN IF NOT EXISTS taxable_value_paise BIGINT NOT NULL DEFAULT 0 CHECK (taxable_value_paise >= 0),
  ADD COLUMN IF NOT EXISTS cgst_paise BIGINT NOT NULL DEFAULT 0 CHECK (cgst_paise >= 0),
  ADD COLUMN IF NOT EXISTS sgst_paise BIGINT NOT NULL DEFAULT 0 CHECK (sgst_paise >= 0),
  ADD COLUMN IF NOT EXISTS igst_paise BIGINT NOT NULL DEFAULT 0 CHECK (igst_paise >= 0),
  ADD COLUMN IF NOT EXISTS total_tax_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_tax_paise >= 0),
  ADD COLUMN IF NOT EXISTS net_line_total_paise BIGINT NOT NULL DEFAULT 0 CHECK (net_line_total_paise >= 0);

DO $$ BEGIN
  ALTER TABLE public.invoice_items
    ADD CONSTRAINT uq_invoice_items_rest_id UNIQUE (restaurant_id, id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_invoice_items_order_item
  ON public.invoice_items (restaurant_id, order_item_id)
  WHERE order_item_id IS NOT NULL;

-- 8. Invoice Tax Breakdown Slabs & Discounts
CREATE TABLE IF NOT EXISTS public.invoice_tax_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL,
  hsn_sac_code TEXT NOT NULL DEFAULT '996331',
  tax_rate_bps INTEGER NOT NULL CHECK (tax_rate_bps BETWEEN 0 AND 10000),
  tax_supply_type public.tax_supply_type NOT NULL,
  taxable_paise BIGINT NOT NULL DEFAULT 0 CHECK (taxable_paise >= 0),
  cgst_paise BIGINT NOT NULL DEFAULT 0 CHECK (cgst_paise >= 0),
  sgst_paise BIGINT NOT NULL DEFAULT 0 CHECK (sgst_paise >= 0),
  igst_paise BIGINT NOT NULL DEFAULT 0 CHECK (igst_paise >= 0),
  total_tax_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_tax_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, invoice_id)
    REFERENCES public.invoices(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.invoice_tax_details ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.invoice_discounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL,
  invoice_item_id UUID,
  scope public.discount_scope NOT NULL,
  value_type public.discount_value_type NOT NULL,
  discount_value NUMERIC(12, 2) NOT NULL CHECK (discount_value >= 0),
  computed_discount_paise BIGINT NOT NULL DEFAULT 0 CHECK (computed_discount_paise >= 0),
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 2),
  applied_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, invoice_id)
    REFERENCES public.invoices(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, invoice_item_id)
    REFERENCES public.invoice_items(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.invoice_discounts ENABLE ROW LEVEL SECURITY;

-- 9. Invoice Split Allocations (distinct from legal partial invoices)
CREATE TABLE IF NOT EXISTS public.invoice_splits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL,
  split_index INTEGER NOT NULL CHECK (split_index >= 1),
  label TEXT NOT NULL CHECK (char_length(trim(label)) >= 1),
  split_mode public.split_mode NOT NULL,
  allocated_subtotal_paise BIGINT NOT NULL DEFAULT 0 CHECK (allocated_subtotal_paise >= 0),
  allocated_tax_paise BIGINT NOT NULL DEFAULT 0 CHECK (allocated_tax_paise >= 0),
  allocated_discount_paise BIGINT NOT NULL DEFAULT 0 CHECK (allocated_discount_paise >= 0),
  allocated_round_off_paise BIGINT NOT NULL DEFAULT 0,
  allocated_total_paise BIGINT NOT NULL CHECK (allocated_total_paise >= 0),
  paid_paise BIGINT NOT NULL DEFAULT 0 CHECK (paid_paise >= 0),
  status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (status IN ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'CANCELLED')),
  item_allocations JSONB NOT NULL DEFAULT '[]'::jsonb,
  upi_transaction_ref TEXT,
  upi_uri TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (invoice_id, split_index),
  FOREIGN KEY (restaurant_id, invoice_id)
    REFERENCES public.invoices(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.invoice_splits ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_invoice_splits_updated_at ON public.invoice_splits;
CREATE TRIGGER trg_invoice_splits_updated_at
  BEFORE UPDATE ON public.invoice_splits
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. Cash Registers, Cashier Sessions & Append-Only Cash Movement Ledger
CREATE TABLE IF NOT EXISTS public.cash_registers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  code TEXT NOT NULL CHECK (char_length(trim(code)) BETWEEN 1 AND 24),
  location_label TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, code)
);

ALTER TABLE public.cash_registers ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_cash_registers_updated_at ON public.cash_registers;
CREATE TRIGGER trg_cash_registers_updated_at
  BEFORE UPDATE ON public.cash_registers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_cash_registers_immutable_tenant ON public.cash_registers;
CREATE TRIGGER trg_cash_registers_immutable_tenant
  BEFORE UPDATE ON public.cash_registers
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

CREATE TABLE IF NOT EXISTS public.cash_register_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  register_id UUID NOT NULL,
  cashier_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  status public.cash_register_session_status NOT NULL DEFAULT 'OPEN',
  opening_float_paise BIGINT NOT NULL DEFAULT 0 CHECK (opening_float_paise >= 0),
  cash_sales_paise BIGINT NOT NULL DEFAULT 0 CHECK (cash_sales_paise >= 0),
  cash_in_paise BIGINT NOT NULL DEFAULT 0 CHECK (cash_in_paise >= 0),
  cash_out_paise BIGINT NOT NULL DEFAULT 0 CHECK (cash_out_paise >= 0),
  cash_refunds_paise BIGINT NOT NULL DEFAULT 0 CHECK (cash_refunds_paise >= 0),
  expected_closing_paise BIGINT NOT NULL DEFAULT 0,
  counted_closing_paise BIGINT CHECK (counted_closing_paise IS NULL OR counted_closing_paise >= 0),
  discrepancy_paise BIGINT,
  opening_notes TEXT,
  closing_notes TEXT,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  closed_at TIMESTAMPTZ,
  closed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  manager_reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  manager_reviewed_at TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  FOREIGN KEY (restaurant_id, register_id)
    REFERENCES public.cash_registers(restaurant_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.cash_register_sessions ENABLE ROW LEVEL SECURITY;

-- Enforce strictly one active open session per register
CREATE UNIQUE INDEX IF NOT EXISTS uq_open_session_per_cash_register
  ON public.cash_register_sessions (register_id)
  WHERE status = 'OPEN';

DROP TRIGGER IF EXISTS trg_cash_register_sessions_updated_at ON public.cash_register_sessions;
CREATE TRIGGER trg_cash_register_sessions_updated_at
  BEFORE UPDATE ON public.cash_register_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_cash_register_sessions_immutable_tenant ON public.cash_register_sessions;
CREATE TRIGGER trg_cash_register_sessions_immutable_tenant
  BEFORE UPDATE ON public.cash_register_sessions
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 11. Extend Day 2 payments & add payment_attempts (QR scans/initiations strictly non-settling)
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS split_id UUID,
  ADD COLUMN IF NOT EXISTS cash_register_session_id UUID,
  ADD COLUMN IF NOT EXISTS cash_tendered_paise BIGINT CHECK (cash_tendered_paise IS NULL OR cash_tendered_paise >= 0),
  ADD COLUMN IF NOT EXISTS change_given_paise BIGINT CHECK (change_given_paise IS NULL OR change_given_paise >= 0),
  ADD COLUMN IF NOT EXISTS external_terminal_ref TEXT,
  ADD COLUMN IF NOT EXISTS verification_source TEXT NOT NULL DEFAULT 'STAFF_MANUAL',
  ADD COLUMN IF NOT EXISTS failure_reason TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS refunded_paise BIGINT NOT NULL DEFAULT 0 CHECK (refunded_paise >= 0);

DO $$ BEGIN
  ALTER TABLE public.payments
    ADD CONSTRAINT uq_payments_rest_id UNIQUE (restaurant_id, id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.payments
    ADD CONSTRAINT fk_payments_split
      FOREIGN KEY (restaurant_id, split_id)
      REFERENCES public.invoice_splits(restaurant_id, id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.payments
    ADD CONSTRAINT fk_payments_register_session
      FOREIGN KEY (restaurant_id, cash_register_session_id)
      REFERENCES public.cash_register_sessions(restaurant_id, id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_payments_invoice_created
  ON public.payments (restaurant_id, invoice_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.payment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL,
  split_id UUID,
  method public.payment_method NOT NULL DEFAULT 'UPI',
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  transaction_ref TEXT NOT NULL CHECK (char_length(trim(transaction_ref)) >= 6),
  upi_uri TEXT,
  status public.payment_status NOT NULL DEFAULT 'PENDING',
  expires_at TIMESTAMPTZ,
  initiated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, transaction_ref),
  FOREIGN KEY (restaurant_id, invoice_id)
    REFERENCES public.invoices(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, split_id)
    REFERENCES public.invoice_splits(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.payment_attempts ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_payment_attempts_updated_at ON public.payment_attempts;
CREATE TRIGGER trg_payment_attempts_updated_at
  BEFORE UPDATE ON public.payment_attempts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 12. Refunds & Credit Notes
CREATE TABLE IF NOT EXISTS public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL,
  payment_id UUID NOT NULL,
  register_session_id UUID,
  refund_number TEXT NOT NULL CHECK (char_length(trim(refund_number)) >= 1),
  method public.payment_method NOT NULL,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 3),
  status public.refund_status NOT NULL DEFAULT 'PENDING_APPROVAL',
  external_refund_ref TEXT,
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  confirmed_at TIMESTAMPTZ,
  notes TEXT,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, refund_number),
  FOREIGN KEY (restaurant_id, invoice_id)
    REFERENCES public.invoices(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, payment_id)
    REFERENCES public.payments(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, register_session_id)
    REFERENCES public.cash_register_sessions(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS uq_refunds_idempotency
  ON public.refunds (restaurant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

DROP TRIGGER IF EXISTS trg_refunds_updated_at ON public.refunds;
CREATE TRIGGER trg_refunds_updated_at
  BEFORE UPDATE ON public.refunds
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_refunds_immutable_tenant ON public.refunds;
CREATE TRIGGER trg_refunds_immutable_tenant
  BEFORE UPDATE ON public.refunds
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

CREATE TABLE IF NOT EXISTS public.credit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL,
  refund_id UUID,
  credit_note_number TEXT NOT NULL CHECK (char_length(trim(credit_note_number)) >= 1),
  financial_year_code TEXT NOT NULL DEFAULT '2026-27',
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 3),
  subtotal_paise BIGINT NOT NULL DEFAULT 0 CHECK (subtotal_paise >= 0),
  cgst_paise BIGINT NOT NULL DEFAULT 0 CHECK (cgst_paise >= 0),
  sgst_paise BIGINT NOT NULL DEFAULT 0 CHECK (sgst_paise >= 0),
  igst_paise BIGINT NOT NULL DEFAULT 0 CHECK (igst_paise >= 0),
  tax_total_paise BIGINT NOT NULL DEFAULT 0 CHECK (tax_total_paise >= 0),
  round_off_paise BIGINT NOT NULL DEFAULT 0,
  total_paise BIGINT NOT NULL CHECK (total_paise >= 0),
  issued_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, credit_note_number),
  FOREIGN KEY (restaurant_id, invoice_id)
    REFERENCES public.invoices(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, refund_id)
    REFERENCES public.refunds(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.credit_note_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  credit_note_id UUID NOT NULL,
  invoice_item_id UUID,
  item_name_snapshot TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  taxable_value_paise BIGINT NOT NULL DEFAULT 0 CHECK (taxable_value_paise >= 0),
  cgst_paise BIGINT NOT NULL DEFAULT 0 CHECK (cgst_paise >= 0),
  sgst_paise BIGINT NOT NULL DEFAULT 0 CHECK (sgst_paise >= 0),
  igst_paise BIGINT NOT NULL DEFAULT 0 CHECK (igst_paise >= 0),
  total_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, credit_note_id)
    REFERENCES public.credit_notes(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, invoice_item_id)
    REFERENCES public.invoice_items(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.credit_note_items ENABLE ROW LEVEL SECURITY;

-- 13. Append-Only Cash Movements (after refunds table exists so refund_id FK links cleanly)
CREATE TABLE IF NOT EXISTS public.cash_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  register_session_id UUID NOT NULL,
  movement_kind public.cash_movement_kind NOT NULL,
  signed_amount_paise BIGINT NOT NULL,
  balance_after_paise BIGINT NOT NULL DEFAULT 0,
  payment_id UUID,
  refund_id UUID,
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 2),
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, register_session_id)
    REFERENCES public.cash_register_sessions(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, payment_id)
    REFERENCES public.payments(restaurant_id, id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id, refund_id)
    REFERENCES public.refunds(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_cash_movements_immutable ON public.cash_movements;
CREATE TRIGGER trg_cash_movements_immutable
  BEFORE UPDATE OR DELETE ON public.cash_movements
  FOR EACH ROW EXECUTE FUNCTION public.day13_prevent_append_only_mutation();

-- 14. Billing Settings, Receipt Templates & Financial Audit Logs
CREATE TABLE IF NOT EXISTS public.billing_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
  max_cashier_discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 10.00 CHECK (max_cashier_discount_pct BETWEEN 0 AND 100),
  max_cashier_discount_paise BIGINT NOT NULL DEFAULT 50000 CHECK (max_cashier_discount_paise >= 0),
  require_manager_approval_above_limit BOOLEAN NOT NULL DEFAULT true,
  require_register_for_cash BOOLEAN NOT NULL DEFAULT false,
  auto_lock_session_on_finalize BOOLEAN NOT NULL DEFAULT false,
  allow_partial_session_invoices BOOLEAN NOT NULL DEFAULT true,
  allow_session_close_with_unpaid_override BOOLEAN NOT NULL DEFAULT false,
  default_print_format public.receipt_print_format NOT NULL DEFAULT '80mm',
  enable_counter_pos BOOLEAN NOT NULL DEFAULT true,
  enable_takeaway_pos BOOLEAN NOT NULL DEFAULT true,
  receipt_link_ttl_hours INTEGER NOT NULL DEFAULT 72 CHECK (receipt_link_ttl_hours BETWEEN 1 AND 720),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.billing_settings ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_billing_settings_updated_at ON public.billing_settings;
CREATE TRIGGER trg_billing_settings_updated_at
  BEFORE UPDATE ON public.billing_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.receipt_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  format public.receipt_print_format NOT NULL,
  header_text TEXT,
  footer_text TEXT,
  show_logo BOOLEAN NOT NULL DEFAULT true,
  show_gstin BOOLEAN NOT NULL DEFAULT true,
  show_hsn_sac BOOLEAN NOT NULL DEFAULT true,
  show_cashier_name BOOLEAN NOT NULL DEFAULT true,
  show_table_label BOOLEAN NOT NULL DEFAULT true,
  show_upi_qr_when_unpaid BOOLEAN NOT NULL DEFAULT true,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, format)
);

ALTER TABLE public.receipt_templates ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_receipt_templates_updated_at ON public.receipt_templates;
CREATE TRIGGER trg_receipt_templates_updated_at
  BEFORE UPDATE ON public.receipt_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.billing_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (char_length(trim(event_type)) >= 3),
  invoice_id UUID,
  payment_id UUID,
  refund_id UUID,
  register_session_id UUID,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, invoice_id)
    REFERENCES public.invoices(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.billing_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_billing_audit_logs_rest_created
  ON public.billing_audit_logs (restaurant_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_billing_audit_logs_immutable ON public.billing_audit_logs;
CREATE TRIGGER trg_billing_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.billing_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.day13_prevent_append_only_mutation();

-- 15. Auto-provision billing defaults (billing_settings, Main Register, receipt_templates, POS-COUNTER virtual table)
CREATE OR REPLACE FUNCTION public.day14_ensure_restaurant_billing_defaults(p_restaurant_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_restaurant_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.billing_settings (restaurant_id)
  VALUES (p_restaurant_id)
  ON CONFLICT (restaurant_id) DO NOTHING;

  INSERT INTO public.cash_registers (restaurant_id, name, code, location_label, is_default, is_active)
  VALUES (p_restaurant_id, 'Main POS Cash Drawer', 'POS-MAIN', 'Front Billing Counter', true, true)
  ON CONFLICT (restaurant_id, code) DO NOTHING;

  INSERT INTO public.receipt_templates (restaurant_id, name, format, footer_text, is_default)
  VALUES
    (p_restaurant_id, 'Standard 80mm Thermal', '80mm', 'Thank you for dining with us!', true),
    (p_restaurant_id, 'Compact 58mm Thermal', '58mm', 'Thank you!', false),
    (p_restaurant_id, 'Full A4 Tax Invoice', 'A4', 'Computer generated tax invoice.', false)
  ON CONFLICT (restaurant_id, format) DO NOTHING;

  IF NOT EXISTS (
    SELECT 1 FROM public.restaurant_tables
    WHERE restaurant_id = p_restaurant_id
      AND upper(trim(table_code)) = 'POS-COUNTER'
      AND deleted_at IS NULL
  ) THEN
    INSERT INTO public.restaurant_tables (
      restaurant_id, table_code, display_name, capacity, is_active, is_system_counter
    )
    VALUES (
      p_restaurant_id, 'POS-COUNTER', 'Counter / Takeaway', 1, false, true
    );
  ELSE
    UPDATE public.restaurant_tables
    SET is_system_counter = true
    WHERE restaurant_id = p_restaurant_id
      AND upper(trim(table_code)) = 'POS-COUNTER'
      AND deleted_at IS NULL;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.day14_on_restaurant_insert_defaults()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.day14_ensure_restaurant_billing_defaults(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restaurants_day14_defaults ON public.restaurants;
CREATE TRIGGER trg_restaurants_day14_defaults
  AFTER INSERT ON public.restaurants
  FOR EACH ROW EXECUTE FUNCTION public.day14_on_restaurant_insert_defaults();

DO $$
DECLARE
  v_rest_id UUID;
BEGIN
  FOR v_rest_id IN SELECT id FROM public.restaurants LOOP
    PERFORM public.day14_ensure_restaurant_billing_defaults(v_rest_id);
  END LOOP;
END $$;
