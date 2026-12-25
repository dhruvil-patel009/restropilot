-- Migration 0023: Day 10 Customer Ordering, Dining Sessions, Service Requests & Snapshots Schema (Part 1)
-- Notes:
--   1. Adds PENDING, ACCEPTED, REJECTED to public.order_status and WAITER, MANAGER, ADMIN to public.order_source
--      strictly in Part 1 before referencing them in Part 2 constraints/functions.
--   2. Reuses and extends existing table_sessions, orders, order_items, order_status_history, restaurant_settings,
--      and notifications without duplicating tables or opening private rows to anon.

-- 1. Extend order lifecycle & source enums
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'ACCEPTED';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'REJECTED';

ALTER TYPE public.order_source ADD VALUE IF NOT EXISTS 'WAITER';
ALTER TYPE public.order_source ADD VALUE IF NOT EXISTS 'MANAGER';
ALTER TYPE public.order_source ADD VALUE IF NOT EXISTS 'ADMIN';

-- 2. Granular Day 10 RBAC permissions (preserve all existing Day 4-9 permissions)
INSERT INTO public.role_permissions (role, permission)
VALUES
  ('RESTAURANT_ADMIN', 'service_request.manage'),
  ('RESTAURANT_ADMIN', 'order.status.update'),
  ('MANAGER', 'service_request.manage'),
  ('MANAGER', 'order.status.update'),
  ('WAITER', 'service_request.manage'),
  ('WAITER', 'order.status.update')
ON CONFLICT (role, permission) DO NOTHING;

-- 3. Ordering policy & operational defaults on existing restaurant_settings
-- Secure default: QR ordering stays OFF and diningAuthPolicy = 'DISABLED' until restaurant configures policy.
ALTER TABLE public.restaurant_settings
  ADD COLUMN IF NOT EXISTS ordering_settings JSONB NOT NULL DEFAULT jsonb_build_object(
    'qrOrderingEnabled', false,
    'diningAuthPolicy', 'DISABLED',
    'requireTablePinForSession', false,
    'sessionCredentialTtlMinutes', 120,
    'allowAdditionalOrders', true,
    'customerCancelWindowMinutes', 5,
    'customerCanCancelAccepted', false,
    'maxQuantityPerItem', 20,
    'maxItemsPerOrder', 40,
    'showPrepTimeEstimates', true,
    'soundAlertNewOrder', true
  );

-- 4. Shared tenant-immutability trigger helper for Day 10 tables
CREATE OR REPLACE FUNCTION public.day10_prevent_restaurant_id_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.restaurant_id IS DISTINCT FROM OLD.restaurant_id THEN
    RAISE EXCEPTION 'Changing restaurant ownership (restaurant_id) is forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- 5. Extend existing public.table_sessions for staff assignments, PIN authorization & activity tracking
ALTER TABLE public.table_sessions
  ADD COLUMN IF NOT EXISTS session_code TEXT,
  ADD COLUMN IF NOT EXISTS assigned_staff_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  ADD COLUMN IF NOT EXISTS closed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS activation_policy TEXT NOT NULL DEFAULT 'STAFF_ACTIVATED_SESSION',
  ADD COLUMN IF NOT EXISTS pin_hash TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1);

DROP TRIGGER IF EXISTS trg_table_sessions_immutable_tenant ON public.table_sessions;
CREATE TRIGGER trg_table_sessions_immutable_tenant
  BEFORE UPDATE ON public.table_sessions
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

CREATE INDEX IF NOT EXISTS idx_table_sessions_table_active
  ON public.table_sessions (restaurant_id, table_id, status)
  WHERE status IN ('ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING');

