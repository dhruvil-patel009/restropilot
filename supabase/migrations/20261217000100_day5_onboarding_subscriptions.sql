-- Migration 0014: Day 5 Super Admin, Restaurant Onboarding, Invitations, and Subscription Plans

-- 1. New enums for restaurant lifecycle & invitations
DO $$ BEGIN
  CREATE TYPE public.restaurant_status AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.billing_interval AS ENUM ('MONTHLY', 'ANNUAL', 'CUSTOM');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.invitation_status AS ENUM ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.invitation_delivery_status AS ENUM ('PENDING_DELIVERY', 'SENT', 'DELIVERY_FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Ensure subscription_status includes TRIAL (alongside existing TRIALING) and EXPIRED
ALTER TYPE public.subscription_status ADD VALUE IF NOT EXISTS 'TRIAL';
ALTER TYPE public.subscription_status ADD VALUE IF NOT EXISTS 'EXPIRED';

-- 2. Extend public.restaurants with onboarding & lifecycle fields
ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS status public.restaurant_status NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS business_type TEXT NOT NULL DEFAULT 'RESTAURANT',
  ADD COLUMN IF NOT EXISTS contact_name TEXT,
  ADD COLUMN IF NOT EXISTS contact_email TEXT,
  ADD COLUMN IF NOT EXISTS contact_phone TEXT,
  ADD COLUMN IF NOT EXISTS address_line TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT,
  ADD COLUMN IF NOT EXISTS postal_code TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS gstin TEXT,
  ADD COLUMN IF NOT EXISTS status_reason TEXT,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_restaurants_idempotency_key
  ON public.restaurants (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_restaurants_status_created
  ON public.restaurants (status, created_at DESC)
  WHERE deleted_at IS NULL;

-- 3. Subscription Plans (configurable dev plans, nullable limits for unlimited/custom)
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_code TEXT NOT NULL UNIQUE CHECK (plan_code ~ '^[A-Z0-9_]+$'),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  description TEXT,
  price_paise BIGINT NOT NULL DEFAULT 0 CHECK (price_paise >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  billing_interval public.billing_interval NOT NULL DEFAULT 'MONTHLY',
  max_tables INTEGER CHECK (max_tables IS NULL OR max_tables > 0),
  max_staff INTEGER CHECK (max_staff IS NULL OR max_staff > 0),
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_subscription_plans_updated_at ON public.subscription_plans;
CREATE TRIGGER trg_subscription_plans_updated_at
  BEFORE UPDATE ON public.subscription_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Configurable development plan fixtures (not final commercial pricing)
INSERT INTO public.subscription_plans (
  plan_code,
  name,
  description,
  price_paise,
  currency,
  billing_interval,
  max_tables,
  max_staff,
  features,
  is_active
)
VALUES
  (
    'STARTER',
    'Starter',
    'Development plan for small cafés and single-floor dining rooms.',
    149900,
    'INR',
    'MONTHLY',
    10,
    5,
    '["Basic menu management", "Table management", "Billing & direct UPI QR", "Standard reports"]'::jsonb,
    true
  ),
  (
    'PROFESSIONAL',
    'Professional',
    'Development plan for busy full-service restaurants.',
    299900,
    'INR',
    'MONTHLY',
    30,
    20,
    '["Everything in Starter", "Kitchen Display System (KDS)", "Inventory tracking", "Advanced reports"]'::jsonb,
    true
  ),
  (
    'ENTERPRISE',
    'Enterprise',
    'Custom limits and extended configuration for high-volume venues.',
    0,
    'INR',
    'CUSTOM',
    NULL,
    NULL,
    '["Custom table & staff limits", "Extended feature configuration", "Priority onboarding support"]'::jsonb,
    true
  )
ON CONFLICT (plan_code) DO NOTHING;

-- 4. Extend public.subscriptions with plan snapshots & trial metadata
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS plan_name_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS price_paise_snapshot BIGINT CHECK (price_paise_snapshot IS NULL OR price_paise_snapshot >= 0),
  ADD COLUMN IF NOT EXISTS max_tables_snapshot INTEGER,
  ADD COLUMN IF NOT EXISTS max_staff_snapshot INTEGER,
  ADD COLUMN IF NOT EXISTS trial_days INTEGER NOT NULL DEFAULT 14 CHECK (trial_days >= 0),
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 5. Subscription History
CREATE TABLE IF NOT EXISTS public.subscription_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  previous_plan_code TEXT,
  new_plan_code TEXT NOT NULL,
  previous_status public.subscription_status,
  new_status public.subscription_status NOT NULL,
  effective_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  reason TEXT,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.subscription_history ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_subscription_history_restaurant_created
  ON public.subscription_history (restaurant_id, created_at DESC);

-- 6. Restaurant Invitations (stores SHA-256 token_hash only; never raw secrets)
CREATE TABLE IF NOT EXISTS public.restaurant_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  email TEXT NOT NULL CHECK (char_length(trim(email)) >= 3),
  recipient_name TEXT NOT NULL CHECK (char_length(trim(recipient_name)) >= 1),
  intended_role public.user_role NOT NULL CHECK (
    intended_role IN ('RESTAURANT_ADMIN', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN_STAFF')
  ),
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  status public.invitation_status NOT NULL DEFAULT 'PENDING',
  delivery_status public.invitation_delivery_status NOT NULL DEFAULT 'PENDING_DELIVERY',
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  delivery_attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (delivery_attempt_count >= 0),
  last_delivery_attempt_at TIMESTAMPTZ,
  delivery_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.restaurant_invitations ENABLE ROW LEVEL SECURITY;

-- Prevent duplicate active invitations for the same restaurant, normalized email, and role
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_invitation
  ON public.restaurant_invitations (restaurant_id, lower(email), intended_role)
  WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS idx_restaurant_invitations_restaurant_status
  ON public.restaurant_invitations (restaurant_id, status, created_at DESC);

DROP TRIGGER IF EXISTS trg_restaurant_invitations_updated_at ON public.restaurant_invitations;
CREATE TRIGGER trg_restaurant_invitations_updated_at
  BEFORE UPDATE ON public.restaurant_invitations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
