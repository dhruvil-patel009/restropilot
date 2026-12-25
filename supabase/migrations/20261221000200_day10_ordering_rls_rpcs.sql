-- Migration 0024: Day 10 Ordering RLS Policies, Realtime, Schedule Helpers & Transactional RPCs (Part 2)

-- 1. Set canonical Day 10 default order status safely in Part 2
ALTER TABLE public.orders
  ALTER COLUMN status SET DEFAULT 'PENDING';

-- 2. Scoped Authenticated & Public RLS Policies (deny-by-default preserved)
DROP POLICY IF EXISTS order_item_addons_select_scoped ON public.order_item_addons;
CREATE POLICY order_item_addons_select_scoped
  ON public.order_item_addons
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'order.read')
    OR public.has_permission(restaurant_id, 'kitchen.read')
  );

DROP POLICY IF EXISTS service_requests_select_scoped ON public.service_requests;
CREATE POLICY service_requests_select_scoped
  ON public.service_requests
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'service_request.manage')
    OR public.has_permission(restaurant_id, 'order.read')
    OR public.has_permission(restaurant_id, 'table.read')
  );

DROP POLICY IF EXISTS order_events_select_scoped ON public.order_events;
CREATE POLICY order_events_select_scoped
  ON public.order_events
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'order.read')
    OR public.has_permission(restaurant_id, 'kitchen.read')
  );

-- Public tracking signal contains ONLY opaque 64-char channel_key + integer revision (zero tenant/order columns)
DROP POLICY IF EXISTS public_order_tracking_signals_select_public ON public.public_order_tracking_signals;
CREATE POLICY public_order_tracking_signals_select_public
  ON public.public_order_tracking_signals
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- dining_session_credentials, order_counters, and order_rate_limits have ZERO client policies.

-- 3. Enable Supabase Realtime publications for live Command Center, Waiter, Notifications & Customer tracking
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.table_sessions;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.order_item_addons;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_history;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.service_requests;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.order_events;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.public_order_tracking_signals;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 4. Internal Helpers (SECURITY DEFINER, explicitly revoked from PUBLIC/anon/authenticated)