-- 6. Short-lived, table-session-bound customer ordering & tracking credentials (zero client RLS access)
CREATE TABLE IF NOT EXISTS public.dining_session_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  table_id UUID NOT NULL,
  qr_code_id UUID REFERENCES public.table_qr_codes(id) ON DELETE SET NULL,
  token_hash TEXT NOT NULL UNIQUE CHECK (char_length(token_hash) = 64),
  tracking_channel_key TEXT NOT NULL UNIQUE CHECK (char_length(tracking_channel_key) = 64),
  device_label TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  last_used_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, session_id)
    REFERENCES public.table_sessions(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, table_id)
    REFERENCES public.restaurant_tables(restaurant_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.dining_session_credentials ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_dining_session_creds_session_active
  ON public.dining_session_credentials (restaurant_id, session_id, expires_at DESC)
  WHERE revoked_at IS NULL;

-- 7. Atomic per-restaurant counters for readable order & session numbers (zero client RLS access)
CREATE TABLE IF NOT EXISTS public.order_counters (
  restaurant_id UUID PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  last_order_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_order_seq >= 0),
  last_session_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_session_seq >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.order_counters ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_order_counters_updated_at ON public.order_counters;
CREATE TRIGGER trg_order_counters_updated_at
  BEFORE UPDATE ON public.order_counters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Extend existing public.orders cleanly with snapshots, totals, actor timestamps & concurrency
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS currency CHAR(3) NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS subtotal_paise BIGINT NOT NULL DEFAULT 0 CHECK (subtotal_paise >= 0),
  ADD COLUMN IF NOT EXISTS estimated_tax_paise BIGINT NOT NULL DEFAULT 0 CHECK (estimated_tax_paise >= 0),
  ADD COLUMN IF NOT EXISTS total_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_paise >= 0),
  ADD COLUMN IF NOT EXISTS tax_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS customer_instructions TEXT,
  ADD COLUMN IF NOT EXISTS staff_notes TEXT,
  ADD COLUMN IF NOT EXISTS payload_hash TEXT,
  ADD COLUMN IF NOT EXISTS placed_credential_id UUID REFERENCES public.dining_session_credentials(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS accepted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejected_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  ADD COLUMN IF NOT EXISTS cancelled_by_actor TEXT CHECK (cancelled_by_actor IS NULL OR cancelled_by_actor IN ('CUSTOMER', 'STAFF')),
  ADD COLUMN IF NOT EXISTS estimated_prep_minutes INTEGER CHECK (estimated_prep_minutes IS NULL OR estimated_prep_minutes BETWEEN 1 AND 240),
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1);

