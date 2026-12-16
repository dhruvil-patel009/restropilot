-- Migration 0003: Restaurant Settings and Payment Settings
-- Tables: restaurant_settings, restaurant_payment_settings

CREATE TABLE public.restaurant_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
  tax_rate_bps INTEGER NOT NULL DEFAULT 500 CHECK (tax_rate_bps BETWEEN 0 AND 10000),
  service_charge_bps INTEGER NOT NULL DEFAULT 0 CHECK (service_charge_bps BETWEEN 0 AND 10000),
  invoice_prefix TEXT NOT NULL DEFAULT 'INV' CHECK (char_length(trim(invoice_prefix)) BETWEEN 1 AND 12),
  allow_customer_self_order BOOLEAN NOT NULL DEFAULT true,
  require_waiter_approval BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_restaurant_settings_updated_at
  BEFORE UPDATE ON public.restaurant_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.restaurant_payment_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
  merchant_upi_id TEXT NOT NULL CHECK (char_length(trim(merchant_upi_id)) >= 3),
  merchant_payee_name TEXT NOT NULL CHECK (char_length(trim(merchant_payee_name)) >= 2),
  accept_cash BOOLEAN NOT NULL DEFAULT true,
  accept_upi BOOLEAN NOT NULL DEFAULT true,
  accept_card BOOLEAN NOT NULL DEFAULT true,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_restaurant_payment_settings_updated_at
  BEFORE UPDATE ON public.restaurant_payment_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
