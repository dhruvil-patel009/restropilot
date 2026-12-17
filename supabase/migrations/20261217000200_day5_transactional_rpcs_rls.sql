-- Migration 0015: Day 5 Transactional RPCs, Suspension Enforcement, and RLS Policies

-- 1. Enforce restaurant lifecycle suspension/archiving at the DB authorization layer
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
      AND r.status IN ('ACTIVE', 'PENDING')
      AND r.deleted_at IS NULL
  );
$$;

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
      AND r.status IN ('ACTIVE', 'PENDING')
      AND r.deleted_at IS NULL
      AND rm.role = ANY (p_allowed_roles)
  );
$$;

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
      AND r.status IN ('ACTIVE', 'PENDING')
      AND r.deleted_at IS NULL
      AND rp.permission = p_permission
  );
$$;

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
    (r.is_active AND r.status IN ('ACTIVE', 'PENDING')) AS restaurant_is_active,
    rm.role,
    rm.is_active AS membership_is_active
  FROM public.restaurant_members AS rm
  JOIN public.restaurants AS r ON r.id = rm.restaurant_id
  WHERE rm.user_id = auth.uid()
    AND r.deleted_at IS NULL
  ORDER BY r.name ASC;
$$;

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
    AND r.status IN ('ACTIVE', 'PENDING')
    AND r.deleted_at IS NULL
  ORDER BY rp.permission ASC;
$$;

-- 2. RLS Policies for Day 5 tables
DROP POLICY IF EXISTS subscription_plans_select_authenticated ON public.subscription_plans;
CREATE POLICY subscription_plans_select_authenticated
  ON public.subscription_plans
  FOR SELECT
  TO authenticated
  USING (is_active = true OR public.is_platform_admin());

DROP POLICY IF EXISTS subscription_history_select_scoped ON public.subscription_history;
CREATE POLICY subscription_history_select_scoped
  ON public.subscription_history
  FOR SELECT
  TO authenticated
  USING (
    public.is_platform_admin()
    OR public.has_restaurant_role(restaurant_id, ARRAY['RESTAURANT_ADMIN']::public.user_role[])
  );

DROP POLICY IF EXISTS restaurant_invitations_select_scoped ON public.restaurant_invitations;
CREATE POLICY restaurant_invitations_select_scoped
  ON public.restaurant_invitations
  FOR SELECT
  TO authenticated
  USING (
    public.is_platform_admin()
    OR public.has_permission(restaurant_id, 'staff.read')
  );

-- 3. Platform Dashboard Aggregation RPC (Platform Admin only)
CREATE OR REPLACE FUNCTION public.get_platform_dashboard_metrics()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_result JSONB;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'totalRestaurants', (SELECT count(*) FROM public.restaurants WHERE deleted_at IS NULL),
    'activeRestaurants', (SELECT count(*) FROM public.restaurants WHERE deleted_at IS NULL AND status = 'ACTIVE'),
    'pendingRestaurants', (SELECT count(*) FROM public.restaurants WHERE deleted_at IS NULL AND status = 'PENDING'),
    'suspendedRestaurants', (SELECT count(*) FROM public.restaurants WHERE deleted_at IS NULL AND status = 'SUSPENDED'),
    'trialSubscriptions', (
      SELECT count(*) FROM public.subscriptions
      WHERE status IN ('TRIAL', 'TRIALING') AND current_period_end > v_now
    ),
    'activeSubscriptions', (
      SELECT count(*) FROM public.subscriptions
      WHERE status = 'ACTIVE' AND current_period_end > v_now
    ),
    'expiringSubscriptions', (
      SELECT count(*) FROM public.subscriptions
      WHERE status IN ('TRIAL', 'TRIALING', 'ACTIVE')
        AND current_period_end > v_now
        AND current_period_end <= v_now + INTERVAL '7 days'
    ),
    'pendingInvitations', (
      SELECT count(*) FROM public.restaurant_invitations
      WHERE status = 'PENDING' AND expires_at > v_now
    ),
    'planDistribution', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('planCode', plan_code, 'count', cnt))
      FROM (
        SELECT s.plan_code, count(*)::int AS cnt
        FROM public.subscriptions AS s
        JOIN public.restaurants AS r ON r.id = s.restaurant_id
        WHERE r.deleted_at IS NULL
        GROUP BY s.plan_code
        ORDER BY cnt DESC
      ) AS pd
    ), '[]'::jsonb),
    'onboardingTrend', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('month', m_label, 'count', cnt))
      FROM (
        SELECT to_char(date_trunc('month', created_at), 'Mon YYYY') AS m_label, count(*)::int AS cnt
        FROM public.restaurants
        WHERE deleted_at IS NULL
        GROUP BY date_trunc('month', created_at)
        ORDER BY date_trunc('month', created_at) DESC
        LIMIT 6
      ) AS tr
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_platform_dashboard_metrics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_platform_dashboard_metrics() TO authenticated;