DROP INDEX IF EXISTS idx_orders_restaurant_idempotency;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_scoped_idempotency
  ON public.orders (
    restaurant_id,
    COALESCE(placed_credential_id, '00000000-0000-0000-0000-000000000000'::uuid),
    idempotency_key
  )
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_restaurant_table_created
  ON public.orders (restaurant_id, table_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_credential_created
  ON public.orders (placed_credential_id, created_at DESC)
  WHERE placed_credential_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_orders_immutable_tenant ON public.orders;
CREATE TRIGGER trg_orders_immutable_tenant
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 9. Extend existing public.order_items cleanly for base + add-on unit separation & tax snapshot
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS unit_base_price_paise BIGINT NOT NULL DEFAULT 0 CHECK (unit_base_price_paise >= 0),
  ADD COLUMN IF NOT EXISTS addons_unit_total_paise BIGINT NOT NULL DEFAULT 0 CHECK (addons_unit_total_paise >= 0),
  ADD COLUMN IF NOT EXISTS tax_rate_bps_snapshot INTEGER CHECK (tax_rate_bps_snapshot IS NULL OR tax_rate_bps_snapshot BETWEEN 0 AND 10000),
  ADD COLUMN IF NOT EXISTS category_name_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS prep_time_minutes_snapshot INTEGER CHECK (prep_time_minutes_snapshot IS NULL OR prep_time_minutes_snapshot BETWEEN 1 AND 240);

-- 10. Order Item Add-on Snapshots
CREATE TABLE IF NOT EXISTS public.order_item_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL,
  order_item_id UUID NOT NULL,
  addon_id UUID NOT NULL,
  addon_group_id UUID,
  addon_group_name_snapshot TEXT NOT NULL CHECK (char_length(trim(addon_group_name_snapshot)) >= 1),
  addon_name_snapshot TEXT NOT NULL CHECK (char_length(trim(addon_name_snapshot)) >= 1),
  price_paise_snapshot BIGINT NOT NULL CHECK (price_paise_snapshot >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, order_id)
    REFERENCES public.orders(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, order_item_id)
    REFERENCES public.order_items(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, addon_id)
    REFERENCES public.menu_addons(restaurant_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.order_item_addons ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_order_item_addons_item
  ON public.order_item_addons (order_item_id);

CREATE INDEX IF NOT EXISTS idx_order_item_addons_order
  ON public.order_item_addons (restaurant_id, order_id);

-- 11. Extend order_status_history & protect as append-only audit trail
ALTER TABLE public.order_status_history
  ADD COLUMN IF NOT EXISTS source public.order_source,
  ADD COLUMN IF NOT EXISTS actor_type TEXT NOT NULL DEFAULT 'STAFF' CHECK (actor_type IN ('CUSTOMER', 'STAFF', 'SYSTEM')),
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.day10_prevent_append_only_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only and cannot be modified or deleted', TG_TABLE_NAME USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_order_status_history_immutable ON public.order_status_history;
CREATE TRIGGER trg_order_status_history_immutable
  BEFORE UPDATE OR DELETE ON public.order_status_history
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_append_only_mutation();

-- 12. Service Requests (Call Waiter, Water, Assistance, Bill Request - without invoice creation)
CREATE TABLE IF NOT EXISTS public.service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  table_id UUID NOT NULL,
  credential_id UUID REFERENCES public.dining_session_credentials(id) ON DELETE SET NULL,
  request_type TEXT NOT NULL CHECK (request_type IN ('CALL_WAITER', 'REQUEST_WATER', 'REQUEST_ASSISTANCE', 'REQUEST_BILL')),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACKNOWLEDGED', 'RESOLVED', 'CANCELLED')),
  notes TEXT,
  assigned_staff_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  acknowledged_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  acknowledged_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, session_id)
    REFERENCES public.table_sessions(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, table_id)
    REFERENCES public.restaurant_tables(restaurant_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;

-- Prevent rapid duplicate active requests of the same type within one dining session
CREATE UNIQUE INDEX IF NOT EXISTS uq_service_requests_active_session_type
  ON public.service_requests (session_id, request_type)
  WHERE status IN ('PENDING', 'ACKNOWLEDGED');

CREATE INDEX IF NOT EXISTS idx_service_requests_restaurant_status
  ON public.service_requests (restaurant_id, status, created_at DESC);

DROP TRIGGER IF EXISTS trg_service_requests_updated_at ON public.service_requests;
CREATE TRIGGER trg_service_requests_updated_at
  BEFORE UPDATE ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_service_requests_immutable_tenant ON public.service_requests;
CREATE TRIGGER trg_service_requests_immutable_tenant
  BEFORE UPDATE ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 13. Order Domain Events Log (supports live UI alerts and future KDS / Notification pipelines)
CREATE TABLE IF NOT EXISTS public.order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID,
  session_id UUID,
  table_id UUID,
  service_request_id UUID,
  event_type TEXT NOT NULL CHECK (char_length(trim(event_type)) >= 3),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_type TEXT NOT NULL DEFAULT 'STAFF' CHECK (actor_type IN ('CUSTOMER', 'STAFF', 'SYSTEM')),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, order_id)
    REFERENCES public.orders(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, session_id)
    REFERENCES public.table_sessions(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_order_events_restaurant_created
  ON public.order_events (restaurant_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_order_events_immutable ON public.order_events;
CREATE TRIGGER trg_order_events_immutable
  BEFORE UPDATE OR DELETE ON public.order_events
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_append_only_mutation();

-- 14. Opaque Scoped Customer Tracking Signal Table (Realtime bridge without exposing private orders)
CREATE TABLE IF NOT EXISTS public.public_order_tracking_signals (
  channel_key TEXT PRIMARY KEY CHECK (char_length(channel_key) = 64),
  tracking_revision BIGINT NOT NULL DEFAULT 1 CHECK (tracking_revision >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.public_order_tracking_signals ENABLE ROW LEVEL SECURITY;

-- 15. Public Ordering Rate Limits (zero client RLS policies; service_role & SECURITY DEFINER only)
CREATE TABLE IF NOT EXISTS public.order_rate_limits (
  id BIGSERIAL PRIMARY KEY,
  scope TEXT NOT NULL CHECK (scope IN ('ip', 'credential', 'qr')),
  identifier_hash TEXT NOT NULL CHECK (char_length(identifier_hash) BETWEEN 8 AND 128),
  window_start TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 1 CHECK (request_count >= 1),
  UNIQUE (scope, identifier_hash, window_start)
);

ALTER TABLE public.order_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_order_rate_limits_window
  ON public.order_rate_limits (window_start);