CREATE OR REPLACE FUNCTION public.day10_touch_tracking_channel(
  p_credential_id UUID DEFAULT NULL,
  p_session_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cred RECORD;
BEGIN
  IF p_credential_id IS NOT NULL THEN
    FOR v_cred IN
      SELECT tracking_channel_key FROM public.dining_session_credentials WHERE id = p_credential_id
    LOOP
      INSERT INTO public.public_order_tracking_signals (channel_key, tracking_revision)
      VALUES (v_cred.tracking_channel_key, 1)
      ON CONFLICT (channel_key) DO UPDATE
      SET
        tracking_revision = public.public_order_tracking_signals.tracking_revision + 1,
        updated_at = timezone('utc', now());
    END LOOP;
  ELSIF p_session_id IS NOT NULL THEN
    FOR v_cred IN
      SELECT tracking_channel_key FROM public.dining_session_credentials WHERE session_id = p_session_id
    LOOP
      INSERT INTO public.public_order_tracking_signals (channel_key, tracking_revision)
      VALUES (v_cred.tracking_channel_key, 1)
      ON CONFLICT (channel_key) DO UPDATE
      SET
        tracking_revision = public.public_order_tracking_signals.tracking_revision + 1,
        updated_at = timezone('utc', now());
    END LOOP;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.day10_touch_tracking_channel(UUID, UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.day10_notify_restaurant_roles(
  p_restaurant_id UUID,
  p_roles public.user_role[],
  p_title TEXT,
  p_body TEXT,
  p_pref_flag TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.restaurant_settings%ROWTYPE;
  v_enabled BOOLEAN := true;
BEGIN
  SELECT * INTO v_settings
  FROM public.restaurant_settings
  WHERE restaurant_id = p_restaurant_id;

  IF p_pref_flag = 'notify_new_order' THEN
    v_enabled := COALESCE(v_settings.notify_new_order, true);
  ELSIF p_pref_flag = 'notify_waiter_request' THEN
    v_enabled := COALESCE(v_settings.notify_waiter_request, true);
  ELSIF p_pref_flag = 'notify_food_ready' THEN
    v_enabled := COALESCE(v_settings.notify_food_ready, true);
  ELSIF p_pref_flag = 'notify_bill_request' THEN
    v_enabled := COALESCE(v_settings.notify_bill_request, true);
  END IF;

  IF NOT v_enabled THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (
    restaurant_id,
    recipient_user_id,
    channel,
    title,
    body
  )
  SELECT
    p_restaurant_id,
    rm.user_id,
    'IN_APP'::public.notification_channel,
    p_title,
    p_body
  FROM public.restaurant_members rm
  WHERE rm.restaurant_id = p_restaurant_id
    AND rm.is_active = true
    AND rm.role = ANY (p_roles);
END;
$$;

REVOKE ALL ON FUNCTION public.day10_notify_restaurant_roles(UUID, public.user_role[], TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- Exact PostgreSQL parity with @restropilot/utils isMenuScheduleActiveAt (0=Monday .. 6=Sunday, overnight supported)
CREATE OR REPLACE FUNCTION public.day10_is_schedule_active(
  p_timezone TEXT,
  p_days SMALLINT[],
  p_start TIME,
  p_end TIME,
  p_at TIMESTAMPTZ DEFAULT timezone('utc', now())
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_local_ts TIMESTAMP;
  v_dow SMALLINT;
  v_prev_dow SMALLINT;
  v_local_time TIME;
BEGIN
  IF p_days IS NULL OR cardinality(p_days) = 0 OR p_start = p_end THEN
    RETURN false;
  END IF;

  v_local_ts := timezone(COALESCE(NULLIF(trim(p_timezone), ''), 'Asia/Kolkata'), p_at);
  v_dow := (EXTRACT(ISODOW FROM v_local_ts)::integer - 1)::smallint;
  v_prev_dow := ((v_dow + 6) % 7)::smallint;
  v_local_time := v_local_ts::time;

  IF p_end > p_start THEN
    RETURN (v_dow = ANY (p_days)) AND v_local_time >= p_start AND v_local_time < p_end;
  END IF;

  -- Overnight window: [start, 24:00) on scheduled day, or [00:00, end) on the following day
  RETURN ((v_dow = ANY (p_days)) AND v_local_time >= p_start)
      OR ((v_prev_dow = ANY (p_days)) AND v_local_time < p_end);
END;
$$;

REVOKE ALL ON FUNCTION public.day10_is_schedule_active(TEXT, SMALLINT[], TIME, TIME, TIMESTAMPTZ) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.day10_consume_rate_limit(
  p_scope TEXT,
  p_identifier_hash TEXT,
  p_max_per_minute INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_window TIMESTAMPTZ := date_trunc('minute', timezone('utc', now()));
  v_count INTEGER := 0;
BEGIN
  IF p_identifier_hash IS NULL OR char_length(trim(p_identifier_hash)) < 8 THEN
    RETURN true;
  END IF;

  INSERT INTO public.order_rate_limits (scope, identifier_hash, window_start, request_count)
  VALUES (p_scope, left(trim(p_identifier_hash), 128), v_window, 1)
  ON CONFLICT (scope, identifier_hash, window_start)
  DO UPDATE SET request_count = public.order_rate_limits.request_count + 1
  RETURNING request_count INTO v_count;

  -- Opportunistic cleanup of old buckets
  DELETE FROM public.order_rate_limits
  WHERE window_start < timezone('utc', now()) - interval '15 minutes';

  RETURN v_count <= p_max_per_minute;
END;
$$;

REVOKE ALL ON FUNCTION public.day10_consume_rate_limit(TEXT, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;

-- 5. Ordering Policy Configuration RPC
CREATE OR REPLACE FUNCTION public.update_restaurant_ordering_policy(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_merged JSONB;
  v_qr_enabled BOOLEAN := COALESCE((p_payload->>'qrOrderingEnabled')::boolean, false);
  v_policy TEXT := upper(trim(COALESCE(p_payload->>'diningAuthPolicy', 'DISABLED')));
  v_require_waiter_approval BOOLEAN := COALESCE((p_payload->>'requireWaiterApproval')::boolean, true);
  v_allow_call_waiter BOOLEAN := COALESCE((p_payload->>'allowCallWaiter')::boolean, true);
  v_allow_bill_request BOOLEAN := COALESCE((p_payload->>'allowBillRequest')::boolean, true);
  v_allow_special_instructions BOOLEAN := COALESCE((p_payload->>'allowSpecialInstructions')::boolean, true);
  v_require_cancel_approval BOOLEAN := COALESCE((p_payload->>'requireCancelApproval')::boolean, true);
  v_default_prep INTEGER := LEAST(180, GREATEST(1, COALESCE((p_payload->>'defaultPrepMinutes')::integer, 15)));
  v_ttl_mins INTEGER := LEAST(480, GREATEST(15, COALESCE((p_payload->>'sessionCredentialTtlMinutes')::integer, 120)));
  v_cancel_mins INTEGER := LEAST(30, GREATEST(0, COALESCE((p_payload->>'customerCancelWindowMinutes')::integer, 5)));
  v_max_qty INTEGER := LEAST(50, GREATEST(1, COALESCE((p_payload->>'maxQuantityPerItem')::integer, 20)));
  v_max_items INTEGER := LEAST(100, GREATEST(1, COALESCE((p_payload->>'maxItemsPerOrder')::integer, 40)));
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update ordering policy settings' USING ERRCODE = '42501';
  END IF;

  IF v_policy NOT IN ('DISABLED', 'STAFF_ACTIVATED_SESSION', 'SHORT_LIVED_QR_TOKEN') THEN
    RAISE EXCEPTION 'Invalid diningAuthPolicy "%"', v_policy USING ERRCODE = '22023';
  END IF;

  IF v_qr_enabled AND v_policy = 'DISABLED' THEN
    RAISE EXCEPTION 'Select a valid dining authorization policy (Staff Activated Session or Short-Lived QR Token) before enabling QR ordering'
      USING ERRCODE = '22023';
  END IF;

  v_merged := jsonb_build_object(
    'qrOrderingEnabled', v_qr_enabled,
    'diningAuthPolicy', v_policy,
    'requireTablePinForSession', COALESCE((p_payload->>'requireTablePinForSession')::boolean, false),
    'sessionCredentialTtlMinutes', v_ttl_mins,
    'allowAdditionalOrders', COALESCE((p_payload->>'allowAdditionalOrders')::boolean, true),
    'customerCancelWindowMinutes', v_cancel_mins,
    'customerCanCancelAccepted', COALESCE((p_payload->>'customerCanCancelAccepted')::boolean, false),
    'maxQuantityPerItem', v_max_qty,
    'maxItemsPerOrder', v_max_items,
    'showPrepTimeEstimates', COALESCE((p_payload->>'showPrepTimeEstimates')::boolean, true),
    'soundAlertNewOrder', COALESCE((p_payload->>'soundAlertNewOrder')::boolean, true)
  );

  UPDATE public.restaurant_settings
  SET
    ordering_settings = v_merged,
    allow_customer_self_order = v_qr_enabled,
    require_waiter_approval = v_require_waiter_approval,
    allow_call_waiter = v_allow_call_waiter,
    allow_bill_request = v_allow_bill_request,
    allow_special_instructions = v_allow_special_instructions,
    require_cancel_approval = v_require_cancel_approval,
    default_prep_minutes = v_default_prep,
    dine_in_enabled = COALESCE((p_payload->>'dineInEnabled')::boolean, dine_in_enabled),
    takeaway_enabled = COALESCE((p_payload->>'takeawayEnabled')::boolean, takeaway_enabled),
    version = version + 1
  WHERE restaurant_id = p_restaurant_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Restaurant settings record not found' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'ORDERING_POLICY_UPDATED',
    'restaurant_settings',
    p_restaurant_id,
    NULL,
    jsonb_build_object('qrOrderingEnabled', v_qr_enabled, 'diningAuthPolicy', v_policy)
  );

  RETURN v_merged;
END;
$$;

REVOKE ALL ON FUNCTION public.update_restaurant_ordering_policy(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_restaurant_ordering_policy(UUID, JSONB) TO authenticated;

-- 6. Table Dining Session Management RPCs
CREATE OR REPLACE FUNCTION public.open_table_session(
  p_restaurant_id UUID,
  p_table_id UUID,
  p_guest_count INTEGER DEFAULT 2,
  p_assigned_staff_id UUID DEFAULT NULL,
  p_pin TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_rest public.restaurants%ROWTYPE;
  v_tbl public.restaurant_tables%ROWTYPE;
  v_existing public.table_sessions%ROWTYPE;
  v_session public.table_sessions%ROWTYPE;
  v_seq BIGINT;
  v_code TEXT;
  v_clean_pin TEXT := NULLIF(trim(COALESCE(p_pin, '')), '');
  v_pin_hash TEXT := NULL;
  v_staff_id UUID := COALESCE(p_assigned_staff_id, auth.uid());
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'table.status.update')
    OR public.has_permission(p_restaurant_id, 'table.manage')
    OR public.has_permission(p_restaurant_id, 'order.create')
    OR public.has_permission(p_restaurant_id, 'order.approve')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to manage table dining sessions' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_rest FROM public.restaurants WHERE id = p_restaurant_id;
  IF v_rest.id IS NULL OR v_rest.deleted_at IS NOT NULL OR v_rest.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Restaurant is inactive or unavailable' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_tbl
  FROM public.restaurant_tables t
  WHERE t.id = p_table_id
    AND t.restaurant_id = p_restaurant_id
    AND t.deleted_at IS NULL
    AND t.is_active = true
  FOR UPDATE;

  IF v_tbl.id IS NULL THEN
    RAISE EXCEPTION 'Active table not found for this restaurant' USING ERRCODE = 'P0002';
  END IF;

  IF v_tbl.status = 'OUT_OF_SERVICE' THEN
    RAISE EXCEPTION 'Table % is marked Out of Service', v_tbl.display_name USING ERRCODE = '22023';
  END IF;

  -- Check existing active session safely inside row lock
  SELECT * INTO v_existing
  FROM public.table_sessions s
  WHERE s.restaurant_id = p_restaurant_id
    AND s.table_id = p_table_id
    AND s.status IN ('ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING')
  FOR UPDATE;

  IF v_existing.id IS NOT NULL THEN
    IF v_existing.status <> 'ACTIVE' THEN
      RAISE EXCEPTION 'Table session % is in status % and cannot accept new orders', COALESCE(v_existing.session_code, v_existing.id::text), v_existing.status
        USING ERRCODE = '22023';
    END IF;
    RETURN jsonb_build_object('alreadyOpen', true, 'session', to_jsonb(v_existing) - 'pin_hash');
  END IF;

  IF p_guest_count IS NULL OR p_guest_count < 1 OR p_guest_count > 40 THEN
    RAISE EXCEPTION 'Guest count must be between 1 and 40' USING ERRCODE = '22023';
  END IF;

  IF v_clean_pin IS NOT NULL THEN
    IF v_clean_pin !~ '^\d{4,6}$' THEN
      RAISE EXCEPTION 'Table PIN must be 4 to 6 digits' USING ERRCODE = '22023';
    END IF;
    v_pin_hash := encode(digest(v_clean_pin || '::restropilot_pin_v1', 'sha256'), 'hex');
  END IF;

  IF p_assigned_staff_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.restaurant_members rm
    WHERE rm.restaurant_id = p_restaurant_id
      AND rm.user_id = p_assigned_staff_id
      AND rm.is_active = true
  ) THEN
    RAISE EXCEPTION 'Assigned staff member does not belong to this restaurant' USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.order_counters (restaurant_id, last_order_seq, last_session_seq)
  VALUES (p_restaurant_id, 0, 1)
  ON CONFLICT (restaurant_id)
  DO UPDATE SET last_session_seq = public.order_counters.last_session_seq + 1
  RETURNING last_session_seq INTO v_seq;

  v_code := 'SES-' || lpad(v_seq::text, 6, '0');

  INSERT INTO public.table_sessions (
    restaurant_id,
    table_id,
    opened_by,
    assigned_staff_id,
    session_code,
    guest_count,
    status,
    activation_policy,
    pin_hash,
    notes
  )
  VALUES (
    p_restaurant_id,
    p_table_id,
    auth.uid(),
    v_staff_id,
    v_code,
    p_guest_count,
    'ACTIVE',
    'STAFF_ACTIVATED_SESSION',
    v_pin_hash,
    NULLIF(trim(COALESCE(p_notes, '')), '')
  )
  RETURNING * INTO v_session;

  IF v_tbl.status IN ('AVAILABLE', 'RESERVED', 'CLEANING') THEN
    UPDATE public.restaurant_tables
    SET status = 'OCCUPIED'
    WHERE id = v_tbl.id;

    INSERT INTO public.table_status_history (
      restaurant_id,
      table_id,
      previous_status,
      new_status,
      changed_by,
      reason
    )
    VALUES (
      p_restaurant_id,
      v_tbl.id,
      v_tbl.status,
      'OCCUPIED',
      auth.uid(),
      'Dining session opened (' || v_code || ')'
    );
  END IF;

  INSERT INTO public.order_events (
    restaurant_id,
    session_id,
    table_id,
    event_type,
    actor_user_id,
    actor_type,
    payload
  )
  VALUES (
    p_restaurant_id,
    v_session.id,
    p_table_id,
    'SESSION_OPENED',
    auth.uid(),
    'STAFF',
    jsonb_build_object('sessionCode', v_code, 'guestCount', p_guest_count)
  );

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'TABLE_SESSION_OPENED',
    'table_session',
    v_session.id,
    NULL,
    jsonb_build_object('sessionCode', v_code, 'tableId', p_table_id, 'guestCount', p_guest_count)
  );

  RETURN jsonb_build_object('alreadyOpen', false, 'session', to_jsonb(v_session) - 'pin_hash');
END;
$$;

REVOKE ALL ON FUNCTION public.open_table_session(UUID, UUID, INTEGER, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.open_table_session(UUID, UUID, INTEGER, UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_table_session_pin(
  p_restaurant_id UUID,
  p_session_id UUID,
  p_pin TEXT DEFAULT NULL,
  p_assigned_staff_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_clean_pin TEXT := NULLIF(trim(COALESCE(p_pin, '')), '');
  v_pin_hash TEXT := NULL;
  v_session public.table_sessions%ROWTYPE;
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'table.status.update')
    OR public.has_permission(p_restaurant_id, 'table.manage')
    OR public.has_permission(p_restaurant_id, 'order.approve')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to update dining session settings' USING ERRCODE = '42501';
  END IF;

  IF v_clean_pin IS NOT NULL THEN
    IF v_clean_pin !~ '^\d{4,6}$' THEN
      RAISE EXCEPTION 'Table PIN must be 4 to 6 digits' USING ERRCODE = '22023';
    END IF;
    v_pin_hash := encode(digest(v_clean_pin || '::restropilot_pin_v1', 'sha256'), 'hex');
  END IF;

  UPDATE public.table_sessions
  SET
    pin_hash = CASE WHEN p_pin IS NULL THEN pin_hash ELSE v_pin_hash END,
    assigned_staff_id = COALESCE(p_assigned_staff_id, assigned_staff_id),
    version = version + 1
  WHERE id = p_session_id
    AND restaurant_id = p_restaurant_id
    AND status = 'ACTIVE'
  RETURNING * INTO v_session;

  IF v_session.id IS NULL THEN
    RAISE EXCEPTION 'Active session not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN to_jsonb(v_session) - 'pin_hash';
END;
$$;

REVOKE ALL ON FUNCTION public.update_table_session_pin(UUID, UUID, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_table_session_pin(UUID, UUID, TEXT, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.close_table_session(
  p_restaurant_id UUID,
  p_session_id UUID,
  p_release_table_status public.table_status DEFAULT 'CLEANING',
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session public.table_sessions%ROWTYPE;
  v_tbl public.restaurant_tables%ROWTYPE;
  v_open_orders INTEGER := 0;
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'table.status.update')
    OR public.has_permission(p_restaurant_id, 'table.manage')
    OR public.has_permission(p_restaurant_id, 'order.cancel')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to close dining session' USING ERRCODE = '42501';
  END IF;

  IF p_release_table_status NOT IN ('AVAILABLE', 'CLEANING') THEN
    RAISE EXCEPTION 'Closing a session may only release table to AVAILABLE or CLEANING' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_session
  FROM public.table_sessions s
  WHERE s.id = p_session_id
    AND s.restaurant_id = p_restaurant_id
    AND s.status IN ('ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING')
  FOR UPDATE;

  IF v_session.id IS NULL THEN
    RAISE EXCEPTION 'Open dining session not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*) INTO v_open_orders
  FROM public.orders o
  WHERE o.restaurant_id = p_restaurant_id
    AND o.session_id = p_session_id
    AND o.status IN ('NEW', 'PENDING', 'CONFIRMED', 'ACCEPTED', 'PREPARING', 'READY');

  IF v_open_orders > 0 THEN
    RAISE EXCEPTION 'Cannot close session with % active unserved order(s). Serve, reject, or cancel active orders first.', v_open_orders
      USING ERRCODE = '22023';
  END IF;

  -- Resolve pending/acknowledged service requests for this session
  UPDATE public.service_requests
  SET
    status = 'RESOLVED',
    resolved_by = auth.uid(),
    resolved_at = timezone('utc', now())
  WHERE restaurant_id = p_restaurant_id
    AND session_id = p_session_id
    AND status IN ('PENDING', 'ACKNOWLEDGED');

  UPDATE public.table_sessions
  SET
    status = 'CLOSED',
    closed_at = timezone('utc', now()),
    closed_by = auth.uid(),
    notes = COALESCE(NULLIF(trim(COALESCE(p_notes, '')), ''), notes),
    version = version + 1
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  UPDATE public.dining_session_credentials
  SET revoked_at = timezone('utc', now())
  WHERE session_id = p_session_id
    AND revoked_at IS NULL;

  PERFORM public.day10_touch_tracking_channel(NULL, p_session_id);

  SELECT * INTO v_tbl
  FROM public.restaurant_tables t
  WHERE t.id = v_session.table_id
    AND t.restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_tbl.id IS NOT NULL AND v_tbl.deleted_at IS NULL AND v_tbl.status <> p_release_table_status THEN
    UPDATE public.restaurant_tables
    SET status = p_release_table_status
    WHERE id = v_tbl.id;

    INSERT INTO public.table_status_history (
      restaurant_id,
      table_id,
      previous_status,
      new_status,
      changed_by,
      reason
    )
    VALUES (
      p_restaurant_id,
      v_tbl.id,
      v_tbl.status,
      p_release_table_status,
      auth.uid(),
      'Dining session closed (' || COALESCE(v_session.session_code, v_session.id::text) || ')'
    );
  END IF;

  INSERT INTO public.order_events (
    restaurant_id,
    session_id,
    table_id,
    event_type,
    actor_user_id,
    actor_type,
    payload
  )
  VALUES (
    p_restaurant_id,
    v_session.id,
    v_session.table_id,
    'SESSION_CLOSED',
    auth.uid(),
    'STAFF',
    jsonb_build_object('releaseStatus', p_release_table_status::text)
  );

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'TABLE_SESSION_CLOSED',
    'table_session',
    v_session.id,
    NULL,
    jsonb_build_object('tableId', v_session.table_id, 'releaseStatus', p_release_table_status::text)
  );

  RETURN to_jsonb(v_session) - 'pin_hash';
END;
$$;

REVOKE ALL ON FUNCTION public.close_table_session(UUID, UUID, public.table_status, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.close_table_session(UUID, UUID, public.table_status, TEXT) TO authenticated;

-- 7. Internal Single Source-of-Truth Atomic Order Creation Helper
-- Used identically by BOTH customer QR ordering and Waiter/Manager/Admin manual POS ordering.
CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_restaurant_id UUID,
  p_session_id UUID,
  p_source public.order_source,
  p_items JSONB,
  p_customer_instructions TEXT DEFAULT NULL,
  p_staff_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_placed_by UUID DEFAULT NULL,
  p_credential_id UUID DEFAULT NULL,
  p_accept_price_change BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_rest public.restaurants%ROWTYPE;
  v_settings public.restaurant_settings%ROWTYPE;
  v_order_cfg JSONB;
  v_session public.table_sessions%ROWTYPE;
  v_tbl public.restaurant_tables%ROWTYPE;
  v_clean_idem TEXT := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
  v_clean_cust_note TEXT := NULLIF(trim(COALESCE(p_customer_instructions, '')), '');
  v_clean_staff_note TEXT := NULLIF(trim(COALESCE(p_staff_notes, '')), '');
  v_payload_hash TEXT;
  v_existing public.orders%ROWTYPE;
  v_max_qty INTEGER;
  v_max_items INTEGER;
  v_allow_additional BOOLEAN;
  v_existing_order_count INTEGER := 0;
  v_item_count INTEGER := 0;
  v_req_item JSONB;
  v_menu_item public.menu_items%ROWTYPE;
  v_cat public.menu_categories%ROWTYPE;
  v_has_schedules BOOLEAN := false;
  v_schedule_open BOOLEAN := false;
  v_variant public.menu_item_variants%ROWTYPE;
  v_out_variant_id UUID;
  v_out_variant_name TEXT;
  v_has_variants BOOLEAN := false;
  v_variant_id UUID;
  v_qty INTEGER;
  v_unit_base_paise BIGINT;
  v_addons_unit_paise BIGINT;
  v_line_unit_total BIGINT;
  v_line_total BIGINT;
  v_client_est_paise BIGINT;
  v_unique_addons UUID[];
  v_addon_id UUID;
  v_addon_rec RECORD;
  v_grp RECORD;
  v_eff_min INTEGER;
  v_eff_max INTEGER;
  v_selected_in_group INTEGER;
  v_subtotal_paise BIGINT := 0;
  v_tax_paise BIGINT := 0;
  v_total_paise BIGINT := 0;
  v_item_tax_bps INTEGER;
  v_max_prep INTEGER;
  v_seq BIGINT;
  v_order_number TEXT;
  v_initial_status public.order_status;
  v_order public.orders%ROWTYPE;
  v_order_item_id UUID;
  v_prepared_addons JSONB;
  v_addon_entry JSONB;
  v_existing_items JSONB;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'Order items array is required' USING ERRCODE = '22023';
  END IF;

  v_item_count := jsonb_array_length(p_items);
  IF v_item_count < 1 THEN
    RAISE EXCEPTION 'At least one menu item is required to place an order' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_rest FROM public.restaurants WHERE id = p_restaurant_id;
  IF v_rest.id IS NULL OR v_rest.deleted_at IS NOT NULL OR NOT v_rest.is_active OR v_rest.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Restaurant is currently unavailable for ordering' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_settings FROM public.restaurant_settings WHERE restaurant_id = p_restaurant_id;
  v_order_cfg := COALESCE(v_settings.ordering_settings, '{}'::jsonb);

  IF NOT COALESCE(v_settings.dine_in_enabled, true) THEN
    RAISE EXCEPTION 'Dine-in ordering is currently disabled for this restaurant' USING ERRCODE = '22023';
  END IF;

  v_max_qty := LEAST(50, GREATEST(1, COALESCE((v_order_cfg->>'maxQuantityPerItem')::integer, 20)));
  v_max_items := LEAST(100, GREATEST(1, COALESCE((v_order_cfg->>'maxItemsPerOrder')::integer, 40)));
  v_allow_additional := COALESCE((v_order_cfg->>'allowAdditionalOrders')::boolean, true);

  IF v_item_count > v_max_items THEN
    RAISE EXCEPTION 'Order cannot contain more than % distinct item lines', v_max_items USING ERRCODE = '22023';
  END IF;

  IF NOT COALESCE(v_settings.allow_special_instructions, true) AND v_clean_cust_note IS NOT NULL THEN
    v_clean_cust_note := NULL;
  END IF;

  SELECT * INTO v_session
  FROM public.table_sessions s
  WHERE s.id = p_session_id
    AND s.restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_session.id IS NULL THEN
    RAISE EXCEPTION 'Dining session not found for this restaurant' USING ERRCODE = 'P0002';
  END IF;

  IF v_session.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Dining session % is % and cannot receive new orders', COALESCE(v_session.session_code, v_session.id::text), v_session.status
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_tbl
  FROM public.restaurant_tables t
  WHERE t.id = v_session.table_id
    AND t.restaurant_id = p_restaurant_id
    AND t.deleted_at IS NULL
    AND t.is_active = true
  FOR UPDATE;

  IF v_tbl.id IS NULL OR v_tbl.status = 'OUT_OF_SERVICE' THEN
    RAISE EXCEPTION 'Table is unavailable or out of service' USING ERRCODE = '22023';
  END IF;

  -- Canonical hash for idempotency conflict verification
  v_payload_hash := encode(
    digest(
      p_session_id::text || '::' || p_items::text || '::' || COALESCE(v_clean_cust_note, ''),
      'sha256'
    ),
    'hex'
  );

  -- Scoped idempotency replay / conflict detection
  IF v_clean_idem IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.orders o
    WHERE o.restaurant_id = p_restaurant_id
      AND COALESCE(o.placed_credential_id, '00000000-0000-0000-0000-000000000000'::uuid) =
          COALESCE(p_credential_id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND o.idempotency_key = v_clean_idem
    LIMIT 1;

    IF v_existing.id IS NOT NULL THEN
      IF v_existing.payload_hash IS DISTINCT FROM v_payload_hash THEN
        RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT: Submission key was already used with different items'
          USING ERRCODE = '23505';
      END IF;

      SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
          'id', oi.id,
          'menuItemId', oi.menu_item_id,
          'variantId', oi.variant_id,
          'itemName', oi.item_name_snapshot,
          'variantName', oi.variant_name_snapshot,
          'unitPricePaise', oi.unit_price_paise,
          'quantity', oi.quantity,
          'lineTotalPaise', oi.line_total_paise,
          'specialInstructions', oi.special_instructions
        ) ORDER BY oi.created_at ASC
      ), '[]'::jsonb)
      INTO v_existing_items
      FROM public.order_items oi
      WHERE oi.order_id = v_existing.id;

      RETURN jsonb_build_object(
        'idempotentReplay', true,
        'order', to_jsonb(v_existing) - 'payload_hash',
        'items', v_existing_items
      );
    END IF;
  END IF;

  IF p_source = 'CUSTOMER_QR' AND NOT v_allow_additional THEN
    SELECT count(*) INTO v_existing_order_count
    FROM public.orders o
    WHERE o.session_id = p_session_id
      AND o.status NOT IN ('REJECTED', 'CANCELLED');
    IF v_existing_order_count > 0 THEN
      RAISE EXCEPTION 'Additional self-orders are disabled for this dining session. Please contact staff.'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Determine initial order lifecycle state
  IF p_source = 'CUSTOMER_QR' THEN
    IF COALESCE(v_settings.require_waiter_approval, true) THEN
      v_initial_status := 'PENDING'::public.order_status;
    ELSE
      v_initial_status := 'ACCEPTED'::public.order_status;
    END IF;
  ELSE
    -- Staff-entered manual orders start as ACCEPTED immediately
    v_initial_status := 'ACCEPTED'::public.order_status;
  END IF;

  -- Generate concurrency-safe per-restaurant readable order number
  INSERT INTO public.order_counters (restaurant_id, last_order_seq, last_session_seq)
  VALUES (p_restaurant_id, 1, 0)
  ON CONFLICT (restaurant_id)
  DO UPDATE SET last_order_seq = public.order_counters.last_order_seq + 1
  RETURNING last_order_seq INTO v_seq;

  v_order_number := 'ORD-' || lpad(v_seq::text, 6, '0');

  -- Insert order header shell (totals finalized below before commit)
  INSERT INTO public.orders (
    restaurant_id,
    session_id,
    table_id,
    order_number,
    source,
    status,
    currency,
    customer_instructions,
    staff_notes,
    notes,
    idempotency_key,
    payload_hash,
    placed_by,
    placed_credential_id,
    accepted_by,
    accepted_at,
    tax_snapshot
  )
  VALUES (
    p_restaurant_id,
    p_session_id,
    v_session.table_id,
    v_order_number,
    p_source,
    v_initial_status,
    v_rest.currency,
    v_clean_cust_note,
    v_clean_staff_note,
    COALESCE(v_clean_cust_note, v_clean_staff_note),
    v_clean_idem,
    v_payload_hash,
    p_placed_by,
    p_credential_id,
    CASE WHEN v_initial_status = 'ACCEPTED' THEN p_placed_by ELSE NULL END,
    CASE WHEN v_initial_status = 'ACCEPTED' THEN timezone('utc', now()) ELSE NULL END,
    jsonb_build_object(
      'gstEnabled', COALESCE(v_settings.gst_enabled, false),
      'defaultTaxRateBps', COALESCE(v_settings.tax_rate_bps, 0),
      'taxInclusive', COALESCE(v_settings.tax_inclusive, false)
    )
  )
  RETURNING * INTO v_order;

  v_max_prep := NULL;

  -- Validate every line strictly on backend, verify schedules/variants/add-ons, and write immutable snapshots
  FOR v_req_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_req_item->>'quantity')::integer;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > v_max_qty THEN
      RAISE EXCEPTION 'Item quantity must be between 1 and %', v_max_qty USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_menu_item
    FROM public.menu_items mi
    WHERE mi.id = (v_req_item->>'menuItemId')::uuid
      AND mi.restaurant_id = p_restaurant_id
      AND mi.deleted_at IS NULL;

    IF v_menu_item.id IS NULL THEN
      RAISE EXCEPTION 'Menu item not found or archived' USING ERRCODE = '23503';
    END IF;

    SELECT * INTO v_cat
    FROM public.menu_categories c
    WHERE c.id = v_menu_item.category_id
      AND c.restaurant_id = p_restaurant_id
      AND c.deleted_at IS NULL
      AND c.is_active = true;

    IF v_cat.id IS NULL THEN
      RAISE EXCEPTION 'Category for "%" is inactive or archived', v_menu_item.name USING ERRCODE = '22023';
    END IF;

    IF v_menu_item.availability_status <> 'AVAILABLE' THEN
      RAISE EXCEPTION 'ITEM_UNAVAILABLE: "%" is currently %', v_menu_item.name, v_menu_item.availability_status USING ERRCODE = '22023';
    END IF;

    -- Menu Schedule check in restaurant timezone
    SELECT EXISTS (
      SELECT 1 FROM public.menu_item_schedules mis
      JOIN public.menu_schedules ms ON ms.id = mis.schedule_id AND ms.restaurant_id = mis.restaurant_id
      WHERE mis.restaurant_id = p_restaurant_id
        AND mis.menu_item_id = v_menu_item.id
        AND ms.deleted_at IS NULL
    ) INTO v_has_schedules;

    IF v_has_schedules THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.menu_item_schedules mis
        JOIN public.menu_schedules ms ON ms.id = mis.schedule_id AND ms.restaurant_id = mis.restaurant_id
        WHERE mis.restaurant_id = p_restaurant_id
          AND mis.menu_item_id = v_menu_item.id
          AND ms.deleted_at IS NULL
          AND ms.is_enabled = true
          AND public.day10_is_schedule_active(v_rest.timezone, ms.days_of_week, ms.start_time, ms.end_time)
      ) INTO v_schedule_open;

      IF NOT v_schedule_open THEN
        RAISE EXCEPTION 'ITEM_UNAVAILABLE: "%" is outside its scheduled serving hours', v_menu_item.name USING ERRCODE = '22023';
      END IF;
    END IF;

    -- Variant resolution (reset scalars cleanly every iteration)
    v_variant_id := NULLIF(v_req_item->>'variantId', '')::uuid;
    v_out_variant_id := NULL;
    v_out_variant_name := NULL;
    SELECT EXISTS (
      SELECT 1 FROM public.menu_item_variants mv
      WHERE mv.restaurant_id = p_restaurant_id AND mv.menu_item_id = v_menu_item.id AND mv.is_available = true
    ) INTO v_has_variants;

    IF v_variant_id IS NOT NULL THEN
      SELECT * INTO v_variant
      FROM public.menu_item_variants mv
      WHERE mv.id = v_variant_id
        AND mv.restaurant_id = p_restaurant_id
        AND mv.menu_item_id = v_menu_item.id;

      IF v_variant.id IS NULL OR NOT v_variant.is_available THEN
        RAISE EXCEPTION 'ITEM_UNAVAILABLE: Selected portion for "%" is no longer available', v_menu_item.name USING ERRCODE = '22023';
      END IF;
      v_out_variant_id := v_variant.id;
      v_out_variant_name := v_variant.name;
      v_unit_base_paise := v_variant.price_paise;
    ELSIF v_has_variants THEN
      RAISE EXCEPTION 'Please choose an available portion/variant for "%"', v_menu_item.name USING ERRCODE = '22023';
    ELSE
      v_unit_base_paise := COALESCE(v_menu_item.promo_price_paise, v_menu_item.base_price_paise);
    END IF;

    -- Add-ons deduplication & group validation
    SELECT COALESCE(array_agg(DISTINCT (x)::uuid), '{}'::uuid[]) INTO v_unique_addons
    FROM jsonb_array_elements_text(COALESCE(v_req_item->'addonIds', '[]'::jsonb)) AS x
    WHERE trim(x) <> '';

    v_addons_unit_paise := 0;
    v_prepared_addons := '[]'::jsonb;

    FOREACH v_addon_id IN ARRAY v_unique_addons
    LOOP
      SELECT a.*, g.id AS group_id, g.name AS group_name
      INTO v_addon_rec
      FROM public.menu_addons a
      JOIN public.menu_addon_groups g ON g.id = a.addon_group_id AND g.restaurant_id = a.restaurant_id
      JOIN public.menu_item_addon_groups link ON link.addon_group_id = g.id AND link.restaurant_id = g.restaurant_id
      WHERE a.id = v_addon_id
        AND a.restaurant_id = p_restaurant_id
        AND a.deleted_at IS NULL
        AND g.deleted_at IS NULL
        AND g.is_active = true
        AND link.menu_item_id = v_menu_item.id;

      IF v_addon_rec.id IS NULL OR NOT v_addon_rec.is_available THEN
        RAISE EXCEPTION 'ITEM_UNAVAILABLE: An add-on selected for "%" is unavailable', v_menu_item.name USING ERRCODE = '22023';
      END IF;

      v_addons_unit_paise := v_addons_unit_paise + v_addon_rec.price_paise;
      v_prepared_addons := v_prepared_addons || jsonb_build_object(
        'addonId', v_addon_rec.id,
        'groupId', v_addon_rec.group_id,
        'groupName', v_addon_rec.group_name,
        'name', v_addon_rec.name,
        'pricePaise', v_addon_rec.price_paise
      );
    END LOOP;

    FOR v_grp IN
      SELECT
        g.id,
        g.name,
        COALESCE(link.is_required_override, g.is_required) AS eff_required,
        COALESCE(link.min_selections_override, g.min_selections) AS eff_min,
        COALESCE(link.max_selections_override, g.max_selections) AS eff_max
      FROM public.menu_item_addon_groups link
      JOIN public.menu_addon_groups g ON g.id = link.addon_group_id AND g.restaurant_id = link.restaurant_id
      WHERE link.restaurant_id = p_restaurant_id
        AND link.menu_item_id = v_menu_item.id
        AND g.deleted_at IS NULL
        AND g.is_active = true
    LOOP
      v_eff_min := CASE WHEN v_grp.eff_required THEN GREATEST(1, v_grp.eff_min) ELSE v_grp.eff_min END;
      v_eff_max := GREATEST(v_eff_min, v_grp.eff_max);

      SELECT count(*) INTO v_selected_in_group
      FROM public.menu_addons a
      WHERE a.restaurant_id = p_restaurant_id
        AND a.addon_group_id = v_grp.id
        AND a.id = ANY (v_unique_addons);

      IF v_selected_in_group < v_eff_min THEN
        RAISE EXCEPTION 'Customization "%" for "%" requires at least % selection(s)', v_grp.name, v_menu_item.name, v_eff_min USING ERRCODE = '22023';
      END IF;
      IF v_selected_in_group > v_eff_max THEN
        RAISE EXCEPTION 'Customization "%" for "%" allows at most % selection(s)', v_grp.name, v_menu_item.name, v_eff_max USING ERRCODE = '22023';
      END IF;
    END LOOP;

    v_line_unit_total := v_unit_base_paise + v_addons_unit_paise;

    -- Client price tampering / stale price detection
    v_client_est_paise := NULLIF(v_req_item->>'clientEstimatedUnitPaise', '')::bigint;
    IF p_source = 'CUSTOMER_QR'
       AND v_client_est_paise IS NOT NULL
       AND v_client_est_paise <> v_line_unit_total
       AND NOT COALESCE(p_accept_price_change, false) THEN
      RAISE EXCEPTION 'PRICE_CHANGED: Price for "%" changed to % minor units. Please review cart and confirm updated price.',
        v_menu_item.name, v_line_unit_total USING ERRCODE = '22023';
    END IF;

    v_line_total := v_line_unit_total * v_qty;
    v_subtotal_paise := v_subtotal_paise + v_line_total;

    v_item_tax_bps := COALESCE(v_menu_item.tax_rate_bps_override, COALESCE(v_settings.tax_rate_bps, 0));
    IF COALESCE(v_settings.gst_enabled, false) AND v_item_tax_bps > 0 THEN
      IF COALESCE(v_settings.tax_inclusive, false) THEN
        v_tax_paise := v_tax_paise + round((v_line_total::numeric * v_item_tax_bps) / (10000 + v_item_tax_bps))::bigint;
      ELSE
        v_tax_paise := v_tax_paise + round((v_line_total::numeric * v_item_tax_bps) / 10000)::bigint;
      END IF;
    END IF;

    v_max_prep := GREATEST(COALESCE(v_max_prep, 0), COALESCE(v_menu_item.prep_time_minutes, v_settings.default_prep_minutes, 15));

    INSERT INTO public.order_items (
      restaurant_id,
      order_id,
      menu_item_id,
      variant_id,
      item_name_snapshot,
      variant_name_snapshot,
      unit_base_price_paise,
      addons_unit_total_paise,
      unit_price_paise,
      quantity,
      line_total_paise,
      special_instructions,
      tax_rate_bps_snapshot,
      category_name_snapshot,
      prep_time_minutes_snapshot
    )
    VALUES (
      p_restaurant_id,
      v_order.id,
      v_menu_item.id,
      v_out_variant_id,
      v_menu_item.name,
      v_out_variant_name,
      v_unit_base_paise,
      v_addons_unit_paise,
      v_line_unit_total,
      v_qty,
      v_line_total,
      CASE WHEN COALESCE(v_settings.allow_special_instructions, true) THEN NULLIF(trim(COALESCE(v_req_item->>'specialInstructions', '')), '') ELSE NULL END,
      CASE WHEN COALESCE(v_settings.gst_enabled, false) THEN v_item_tax_bps ELSE NULL END,
      v_cat.name,
      v_menu_item.prep_time_minutes
    )
    RETURNING id INTO v_order_item_id;

    FOR v_addon_entry IN SELECT value FROM jsonb_array_elements(v_prepared_addons)
    LOOP
      INSERT INTO public.order_item_addons (
        restaurant_id,
        order_id,
        order_item_id,
        addon_id,
        addon_group_id,
        addon_group_name_snapshot,
        addon_name_snapshot,
        price_paise_snapshot
      )
      VALUES (
        p_restaurant_id,
        v_order.id,
        v_order_item_id,
        (v_addon_entry->>'addonId')::uuid,
        NULLIF(v_addon_entry->>'groupId', '')::uuid,
        v_addon_entry->>'groupName',
        v_addon_entry->>'name',
        (v_addon_entry->>'pricePaise')::bigint
      );
    END LOOP;
  END LOOP;

  v_total_paise := CASE
    WHEN COALESCE(v_settings.gst_enabled, false) AND NOT COALESCE(v_settings.tax_inclusive, false)
      THEN v_subtotal_paise + v_tax_paise
    ELSE v_subtotal_paise
  END;

  UPDATE public.orders
  SET
    subtotal_paise = v_subtotal_paise,
    estimated_tax_paise = v_tax_paise,
    total_paise = v_total_paise,
    estimated_prep_minutes = CASE
      WHEN COALESCE((v_order_cfg->>'showPrepTimeEstimates')::boolean, true)
        THEN COALESCE(v_max_prep, v_settings.default_prep_minutes)
      ELSE NULL
    END
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  -- Record initial lifecycle history
  IF p_source = 'CUSTOMER_QR' AND v_initial_status = 'ACCEPTED' THEN
    INSERT INTO public.order_status_history (restaurant_id, order_id, from_status, to_status, changed_by, source, actor_type, reason)
    VALUES
      (p_restaurant_id, v_order.id, NULL, 'PENDING', NULL, p_source, 'CUSTOMER', 'Customer QR order placed'),
      (p_restaurant_id, v_order.id, 'PENDING', 'ACCEPTED', NULL, p_source, 'SYSTEM', 'Auto-accepted per restaurant policy');
  ELSE
    INSERT INTO public.order_status_history (restaurant_id, order_id, from_status, to_status, changed_by, source, actor_type, reason)
    VALUES (
      p_restaurant_id,
      v_order.id,
      NULL,
      v_initial_status,
      p_placed_by,
      p_source,
      CASE WHEN p_source = 'CUSTOMER_QR' THEN 'CUSTOMER' ELSE 'STAFF' END,
      CASE WHEN p_source = 'CUSTOMER_QR' THEN 'Customer QR order placed' ELSE 'Manual order placed by staff' END
    );
  END IF;

  -- Keep session activity alive & ensure table shows OCCUPIED cleanly
  UPDATE public.table_sessions
  SET last_activity_at = timezone('utc', now()), version = version + 1
  WHERE id = v_session.id;

  IF v_tbl.status IN ('AVAILABLE', 'RESERVED', 'CLEANING') THEN
    UPDATE public.restaurant_tables SET status = 'OCCUPIED' WHERE id = v_tbl.id;
    INSERT INTO public.table_status_history (restaurant_id, table_id, previous_status, new_status, changed_by, reason)
    VALUES (p_restaurant_id, v_tbl.id, v_tbl.status, 'OCCUPIED', p_placed_by, 'Order ' || v_order.order_number || ' placed');
  END IF;

  INSERT INTO public.order_events (
    restaurant_id, order_id, session_id, table_id, event_type, actor_user_id, actor_type, payload
  )
  VALUES (
    p_restaurant_id,
    v_order.id,
    v_session.id,
    v_session.table_id,
    'ORDER_CREATED',
    p_placed_by,
    CASE WHEN p_source = 'CUSTOMER_QR' THEN 'CUSTOMER' ELSE 'STAFF' END,
    jsonb_build_object(
      'orderNumber', v_order.order_number,
      'status', v_order.status::text,
      'source', p_source::text,
      'totalPaise', v_order.total_paise
    )
  );

  PERFORM public.day10_notify_restaurant_roles(
    p_restaurant_id,
    CASE WHEN v_initial_status = 'ACCEPTED'
      THEN ARRAY['RESTAURANT_ADMIN', 'MANAGER', 'WAITER', 'KITCHEN_STAFF']::public.user_role[]
      ELSE ARRAY['RESTAURANT_ADMIN', 'MANAGER', 'WAITER']::public.user_role[]
    END,
    CASE WHEN p_source = 'CUSTOMER_QR'
      THEN 'New QR Order ' || v_order.order_number
      ELSE 'New Order ' || v_order.order_number
    END,
    v_tbl.display_name || ' · ' || v_item_count || ' item(s)',
    'notify_new_order'
  );

  IF p_credential_id IS NOT NULL THEN
    PERFORM public.day10_touch_tracking_channel(p_credential_id, NULL);
  END IF;

  RETURN jsonb_build_object(
    'idempotentReplay', false,
    'order', to_jsonb(v_order) - 'payload_hash'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_atomic(UUID, UUID, public.order_source, JSONB, TEXT, TEXT, TEXT, UUID, UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;

-- 8. Staff Manual Order Creation RPC (Waiter / Manager / Admin POS Studio)
CREATE OR REPLACE FUNCTION public.submit_manual_order(
  p_restaurant_id UUID,
  p_table_id UUID,
  p_session_id UUID DEFAULT NULL,
  p_guest_count INTEGER DEFAULT 2,
  p_items JSONB DEFAULT '[]'::jsonb,
  p_customer_instructions TEXT DEFAULT NULL,
  p_staff_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role public.user_role;
  v_source public.order_source;
  v_target_session_id UUID := p_session_id;
  v_session_res JSONB;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'order.create') THEN
    RAISE EXCEPTION 'Unauthorized to create manual restaurant orders' USING ERRCODE = '42501';
  END IF;

  SELECT rm.role INTO v_role
  FROM public.restaurant_members rm
  WHERE rm.restaurant_id = p_restaurant_id
    AND rm.user_id = auth.uid()
    AND rm.is_active = true
  LIMIT 1;

  v_source := CASE v_role
    WHEN 'RESTAURANT_ADMIN' THEN 'ADMIN'::public.order_source
    WHEN 'MANAGER' THEN 'MANAGER'::public.order_source
    ELSE 'WAITER'::public.order_source
  END;

  IF v_target_session_id IS NULL THEN
    v_session_res := public.open_table_session(
      p_restaurant_id,
      p_table_id,
      COALESCE(p_guest_count, 2),
      auth.uid(),
      NULL,
      NULL
    );
    v_target_session_id := (v_session_res->'session'->>'id')::uuid;
  END IF;

  RETURN public.create_order_atomic(
    p_restaurant_id,
    v_target_session_id,
    v_source,
    p_items,
    p_customer_instructions,
    p_staff_notes,
    p_idempotency_key,
    auth.uid(),
    NULL,
    true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_manual_order(UUID, UUID, UUID, INTEGER, JSONB, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_manual_order(UUID, UUID, UUID, INTEGER, JSONB, TEXT, TEXT, TEXT) TO authenticated;

-- 9. Optimistic-Concurrency Staff Order Lifecycle Transition RPC
CREATE OR REPLACE FUNCTION public.transition_order_status(
  p_restaurant_id UUID,
  p_order_id UUID,
  p_to_status public.order_status,
  p_expected_version INTEGER DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_from public.order_status;
  v_clean_reason TEXT := NULLIF(trim(COALESCE(p_reason, '')), '');
  v_tbl_name TEXT;
BEGIN
  SELECT * INTO v_order
  FROM public.orders o
  WHERE o.id = p_order_id
    AND o.restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Order not found for this restaurant' USING ERRCODE = 'P0002';
  END IF;

  IF p_expected_version IS NOT NULL AND v_order.version <> p_expected_version THEN
    RAISE EXCEPTION 'CONCURRENCY_CONFLICT: Order % was already updated by another staff member. Refreshing latest status.', v_order.order_number
      USING ERRCODE = '40001';
  END IF;

  v_from := v_order.status;

  -- Validate explicit transition graph and permission boundary
  IF p_to_status = 'ACCEPTED' THEN
    IF v_from NOT IN ('PENDING', 'NEW') THEN
      RAISE EXCEPTION 'Cannot accept order in status %', v_from USING ERRCODE = '22023';
    END IF;
    IF NOT public.has_permission(p_restaurant_id, 'order.approve') THEN
      RAISE EXCEPTION 'Unauthorized to accept orders' USING ERRCODE = '42501';
    END IF;
  ELSIF p_to_status = 'REJECTED' THEN
    IF v_from NOT IN ('PENDING', 'NEW') THEN
      RAISE EXCEPTION 'Only pending orders can be rejected' USING ERRCODE = '22023';
    END IF;
    IF NOT public.has_permission(p_restaurant_id, 'order.approve') THEN
      RAISE EXCEPTION 'Unauthorized to reject orders' USING ERRCODE = '42501';
    END IF;
    IF v_clean_reason IS NULL THEN
      RAISE EXCEPTION 'A rejection reason is required when rejecting an order' USING ERRCODE = '22023';
    END IF;
  ELSIF p_to_status = 'PREPARING' THEN
    IF v_from NOT IN ('ACCEPTED', 'CONFIRMED') THEN
      RAISE EXCEPTION 'Order must be Accepted before entering Preparing status' USING ERRCODE = '22023';
    END IF;
    IF NOT (
      public.has_permission(p_restaurant_id, 'order.status.update')
      OR public.has_permission(p_restaurant_id, 'order.approve')
      OR public.has_permission(p_restaurant_id, 'kitchen.update')
    ) THEN
      RAISE EXCEPTION 'Unauthorized to move order to Preparing' USING ERRCODE = '42501';
    END IF;
  ELSIF p_to_status = 'READY' THEN
    IF v_from NOT IN ('PREPARING', 'ACCEPTED', 'CONFIRMED') THEN
      RAISE EXCEPTION 'Order cannot move from % to Ready', v_from USING ERRCODE = '22023';
    END IF;
    IF NOT (
      public.has_permission(p_restaurant_id, 'order.status.update')
      OR public.has_permission(p_restaurant_id, 'order.approve')
      OR public.has_permission(p_restaurant_id, 'kitchen.update')
    ) THEN
      RAISE EXCEPTION 'Unauthorized to mark order Ready' USING ERRCODE = '42501';
    END IF;
  ELSIF p_to_status = 'SERVED' THEN
    IF v_from NOT IN ('READY', 'PREPARING', 'ACCEPTED', 'CONFIRMED') THEN
      RAISE EXCEPTION 'Order cannot move from % to Served', v_from USING ERRCODE = '22023';
    END IF;
    IF NOT (
      public.has_permission(p_restaurant_id, 'order.approve')
      OR public.has_permission(p_restaurant_id, 'order.status.update')
    ) THEN
      RAISE EXCEPTION 'Unauthorized to mark order Served' USING ERRCODE = '42501';
    END IF;
  ELSIF p_to_status = 'CANCELLED' THEN
    IF v_from IN ('SERVED', 'REJECTED', 'CANCELLED') THEN
      RAISE EXCEPTION 'Completed or cancelled orders cannot be cancelled' USING ERRCODE = '22023';
    END IF;
    IF v_from IN ('PENDING', 'NEW') THEN
      IF NOT (public.has_permission(p_restaurant_id, 'order.cancel') OR public.has_permission(p_restaurant_id, 'order.approve')) THEN
        RAISE EXCEPTION 'Unauthorized to cancel pending order' USING ERRCODE = '42501';
      END IF;
    ELSE
      IF NOT public.has_permission(p_restaurant_id, 'order.cancel') THEN
        RAISE EXCEPTION 'Manager/Admin order.cancel permission is required after acceptance' USING ERRCODE = '42501';
      END IF;
    END IF;
    IF v_clean_reason IS NULL THEN
      RAISE EXCEPTION 'Cancellation reason is required' USING ERRCODE = '22023';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unsupported target order status %', p_to_status USING ERRCODE = '22023';
  END IF;

  UPDATE public.orders
  SET
    status = p_to_status,
    accepted_by = CASE WHEN p_to_status = 'ACCEPTED' THEN auth.uid() ELSE accepted_by END,
    accepted_at = CASE WHEN p_to_status = 'ACCEPTED' THEN timezone('utc', now()) ELSE accepted_at END,
    rejected_by = CASE WHEN p_to_status = 'REJECTED' THEN auth.uid() ELSE rejected_by END,
    rejected_at = CASE WHEN p_to_status = 'REJECTED' THEN timezone('utc', now()) ELSE rejected_at END,
    rejection_reason = CASE WHEN p_to_status = 'REJECTED' THEN v_clean_reason ELSE rejection_reason END,
    cancelled_by = CASE WHEN p_to_status = 'CANCELLED' THEN auth.uid() ELSE cancelled_by END,
    cancelled_at = CASE WHEN p_to_status = 'CANCELLED' THEN timezone('utc', now()) ELSE cancelled_at END,
    cancellation_reason = CASE WHEN p_to_status = 'CANCELLED' THEN v_clean_reason ELSE cancellation_reason END,
    cancelled_by_actor = CASE WHEN p_to_status = 'CANCELLED' THEN 'STAFF' ELSE cancelled_by_actor END,
    version = version + 1
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  INSERT INTO public.order_status_history (
    restaurant_id, order_id, from_status, to_status, changed_by, source, actor_type, reason
  )
  VALUES (
    p_restaurant_id, v_order.id, v_from, p_to_status, auth.uid(), v_order.source, 'STAFF', v_clean_reason
  );

  SELECT display_name INTO v_tbl_name
  FROM public.restaurant_tables WHERE id = v_order.table_id;

  INSERT INTO public.order_events (
    restaurant_id, order_id, session_id, table_id, event_type, actor_user_id, actor_type, payload
  )
  VALUES (
    p_restaurant_id,
    v_order.id,
    v_order.session_id,
    v_order.table_id,
    CASE p_to_status
      WHEN 'ACCEPTED' THEN 'ORDER_ACCEPTED'
      WHEN 'REJECTED' THEN 'ORDER_REJECTED'
      WHEN 'CANCELLED' THEN 'ORDER_CANCELLED'
      ELSE 'ORDER_STATUS_CHANGED'
    END,
    auth.uid(),
    'STAFF',
    jsonb_build_object(
      'orderNumber', v_order.order_number,
      'fromStatus', v_from::text,
      'toStatus', p_to_status::text,
      'reason', v_clean_reason
    )
  );

  IF p_to_status = 'ACCEPTED' THEN
    PERFORM public.day10_notify_restaurant_roles(
      p_restaurant_id,
      ARRAY['KITCHEN_STAFF']::public.user_role[],
      'Order Accepted · ' || v_order.order_number,
      COALESCE(v_tbl_name, 'Table') || ' sent to kitchen',
      'notify_new_order'
    );
  ELSIF p_to_status = 'READY' THEN
    PERFORM public.day10_notify_restaurant_roles(
      p_restaurant_id,
      ARRAY['WAITER', 'MANAGER', 'RESTAURANT_ADMIN']::public.user_role[],
      'Food Ready · ' || v_order.order_number,
      COALESCE(v_tbl_name, 'Table') || ' is ready to serve',
      'notify_food_ready'
    );
  END IF;

  IF v_order.placed_credential_id IS NOT NULL THEN
    PERFORM public.day10_touch_tracking_channel(v_order.placed_credential_id, NULL);
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'ORDER_' || p_to_status::text,
    'order',
    v_order.id,
    NULL,
    jsonb_build_object('fromStatus', v_from::text, 'toStatus', p_to_status::text, 'reason', v_clean_reason)
  );

  RETURN to_jsonb(v_order) - 'payload_hash';
END;
$$;

REVOKE ALL ON FUNCTION public.transition_order_status(UUID, UUID, public.order_status, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transition_order_status(UUID, UUID, public.order_status, INTEGER, TEXT) TO authenticated;

-- 10. Staff Service Request Lifecycle & Notifications Read RPCs
CREATE OR REPLACE FUNCTION public.transition_service_request(
  p_restaurant_id UUID,
  p_request_id UUID,
  p_to_status TEXT,
  p_assigned_staff_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_req public.service_requests%ROWTYPE;
  v_clean_to TEXT := upper(trim(COALESCE(p_to_status, '')));
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'service_request.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage table service requests' USING ERRCODE = '42501';
  END IF;

  IF v_clean_to NOT IN ('ACKNOWLEDGED', 'RESOLVED', 'CANCELLED') THEN
    RAISE EXCEPTION 'Invalid target service request status %', v_clean_to USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_req
  FROM public.service_requests r
  WHERE r.id = p_request_id AND r.restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_req.id IS NULL THEN
    RAISE EXCEPTION 'Service request not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_req.status IN ('RESOLVED', 'CANCELLED') THEN
    RAISE EXCEPTION 'Service request is already %', v_req.status USING ERRCODE = '22023';
  END IF;

  UPDATE public.service_requests
  SET
    status = v_clean_to,
    assigned_staff_id = COALESCE(p_assigned_staff_id, assigned_staff_id, auth.uid()),
    acknowledged_by = CASE WHEN v_clean_to = 'ACKNOWLEDGED' THEN auth.uid() ELSE acknowledged_by END,
    acknowledged_at = CASE WHEN v_clean_to = 'ACKNOWLEDGED' THEN COALESCE(acknowledged_at, timezone('utc', now())) ELSE acknowledged_at END,
    resolved_by = CASE WHEN v_clean_to = 'RESOLVED' THEN auth.uid() ELSE resolved_by END,
    resolved_at = CASE WHEN v_clean_to = 'RESOLVED' THEN timezone('utc', now()) ELSE resolved_at END,
    cancelled_at = CASE WHEN v_clean_to = 'CANCELLED' THEN timezone('utc', now()) ELSE cancelled_at END
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  INSERT INTO public.order_events (
    restaurant_id, session_id, table_id, service_request_id, event_type, actor_user_id, actor_type, payload
  )
  VALUES (
    p_restaurant_id,
    v_req.session_id,
    v_req.table_id,
    v_req.id,
    CASE WHEN v_clean_to = 'RESOLVED' THEN 'SERVICE_REQUEST_RESOLVED' ELSE 'SERVICE_REQUEST_UPDATED' END,
    auth.uid(),
    'STAFF',
    jsonb_build_object('requestType', v_req.request_type, 'status', v_req.status)
  );

  IF v_req.credential_id IS NOT NULL THEN
    PERFORM public.day10_touch_tracking_channel(v_req.credential_id, NULL);
  END IF;

  RETURN to_jsonb(v_req);
END;
$$;

REVOKE ALL ON FUNCTION public.transition_service_request(UUID, UUID, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transition_service_request(UUID, UUID, TEXT, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_notifications_read(
  p_restaurant_id UUID,
  p_notification_ids UUID[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_updated INTEGER := 0;
BEGIN
  IF NOT public.is_restaurant_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'Unauthorized notification access' USING ERRCODE = '42501';
  END IF;

  UPDATE public.notifications
  SET is_read = true
  WHERE restaurant_id = p_restaurant_id
    AND recipient_user_id = auth.uid()
    AND is_read = false
    AND (p_notification_ids IS NULL OR id = ANY (p_notification_ids));
  GET DIAGNOSTICS v_updated = ROW_COUNT;

  RETURN jsonb_build_object('markedCount', v_updated);
END;
$$;

REVOKE ALL ON FUNCTION public.mark_notifications_read(UUID, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_notifications_read(UUID, UUID[]) TO authenticated;

-- 11. Public Customer Dining Session Authorization, Order Submission, Tracking, Cancel & Service Requests RPCs

CREATE OR REPLACE FUNCTION public.day10_serialize_ordering_policy(
  p_settings public.restaurant_settings
)
RETURNS JSONB
LANGUAGE sql
STABLE
AS $$
  SELECT jsonb_build_object(
    'dineInEnabled', COALESCE(p_settings.dine_in_enabled, true),
    'qrOrderingEnabled', COALESCE((p_settings.ordering_settings->>'qrOrderingEnabled')::boolean, false),
    'diningAuthPolicy', upper(trim(COALESCE(p_settings.ordering_settings->>'diningAuthPolicy', 'DISABLED'))),
    'requireWaiterApproval', COALESCE(p_settings.require_waiter_approval, true),
    'requireTablePinForSession', COALESCE((p_settings.ordering_settings->>'requireTablePinForSession')::boolean, false),
    'sessionCredentialTtlMinutes', LEAST(480, GREATEST(15, COALESCE((p_settings.ordering_settings->>'sessionCredentialTtlMinutes')::integer, 120))),
    'allowAdditionalOrders', COALESCE((p_settings.ordering_settings->>'allowAdditionalOrders')::boolean, true),
    'customerCancelWindowMinutes', LEAST(30, GREATEST(0, COALESCE((p_settings.ordering_settings->>'customerCancelWindowMinutes')::integer, 5))),
    'customerCanCancelAccepted', COALESCE((p_settings.ordering_settings->>'customerCanCancelAccepted')::boolean, false),
    'maxQuantityPerItem', LEAST(50, GREATEST(1, COALESCE((p_settings.ordering_settings->>'maxQuantityPerItem')::integer, 20))),
    'maxItemsPerOrder', LEAST(100, GREATEST(1, COALESCE((p_settings.ordering_settings->>'maxItemsPerOrder')::integer, 40))),
    'allowSpecialInstructions', COALESCE(p_settings.allow_special_instructions, true),
    'allowCallWaiter', COALESCE(p_settings.allow_call_waiter, true),
    'allowBillRequest', COALESCE(p_settings.allow_bill_request, true),
    'showPrepTimeEstimates', COALESCE((p_settings.ordering_settings->>'showPrepTimeEstimates')::boolean, true),
    'defaultPrepMinutes', COALESCE(p_settings.default_prep_minutes, 15)
  );
$$;

REVOKE ALL ON FUNCTION public.day10_serialize_ordering_policy(public.restaurant_settings) FROM PUBLIC;

-- Read-only state check on QR load (does not mint credentials; returns ordering policy + active session/orders when credential valid)
CREATE OR REPLACE FUNCTION public.get_public_ordering_state(
  p_qr_token TEXT,
  p_cred_token TEXT DEFAULT NULL,
  p_client_ip_hash TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_token TEXT := trim(COALESCE(p_qr_token, ''));
  v_clean_cred TEXT := NULLIF(trim(COALESCE(p_cred_token, '')), '');
  v_qr public.table_qr_codes%ROWTYPE;
  v_rest public.restaurants%ROWTYPE;
  v_tbl public.restaurant_tables%ROWTYPE;
  v_settings public.restaurant_settings%ROWTYPE;
  v_policy_json JSONB;
  v_policy TEXT;
  v_qr_enabled BOOLEAN;
  v_session public.table_sessions%ROWTYPE;
  v_cred public.dining_session_credentials%ROWTYPE;
  v_orders_bundle JSONB;
BEGIN
  IF NOT public.day10_consume_rate_limit('ip', left('state:' || COALESCE(p_client_ip_hash, 'anon'), 128), 120) THEN
    RETURN jsonb_build_object('status', 'RATE_LIMITED', 'message', 'Too many requests. Please wait a moment.');
  END IF;

  SELECT * INTO v_qr FROM public.table_qr_codes q WHERE q.token = v_token AND q.is_active = true LIMIT 1;
  IF v_qr.id IS NULL THEN
    RETURN jsonb_build_object('status', 'INVALID', 'message', 'Invalid or paused table QR code.');
  END IF;

  SELECT * INTO v_rest FROM public.restaurants r WHERE r.id = v_qr.restaurant_id;
  IF v_rest.id IS NULL OR v_rest.deleted_at IS NOT NULL OR NOT v_rest.is_active OR v_rest.status <> 'ACTIVE' THEN
    RETURN jsonb_build_object('status', 'INACTIVE_RESTAURANT', 'message', 'Restaurant is currently unavailable.');
  END IF;

  SELECT * INTO v_tbl FROM public.restaurant_tables t WHERE t.id = v_qr.table_id AND t.restaurant_id = v_rest.id;
  IF v_tbl.id IS NULL OR v_tbl.deleted_at IS NOT NULL OR NOT v_tbl.is_active OR v_tbl.status = 'OUT_OF_SERVICE' THEN
    RETURN jsonb_build_object('status', 'INACTIVE_TABLE', 'message', 'Table is currently unavailable.');
  END IF;

  SELECT * INTO v_settings FROM public.restaurant_settings rs WHERE rs.restaurant_id = v_rest.id;
  v_policy_json := public.day10_serialize_ordering_policy(v_settings);
  v_qr_enabled := (v_policy_json->>'qrOrderingEnabled')::boolean;
  v_policy := v_policy_json->>'diningAuthPolicy';

  IF NOT v_qr_enabled OR v_policy = 'DISABLED' OR NOT (v_policy_json->>'dineInEnabled')::boolean THEN
    RETURN jsonb_build_object(
      'status', 'ORDERING_DISABLED',
      'message', 'QR ordering requires restaurant authorization policy configuration.',
      'orderingPolicy', v_policy_json
    );
  END IF;

  SELECT * INTO v_session
  FROM public.table_sessions s
  WHERE s.restaurant_id = v_rest.id
    AND s.table_id = v_tbl.id
    AND s.status IN ('ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING')
  LIMIT 1;

  IF v_session.id IS NOT NULL AND v_session.status <> 'ACTIVE' THEN
    RETURN jsonb_build_object(
      'status', 'SESSION_LOCKED',
      'message', 'This table session is currently in billing.',
      'orderingPolicy', v_policy_json,
      'sessionCode', v_session.session_code,
      'sessionStatus', v_session.status::text
    );
  END IF;

  IF v_clean_cred IS NOT NULL AND v_session.id IS NOT NULL THEN
    SELECT * INTO v_cred
    FROM public.dining_session_credentials dsc
    WHERE dsc.token_hash = encode(digest(v_clean_cred, 'sha256'), 'hex')
      AND dsc.restaurant_id = v_rest.id
      AND dsc.table_id = v_tbl.id
      AND dsc.session_id = v_session.id
      AND dsc.revoked_at IS NULL
      AND dsc.expires_at > timezone('utc', now())
    LIMIT 1;

    IF v_cred.id IS NOT NULL THEN
      v_orders_bundle := public.get_customer_session_orders(v_token, v_clean_cred, p_client_ip_hash);
      RETURN jsonb_build_object(
        'status', 'AUTHORIZED',
        'message', 'Dining session active.',
        'orderingPolicy', v_policy_json,
        'sessionCode', v_session.session_code,
        'trackingChannelKey', v_cred.tracking_channel_key,
        'expiresAt', v_cred.expires_at,
        'sessionData', v_orders_bundle
      );
    END IF;
  END IF;

  IF v_session.id IS NULL AND v_policy = 'STAFF_ACTIVATED_SESSION' THEN
    RETURN jsonb_build_object(
      'status', 'SESSION_REQUIRED',
      'message', 'Ask your waiter or host to open your dining session before placing an order.',
      'orderingPolicy', v_policy_json
    );
  END IF;

  IF v_session.id IS NOT NULL AND (v_session.pin_hash IS NOT NULL OR (v_policy_json->>'requireTablePinForSession')::boolean) THEN
    RETURN jsonb_build_object(
      'status', 'PIN_REQUIRED',
      'message', 'Enter your table PIN to begin ordering.',
      'orderingPolicy', v_policy_json,
      'sessionCode', v_session.session_code
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'READY_TO_ACTIVATE',
    'message', 'Start your table dining session to place orders.',
    'orderingPolicy', v_policy_json,
    'sessionCode', v_session.session_code
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_ordering_state(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_ordering_state(TEXT, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.establish_customer_dining_session(
  p_qr_token TEXT,
  p_pin TEXT DEFAULT NULL,
  p_existing_cred_token TEXT DEFAULT NULL,
  p_device_label TEXT DEFAULT NULL,
  p_client_ip_hash TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_token TEXT := trim(COALESCE(p_qr_token, ''));
  v_existing_cred TEXT := NULLIF(trim(COALESCE(p_existing_cred_token, '')), '');
  v_clean_pin TEXT := NULLIF(trim(COALESCE(p_pin, '')), '');
  v_qr public.table_qr_codes%ROWTYPE;
  v_rest public.restaurants%ROWTYPE;
  v_tbl public.restaurant_tables%ROWTYPE;
  v_settings public.restaurant_settings%ROWTYPE;
  v_order_cfg JSONB;
  v_policy TEXT;
  v_qr_enabled BOOLEAN;
  v_require_pin BOOLEAN;
  v_ttl_minutes INTEGER;
  v_session public.table_sessions%ROWTYPE;
  v_cred public.dining_session_credentials%ROWTYPE;
  v_seq BIGINT;
  v_session_code TEXT;
  v_raw_cred TEXT;
  v_cred_hash TEXT;
  v_channel_key TEXT;
BEGIN
  IF NOT public.day10_consume_rate_limit('ip', left('sess:' || COALESCE(p_client_ip_hash, 'anon'), 128), 60) THEN
    RETURN jsonb_build_object('status', 'RATE_LIMITED', 'message', 'Too many dining session attempts. Please wait a moment.');
  END IF;

  SELECT * INTO v_qr FROM public.table_qr_codes q WHERE q.token = v_token AND q.is_active = true LIMIT 1;
  IF v_qr.id IS NULL THEN
    RETURN jsonb_build_object('status', 'INVALID', 'message', 'Invalid or paused table QR code.');
  END IF;

  SELECT * INTO v_rest FROM public.restaurants r WHERE r.id = v_qr.restaurant_id;
  IF v_rest.id IS NULL OR v_rest.deleted_at IS NOT NULL OR NOT v_rest.is_active OR v_rest.status <> 'ACTIVE' THEN
    RETURN jsonb_build_object('status', 'INACTIVE_RESTAURANT', 'message', 'Restaurant ordering is currently unavailable.');
  END IF;

  SELECT * INTO v_tbl FROM public.restaurant_tables t WHERE t.id = v_qr.table_id AND t.restaurant_id = v_rest.id;
  IF v_tbl.id IS NULL OR v_tbl.deleted_at IS NOT NULL OR NOT v_tbl.is_active OR v_tbl.status = 'OUT_OF_SERVICE' THEN
    RETURN jsonb_build_object('status', 'INACTIVE_TABLE', 'message', 'This table is unavailable for ordering.');
  END IF;

  SELECT * INTO v_settings FROM public.restaurant_settings rs WHERE rs.restaurant_id = v_rest.id;
  v_order_cfg := COALESCE(v_settings.ordering_settings, '{}'::jsonb);
  v_qr_enabled := COALESCE((v_order_cfg->>'qrOrderingEnabled')::boolean, false);
  v_policy := upper(trim(COALESCE(v_order_cfg->>'diningAuthPolicy', 'DISABLED')));
  v_require_pin := COALESCE((v_order_cfg->>'requireTablePinForSession')::boolean, false);
  v_ttl_minutes := LEAST(480, GREATEST(15, COALESCE((v_order_cfg->>'sessionCredentialTtlMinutes')::integer, 120)));

  IF NOT v_qr_enabled OR v_policy = 'DISABLED' OR NOT COALESCE(v_settings.dine_in_enabled, true) THEN
    RETURN jsonb_build_object(
      'status', 'ORDERING_DISABLED',
      'message', 'QR ordering requires restaurant configuration or staff activation.'
    );
  END IF;

  -- Reuse existing active session if present
  SELECT * INTO v_session
  FROM public.table_sessions s
  WHERE s.restaurant_id = v_rest.id
    AND s.table_id = v_tbl.id
    AND s.status IN ('ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING')
  FOR UPDATE;

  IF v_session.id IS NOT NULL AND v_session.status <> 'ACTIVE' THEN
    RETURN jsonb_build_object(
      'status', 'SESSION_LOCKED',
      'message', 'This table is currently in billing and cannot accept new orders.'
    );
  END IF;

  -- Validate existing credential safely if supplied
  IF v_existing_cred IS NOT NULL AND v_session.id IS NOT NULL THEN
    SELECT * INTO v_cred
    FROM public.dining_session_credentials dsc
    WHERE dsc.token_hash = encode(digest(v_existing_cred, 'sha256'), 'hex')
      AND dsc.restaurant_id = v_rest.id
      AND dsc.table_id = v_tbl.id
      AND dsc.session_id = v_session.id
      AND dsc.revoked_at IS NULL
      AND dsc.expires_at > timezone('utc', now())
    LIMIT 1;

    IF v_cred.id IS NOT NULL THEN
      UPDATE public.dining_session_credentials
      SET last_used_at = timezone('utc', now())
      WHERE id = v_cred.id;

      RETURN jsonb_build_object(
        'status', 'AUTHORIZED',
        'message', 'Dining session active.',
        'sessionCode', v_session.session_code,
        'trackingChannelKey', v_cred.tracking_channel_key,
        'expiresAt', v_cred.expires_at,
        'reusedCredential', true,
        'orderingPolicy', public.day10_serialize_ordering_policy(v_settings)
      );
    END IF;
  END IF;

  -- Policy check before issuing fresh credential
  IF v_session.id IS NULL THEN
    IF v_policy = 'STAFF_ACTIVATED_SESSION' THEN
      RETURN jsonb_build_object(
        'status', 'SESSION_REQUIRED',
        'message', 'Ask your waiter or host to open your dining table session before placing a QR order.',
        'orderingPolicy', public.day10_serialize_ordering_policy(v_settings)
      );
    END IF;

    -- SHORT_LIVED_QR_TOKEN creates a controlled active session if table has none
    INSERT INTO public.order_counters (restaurant_id, last_order_seq, last_session_seq)
    VALUES (v_rest.id, 0, 1)
    ON CONFLICT (restaurant_id)
    DO UPDATE SET last_session_seq = public.order_counters.last_session_seq + 1
    RETURNING last_session_seq INTO v_seq;

    v_session_code := 'SES-' || lpad(v_seq::text, 6, '0');

    INSERT INTO public.table_sessions (
      restaurant_id, table_id, session_code, guest_count, status, activation_policy
    )
    VALUES (
      v_rest.id, v_tbl.id, v_session_code, GREATEST(1, LEAST(v_tbl.capacity, 2)), 'ACTIVE', 'SHORT_LIVED_QR_TOKEN'
    )
    RETURNING * INTO v_session;

    IF v_tbl.status IN ('AVAILABLE', 'RESERVED', 'CLEANING') THEN
      UPDATE public.restaurant_tables SET status = 'OCCUPIED' WHERE id = v_tbl.id;
      INSERT INTO public.table_status_history (restaurant_id, table_id, previous_status, new_status, reason)
      VALUES (v_rest.id, v_tbl.id, v_tbl.status, 'OCCUPIED', 'Customer QR dining session activated (' || v_session_code || ')');
    END IF;
  ELSE
    -- Existing active session: verify PIN if set on session or required by policy
    IF v_session.pin_hash IS NOT NULL OR v_require_pin THEN
      IF v_clean_pin IS NULL THEN
        RETURN jsonb_build_object(
          'status', 'PIN_REQUIRED',
          'message', 'Enter the table PIN provided by your waiter to start ordering.',
          'sessionCode', v_session.session_code,
          'orderingPolicy', public.day10_serialize_ordering_policy(v_settings)
        );
      END IF;
      IF v_session.pin_hash IS NULL OR encode(digest(v_clean_pin || '::restropilot_pin_v1', 'sha256'), 'hex') <> v_session.pin_hash THEN
        RETURN jsonb_build_object(
          'status', 'INVALID_PIN',
          'message', 'Incorrect table PIN. Please check with your waiter.',
          'orderingPolicy', public.day10_serialize_ordering_policy(v_settings)
        );
      END IF;
    END IF;
  END IF;

  -- Mint short-lived CSPRNG session credential & dedicated opaque tracking key
  v_raw_cred := translate(encode(gen_random_bytes(24), 'base64'), '+/=', '_-');
  v_cred_hash := encode(digest(v_raw_cred, 'sha256'), 'hex');
  v_channel_key := encode(digest(v_session.id::text || '::' || encode(gen_random_bytes(16), 'hex'), 'sha256'), 'hex');

  INSERT INTO public.dining_session_credentials (
    restaurant_id,
    session_id,
    table_id,
    qr_code_id,
    token_hash,
    tracking_channel_key,
    device_label,
    expires_at
  )
  VALUES (
    v_rest.id,
    v_session.id,
    v_tbl.id,
    v_qr.id,
    v_cred_hash,
    v_channel_key,
    left(NULLIF(trim(COALESCE(p_device_label, '')), ''), 64),
    timezone('utc', now()) + make_interval(mins => v_ttl_minutes)
  )
  RETURNING * INTO v_cred;

  INSERT INTO public.public_order_tracking_signals (channel_key, tracking_revision)
  VALUES (v_channel_key, 1)
  ON CONFLICT (channel_key) DO NOTHING;

  RETURN jsonb_build_object(
    'status', 'AUTHORIZED',
    'message', 'Dining session ready.',
    'sessionToken', v_raw_cred,
    'sessionCode', v_session.session_code,
    'trackingChannelKey', v_channel_key,
    'expiresAt', v_cred.expires_at,
    'reusedCredential', false,
    'orderingPolicy', public.day10_serialize_ordering_policy(v_settings)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.establish_customer_dining_session(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.establish_customer_dining_session(TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.day10_resolve_valid_customer_cred(
  p_qr_token TEXT,
  p_cred_token TEXT
)
RETURNS public.dining_session_credentials
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_qr public.table_qr_codes%ROWTYPE;
  v_cred public.dining_session_credentials%ROWTYPE;
BEGIN
  SELECT * INTO v_qr
  FROM public.table_qr_codes q
  WHERE q.token = trim(COALESCE(p_qr_token, ''))
    AND q.is_active = true
  LIMIT 1;

  IF v_qr.id IS NULL THEN
    RAISE EXCEPTION 'INVALID_QR: Table QR code is invalid or inactive' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_cred
  FROM public.dining_session_credentials dsc
  WHERE dsc.token_hash = encode(digest(trim(COALESCE(p_cred_token, '')), 'sha256'), 'hex')
    AND dsc.restaurant_id = v_qr.restaurant_id
    AND dsc.table_id = v_qr.table_id
  LIMIT 1;

  IF v_cred.id IS NULL THEN
    RAISE EXCEPTION 'SESSION_INVALID: Dining session authorization is missing or invalid' USING ERRCODE = '42501';
  END IF;

  IF v_cred.revoked_at IS NOT NULL OR v_cred.expires_at <= timezone('utc', now()) THEN
    RAISE EXCEPTION 'SESSION_EXPIRED: Dining session credential has expired. Please refresh your table session.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.dining_session_credentials
  SET last_used_at = timezone('utc', now())
  WHERE id = v_cred.id;

  RETURN v_cred;
END;
$$;

REVOKE ALL ON FUNCTION public.day10_resolve_valid_customer_cred(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_customer_qr_order(
  p_qr_token TEXT,
  p_cred_token TEXT,
  p_items JSONB,
  p_customer_instructions TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_accept_price_change BOOLEAN DEFAULT false,
  p_client_ip_hash TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_cred public.dining_session_credentials%ROWTYPE;
  v_settings public.restaurant_settings%ROWTYPE;
  v_order_cfg JSONB;
BEGIN
  IF NOT public.day10_consume_rate_limit('ip', left('ord:' || COALESCE(p_client_ip_hash, 'anon'), 128), 30) THEN
    RAISE EXCEPTION 'RATE_LIMITED: Too many order attempts. Please wait a moment.' USING ERRCODE = '42501';
  END IF;

  v_cred := public.day10_resolve_valid_customer_cred(p_qr_token, p_cred_token);

  IF NOT public.day10_consume_rate_limit('credential', encode(digest(v_cred.id::text, 'sha256'), 'hex'), 20) THEN
    RAISE EXCEPTION 'RATE_LIMITED: Order limit reached temporarily for this table session.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_settings FROM public.restaurant_settings WHERE restaurant_id = v_cred.restaurant_id;
  v_order_cfg := COALESCE(v_settings.ordering_settings, '{}'::jsonb);

  IF NOT COALESCE((v_order_cfg->>'qrOrderingEnabled')::boolean, false)
     OR upper(COALESCE(v_order_cfg->>'diningAuthPolicy', 'DISABLED')) = 'DISABLED' THEN
    RAISE EXCEPTION 'ORDERING_DISABLED: QR ordering is currently disabled by the restaurant' USING ERRCODE = '42501';
  END IF;

  RETURN public.create_order_atomic(
    v_cred.restaurant_id,
    v_cred.session_id,
    'CUSTOMER_QR'::public.order_source,
    p_items,
    p_customer_instructions,
    NULL,
    p_idempotency_key,
    NULL,
    v_cred.id,
    COALESCE(p_accept_price_change, false)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_customer_qr_order(TEXT, TEXT, JSONB, TEXT, TEXT, BOOLEAN, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_customer_qr_order(TEXT, TEXT, JSONB, TEXT, TEXT, BOOLEAN, TEXT) TO service_role;

-- Returns strictly orders and service requests created by THIS customer credential only
CREATE OR REPLACE FUNCTION public.get_customer_session_orders(
  p_qr_token TEXT,
  p_cred_token TEXT,
  p_client_ip_hash TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_cred public.dining_session_credentials%ROWTYPE;
  v_session public.table_sessions%ROWTYPE;
  v_settings public.restaurant_settings%ROWTYPE;
  v_order_cfg JSONB;
  v_orders JSONB;
  v_requests JSONB;
BEGIN
  IF NOT public.day10_consume_rate_limit('ip', left('trk:' || COALESCE(p_client_ip_hash, 'anon'), 128), 120) THEN
    RAISE EXCEPTION 'RATE_LIMITED: Too many tracking refreshes' USING ERRCODE = '42501';
  END IF;

  v_cred := public.day10_resolve_valid_customer_cred(p_qr_token, p_cred_token);

  SELECT * INTO v_session FROM public.table_sessions WHERE id = v_cred.session_id;
  SELECT * INTO v_settings FROM public.restaurant_settings WHERE restaurant_id = v_cred.restaurant_id;
  v_order_cfg := COALESCE(v_settings.ordering_settings, '{}'::jsonb);

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'orderNumber', o.order_number,
      'status', o.status::text,
      'source', o.source::text,
      'currency', o.currency,
      'subtotalPaise', o.subtotal_paise,
      'estimatedTaxPaise', o.estimated_tax_paise,
      'totalPaise', o.total_paise,
      'customerInstructions', o.customer_instructions,
      'rejectionReason', o.rejection_reason,
      'cancellationReason', o.cancellation_reason,
      'estimatedPrepMinutes', o.estimated_prep_minutes,
      'createdAt', o.created_at,
      'acceptedAt', o.accepted_at,
      'canCustomerCancel', (
        COALESCE((v_order_cfg->>'customerCancelWindowMinutes')::integer, 5) > 0
        AND timezone('utc', now()) <= o.created_at + make_interval(mins => LEAST(30, GREATEST(0, COALESCE((v_order_cfg->>'customerCancelWindowMinutes')::integer, 5))))
        AND (
          o.status IN ('PENDING', 'NEW')
          OR (COALESCE((v_order_cfg->>'customerCanCancelAccepted')::boolean, false) AND o.status = 'ACCEPTED')
        )
      ),
      'items', COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', oi.id,
            'menuItemId', oi.menu_item_id,
            'itemName', oi.item_name_snapshot,
            'variantName', oi.variant_name_snapshot,
            'unitBasePricePaise', oi.unit_base_price_paise,
            'addonsUnitTotalPaise', oi.addons_unit_total_paise,
            'unitPricePaise', oi.unit_price_paise,
            'quantity', oi.quantity,
            'lineTotalPaise', oi.line_total_paise,
            'specialInstructions', oi.special_instructions,
            'addons', COALESCE((
              SELECT jsonb_agg(jsonb_build_object(
                'addonName', oa.addon_name_snapshot,
                'groupName', oa.addon_group_name_snapshot,
                'pricePaise', oa.price_paise_snapshot
              ) ORDER BY oa.created_at ASC)
              FROM public.order_item_addons oa
              WHERE oa.order_item_id = oi.id
            ), '[]'::jsonb)
          ) ORDER BY oi.created_at ASC
        )
        FROM public.order_items oi
        WHERE oi.order_id = o.id
      ), '[]'::jsonb),
      'timeline', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'fromStatus', h.from_status::text,
          'toStatus', h.to_status::text,
          'reason', h.reason,
          'createdAt', h.created_at
        ) ORDER BY h.created_at ASC)
        FROM public.order_status_history h
        WHERE h.order_id = o.id
      ), '[]'::jsonb)
    ) ORDER BY o.created_at DESC
  ), '[]'::jsonb)
  INTO v_orders
  FROM public.orders o
  WHERE o.restaurant_id = v_cred.restaurant_id
    AND o.session_id = v_cred.session_id
    AND o.placed_credential_id = v_cred.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', sr.id,
    'requestType', sr.request_type,
    'status', sr.status,
    'notes', sr.notes,
    'createdAt', sr.created_at,
    'acknowledgedAt', sr.acknowledged_at,
    'resolvedAt', sr.resolved_at
  ) ORDER BY sr.created_at DESC), '[]'::jsonb)
  INTO v_requests
  FROM public.service_requests sr
  WHERE sr.restaurant_id = v_cred.restaurant_id
    AND sr.session_id = v_cred.session_id
    AND sr.credential_id = v_cred.id;

  RETURN jsonb_build_object(
    'sessionStatus', v_session.status::text,
    'sessionCode', v_session.session_code,
    'trackingChannelKey', v_cred.tracking_channel_key,
    'orders', v_orders,
    'serviceRequests', v_requests
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_customer_session_orders(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_customer_session_orders(TEXT, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.cancel_customer_qr_order(
  p_qr_token TEXT,
  p_cred_token TEXT,
  p_order_id UUID,
  p_reason TEXT DEFAULT NULL,
  p_client_ip_hash TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cred public.dining_session_credentials%ROWTYPE;
  v_settings public.restaurant_settings%ROWTYPE;
  v_order_cfg JSONB;
  v_order public.orders%ROWTYPE;
  v_from public.order_status;
  v_window_mins INTEGER;
  v_allow_accepted BOOLEAN;
  v_clean_reason TEXT := COALESCE(NULLIF(trim(COALESCE(p_reason, '')), ''), 'Cancelled by customer');
  v_tbl_name TEXT;
BEGIN
  IF NOT public.day10_consume_rate_limit('ip', left('can:' || COALESCE(p_client_ip_hash, 'anon'), 128), 30) THEN
    RAISE EXCEPTION 'RATE_LIMITED: Too many cancellation attempts' USING ERRCODE = '42501';
  END IF;

  v_cred := public.day10_resolve_valid_customer_cred(p_qr_token, p_cred_token);
  SELECT * INTO v_settings FROM public.restaurant_settings WHERE restaurant_id = v_cred.restaurant_id;
  v_order_cfg := COALESCE(v_settings.ordering_settings, '{}'::jsonb);

  v_window_mins := LEAST(30, GREATEST(0, COALESCE((v_order_cfg->>'customerCancelWindowMinutes')::integer, 5)));
  v_allow_accepted := COALESCE((v_order_cfg->>'customerCanCancelAccepted')::boolean, false);

  SELECT * INTO v_order
  FROM public.orders o
  WHERE o.id = p_order_id
    AND o.restaurant_id = v_cred.restaurant_id
    AND o.session_id = v_cred.session_id
    AND o.placed_credential_id = v_cred.id
  FOR UPDATE;

  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Order not found for your dining session' USING ERRCODE = '42501';
  END IF;

  v_from := v_order.status;
  IF v_from NOT IN ('PENDING', 'NEW') AND NOT (v_allow_accepted AND v_from = 'ACCEPTED') THEN
    RAISE EXCEPTION 'Order % cannot be cancelled by customer once %', v_order.order_number, v_from USING ERRCODE = '22023';
  END IF;

  IF v_window_mins = 0 OR timezone('utc', now()) > v_order.created_at + make_interval(mins => v_window_mins) THEN
    RAISE EXCEPTION 'Self-cancellation window has closed. Please ask your waiter to assist.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.orders
  SET
    status = 'CANCELLED',
    cancelled_at = timezone('utc', now()),
    cancellation_reason = v_clean_reason,
    cancelled_by_actor = 'CUSTOMER',
    version = version + 1
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  INSERT INTO public.order_status_history (
    restaurant_id, order_id, from_status, to_status, source, actor_type, reason
  )
  VALUES (
    v_cred.restaurant_id, v_order.id, v_from, 'CANCELLED', 'CUSTOMER_QR', 'CUSTOMER', v_clean_reason
  );

  INSERT INTO public.order_events (
    restaurant_id, order_id, session_id, table_id, event_type, actor_type, payload
  )
  VALUES (
    v_cred.restaurant_id,
    v_order.id,
    v_order.session_id,
    v_order.table_id,
    'ORDER_CANCELLED',
    'CUSTOMER',
    jsonb_build_object('orderNumber', v_order.order_number, 'fromStatus', v_from::text, 'reason', v_clean_reason)
  );

  SELECT display_name INTO v_tbl_name FROM public.restaurant_tables WHERE id = v_order.table_id;
  PERFORM public.day10_notify_restaurant_roles(
    v_cred.restaurant_id,
    ARRAY['RESTAURANT_ADMIN', 'MANAGER', 'WAITER']::public.user_role[],
    'Order Cancelled · ' || v_order.order_number,
    COALESCE(v_tbl_name, 'Table') || ': ' || v_clean_reason,
    'notify_new_order'
  );

  PERFORM public.day10_touch_tracking_channel(v_cred.id, NULL);

  RETURN jsonb_build_object('cancelled', true, 'orderId', v_order.id, 'orderNumber', v_order.order_number);
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_customer_qr_order(TEXT, TEXT, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_customer_qr_order(TEXT, TEXT, UUID, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.create_customer_service_request(
  p_qr_token TEXT,
  p_cred_token TEXT,
  p_request_type TEXT,
  p_notes TEXT DEFAULT NULL,
  p_client_ip_hash TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cred public.dining_session_credentials%ROWTYPE;
  v_settings public.restaurant_settings%ROWTYPE;
  v_menu_cfg JSONB;
  v_session public.table_sessions%ROWTYPE;
  v_req_type TEXT := upper(trim(COALESCE(p_request_type, '')));
  v_tbl_name TEXT;
  v_existing public.service_requests%ROWTYPE;
  v_created public.service_requests%ROWTYPE;
  v_label TEXT;
BEGIN
  IF NOT public.day10_consume_rate_limit('ip', left('sr:' || COALESCE(p_client_ip_hash, 'anon'), 128), 30) THEN
    RAISE EXCEPTION 'RATE_LIMITED: Please wait before sending another assistance request' USING ERRCODE = '42501';
  END IF;

  IF v_req_type NOT IN ('CALL_WAITER', 'REQUEST_WATER', 'REQUEST_ASSISTANCE', 'REQUEST_BILL') THEN
    RAISE EXCEPTION 'Invalid service request type %', v_req_type USING ERRCODE = '22023';
  END IF;

  v_cred := public.day10_resolve_valid_customer_cred(p_qr_token, p_cred_token);
  SELECT * INTO v_session FROM public.table_sessions WHERE id = v_cred.session_id;
  IF v_session.status <> 'ACTIVE' AND NOT (v_req_type = 'REQUEST_BILL' AND v_session.status = 'BILL_REQUESTED') THEN
    RAISE EXCEPTION 'Dining session is % and cannot receive service requests', v_session.status USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_settings FROM public.restaurant_settings WHERE restaurant_id = v_cred.restaurant_id;
  v_menu_cfg := COALESCE(v_settings.customer_menu_settings, '{}'::jsonb);

  IF v_req_type = 'CALL_WAITER' AND NOT COALESCE(v_settings.allow_call_waiter, true) THEN
    RAISE EXCEPTION 'Call waiter requests are disabled by this restaurant' USING ERRCODE = '22023';
  ELSIF v_req_type = 'REQUEST_WATER' AND NOT COALESCE((v_menu_cfg->>'allowRequestWater')::boolean, true) THEN
    RAISE EXCEPTION 'Water requests are disabled by this restaurant' USING ERRCODE = '22023';
  ELSIF v_req_type = 'REQUEST_ASSISTANCE' AND NOT COALESCE((v_menu_cfg->>'allowRequestAssistance')::boolean, true) THEN
    RAISE EXCEPTION 'General assistance requests are disabled by this restaurant' USING ERRCODE = '22023';
  ELSIF v_req_type = 'REQUEST_BILL' AND NOT COALESCE(v_settings.allow_bill_request, true) THEN
    RAISE EXCEPTION 'Bill requests are disabled by this restaurant' USING ERRCODE = '22023';
  END IF;

  -- Duplicate prevention: return existing open request of same type cleanly
  SELECT * INTO v_existing
  FROM public.service_requests sr
  WHERE sr.session_id = v_cred.session_id
    AND sr.request_type = v_req_type
    AND sr.status IN ('PENDING', 'ACKNOWLEDGED')
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'duplicate', true,
      'request', to_jsonb(v_existing)
    );
  END IF;

  INSERT INTO public.service_requests (
    restaurant_id,
    session_id,
    table_id,
    credential_id,
    request_type,
    status,
    notes
  )
  VALUES (
    v_cred.restaurant_id,
    v_cred.session_id,
    v_cred.table_id,
    v_cred.id,
    v_req_type,
    'PENDING',
    NULLIF(trim(COALESCE(p_notes, '')), '')
  )
  RETURNING * INTO v_created;

  SELECT display_name INTO v_tbl_name FROM public.restaurant_tables WHERE id = v_cred.table_id;
  v_label := CASE v_req_type
    WHEN 'CALL_WAITER' THEN 'Call Waiter'
    WHEN 'REQUEST_WATER' THEN 'Drinking Water Requested'
    WHEN 'REQUEST_BILL' THEN 'Bill Requested'
    ELSE 'Customer Assistance'
  END;

  INSERT INTO public.order_events (
    restaurant_id, session_id, table_id, service_request_id, event_type, actor_type, payload
  )
  VALUES (
    v_cred.restaurant_id,
    v_cred.session_id,
    v_cred.table_id,
    v_created.id,
    'SERVICE_REQUEST_CREATED',
    'CUSTOMER',
    jsonb_build_object('requestType', v_req_type, 'tableName', v_tbl_name)
  );

  PERFORM public.day10_notify_restaurant_roles(
    v_cred.restaurant_id,
    CASE WHEN v_req_type = 'REQUEST_BILL'
      THEN ARRAY['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER', 'WAITER']::public.user_role[]
      ELSE ARRAY['RESTAURANT_ADMIN', 'MANAGER', 'WAITER']::public.user_role[]
    END,
    v_label || ' · ' || COALESCE(v_tbl_name, 'Table'),
    COALESCE(v_created.notes, 'Customer table assistance requested'),
    CASE WHEN v_req_type = 'REQUEST_BILL' THEN 'notify_bill_request' ELSE 'notify_waiter_request' END
  );

  PERFORM public.day10_touch_tracking_channel(v_cred.id, NULL);

  RETURN jsonb_build_object(
    'duplicate', false,
    'request', to_jsonb(v_created)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_customer_service_request(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_customer_service_request(TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;
