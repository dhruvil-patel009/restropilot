-- Migration 0012: Day 4 RBAC Permission Matrix, Audit Foundation, and Authorization Helpers
-- All authorization helpers use auth.uid() internally, secure search_path, and restricted grants.

-- 1. Authoritative server-side role-permission matrix
CREATE TABLE IF NOT EXISTS public.role_permissions (
  role public.user_role NOT NULL,
  permission TEXT NOT NULL CHECK (char_length(trim(permission)) >= 3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (role, permission)
);

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

INSERT INTO public.role_permissions (role, permission)
VALUES
  -- SUPER_ADMIN (platform administration only; no unrestricted tenant operational access)
  ('SUPER_ADMIN', 'restaurant.create'),
  ('SUPER_ADMIN', 'restaurant.read'),
  ('SUPER_ADMIN', 'subscription.manage'),
  ('SUPER_ADMIN', 'audit.read'),

  -- RESTAURANT_ADMIN (full own-restaurant administration & operations)
  ('RESTAURANT_ADMIN', 'restaurant.read'),
  ('RESTAURANT_ADMIN', 'restaurant.update'),
  ('RESTAURANT_ADMIN', 'staff.read'),
  ('RESTAURANT_ADMIN', 'staff.manage'),
  ('RESTAURANT_ADMIN', 'menu.read'),
  ('RESTAURANT_ADMIN', 'menu.manage'),
  ('RESTAURANT_ADMIN', 'table.read'),
  ('RESTAURANT_ADMIN', 'table.manage'),
  ('RESTAURANT_ADMIN', 'order.read'),
  ('RESTAURANT_ADMIN', 'order.create'),
  ('RESTAURANT_ADMIN', 'order.approve'),
  ('RESTAURANT_ADMIN', 'order.cancel'),
  ('RESTAURANT_ADMIN', 'kitchen.read'),
  ('RESTAURANT_ADMIN', 'kitchen.update'),
  ('RESTAURANT_ADMIN', 'invoice.read'),
  ('RESTAURANT_ADMIN', 'invoice.create'),
  ('RESTAURANT_ADMIN', 'payment.confirm'),
  ('RESTAURANT_ADMIN', 'payment.settings.manage'),
  ('RESTAURANT_ADMIN', 'inventory.read'),
  ('RESTAURANT_ADMIN', 'inventory.manage'),
  ('RESTAURANT_ADMIN', 'expense.manage'),
  ('RESTAURANT_ADMIN', 'report.read'),
  ('RESTAURANT_ADMIN', 'audit.read'),

  -- MANAGER (daily operations; NO merchant UPI modification, NO platform admin)
  ('MANAGER', 'restaurant.read'),
  ('MANAGER', 'staff.read'),
  ('MANAGER', 'menu.read'),
  ('MANAGER', 'menu.manage'),
  ('MANAGER', 'table.read'),
  ('MANAGER', 'table.manage'),
  ('MANAGER', 'order.read'),
  ('MANAGER', 'order.create'),
  ('MANAGER', 'order.approve'),
  ('MANAGER', 'order.cancel'),
  ('MANAGER', 'kitchen.read'),
  ('MANAGER', 'kitchen.update'),
  ('MANAGER', 'invoice.read'),
  ('MANAGER', 'invoice.create'),
  ('MANAGER', 'payment.confirm'),
  ('MANAGER', 'inventory.read'),
  ('MANAGER', 'inventory.manage'),
  ('MANAGER', 'expense.manage'),
  ('MANAGER', 'report.read'),

  -- CASHIER (billing, payment verification, limited reports; NO staff/UPI changes)
  ('CASHIER', 'restaurant.read'),
  ('CASHIER', 'table.read'),
  ('CASHIER', 'order.read'),
  ('CASHIER', 'invoice.read'),
  ('CASHIER', 'invoice.create'),
  ('CASHIER', 'payment.confirm'),
  ('CASHIER', 'report.read'),

  -- WAITER (tables, sessions, order entry/approval, serving; NO payment confirm/reports)
  ('WAITER', 'restaurant.read'),
  ('WAITER', 'menu.read'),
  ('WAITER', 'table.read'),
  ('WAITER', 'table.manage'),
  ('WAITER', 'order.read'),
  ('WAITER', 'order.create'),
  ('WAITER', 'order.approve'),

  -- KITCHEN_STAFF (kitchen tickets & prep status only; NO financial/customer data)
  ('KITCHEN_STAFF', 'restaurant.read'),
  ('KITCHEN_STAFF', 'menu.read'),
  ('KITCHEN_STAFF', 'kitchen.read'),
  ('KITCHEN_STAFF', 'kitchen.update'),

  -- CUSTOMER (public menu browsing only)
  ('CUSTOMER', 'menu.read')
ON CONFLICT (role, permission) DO NOTHING;

-- 2. Audit log correlation ID + trusted server-side recording function
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS request_id TEXT;

CREATE OR REPLACE FUNCTION public.record_audit_log(
  p_restaurant_id UUID,
  p_actor_user_id UUID,
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id UUID DEFAULT NULL,
  p_request_id TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO public.audit_logs (
    restaurant_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    request_id,
    metadata
  )
  VALUES (
    p_restaurant_id,
    p_actor_user_id,
    p_action,
    p_entity_type,
    p_entity_id,
    p_request_id,
    COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_audit_log(UUID, UUID, TEXT, TEXT, UUID, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_audit_log(UUID, UUID, TEXT, TEXT, UUID, TEXT, JSONB) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_audit_log(UUID, UUID, TEXT, TEXT, UUID, TEXT, JSONB) TO service_role;

-- 3. Authorization helper functions (caller identity strictly from auth.uid())

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_admins AS pa
    WHERE pa.user_id = auth.uid()
      AND pa.is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_restaurant_member(p_restaurant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.restaurant_members AS rm
    JOIN public.restaurants AS r ON r.id = rm.restaurant_id
    WHERE rm.restaurant_id = p_restaurant_id
      AND rm.user_id = auth.uid()
      AND rm.is_active = true
      AND r.is_active = true
      AND r.deleted_at IS NULL
  );
$$;

REVOKE ALL ON FUNCTION public.is_restaurant_member(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_restaurant_member(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.has_restaurant_role(
  p_restaurant_id UUID,
  p_allowed_roles public.user_role[]
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.restaurant_members AS rm
    JOIN public.restaurants AS r ON r.id = rm.restaurant_id
    WHERE rm.restaurant_id = p_restaurant_id
      AND rm.user_id = auth.uid()
      AND rm.is_active = true
      AND r.is_active = true
      AND r.deleted_at IS NULL
      AND rm.role = ANY (p_allowed_roles)
  );
$$;

REVOKE ALL ON FUNCTION public.has_restaurant_role(UUID, public.user_role[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_restaurant_role(UUID, public.user_role[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.has_permission(
  p_restaurant_id UUID,
  p_permission TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.restaurant_members AS rm
    JOIN public.restaurants AS r ON r.id = rm.restaurant_id
    JOIN public.role_permissions AS rp ON rp.role = rm.role
    WHERE rm.restaurant_id = p_restaurant_id
      AND rm.user_id = auth.uid()
      AND rm.is_active = true
      AND r.is_active = true
      AND r.deleted_at IS NULL
      AND rp.permission = p_permission
  );
$$;

REVOKE ALL ON FUNCTION public.has_permission(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_permission(UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_memberships()
RETURNS TABLE (
  membership_id UUID,
  restaurant_id UUID,
  restaurant_name TEXT,
  restaurant_slug TEXT,
  currency CHAR(3),
  timezone TEXT,
  restaurant_is_active BOOLEAN,
  role public.user_role,
  membership_is_active BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    rm.id AS membership_id,
    r.id AS restaurant_id,
    r.name AS restaurant_name,
    r.slug AS restaurant_slug,
    r.currency,
    r.timezone,
    r.is_active AS restaurant_is_active,
    rm.role,
    rm.is_active AS membership_is_active
  FROM public.restaurant_members AS rm
  JOIN public.restaurants AS r ON r.id = rm.restaurant_id
  WHERE rm.user_id = auth.uid()
    AND r.deleted_at IS NULL
  ORDER BY r.name ASC;
$$;

REVOKE ALL ON FUNCTION public.get_my_memberships() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_memberships() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_permissions(p_restaurant_id UUID)
RETURNS TABLE (permission TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT rp.permission
  FROM public.restaurant_members AS rm
  JOIN public.restaurants AS r ON r.id = rm.restaurant_id
  JOIN public.role_permissions AS rp ON rp.role = rm.role
  WHERE rm.restaurant_id = p_restaurant_id
    AND rm.user_id = auth.uid()
    AND rm.is_active = true
    AND r.is_active = true
    AND r.deleted_at IS NULL
  ORDER BY rp.permission ASC;
$$;

REVOKE ALL ON FUNCTION public.get_my_permissions(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_permissions(UUID) TO authenticated;