-- 4. Atomic Restaurant Initialization RPC (called by trusted Edge Function with service_role)
CREATE OR REPLACE FUNCTION public.register_restaurant_atomic(
  p_actor_user_id UUID,
  p_idempotency_key TEXT,
  p_name TEXT,
  p_slug TEXT,
  p_business_type TEXT,
  p_contact_name TEXT,
  p_contact_email TEXT,
  p_contact_phone TEXT,
  p_address_line TEXT,
  p_city TEXT,
  p_state TEXT,
  p_postal_code TEXT,
  p_country TEXT,
  p_timezone TEXT,
  p_currency CHAR(3),
  p_gstin TEXT,
  p_admin_name TEXT,
  p_admin_email TEXT,
  p_plan_code TEXT,
  p_trial_days INTEGER,
  p_invitation_token_hash TEXT,
  p_request_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_existing_restaurant_id UUID;
  v_existing_invitation_id UUID;
  v_existing_subscription_id UUID;
  v_plan public.subscription_plans%ROWTYPE;
  v_restaurant_id UUID;
  v_subscription_id UUID;
  v_invitation_id UUID;
  v_trial_end TIMESTAMPTZ;
  v_norm_slug TEXT := lower(trim(p_slug));
  v_norm_admin_email TEXT := lower(trim(p_admin_email));
BEGIN
  -- Idempotency check
  IF p_idempotency_key IS NOT NULL AND char_length(trim(p_idempotency_key)) > 0 THEN
    SELECT id INTO v_existing_restaurant_id
    FROM public.restaurants
    WHERE idempotency_key = trim(p_idempotency_key);

    IF v_existing_restaurant_id IS NOT NULL THEN
      SELECT id INTO v_existing_subscription_id
      FROM public.subscriptions WHERE restaurant_id = v_existing_restaurant_id LIMIT 1;
      SELECT id INTO v_existing_invitation_id
      FROM public.restaurant_invitations WHERE restaurant_id = v_existing_restaurant_id ORDER BY created_at DESC LIMIT 1;

      RETURN jsonb_build_object(
        'restaurantId', v_existing_restaurant_id,
        'subscriptionId', v_existing_subscription_id,
        'invitationId', v_existing_invitation_id,
        'idempotentReplay', true
      );
    END IF;
  END IF;

  SELECT * INTO v_plan
  FROM public.subscription_plans
  WHERE plan_code = upper(trim(p_plan_code)) AND is_active = true;

  IF v_plan.id IS NULL THEN
    RAISE EXCEPTION 'Invalid or inactive subscription plan: %', p_plan_code USING ERRCODE = '22023';
  END IF;

  v_trial_end := v_now + make_interval(days => GREATEST(0, p_trial_days));

  INSERT INTO public.restaurants (
    name, slug, currency, timezone, is_active, status,
    business_type, contact_name, contact_email, contact_phone,
    address_line, city, state, postal_code, country, gstin, idempotency_key
  )
  VALUES (
    trim(p_name), v_norm_slug, upper(trim(p_currency)), trim(p_timezone), true, 'PENDING',
    trim(p_business_type), trim(p_contact_name), lower(trim(p_contact_email)), trim(p_contact_phone),
    trim(p_address_line), trim(p_city), trim(p_state), trim(p_postal_code), trim(p_country),
    NULLIF(upper(trim(COALESCE(p_gstin, ''))), ''), NULLIF(trim(COALESCE(p_idempotency_key, '')), '')
  )
  RETURNING id INTO v_restaurant_id;

  INSERT INTO public.restaurant_settings (restaurant_id)
  VALUES (v_restaurant_id);

  INSERT INTO public.subscriptions (
    restaurant_id, plan_id, plan_code, plan_name_snapshot, price_paise_snapshot,
    max_tables_snapshot, max_staff_snapshot, status, trial_days,
    trial_ends_at, current_period_start, current_period_end, updated_by
  )
  VALUES (
    v_restaurant_id, v_plan.id, v_plan.plan_code, v_plan.name, v_plan.price_paise,
    v_plan.max_tables, v_plan.max_staff, 'TRIAL', GREATEST(0, p_trial_days),
    v_trial_end, v_now, v_trial_end, p_actor_user_id
  )
  RETURNING id INTO v_subscription_id;

  INSERT INTO public.subscription_history (
    subscription_id, restaurant_id, previous_plan_code, new_plan_code,
    previous_status, new_status, effective_at, reason, changed_by
  )
  VALUES (
    v_subscription_id, v_restaurant_id, NULL, v_plan.plan_code,
    NULL, 'TRIAL', v_now, 'Initial restaurant onboarding trial', p_actor_user_id
  );

  INSERT INTO public.restaurant_invitations (
    restaurant_id, email, recipient_name, intended_role, invited_by,
    status, delivery_status, token_hash, expires_at
  )
  VALUES (
    v_restaurant_id, v_norm_admin_email, trim(p_admin_name), 'RESTAURANT_ADMIN', p_actor_user_id,
    'PENDING', 'PENDING_DELIVERY', p_invitation_token_hash, v_now + INTERVAL '72 hours'
  )
  RETURNING id INTO v_invitation_id;

  PERFORM public.record_audit_log(
    v_restaurant_id,
    p_actor_user_id,
    'RESTAURANT_REGISTERED',
    'restaurant',
    v_restaurant_id,
    p_request_id,
    jsonb_build_object(
      'slug', v_norm_slug,
      'planCode', v_plan.plan_code,
      'trialDays', p_trial_days
    )
  );

  PERFORM public.record_audit_log(
    v_restaurant_id,
    p_actor_user_id,
    'ADMIN_INVITATION_CREATED',
    'restaurant_invitation',
    v_invitation_id,
    p_request_id,
    jsonb_build_object('intendedRole', 'RESTAURANT_ADMIN')
  );

  RETURN jsonb_build_object(
    'restaurantId', v_restaurant_id,
    'subscriptionId', v_subscription_id,
    'invitationId', v_invitation_id,
    'idempotentReplay', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.register_restaurant_atomic(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, CHAR, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_restaurant_atomic(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, CHAR, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_restaurant_atomic(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, CHAR, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT) TO service_role;

-- 5. Transactional Invitation Acceptance RPC
CREATE OR REPLACE FUNCTION public.accept_restaurant_invitation(
  p_token_hash TEXT,
  p_accepting_user_id UUID,
  p_accepting_user_email TEXT,
  p_request_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_inv public.restaurant_invitations%ROWTYPE;
  v_rest public.restaurants%ROWTYPE;
BEGIN
  SELECT * INTO v_inv
  FROM public.restaurant_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF v_inv.id IS NULL THEN
    RAISE EXCEPTION 'Invitation not found' USING ERRCODE = 'P0002';
  END IF;

  -- Idempotent replay check for the same accepting user
  IF v_inv.status = 'ACCEPTED' AND v_inv.accepted_user_id = p_accepting_user_id THEN
    RETURN jsonb_build_object(
      'restaurantId', v_inv.restaurant_id,
      'role', v_inv.intended_role,
      'alreadyAccepted', true
    );
  END IF;

  IF v_inv.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Invitation is no longer valid (%).', v_inv.status USING ERRCODE = '22023';
  END IF;

  IF v_inv.expires_at <= v_now THEN
    UPDATE public.restaurant_invitations SET status = 'EXPIRED' WHERE id = v_inv.id;
    RAISE EXCEPTION 'Invitation has expired' USING ERRCODE = '22023';
  END IF;

  IF lower(trim(p_accepting_user_email)) <> lower(trim(v_inv.email)) THEN
    RAISE EXCEPTION 'Authenticated email does not match invitation recipient' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_rest
  FROM public.restaurants
  WHERE id = v_inv.restaurant_id AND deleted_at IS NULL;

  IF v_rest.id IS NULL OR v_rest.status IN ('SUSPENDED', 'ARCHIVED') THEN
    RAISE EXCEPTION 'Restaurant is not eligible for onboarding' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.restaurant_members (restaurant_id, user_id, role, is_active)
  VALUES (v_inv.restaurant_id, p_accepting_user_id, v_inv.intended_role, true)
  ON CONFLICT (restaurant_id, user_id) DO UPDATE
    SET role = EXCLUDED.role, is_active = true;

  UPDATE public.restaurant_invitations
  SET
    status = 'ACCEPTED',
    accepted_user_id = p_accepting_user_id,
    accepted_at = v_now
  WHERE id = v_inv.id;

  IF v_rest.status = 'PENDING' THEN
    UPDATE public.restaurants
    SET status = 'ACTIVE', is_active = true
    WHERE id = v_rest.id;
  END IF;

  PERFORM public.record_audit_log(
    v_inv.restaurant_id,
    p_accepting_user_id,
    'INVITATION_ACCEPTED',
    'restaurant_invitation',
    v_inv.id,
    p_request_id,
    jsonb_build_object('role', v_inv.intended_role)
  );

  RETURN jsonb_build_object(
    'restaurantId', v_inv.restaurant_id,
    'restaurantName', v_rest.name,
    'role', v_inv.intended_role,
    'alreadyAccepted', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.accept_restaurant_invitation(TEXT, UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_restaurant_invitation(TEXT, UUID, TEXT, TEXT) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_restaurant_invitation(TEXT, UUID, TEXT, TEXT) TO service_role;

-- 6. Restaurant Lifecycle Status RPC
CREATE OR REPLACE FUNCTION public.manage_restaurant_status_atomic(
  p_actor_user_id UUID,
  p_restaurant_id UUID,
  p_next_status public.restaurant_status,
  p_reason TEXT DEFAULT NULL,
  p_request_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rest public.restaurants%ROWTYPE;
BEGIN
  SELECT * INTO v_rest
  FROM public.restaurants
  WHERE id = p_restaurant_id AND deleted_at IS NULL
  FOR UPDATE;

  IF v_rest.id IS NULL THEN
    RAISE EXCEPTION 'Restaurant not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_rest.status = 'ARCHIVED' AND p_next_status <> 'ARCHIVED' THEN
    RAISE EXCEPTION 'Archived restaurants cannot be reactivated directly' USING ERRCODE = '22023';
  END IF;

  IF p_next_status IN ('SUSPENDED', 'ARCHIVED') AND char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'A reason is required to suspend or archive a restaurant' USING ERRCODE = '22023';
  END IF;

  UPDATE public.restaurants
  SET
    status = p_next_status,
    is_active = (p_next_status IN ('ACTIVE', 'PENDING')),
    status_reason = NULLIF(trim(COALESCE(p_reason, '')), '')
  WHERE id = p_restaurant_id;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    p_actor_user_id,
    'RESTAURANT_STATUS_' || p_next_status::text,
    'restaurant',
    p_restaurant_id,
    p_request_id,
    jsonb_build_object(
      'previousStatus', v_rest.status,
      'nextStatus', p_next_status,
      'reason', p_reason
    )
  );

  RETURN jsonb_build_object('restaurantId', p_restaurant_id, 'status', p_next_status);
END;
$$;

REVOKE ALL ON FUNCTION public.manage_restaurant_status_atomic(UUID, UUID, public.restaurant_status, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.manage_restaurant_status_atomic(UUID, UUID, public.restaurant_status, TEXT, TEXT) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manage_restaurant_status_atomic(UUID, UUID, public.restaurant_status, TEXT, TEXT) TO service_role;

-- 7. Subscription Management RPC
CREATE OR REPLACE FUNCTION public.manage_subscription_atomic(
  p_actor_user_id UUID,
  p_subscription_id UUID,
  p_plan_code TEXT DEFAULT NULL,
  p_next_status public.subscription_status DEFAULT NULL,
  p_extend_trial_days INTEGER DEFAULT NULL,
  p_reason TEXT DEFAULT NULL,
  p_request_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_sub public.subscriptions%ROWTYPE;
  v_plan public.subscription_plans%ROWTYPE;
  v_next_plan_code TEXT;
  v_next_status public.subscription_status;
  v_next_period_end TIMESTAMPTZ;
  v_next_trial_end TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_sub
  FROM public.subscriptions
  WHERE id = p_subscription_id
  FOR UPDATE;

  IF v_sub.id IS NULL THEN
    RAISE EXCEPTION 'Subscription not found' USING ERRCODE = 'P0002';
  END IF;

  v_next_plan_code := v_sub.plan_code;
  v_next_status := COALESCE(p_next_status, v_sub.status);
  v_next_period_end := v_sub.current_period_end;
  v_next_trial_end := v_sub.trial_ends_at;

  IF p_plan_code IS NOT NULL AND upper(trim(p_plan_code)) <> v_sub.plan_code THEN
    SELECT * INTO v_plan
    FROM public.subscription_plans
    WHERE plan_code = upper(trim(p_plan_code)) AND is_active = true;

    IF v_plan.id IS NULL THEN
      RAISE EXCEPTION 'Target subscription plan is invalid or inactive' USING ERRCODE = '22023';
    END IF;
    v_next_plan_code := v_plan.plan_code;
  END IF;

  IF p_extend_trial_days IS NOT NULL AND p_extend_trial_days > 0 THEN
    v_next_trial_end := GREATEST(COALESCE(v_sub.trial_ends_at, v_now), v_now) + make_interval(days => p_extend_trial_days);
    v_next_period_end := GREATEST(v_sub.current_period_end, v_next_trial_end);
  END IF;

  UPDATE public.subscriptions
  SET
    plan_id = COALESCE(v_plan.id, plan_id),
    plan_code = v_next_plan_code,
    plan_name_snapshot = COALESCE(v_plan.name, plan_name_snapshot),
    price_paise_snapshot = COALESCE(v_plan.price_paise, price_paise_snapshot),
    max_tables_snapshot = COALESCE(v_plan.max_tables, max_tables_snapshot),
    max_staff_snapshot = COALESCE(v_plan.max_staff, max_staff_snapshot),
    status = v_next_status,
    trial_ends_at = v_next_trial_end,
    current_period_end = v_next_period_end,
    cancelled_at = CASE WHEN v_next_status = 'CANCELLED' THEN v_now ELSE cancelled_at END,
    cancellation_reason = CASE WHEN v_next_status = 'CANCELLED' THEN NULLIF(trim(COALESCE(p_reason, '')), '') ELSE cancellation_reason END,
    updated_by = p_actor_user_id
  WHERE id = p_subscription_id;

  INSERT INTO public.subscription_history (
    subscription_id, restaurant_id, previous_plan_code, new_plan_code,
    previous_status, new_status, effective_at, reason, changed_by
  )
  VALUES (
    v_sub.id, v_sub.restaurant_id, v_sub.plan_code, v_next_plan_code,
    v_sub.status, v_next_status, v_now, p_reason, p_actor_user_id
  );

  PERFORM public.record_audit_log(
    v_sub.restaurant_id,
    p_actor_user_id,
    'SUBSCRIPTION_UPDATED',
    'subscription',
    v_sub.id,
    p_request_id,
    jsonb_build_object(
      'previousPlan', v_sub.plan_code,
      'newPlan', v_next_plan_code,
      'previousStatus', v_sub.status,
      'newStatus', v_next_status,
      'extendTrialDays', p_extend_trial_days,
      'reason', p_reason
    )
  );

  RETURN jsonb_build_object(
    'subscriptionId', v_sub.id,
    'planCode', v_next_plan_code,
    'status', v_next_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.manage_subscription_atomic(UUID, UUID, TEXT, public.subscription_status, INTEGER, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.manage_subscription_atomic(UUID, UUID, TEXT, public.subscription_status, INTEGER, TEXT, TEXT) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manage_subscription_atomic(UUID, UUID, TEXT, public.subscription_status, INTEGER, TEXT, TEXT) TO service_role;

-- 8. Platform Admin Restaurant Detail Update RPC (audited)
CREATE OR REPLACE FUNCTION public.update_restaurant_details_atomic(
  p_restaurant_id UUID,
  p_name TEXT,
  p_business_type TEXT,
  p_contact_name TEXT,
  p_contact_email TEXT,
  p_contact_phone TEXT,
  p_address_line TEXT,
  p_city TEXT,
  p_state TEXT,
  p_postal_code TEXT,
  p_country TEXT,
  p_timezone TEXT,
  p_currency CHAR(3),
  p_gstin TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurants
  SET
    name = trim(p_name),
    business_type = trim(p_business_type),
    contact_name = trim(p_contact_name),
    contact_email = lower(trim(p_contact_email)),
    contact_phone = trim(p_contact_phone),
    address_line = trim(p_address_line),
    city = trim(p_city),
    state = trim(p_state),
    postal_code = trim(p_postal_code),
    country = trim(p_country),
    timezone = trim(p_timezone),
    currency = upper(trim(p_currency)),
    gstin = NULLIF(upper(trim(COALESCE(p_gstin, ''))), '')
  WHERE id = p_restaurant_id AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Restaurant not found' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'RESTAURANT_UPDATED',
    'restaurant',
    p_restaurant_id,
    NULL,
    jsonb_build_object('name', trim(p_name), 'city', trim(p_city))
  );

  RETURN jsonb_build_object('restaurantId', p_restaurant_id, 'updated', true);
END;
$$;

REVOKE ALL ON FUNCTION public.update_restaurant_details_atomic(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, CHAR, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_restaurant_details_atomic(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, CHAR, TEXT) TO authenticated;

-- 9. Platform Admin Subscription Plan Upsert RPC (audited)
CREATE OR REPLACE FUNCTION public.upsert_subscription_plan_atomic(
  p_plan_code TEXT,
  p_name TEXT,
  p_description TEXT,
  p_price_paise BIGINT,
  p_currency CHAR(3),
  p_billing_interval public.billing_interval,
  p_max_tables INTEGER,
  p_max_staff INTEGER,
  p_features JSONB,
  p_is_active BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_plan_id UUID;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.subscription_plans (
    plan_code, name, description, price_paise, currency, billing_interval,
    max_tables, max_staff, features, is_active
  )
  VALUES (
    upper(trim(p_plan_code)), trim(p_name), NULLIF(trim(COALESCE(p_description, '')), ''),
    p_price_paise, upper(trim(p_currency)), p_billing_interval,
    p_max_tables, p_max_staff, COALESCE(p_features, '[]'::jsonb), p_is_active
  )
  ON CONFLICT (plan_code) DO UPDATE
    SET
      name = EXCLUDED.name,
      description = EXCLUDED.description,
      price_paise = EXCLUDED.price_paise,
      currency = EXCLUDED.currency,
      billing_interval = EXCLUDED.billing_interval,
      max_tables = EXCLUDED.max_tables,
      max_staff = EXCLUDED.max_staff,
      features = EXCLUDED.features,
      is_active = EXCLUDED.is_active
  RETURNING id INTO v_plan_id;

  PERFORM public.record_audit_log(
    NULL,
    auth.uid(),
    'SUBSCRIPTION_PLAN_UPSERTED',
    'subscription_plan',
    v_plan_id,
    NULL,
    jsonb_build_object('planCode', upper(trim(p_plan_code)), 'isActive', p_is_active)
  );

  RETURN jsonb_build_object('planId', v_plan_id, 'planCode', upper(trim(p_plan_code)));
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_subscription_plan_atomic(TEXT, TEXT, TEXT, BIGINT, CHAR, public.billing_interval, INTEGER, INTEGER, JSONB, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_subscription_plan_atomic(TEXT, TEXT, TEXT, BIGINT, CHAR, public.billing_interval, INTEGER, INTEGER, JSONB, BOOLEAN) TO authenticated;
