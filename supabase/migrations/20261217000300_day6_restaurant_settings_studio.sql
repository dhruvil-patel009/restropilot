-- Migration 0016: Day 6 Restaurant Business Profile, Branding, Regional, Tax, Invoice, Order, Notification & Hours

-- 1. Extend public.restaurants with Business Studio profile fields & concurrency version
ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS legal_name TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS tagline TEXT,
  ADD COLUMN IF NOT EXISTS fssai_number TEXT,
  ADD COLUMN IF NOT EXISTS website_url TEXT,
  ADD COLUMN IF NOT EXISTS social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

-- 2. Extend public.restaurant_settings (reuse existing table, no duplicate settings tables)
ALTER TABLE public.restaurant_settings
  -- Branding
  ADD COLUMN IF NOT EXISTS logo_path TEXT,
  ADD COLUMN IF NOT EXISTS cover_path TEXT,
  ADD COLUMN IF NOT EXISTS primary_color TEXT NOT NULL DEFAULT '#16A34A',
  ADD COLUMN IF NOT EXISTS accent_color TEXT NOT NULL DEFAULT '#4ADE80',
  ADD COLUMN IF NOT EXISTS menu_theme TEXT NOT NULL DEFAULT 'emerald',
  -- Regional
  ADD COLUMN IF NOT EXISTS default_language TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS date_format TEXT NOT NULL DEFAULT 'DD/MM/YYYY',
  ADD COLUMN IF NOT EXISTS time_format TEXT NOT NULL DEFAULT '12h',
  -- GST & Tax
  ADD COLUMN IF NOT EXISTS gst_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS gst_legal_name TEXT,
  ADD COLUMN IF NOT EXISTS gst_registered_address TEXT,
  ADD COLUMN IF NOT EXISTS tax_inclusive BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tax_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- Invoice & Receipt
  ADD COLUMN IF NOT EXISTS receipt_header TEXT,
  ADD COLUMN IF NOT EXISTS receipt_footer TEXT,
  ADD COLUMN IF NOT EXISTS show_logo_on_receipt BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_contact_on_receipt BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_tax_on_receipt BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS thank_you_message TEXT DEFAULT 'Thank you for dining with us!',
  ADD COLUMN IF NOT EXISTS paper_size TEXT NOT NULL DEFAULT '80mm',
  ADD COLUMN IF NOT EXISTS a4_invoice_enabled BOOLEAN NOT NULL DEFAULT true,
  -- Order Preferences
  ADD COLUMN IF NOT EXISTS dine_in_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS takeaway_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS allow_call_waiter BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS allow_bill_request BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS allow_special_instructions BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS require_cancel_approval BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS default_prep_minutes INTEGER NOT NULL DEFAULT 15 CHECK (default_prep_minutes BETWEEN 1 AND 180),
  -- Notification Preferences
  ADD COLUMN IF NOT EXISTS notify_new_order BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_waiter_request BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_food_ready BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_bill_request BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_low_stock BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_subscription_expiry BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sound_enabled BOOLEAN NOT NULL DEFAULT true,
  -- Onboarding Progress
  ADD COLUMN IF NOT EXISTS onboarding_step INTEGER NOT NULL DEFAULT 1 CHECK (onboarding_step BETWEEN 1 AND 7),
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

-- 3. Weekly Operating Hours (0 = Sunday .. 6 = Saturday, or 0 = Monday .. 6 = Sunday; we use 0=Mon..6=Sun)
CREATE TABLE IF NOT EXISTS public.restaurant_operating_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  is_open BOOLEAN NOT NULL DEFAULT true,
  intervals JSONB NOT NULL DEFAULT '[{"open":"09:00","close":"22:00"}]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, day_of_week)
);

ALTER TABLE public.restaurant_operating_hours ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_restaurant_operating_hours_updated_at ON public.restaurant_operating_hours;
CREATE TRIGGER trg_restaurant_operating_hours_updated_at
  BEFORE UPDATE ON public.restaurant_operating_hours
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Special Holiday & Temporary Closure Hours
CREATE TABLE IF NOT EXISTS public.restaurant_special_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  special_date DATE NOT NULL,
  label TEXT NOT NULL CHECK (char_length(trim(label)) >= 1),
  is_closed BOOLEAN NOT NULL DEFAULT true,
  intervals JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, special_date)
);

ALTER TABLE public.restaurant_special_hours ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_restaurant_special_hours_updated_at ON public.restaurant_special_hours;
CREATE TRIGGER trg_restaurant_special_hours_updated_at
  BEFORE UPDATE ON public.restaurant_special_hours
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_special_hours_restaurant_date
  ON public.restaurant_special_hours (restaurant_id, special_date);

-- Read policies for operating hours (active restaurant members)
DROP POLICY IF EXISTS operating_hours_select_member ON public.restaurant_operating_hours;
CREATE POLICY operating_hours_select_member
  ON public.restaurant_operating_hours
  FOR SELECT
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

DROP POLICY IF EXISTS special_hours_select_member ON public.restaurant_special_hours;
CREATE POLICY special_hours_select_member
  ON public.restaurant_special_hours
  FOR SELECT
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id));
