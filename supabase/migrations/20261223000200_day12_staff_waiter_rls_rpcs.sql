-- Migration: Day 12 Staff & Waiter Management RLS, Realtime, Triggers & Transactional RPCs (Part 2)

-- 1. Granular RBAC Permissions for Day 12 & INVENTORY_MANAGER Role Matrix
INSERT INTO public.role_permissions (role, permission)
VALUES
  -- Admin permissions
  ('RESTAURANT_ADMIN', 'staff.invite'),
  ('RESTAURANT_ADMIN', 'staff.roles.manage'),
  ('RESTAURANT_ADMIN', 'staff.assign'),
  ('RESTAURANT_ADMIN', 'staff.shifts.manage'),
  ('RESTAURANT_ADMIN', 'staff.attendance.manage'),
  ('RESTAURANT_ADMIN', 'staff.settings.manage'),
  ('RESTAURANT_ADMIN', 'staff.activity.read'),
  ('RESTAURANT_ADMIN', 'staff.self.availability'),
  ('RESTAURANT_ADMIN', 'staff.self.attendance'),
  ('RESTAURANT_ADMIN', 'kitchen.delivery.confirm'),

  -- Manager permissions (operational control; cannot reassign roles to/from admin or change platform settings)
  ('MANAGER', 'staff.manage'),
  ('MANAGER', 'staff.assign'),
  ('MANAGER', 'staff.shifts.manage'),
  ('MANAGER', 'staff.attendance.manage'),
  ('MANAGER', 'staff.activity.read'),
  ('MANAGER', 'staff.self.availability'),
  ('MANAGER', 'staff.self.attendance'),
  ('MANAGER', 'kitchen.delivery.confirm'),

  -- Waiter permissions (strictly table/order/service/self operational scope; zero financial/private staff access)
  ('WAITER', 'staff.self.availability'),
  ('WAITER', 'staff.self.attendance'),
  ('WAITER', 'kitchen.delivery.confirm'),

  -- Chef / Kitchen Staff self duty & attendance
  ('KITCHEN_STAFF', 'staff.self.availability'),
  ('KITCHEN_STAFF', 'staff.self.attendance'),

  -- Cashier self duty & attendance
  ('CASHIER', 'staff.self.availability'),
  ('CASHIER', 'staff.self.attendance'),

  -- Inventory Manager role matrix prepared cleanly for Day 13 without fake inventory writes today
  ('INVENTORY_MANAGER', 'restaurant.read'),
  ('INVENTORY_MANAGER', 'menu.read'),
  ('INVENTORY_MANAGER', 'inventory.read'),
  ('INVENTORY_MANAGER', 'inventory.manage'),
  ('INVENTORY_MANAGER', 'expense.manage'),
  ('INVENTORY_MANAGER', 'report.read'),
  ('INVENTORY_MANAGER', 'staff.self.availability'),
  ('INVENTORY_MANAGER', 'staff.self.attendance')
ON CONFLICT (role, permission) DO NOTHING;

-- 2. Scoped Tenant RLS SELECT Policies (zero unrestricted public writes; mutations go via SECURITY DEFINER RPCs)
DROP POLICY IF EXISTS staff_profiles_select_scoped ON public.staff_profiles;
CREATE POLICY staff_profiles_select_scoped
  ON public.staff_profiles
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_permission(restaurant_id, 'staff.read')
  );

DROP POLICY IF EXISTS staff_shifts_select_member ON public.staff_shifts;
CREATE POLICY staff_shifts_select_member
  ON public.staff_shifts
  FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL AND public.is_restaurant_member(restaurant_id));

DROP POLICY IF EXISTS staff_shift_assignments_select_scoped ON public.staff_shift_assignments;
CREATE POLICY staff_shift_assignments_select_scoped
  ON public.staff_shift_assignments
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_permission(restaurant_id, 'staff.read')
  );

DROP POLICY IF EXISTS staff_attendance_select_scoped ON public.staff_attendance;
CREATE POLICY staff_attendance_select_scoped
  ON public.staff_attendance
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_permission(restaurant_id, 'staff.read')
  );

DROP POLICY IF EXISTS staff_table_assignments_select_scoped ON public.staff_table_assignments;
CREATE POLICY staff_table_assignments_select_scoped
  ON public.staff_table_assignments
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_permission(restaurant_id, 'table.read')
    OR public.has_permission(restaurant_id, 'staff.read')
  );

DROP POLICY IF EXISTS staff_section_assignments_select_scoped ON public.staff_section_assignments;
CREATE POLICY staff_section_assignments_select_scoped
  ON public.staff_section_assignments
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_permission(restaurant_id, 'table.read')
    OR public.has_permission(restaurant_id, 'staff.read')
  );

DROP POLICY IF EXISTS staff_activity_logs_select_scoped ON public.staff_activity_logs;
CREATE POLICY staff_activity_logs_select_scoped
  ON public.staff_activity_logs
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_permission(restaurant_id, 'staff.activity.read')
  );

DROP POLICY IF EXISTS staff_settings_select_member ON public.staff_settings;
CREATE POLICY staff_settings_select_member
  ON public.staff_settings
  FOR SELECT
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

-- 3. Attach Day 12 Tables to supabase_realtime Publication Cleanly
DO $$
DECLARE
  v_tbl TEXT;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'restaurant_members',
    'restaurant_invitations',
    'staff_profiles',
    'staff_shifts',
    'staff_shift_assignments',
    'staff_attendance',
    'staff_table_assignments',
    'staff_section_assignments',
    'staff_activity_logs',
    'staff_settings'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = v_tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_tbl);
    END IF;
  END LOOP;
END $$;

-- 4. Guard Helpers & Automations
CREATE OR REPLACE FUNCTION public.day12_log_staff_activity(
  p_restaurant_id UUID,
  p_user_id UUID,
  p_actor_user_id UUID,
  p_activity_type TEXT,
  p_entity_type TEXT,
  p_entity_id UUID,
  p_summary TEXT,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.staff_activity_logs (
    restaurant_id,
    user_id,
    actor_user_id,
    activity_type,
    entity_type,
    entity_id,
    summary,
    metadata
  )
  VALUES (
    p_restaurant_id,
    p_user_id,
    p_actor_user_id,
    upper(trim(p_activity_type)),
    trim(p_entity_type),
    p_entity_id,
    trim(p_summary),
    COALESCE(p_metadata, '{}'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.day12_log_staff_activity(UUID, UUID, UUID, TEXT, TEXT, UUID, TEXT, JSONB) FROM PUBLIC, anon, authenticated;

-- Prevent assigning INACTIVE / TERMINATED employees to tables, sections, or shifts
CREATE OR REPLACE FUNCTION public.day12_assert_active_employee(
  p_restaurant_id UUID,
  p_user_id UUID
)
RETURNS public.staff_profiles
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_mem public.restaurant_members%ROWTYPE;
  v_prof public.staff_profiles%ROWTYPE;
BEGIN
  SELECT * INTO v_mem
  FROM public.restaurant_members
  WHERE restaurant_id = p_restaurant_id
    AND user_id = p_user_id
    AND is_active = true;

  IF v_mem.id IS NULL THEN
    RAISE EXCEPTION 'Target employee does not have an active membership in this restaurant' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_prof
  FROM public.staff_profiles
  WHERE restaurant_id = p_restaurant_id
    AND user_id = p_user_id;

  IF v_prof.id IS NOT NULL AND v_prof.employment_status IN ('INACTIVE', 'TERMINATED') THEN
    RAISE EXCEPTION 'Cannot assign inactive or terminated employee' USING ERRCODE = '22023';
  END IF;

  RETURN v_prof;
END;
$$;

REVOKE ALL ON FUNCTION public.day12_assert_active_employee(UUID, UUID) FROM PUBLIC, anon, authenticated;

-- Automatically route customer service requests to the assigned primary waiter (or manager fallback)
CREATE OR REPLACE FUNCTION public.day12_route_service_request_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_waiter_id UUID;
  v_section_id UUID;
  v_tbl_name TEXT;
  v_settings public.staff_settings%ROWTYPE;
BEGIN
  SELECT * INTO v_settings
  FROM public.staff_settings
  WHERE restaurant_id = NEW.restaurant_id;

  IF NEW.assigned_staff_id IS NULL AND COALESCE(v_settings.auto_route_requests_to_assigned_waiter, true) THEN
    SELECT sta.user_id INTO v_waiter_id
    FROM public.staff_table_assignments sta
    JOIN public.restaurant_members rm
      ON rm.restaurant_id = sta.restaurant_id AND rm.user_id = sta.user_id AND rm.is_active = true
    LEFT JOIN public.staff_profiles sp
      ON sp.restaurant_id = sta.restaurant_id AND sp.user_id = sta.user_id
    WHERE sta.restaurant_id = NEW.restaurant_id
      AND sta.table_id = NEW.table_id
      AND sta.is_active = true
      AND sta.assignment_role = 'PRIMARY'
      AND (sp.id IS NULL OR sp.employment_status = 'ACTIVE')
    LIMIT 1;

    IF v_waiter_id IS NULL THEN
      SELECT section_id INTO v_section_id
      FROM public.restaurant_tables
      WHERE id = NEW.table_id AND restaurant_id = NEW.restaurant_id;

      IF v_section_id IS NOT NULL THEN
        SELECT ssa.user_id INTO v_waiter_id
        FROM public.staff_section_assignments ssa
        JOIN public.restaurant_members rm
          ON rm.restaurant_id = ssa.restaurant_id AND rm.user_id = ssa.user_id AND rm.is_active = true
        WHERE ssa.restaurant_id = NEW.restaurant_id
          AND ssa.section_id = v_section_id
          AND ssa.is_active = true
          AND ssa.assignment_role = 'PRIMARY'
        LIMIT 1;
      END IF;
    END IF;

    IF v_waiter_id IS NULL THEN
      SELECT assigned_staff_id INTO v_waiter_id
      FROM public.table_sessions
      WHERE id = NEW.session_id AND restaurant_id = NEW.restaurant_id;
    END IF;

    NEW.assigned_staff_id := v_waiter_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_service_requests_day12_auto_route ON public.service_requests;
CREATE TRIGGER trg_service_requests_day12_auto_route
  BEFORE INSERT ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.day12_route_service_request_on_insert();

CREATE OR REPLACE FUNCTION public.day12_notify_service_request_routed()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tbl_name TEXT;
  v_settings public.staff_settings%ROWTYPE;
BEGIN
  SELECT display_name INTO v_tbl_name
  FROM public.restaurant_tables WHERE id = NEW.table_id;

  SELECT * INTO v_settings
  FROM public.staff_settings WHERE restaurant_id = NEW.restaurant_id;

  IF NEW.assigned_staff_id IS NOT NULL THEN
    INSERT INTO public.notifications (
      restaurant_id, recipient_user_id, channel, notification_type, title, body, metadata
    )
    VALUES (
      NEW.restaurant_id,
      NEW.assigned_staff_id,
      'IN_APP'::public.notification_channel,
      'SERVICE_REQUEST',
      replace(NEW.request_type, '_', ' ') || ' · ' || COALESCE(v_tbl_name, 'Table'),
      COALESCE(NULLIF(trim(NEW.notes), ''), 'Assigned guest request requires attention.'),
      jsonb_build_object('serviceRequestId', NEW.id, 'tableId', NEW.table_id, 'requestType', NEW.request_type)
    );
  ELSIF COALESCE(v_settings.fallback_unassigned_to_managers, true) THEN
    PERFORM public.day10_notify_restaurant_roles(
      NEW.restaurant_id,
      ARRAY['MANAGER', 'RESTAURANT_ADMIN']::public.user_role[],
      'Unassigned Request · ' || COALESCE(v_tbl_name, 'Table'),
      replace(NEW.request_type, '_', ' ') || ' landed in manager fallback queue.',
      CASE WHEN NEW.request_type = 'REQUEST_BILL' THEN 'notify_bill_request' ELSE 'notify_waiter_request' END
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_service_requests_day12_notify ON public.service_requests;
CREATE TRIGGER trg_service_requests_day12_notify
  AFTER INSERT ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.day12_notify_service_request_routed();

-- Guard orders.status = 'SERVED' against unfinished active KOTs and sync served_quantity cleanly
CREATE OR REPLACE FUNCTION public.day12_guard_order_served_against_kots()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_unfinished INTEGER := 0;
BEGIN
  IF NEW.status = 'SERVED' AND OLD.status IS DISTINCT FROM 'SERVED' THEN
    SELECT count(*) INTO v_unfinished
    FROM public.kitchen_ticket_items kti
    JOIN public.kitchen_tickets kt ON kt.id = kti.ticket_id
    WHERE kti.restaurant_id = NEW.restaurant_id
      AND kti.order_id = NEW.id
      AND kt.status <> 'CANCELLED'
      AND kti.status <> 'CANCELLED'
      AND kti.ready_quantity < (kti.ordered_quantity - kti.cancelled_quantity);

    IF v_unfinished > 0 THEN
      RAISE EXCEPTION 'ORDER_NOT_READY_FOR_SERVING: % item(s) are not yet ready from the kitchen', v_unfinished USING ERRCODE = '22023';
    END IF;

    UPDATE public.kitchen_ticket_items
    SET
      served_quantity = ready_quantity,
      served_at = COALESCE(served_at, timezone('utc', now())),
      served_by = COALESCE(served_by, auth.uid())
    WHERE restaurant_id = NEW.restaurant_id
      AND order_id = NEW.id
      AND status <> 'CANCELLED'
      AND served_quantity < ready_quantity;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_day12_served_guard ON public.orders;
CREATE TRIGGER trg_orders_day12_served_guard
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.day12_guard_order_served_against_kots();

-- 5. Extend Day 5 accept_restaurant_invitation cleanly to create/activate staff_profiles atomically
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
  v_emp_code TEXT;
  v_dept public.staff_department;
BEGIN
  SELECT * INTO v_inv
  FROM public.restaurant_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF v_inv.id IS NULL THEN
    RAISE EXCEPTION 'Invitation not found' USING ERRCODE = 'P0002';
  END IF;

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

  v_dept := COALESCE(
    v_inv.department,
    CASE v_inv.intended_role::text
      WHEN 'RESTAURANT_ADMIN' THEN 'MANAGEMENT'::public.staff_department
      WHEN 'MANAGER' THEN 'MANAGEMENT'::public.staff_department
      WHEN 'KITCHEN_STAFF' THEN 'KITCHEN'::public.staff_department
      WHEN 'CASHIER' THEN 'CASHIER'::public.staff_department
      WHEN 'INVENTORY_MANAGER' THEN 'INVENTORY'::public.staff_department
      ELSE 'SERVICE'::public.staff_department
    END
  );

  v_emp_code := COALESCE(
    NULLIF(upper(trim(COALESCE(v_inv.employee_code_draft, ''))), ''),
    'EMP-' || upper(substr(replace(v_inv.id::text, '-', ''), 1, 6))
  );

  INSERT INTO public.staff_profiles (
    restaurant_id,
    user_id,
    employee_code,
    display_name,
    phone,
    department,
    job_title,
    joining_date,
    employment_status,
    availability_status
  )
  VALUES (
    v_inv.restaurant_id,
    p_accepting_user_id,
    v_emp_code,
    v_inv.recipient_name,
    NULLIF(trim(COALESCE(v_inv.phone, '')), ''),
    v_dept,
    NULLIF(trim(COALESCE(v_inv.job_title, '')), ''),
    (v_now AT TIME ZONE COALESCE(v_rest.timezone, 'Asia/Kolkata'))::date,
    'ACTIVE',
    'OFF_DUTY'
  )
  ON CONFLICT (restaurant_id, user_id) DO UPDATE
    SET
      display_name = EXCLUDED.display_name,
      phone = COALESCE(EXCLUDED.phone, public.staff_profiles.phone),
      department = EXCLUDED.department,
      job_title = COALESCE(EXCLUDED.job_title, public.staff_profiles.job_title),
      employment_status = 'ACTIVE',
      availability_status = CASE
        WHEN public.staff_profiles.availability_status = 'INACTIVE' THEN 'OFF_DUTY'::public.staff_availability_status
        ELSE public.staff_profiles.availability_status
      END;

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

  PERFORM public.day12_log_staff_activity(
    v_inv.restaurant_id,
    p_accepting_user_id,
    p_accepting_user_id,
    'STAFF_INVITED',
    'restaurant_invitation',
    v_inv.id,
    v_inv.recipient_name || ' accepted invitation as ' || v_inv.intended_role::text,
    jsonb_build_object('role', v_inv.intended_role)
  );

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

REVOKE ALL ON FUNCTION public.accept_restaurant_invitation(TEXT, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_restaurant_invitation(TEXT, UUID, TEXT, TEXT) TO service_role;

-- 6. Service-Role Invitation Creation & Revocation Helpers (for manage-staff-invitation Edge Function)
CREATE OR REPLACE FUNCTION public.create_staff_invitation_atomic(
  p_restaurant_id UUID,
  p_actor_user_id UUID,
  p_email TEXT,
  p_recipient_name TEXT,
  p_intended_role public.user_role,
  p_department public.staff_department,
  p_job_title TEXT,
  p_employee_code_draft TEXT,
  p_phone TEXT,
  p_token_hash TEXT,
  p_invitation_notes TEXT DEFAULT NULL,
  p_request_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_clean_email TEXT := lower(trim(COALESCE(p_email, '')));
  v_clean_name TEXT := trim(COALESCE(p_recipient_name, ''));
  v_sub RECORD;
  v_current_count INTEGER := 0;
  v_existing_member UUID;
  v_invitation_id UUID;
BEGIN
  IF p_intended_role IN ('SUPER_ADMIN', 'CUSTOMER') THEN
    RAISE EXCEPTION 'Restaurant administrators cannot assign % role', p_intended_role USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.restaurant_members rm
    JOIN public.role_permissions rp ON rp.role = rm.role
    WHERE rm.restaurant_id = p_restaurant_id
      AND rm.user_id = p_actor_user_id
      AND rm.is_active = true
      AND rp.permission = 'staff.invite'
  ) THEN
    RAISE EXCEPTION 'Caller does not have staff.invite permission for this restaurant' USING ERRCODE = '42501';
  END IF;

  SELECT max_staff_snapshot INTO v_sub
  FROM public.subscriptions
  WHERE restaurant_id = p_restaurant_id
    AND status IN ('ACTIVE', 'TRIAL', 'TRIALING', 'PAST_DUE')
  ORDER BY created_at DESC
  LIMIT 1;

  SELECT p.id INTO v_existing_member
  FROM public.profiles p
  JOIN public.restaurant_members rm ON rm.user_id = p.id
  WHERE rm.restaurant_id = p_restaurant_id
    AND rm.is_active = true
    AND lower(trim(COALESCE(p.email, ''))) = v_clean_email
  LIMIT 1;

  IF v_existing_member IS NOT NULL THEN
    RAISE EXCEPTION 'An active team member with email % already belongs to this restaurant', v_clean_email USING ERRCODE = '23505';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.restaurant_invitations
    WHERE restaurant_id = p_restaurant_id
      AND lower(trim(email)) = v_clean_email
      AND status = 'PENDING'
      AND expires_at > v_now
  ) THEN
    RAISE EXCEPTION 'A pending invitation already exists for %', v_clean_email USING ERRCODE = '23505';
  END IF;

  IF v_sub.max_staff_snapshot IS NOT NULL THEN
    SELECT
      (SELECT count(*) FROM public.restaurant_members WHERE restaurant_id = p_restaurant_id AND is_active = true) +
      (SELECT count(*) FROM public.restaurant_invitations WHERE restaurant_id = p_restaurant_id AND status = 'PENDING' AND expires_at > v_now)
    INTO v_current_count;

    IF v_current_count >= v_sub.max_staff_snapshot THEN
      RAISE EXCEPTION 'STAFF_QUOTA_REACHED: Plan limit of % staff slots reached', v_sub.max_staff_snapshot USING ERRCODE = '22023';
    END IF;
  END IF;

  INSERT INTO public.restaurant_invitations (
    restaurant_id,
    email,
    recipient_name,
    intended_role,
    department,
    job_title,
    employee_code_draft,
    phone,
    invitation_notes,
    invited_by,
    status,
    delivery_status,
    token_hash,
    expires_at
  )
  VALUES (
    p_restaurant_id,
    v_clean_email,
    v_clean_name,
    p_intended_role,
    COALESCE(p_department, 'SERVICE'::public.staff_department),
    NULLIF(trim(COALESCE(p_job_title, '')), ''),
    NULLIF(upper(trim(COALESCE(p_employee_code_draft, ''))), ''),
    NULLIF(trim(COALESCE(p_phone, '')), ''),
    NULLIF(trim(COALESCE(p_invitation_notes, '')), ''),
    p_actor_user_id,
    'PENDING',
    'PENDING_DELIVERY',
    p_token_hash,
    v_now + INTERVAL '72 hours'
  )
  RETURNING id INTO v_invitation_id;

  PERFORM public.day12_log_staff_activity(
    p_restaurant_id,
    NULL,
    p_actor_user_id,
    'STAFF_INVITED',
    'restaurant_invitation',
    v_invitation_id,
    'Invited ' || v_clean_name || ' (' || p_intended_role::text || ')',
    jsonb_build_object('email', v_clean_email, 'role', p_intended_role)
  );

  PERFORM public.record_audit_log(
    p_restaurant_id,
    p_actor_user_id,
    'STAFF_INVITATION_CREATED',
    'restaurant_invitation',
    v_invitation_id,
    p_request_id,
    jsonb_build_object('role', p_intended_role)
  );

  RETURN jsonb_build_object(
    'invitationId', v_invitation_id,
    'email', v_clean_email,
    'intendedRole', p_intended_role,
    'expiresAt', v_now + INTERVAL '72 hours'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_staff_invitation_atomic(UUID, UUID, TEXT, TEXT, public.user_role, public.staff_department, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_staff_invitation_atomic(UUID, UUID, TEXT, TEXT, public.user_role, public.staff_department, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.revoke_staff_invitation(
  p_restaurant_id UUID,
  p_invitation_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inv public.restaurant_invitations%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'staff.invite') THEN
    RAISE EXCEPTION 'Unauthorized to revoke staff invitations' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv
  FROM public.restaurant_invitations
  WHERE id = p_invitation_id AND restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_inv.id IS NULL THEN
    RAISE EXCEPTION 'Invitation not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_inv.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Only pending invitations can be revoked (%).', v_inv.status USING ERRCODE = '22023';
  END IF;

  UPDATE public.restaurant_invitations
  SET
    status = 'REVOKED',
    revoked_at = timezone('utc', now()),
    revoked_by = auth.uid(),
    revoke_reason = NULLIF(trim(COALESCE(p_reason, '')), '')
  WHERE id = v_inv.id
  RETURNING * INTO v_inv;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'STAFF_INVITATION_REVOKED',
    'restaurant_invitation',
    v_inv.id,
    NULL,
    jsonb_build_object('reason', p_reason)
  );

  RETURN jsonb_build_object('invitationId', v_inv.id, 'status', v_inv.status);
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_staff_invitation(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_staff_invitation(UUID, UUID, TEXT) TO authenticated;

-- 7. Operational Safe Directory Projection (excludes private employee phone/code for non-HR staff)
CREATE OR REPLACE FUNCTION public.get_operational_waiter_roster(p_restaurant_id UUID)
RETURNS TABLE (
  user_id UUID,
  display_name TEXT,
  role public.user_role,
  department public.staff_department,
  availability_status public.staff_availability_status,
  active_table_count BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.is_restaurant_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'Unauthorized restaurant roster read' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    rm.user_id,
    COALESCE(sp.display_name, p.full_name, 'Team Member') AS display_name,
    rm.role,
    COALESCE(sp.department, 'SERVICE'::public.staff_department) AS department,
    COALESCE(sp.availability_status, 'OFF_DUTY'::public.staff_availability_status) AS availability_status,
    (
      SELECT count(*)
      FROM public.staff_table_assignments sta
      WHERE sta.restaurant_id = p_restaurant_id
        AND sta.user_id = rm.user_id
        AND sta.is_active = true
    ) AS active_table_count
  FROM public.restaurant_members rm
  LEFT JOIN public.staff_profiles sp
    ON sp.restaurant_id = rm.restaurant_id AND sp.user_id = rm.user_id
  LEFT JOIN public.profiles p ON p.id = rm.user_id
  WHERE rm.restaurant_id = p_restaurant_id
    AND rm.is_active = true
    AND (sp.id IS NULL OR sp.employment_status = 'ACTIVE')
  ORDER BY display_name ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_operational_waiter_roster(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_operational_waiter_roster(UUID) TO authenticated;

-- 8. Staff Profile Management, Deactivation & Role Update RPCs
CREATE OR REPLACE FUNCTION public.upsert_staff_profile(
  p_restaurant_id UUID,
  p_user_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_mem public.restaurant_members%ROWTYPE;
  v_prof public.staff_profiles%ROWTYPE;
  v_next_emp_status public.staff_employment_status;
  v_next_avail public.staff_availability_status;
  v_code TEXT;
  v_name TEXT;
  v_active_admin_count INTEGER;
  v_is_self BOOLEAN := (auth.uid() = p_user_id);
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'staff.manage')
    OR (v_is_self AND public.is_restaurant_member(p_restaurant_id))
  ) THEN
    RAISE EXCEPTION 'Unauthorized to modify staff profile' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_mem
  FROM public.restaurant_members
  WHERE restaurant_id = p_restaurant_id AND user_id = p_user_id
  FOR UPDATE;

  IF v_mem.id IS NULL THEN
    RAISE EXCEPTION 'Staff member does not belong to this restaurant' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_prof
  FROM public.staff_profiles
  WHERE restaurant_id = p_restaurant_id AND user_id = p_user_id
  FOR UPDATE;

  -- Self-update restricts edits strictly to displayName, phone, preferredLanguage
  IF v_is_self AND NOT public.has_permission(p_restaurant_id, 'staff.manage') THEN
    UPDATE public.staff_profiles
    SET
      display_name = COALESCE(NULLIF(trim(p_payload->>'displayName'), ''), display_name),
      phone = CASE WHEN p_payload ? 'phone' THEN NULLIF(trim(p_payload->>'phone'), '') ELSE phone END,
      preferred_language = COALESCE(NULLIF(trim(p_payload->>'preferredLanguage'), ''), preferred_language),
      version = version + 1
    WHERE restaurant_id = p_restaurant_id AND user_id = p_user_id
    RETURNING * INTO v_prof;

    RETURN to_jsonb(v_prof);
  END IF;

  v_code := upper(trim(COALESCE(p_payload->>'employeeCode', v_prof.employee_code, 'EMP-' || substr(replace(v_mem.id::text, '-', ''), 1, 6))));
  v_name := trim(COALESCE(p_payload->>'displayName', v_prof.display_name, 'Team Member'));
  v_next_emp_status := COALESCE((p_payload->>'employmentStatus')::public.staff_employment_status, v_prof.employment_status, 'ACTIVE'::public.staff_employment_status);

  IF v_mem.role = 'RESTAURANT_ADMIN' AND v_next_emp_status IN ('INACTIVE', 'TERMINATED') THEN
    SELECT count(*) INTO v_active_admin_count
    FROM public.restaurant_members
    WHERE restaurant_id = p_restaurant_id AND role = 'RESTAURANT_ADMIN' AND is_active = true;

    IF v_active_admin_count <= 1 THEN
      RAISE EXCEPTION 'Cannot deactivate the last active Restaurant Admin' USING ERRCODE = '22023';
    END IF;
  END IF;

  v_next_avail := CASE
    WHEN v_next_emp_status IN ('INACTIVE', 'TERMINATED') THEN 'INACTIVE'::public.staff_availability_status
    WHEN v_prof.id IS NOT NULL AND v_prof.availability_status = 'INACTIVE' THEN 'OFF_DUTY'::public.staff_availability_status
    ELSE COALESCE(v_prof.availability_status, 'OFF_DUTY'::public.staff_availability_status)
  END;

  INSERT INTO public.staff_profiles (
    restaurant_id,
    user_id,
    employee_code,
    display_name,
    phone,
    department,
    job_title,
    joining_date,
    employment_status,
    availability_status,
    default_station_id,
    default_section_id,
    preferred_language
  )
  VALUES (
    p_restaurant_id,
    p_user_id,
    v_code,
    v_name,
    NULLIF(trim(COALESCE(p_payload->>'phone', v_prof.phone, '')), ''),
    COALESCE((p_payload->>'department')::public.staff_department, v_prof.department, 'SERVICE'::public.staff_department),
    NULLIF(trim(COALESCE(p_payload->>'jobTitle', v_prof.job_title, '')), ''),
    COALESCE((p_payload->>'joiningDate')::date, v_prof.joining_date),
    v_next_emp_status,
    v_next_avail,
    NULLIF(p_payload->>'defaultStationId', '')::uuid,
    NULLIF(p_payload->>'defaultSectionId', '')::uuid,
    COALESCE(NULLIF(trim(p_payload->>'preferredLanguage'), ''), v_prof.preferred_language, 'en')
  )
  ON CONFLICT (restaurant_id, user_id) DO UPDATE
    SET
      employee_code = EXCLUDED.employee_code,
      display_name = EXCLUDED.display_name,
      phone = EXCLUDED.phone,
      department = EXCLUDED.department,
      job_title = EXCLUDED.job_title,
      joining_date = EXCLUDED.joining_date,
      employment_status = EXCLUDED.employment_status,
      availability_status = EXCLUDED.availability_status,
      default_station_id = EXCLUDED.default_station_id,
      default_section_id = EXCLUDED.default_section_id,
      preferred_language = EXCLUDED.preferred_language,
      version = public.staff_profiles.version + 1
  RETURNING * INTO v_prof;

  UPDATE public.restaurant_members
  SET is_active = (v_next_emp_status NOT IN ('INACTIVE', 'TERMINATED'))
  WHERE restaurant_id = p_restaurant_id AND user_id = p_user_id;

  IF v_next_emp_status IN ('INACTIVE', 'TERMINATED') THEN
    UPDATE public.staff_table_assignments
    SET is_active = false, unassigned_by = auth.uid(), unassigned_at = timezone('utc', now())
    WHERE restaurant_id = p_restaurant_id AND user_id = p_user_id AND is_active = true;

    UPDATE public.staff_section_assignments
    SET is_active = false, unassigned_by = auth.uid(), unassigned_at = timezone('utc', now())
    WHERE restaurant_id = p_restaurant_id AND user_id = p_user_id AND is_active = true;
  END IF;

  PERFORM public.day12_log_staff_activity(
    p_restaurant_id,
    p_user_id,
    auth.uid(),
    'STAFF_UPDATED',
    'staff_profile',
    v_prof.id,
    'Updated staff profile for ' || v_prof.display_name || ' (' || v_prof.employment_status::text || ')',
    jsonb_build_object('employmentStatus', v_prof.employment_status, 'department', v_prof.department)
  );

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'STAFF_PROFILE_UPDATED',
    'staff_profile',
    v_prof.id,
    NULL,
    jsonb_build_object('targetUserId', p_user_id, 'employmentStatus', v_prof.employment_status)
  );

  RETURN to_jsonb(v_prof);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_staff_profile(UUID, UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_staff_profile(UUID, UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_staff_member_role(
  p_restaurant_id UUID,
  p_user_id UUID,
  p_new_role public.user_role
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_mem public.restaurant_members%ROWTYPE;
  v_admin_count INTEGER;
  v_old_role public.user_role;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'staff.roles.manage') THEN
    RAISE EXCEPTION 'Only authorized restaurant administrators can change roles' USING ERRCODE = '42501';
  END IF;

  IF p_new_role IN ('SUPER_ADMIN', 'CUSTOMER') THEN
    RAISE EXCEPTION 'Privilege escalation blocked: cannot assign role %', p_new_role USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_mem
  FROM public.restaurant_members
  WHERE restaurant_id = p_restaurant_id AND user_id = p_user_id
  FOR UPDATE;

  IF v_mem.id IS NULL THEN
    RAISE EXCEPTION 'Staff membership not found' USING ERRCODE = 'P0002';
  END IF;

  v_old_role := v_mem.role;

  IF v_old_role = 'RESTAURANT_ADMIN' AND p_new_role <> 'RESTAURANT_ADMIN' THEN
    SELECT count(*) INTO v_admin_count
    FROM public.restaurant_members
    WHERE restaurant_id = p_restaurant_id AND role = 'RESTAURANT_ADMIN' AND is_active = true;

    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'Cannot demote the sole active Restaurant Admin' USING ERRCODE = '22023';
    END IF;
  END IF;

  UPDATE public.restaurant_members
  SET role = p_new_role
  WHERE id = v_mem.id
  RETURNING * INTO v_mem;

  PERFORM public.day12_log_staff_activity(
    p_restaurant_id,
    p_user_id,
    auth.uid(),
    'ROLE_UPDATED',
    'restaurant_member',
    v_mem.id,
    'Changed role from ' || v_old_role::text || ' to ' || p_new_role::text,
    jsonb_build_object('previousRole', v_old_role, 'newRole', p_new_role)
  );

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'STAFF_ROLE_UPDATED',
    'restaurant_member',
    v_mem.id,
    NULL,
    jsonb_build_object('previousRole', v_old_role, 'newRole', p_new_role)
  );

  RETURN jsonb_build_object('userId', p_user_id, 'role', p_new_role);
END;
$$;

REVOKE ALL ON FUNCTION public.update_staff_member_role(UUID, UUID, public.user_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_staff_member_role(UUID, UUID, public.user_role) TO authenticated;

-- 9. Staff Operational Availability Updates
CREATE OR REPLACE FUNCTION public.update_staff_availability(
  p_restaurant_id UUID,
  p_target_user_id UUID,
  p_status public.staff_availability_status,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_self BOOLEAN := (auth.uid() = p_target_user_id);
  v_settings public.staff_settings%ROWTYPE;
  v_prof public.staff_profiles%ROWTYPE;
  v_prev public.staff_availability_status;
BEGIN
  SELECT * INTO v_settings FROM public.staff_settings WHERE restaurant_id = p_restaurant_id;

  IF v_is_self THEN
    IF NOT (
      public.has_permission(p_restaurant_id, 'staff.self.availability')
      AND COALESCE(v_settings.allow_waiter_self_availability, true)
    ) THEN
      IF NOT public.has_permission(p_restaurant_id, 'staff.manage') THEN
        RAISE EXCEPTION 'Self-availability updates are disabled or unauthorized' USING ERRCODE = '42501';
      END IF;
    END IF;
  ELSIF NOT public.has_permission(p_restaurant_id, 'staff.manage') THEN
    RAISE EXCEPTION 'Unauthorized to change another staff member availability' USING ERRCODE = '42501';
  END IF;

  IF p_status = 'INACTIVE' AND NOT public.has_permission(p_restaurant_id, 'staff.manage') THEN
    RAISE EXCEPTION 'Use employment deactivation workflow to mark staff inactive' USING ERRCODE = '42501';
  END IF;

  PERFORM public.day12_assert_active_employee(p_restaurant_id, p_target_user_id);

  SELECT * INTO v_prof
  FROM public.staff_profiles
  WHERE restaurant_id = p_restaurant_id AND user_id = p_target_user_id
  FOR UPDATE;

  IF v_prof.id IS NULL THEN
    RAISE EXCEPTION 'Staff profile not initialized' USING ERRCODE = 'P0002';
  END IF;

  IF v_prof.employment_status IN ('INACTIVE', 'TERMINATED') AND p_status <> 'INACTIVE' THEN
    RAISE EXCEPTION 'Inactive staff cannot switch to %', p_status USING ERRCODE = '22023';
  END IF;

  v_prev := v_prof.availability_status;

  UPDATE public.staff_profiles
  SET
    availability_status = p_status,
    availability_note = NULLIF(trim(COALESCE(p_note, '')), ''),
    availability_updated_at = timezone('utc', now()),
    version = version + 1
  WHERE id = v_prof.id
  RETURNING * INTO v_prof;

  PERFORM public.day12_log_staff_activity(
    p_restaurant_id,
    p_target_user_id,
    auth.uid(),
    'AVAILABILITY_CHANGED',
    'staff_profile',
    v_prof.id,
    v_prof.display_name || ' availability: ' || v_prev::text || ' → ' || p_status::text,
    jsonb_build_object('from', v_prev, 'to', p_status, 'note', p_note)
  );

  RETURN to_jsonb(v_prof);
END;
$$;

REVOKE ALL ON FUNCTION public.update_staff_availability(UUID, UUID, public.staff_availability_status, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_staff_availability(UUID, UUID, public.staff_availability_status, TEXT) TO authenticated;

-- 10. Waiter Table & Section Assignments (Single, Bulk, Reassign, Unassign, History Preserved)
CREATE OR REPLACE FUNCTION public.assign_staff_tables(
  p_restaurant_id UUID,
  p_table_ids UUID[],
  p_waiter_user_id UUID DEFAULT NULL,
  p_assignment_role public.assignment_role_type DEFAULT 'PRIMARY',
  p_shift_assignment_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_tbl public.restaurant_tables%ROWTYPE;
  v_prof public.staff_profiles%ROWTYPE;
  v_existing RECORD;
  v_new_id UUID;
  v_assigned_count INTEGER := 0;
  v_tid UUID;
  v_was_reassigned BOOLEAN := false;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'staff.assign') THEN
    RAISE EXCEPTION 'Unauthorized to manage table waiter assignments' USING ERRCODE = '42501';
  END IF;

  IF p_table_ids IS NULL OR array_length(p_table_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'Select at least one table' USING ERRCODE = '22023';
  END IF;

  IF p_waiter_user_id IS NOT NULL THEN
    v_prof := public.day12_assert_active_employee(p_restaurant_id, p_waiter_user_id);
  END IF;

  FOREACH v_tid IN ARRAY p_table_ids
  LOOP
    SELECT * INTO v_tbl
    FROM public.restaurant_tables
    WHERE id = v_tid AND restaurant_id = p_restaurant_id AND deleted_at IS NULL AND is_active = true;

    IF v_tbl.id IS NULL THEN
      RAISE EXCEPTION 'Table % does not belong to this restaurant or is inactive', v_tid USING ERRCODE = 'P0002';
    END IF;

    v_was_reassigned := false;

    IF p_waiter_user_id IS NULL THEN
      -- Explicit unassign of target role
      UPDATE public.staff_table_assignments
      SET is_active = false, unassigned_by = auth.uid(), unassigned_at = v_now
      WHERE restaurant_id = p_restaurant_id
        AND table_id = v_tid
        AND assignment_role = p_assignment_role
        AND is_active = true;

      IF p_assignment_role = 'PRIMARY' THEN
        UPDATE public.table_sessions
        SET assigned_staff_id = NULL
        WHERE restaurant_id = p_restaurant_id
          AND table_id = v_tid
          AND status IN ('ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING');
      END IF;
    ELSE
      IF p_assignment_role = 'PRIMARY' THEN
        SELECT id, user_id INTO v_existing
        FROM public.staff_table_assignments
        WHERE restaurant_id = p_restaurant_id
          AND table_id = v_tid
          AND assignment_role = 'PRIMARY'
          AND is_active = true
        LIMIT 1;

        IF v_existing.id IS NOT NULL AND v_existing.user_id <> p_waiter_user_id THEN
          v_was_reassigned := true;
          UPDATE public.staff_table_assignments
          SET is_active = false, unassigned_by = auth.uid(), unassigned_at = v_now
          WHERE id = v_existing.id;
        ELSIF v_existing.id IS NOT NULL AND v_existing.user_id = p_waiter_user_id THEN
          -- Already primary on this table; refresh timestamp cleanly
          UPDATE public.staff_table_assignments
          SET notes = NULLIF(trim(COALESCE(p_notes, '')), ''), assigned_by = auth.uid()
          WHERE id = v_existing.id;
          v_assigned_count := v_assigned_count + 1;
          CONTINUE;
        END IF;
      END IF;

      -- Deactivate any prior matching (user, table, role) row to preserve clean history before insert
      UPDATE public.staff_table_assignments
      SET is_active = false, unassigned_by = auth.uid(), unassigned_at = v_now
      WHERE restaurant_id = p_restaurant_id
        AND table_id = v_tid
        AND user_id = p_waiter_user_id
        AND assignment_role = p_assignment_role
        AND is_active = true;

      INSERT INTO public.staff_table_assignments (
        restaurant_id,
        table_id,
        user_id,
        assignment_role,
        shift_assignment_id,
        effective_from,
        is_active,
        notes,
        assigned_by
      )
      VALUES (
        p_restaurant_id,
        v_tid,
        p_waiter_user_id,
        p_assignment_role,
        p_shift_assignment_id,
        v_now,
        true,
        NULLIF(trim(COALESCE(p_notes, '')), ''),
        auth.uid()
      )
      RETURNING id INTO v_new_id;

      IF p_assignment_role = 'PRIMARY' THEN
        UPDATE public.table_sessions
        SET assigned_staff_id = p_waiter_user_id
        WHERE restaurant_id = p_restaurant_id
          AND table_id = v_tid
          AND status IN ('ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING');
      END IF;

      PERFORM public.day12_log_staff_activity(
        p_restaurant_id,
        p_waiter_user_id,
        auth.uid(),
        CASE WHEN v_was_reassigned THEN 'TABLE_REASSIGNED' ELSE 'TABLE_ASSIGNED' END,
        'staff_table_assignment',
        v_new_id,
        COALESCE(v_prof.display_name, 'Waiter') || ' assigned ' || p_assignment_role::text || ' to ' || v_tbl.display_name,
        jsonb_build_object('tableId', v_tid, 'tableCode', v_tbl.table_code, 'role', p_assignment_role)
      );
    END IF;

    v_assigned_count := v_assigned_count + 1;
  END LOOP;

  IF p_waiter_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (
      restaurant_id, recipient_user_id, channel, notification_type, title, body, metadata
    )
    VALUES (
      p_restaurant_id,
      p_waiter_user_id,
      'IN_APP'::public.notification_channel,
      'TABLE_ASSIGNED',
      'Tables Updated (' || v_assigned_count || ')',
      v_assigned_count || ' dining table(s) updated under your ' || lower(p_assignment_role::text) || ' assignment.',
      jsonb_build_object('tableIds', p_table_ids, 'role', p_assignment_role)
    );
  END IF;

  RETURN jsonb_build_object('updatedTables', v_assigned_count, 'waiterUserId', p_waiter_user_id);
END;
$$;

REVOKE ALL ON FUNCTION public.assign_staff_tables(UUID, UUID[], UUID, public.assignment_role_type, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_staff_tables(UUID, UUID[], UUID, public.assignment_role_type, UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.assign_staff_section(
  p_restaurant_id UUID,
  p_section_id UUID,
  p_waiter_user_id UUID DEFAULT NULL,
  p_assignment_role public.assignment_role_type DEFAULT 'PRIMARY',
  p_apply_to_section_tables BOOLEAN DEFAULT true,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_sec public.restaurant_sections%ROWTYPE;
  v_prof public.staff_profiles%ROWTYPE;
  v_table_ids UUID[];
  v_id UUID;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'staff.assign') THEN
    RAISE EXCEPTION 'Unauthorized to assign restaurant sections' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_sec
  FROM public.restaurant_sections
  WHERE id = p_section_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL AND is_active = true;

  IF v_sec.id IS NULL THEN
    RAISE EXCEPTION 'Restaurant section not found or inactive' USING ERRCODE = 'P0002';
  END IF;

  IF p_waiter_user_id IS NOT NULL THEN
    v_prof := public.day12_assert_active_employee(p_restaurant_id, p_waiter_user_id);
  END IF;

  IF p_assignment_role = 'PRIMARY' OR p_waiter_user_id IS NULL THEN
    UPDATE public.staff_section_assignments
    SET is_active = false, unassigned_by = auth.uid(), unassigned_at = v_now
    WHERE restaurant_id = p_restaurant_id
      AND section_id = p_section_id
      AND assignment_role = p_assignment_role
      AND is_active = true;
  END IF;

  IF p_waiter_user_id IS NOT NULL THEN
    INSERT INTO public.staff_section_assignments (
      restaurant_id, floor_id, section_id, user_id, assignment_role, effective_from, is_active, notes, assigned_by
    )
    VALUES (
      p_restaurant_id, v_sec.floor_id, p_section_id, p_waiter_user_id, p_assignment_role, v_now, true,
      NULLIF(trim(COALESCE(p_notes, '')), ''), auth.uid()
    )
    RETURNING id INTO v_id;

    PERFORM public.day12_log_staff_activity(
      p_restaurant_id,
      p_waiter_user_id,
      auth.uid(),
      'SECTION_ASSIGNED',
      'staff_section_assignment',
      v_id,
      COALESCE(v_prof.display_name, 'Waiter') || ' assigned ' || p_assignment_role::text || ' to section ' || v_sec.name,
      jsonb_build_object('sectionId', p_section_id, 'sectionName', v_sec.name, 'role', p_assignment_role)
    );
  END IF;

  IF p_apply_to_section_tables THEN
    SELECT coalesce(array_agg(id), '{}'::uuid[]) INTO v_table_ids
    FROM public.restaurant_tables
    WHERE restaurant_id = p_restaurant_id
      AND section_id = p_section_id
      AND deleted_at IS NULL
      AND is_active = true;

    IF array_length(v_table_ids, 1) IS NOT NULL THEN
      PERFORM public.assign_staff_tables(
        p_restaurant_id,
        v_table_ids,
        p_waiter_user_id,
        p_assignment_role,
        NULL,
        p_notes
      );
    END IF;
  END IF;

  RETURN jsonb_build_object('sectionId', p_section_id, 'waiterUserId', p_waiter_user_id, 'tableCount', COALESCE(array_length(v_table_ids, 1), 0));
END;
$$;

REVOKE ALL ON FUNCTION public.assign_staff_section(UUID, UUID, UUID, public.assignment_role_type, BOOLEAN, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_staff_section(UUID, UUID, UUID, public.assignment_role_type, BOOLEAN, TEXT) TO authenticated;

-- 11. Shifts & Calendar Shift Assignments (Timezone + Overnight + Overlap Protection)
CREATE OR REPLACE FUNCTION public.upsert_staff_shift(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id UUID := NULLIF(p_payload->>'id', '')::uuid;
  v_start TIME := (p_payload->>'startTime')::time;
  v_end TIME := (p_payload->>'endTime')::time;
  v_overnight BOOLEAN := COALESCE((p_payload->>'isOvernight')::boolean, v_end <= v_start);
  v_row public.staff_shifts%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'staff.shifts.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage shift templates' USING ERRCODE = '42501';
  END IF;

  IF v_end <= v_start THEN
    v_overnight := true;
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.staff_shifts (
      restaurant_id,
      shift_name,
      shift_type,
      start_time,
      end_time,
      break_minutes,
      is_overnight,
      days_of_week,
      color_hex,
      notes,
      is_active
    )
    VALUES (
      p_restaurant_id,
      trim(p_payload->>'shiftName'),
      COALESCE((p_payload->>'shiftType')::public.shift_type, 'CUSTOM'::public.shift_type),
      v_start,
      v_end,
      COALESCE((p_payload->>'breakMinutes')::integer, 30),
      v_overnight,
      COALESCE(
        ARRAY(SELECT jsonb_array_elements_text(p_payload->'daysOfWeek')::smallint),
        '{0,1,2,3,4,5,6}'::smallint[]
      ),
      COALESCE(NULLIF(trim(p_payload->>'colorHex'), ''), '#8B5CF6'),
      NULLIF(trim(COALESCE(p_payload->>'notes', '')), ''),
      COALESCE((p_payload->>'isActive')::boolean, true)
    )
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.staff_shifts
    SET
      shift_name = COALESCE(NULLIF(trim(p_payload->>'shiftName'), ''), shift_name),
      shift_type = COALESCE((p_payload->>'shiftType')::public.shift_type, shift_type),
      start_time = v_start,
      end_time = v_end,
      break_minutes = COALESCE((p_payload->>'breakMinutes')::integer, break_minutes),
      is_overnight = v_overnight,
      days_of_week = COALESCE(
        ARRAY(SELECT jsonb_array_elements_text(p_payload->'daysOfWeek')::smallint),
        days_of_week
      ),
      color_hex = COALESCE(NULLIF(trim(p_payload->>'colorHex'), ''), color_hex),
      notes = NULLIF(trim(COALESCE(p_payload->>'notes', '')), ''),
      is_active = COALESCE((p_payload->>'isActive')::boolean, is_active)
    WHERE id = v_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
    RETURNING * INTO v_row;

    IF v_row.id IS NULL THEN
      RAISE EXCEPTION 'Shift template not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_staff_shift(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_staff_shift(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.assign_staff_shift(
  p_restaurant_id UUID,
  p_shift_id UUID,
  p_user_id UUID,
  p_shift_date DATE,
  p_department public.staff_department DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_shift public.staff_shifts%ROWTYPE;
  v_rest_tz TEXT;
  v_prof public.staff_profiles%ROWTYPE;
  v_start_utc TIMESTAMPTZ;
  v_end_utc TIMESTAMPTZ;
  v_row public.staff_shift_assignments%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'staff.shifts.manage') THEN
    RAISE EXCEPTION 'Unauthorized to assign staff shifts' USING ERRCODE = '42501';
  END IF;

  v_prof := public.day12_assert_active_employee(p_restaurant_id, p_user_id);

  SELECT * INTO v_shift
  FROM public.staff_shifts
  WHERE id = p_shift_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL AND is_active = true;

  IF v_shift.id IS NULL THEN
    RAISE EXCEPTION 'Shift template not found or archived' USING ERRCODE = 'P0002';
  END IF;

  SELECT COALESCE(NULLIF(timezone, ''), 'Asia/Kolkata') INTO v_rest_tz
  FROM public.restaurants WHERE id = p_restaurant_id;

  v_start_utc := ((p_shift_date::timestamp + v_shift.start_time) AT TIME ZONE v_rest_tz);
  v_end_utc := (((CASE WHEN v_shift.is_overnight THEN (p_shift_date + 1) ELSE p_shift_date END)::timestamp + v_shift.end_time) AT TIME ZONE v_rest_tz);

  IF v_end_utc <= v_start_utc THEN
    v_end_utc := v_end_utc + INTERVAL '1 day';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.staff_shift_assignments ssa
    WHERE ssa.restaurant_id = p_restaurant_id
      AND ssa.user_id = p_user_id
      AND ssa.status IN ('SCHEDULED', 'IN_PROGRESS')
      AND tstzrange(ssa.starts_at_utc, ssa.ends_at_utc, '[)') && tstzrange(v_start_utc, v_end_utc, '[)')
  ) THEN
    RAISE EXCEPTION 'SHIFT_CONFLICT: % already has an overlapping shift scheduled during this time window', COALESCE(v_prof.display_name, 'Employee') USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.staff_shift_assignments (
    restaurant_id,
    shift_id,
    user_id,
    shift_date,
    department,
    starts_at_utc,
    ends_at_utc,
    is_overnight,
    planned_break_minutes,
    status,
    notes,
    assigned_by
  )
  VALUES (
    p_restaurant_id,
    p_shift_id,
    p_user_id,
    p_shift_date,
    COALESCE(p_department, v_prof.department, 'SERVICE'::public.staff_department),
    v_start_utc,
    v_end_utc,
    v_shift.is_overnight,
    v_shift.break_minutes,
    'SCHEDULED',
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    auth.uid()
  )
  RETURNING * INTO v_row;

  PERFORM public.day12_log_staff_activity(
    p_restaurant_id,
    p_user_id,
    auth.uid(),
    'SHIFT_ASSIGNED',
    'staff_shift_assignment',
    v_row.id,
    'Assigned ' || COALESCE(v_prof.display_name, 'Staff') || ' to ' || v_shift.shift_name || ' (' || p_shift_date::text || ')',
    jsonb_build_object('shiftId', v_shift.id, 'shiftDate', p_shift_date, 'isOvernight', v_shift.is_overnight)
  );

  INSERT INTO public.notifications (
    restaurant_id, recipient_user_id, channel, notification_type, title, body, metadata
  )
  VALUES (
    p_restaurant_id,
    p_user_id,
    'IN_APP'::public.notification_channel,
    'SHIFT_ASSIGNED',
    'New Shift · ' || v_shift.shift_name,
    'Scheduled on ' || p_shift_date::text || ' (' || to_char(v_shift.start_time, 'HH24:MI') || ' - ' || to_char(v_shift.end_time, 'HH24:MI') || ')',
    jsonb_build_object('shiftAssignmentId', v_row.id)
  );

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.assign_staff_shift(UUID, UUID, UUID, DATE, public.staff_department, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_staff_shift(UUID, UUID, UUID, DATE, public.staff_department, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_shift_assignment(
  p_restaurant_id UUID,
  p_assignment_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.staff_shift_assignments%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'staff.shifts.manage') THEN
    RAISE EXCEPTION 'Unauthorized to cancel shift assignments' USING ERRCODE = '42501';
  END IF;

  UPDATE public.staff_shift_assignments
  SET status = 'CANCELLED', notes = COALESCE(NULLIF(trim(COALESCE(p_reason, '')), ''), notes)
  WHERE id = p_assignment_id AND restaurant_id = p_restaurant_id AND status IN ('SCHEDULED', 'IN_PROGRESS')
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Active shift assignment not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_shift_assignment(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_shift_assignment(UUID, UUID, TEXT) TO authenticated;

-- 12. Trusted Server Attendance Check-In, Break, Check-Out & Audited Corrections
CREATE OR REPLACE FUNCTION public.record_staff_attendance(
  p_restaurant_id UUID,
  p_action TEXT,
  p_shift_assignment_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_target_user_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_uid UUID := COALESCE(p_target_user_id, auth.uid());
  v_act TEXT := upper(trim(COALESCE(p_action, '')));
  v_settings public.staff_settings%ROWTYPE;
  v_rest_tz TEXT;
  v_att public.staff_attendance%ROWTYPE;
  v_break_delta INTEGER := 0;
  v_worked_mins INTEGER := 0;
  v_prof public.staff_profiles%ROWTYPE;
BEGIN
  IF v_uid <> auth.uid() AND NOT public.has_permission(p_restaurant_id, 'staff.attendance.manage') THEN
    RAISE EXCEPTION 'Unauthorized to record attendance for another employee' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_settings FROM public.staff_settings WHERE restaurant_id = p_restaurant_id;

  IF v_uid = auth.uid() AND NOT (
    public.has_permission(p_restaurant_id, 'staff.self.attendance')
    AND COALESCE(v_settings.allow_staff_self_check_in, true)
  ) AND NOT public.has_permission(p_restaurant_id, 'staff.attendance.manage') THEN
    RAISE EXCEPTION 'Self check-in/out is disabled or unauthorized' USING ERRCODE = '42501';
  END IF;

  v_prof := public.day12_assert_active_employee(p_restaurant_id, v_uid);

  SELECT COALESCE(NULLIF(timezone, ''), 'Asia/Kolkata') INTO v_rest_tz
  FROM public.restaurants WHERE id = p_restaurant_id;

  SELECT * INTO v_att
  FROM public.staff_attendance
  WHERE restaurant_id = p_restaurant_id
    AND user_id = v_uid
    AND check_out_at IS NULL
  FOR UPDATE;

  IF v_act = 'CHECK_IN' THEN
    IF v_att.id IS NOT NULL THEN
      RAISE EXCEPTION 'DUPLICATE_ATTENDANCE: Active attendance check-in already exists since %', v_att.check_in_at USING ERRCODE = '23505';
    END IF;

    INSERT INTO public.staff_attendance (
      restaurant_id,
      user_id,
      shift_assignment_id,
      shift_date,
      status,
      check_in_at,
      notes
    )
    VALUES (
      p_restaurant_id,
      v_uid,
      p_shift_assignment_id,
      (v_now AT TIME ZONE v_rest_tz)::date,
      'CHECKED_IN',
      v_now,
      NULLIF(trim(COALESCE(p_notes, '')), '')
    )
    RETURNING * INTO v_att;

    IF p_shift_assignment_id IS NOT NULL THEN
      UPDATE public.staff_shift_assignments
      SET status = 'IN_PROGRESS'
      WHERE id = p_shift_assignment_id AND restaurant_id = p_restaurant_id AND status = 'SCHEDULED';
    END IF;

    UPDATE public.staff_profiles
    SET availability_status = 'AVAILABLE', availability_updated_at = v_now
    WHERE restaurant_id = p_restaurant_id AND user_id = v_uid AND availability_status <> 'INACTIVE';

    PERFORM public.day12_log_staff_activity(
      p_restaurant_id, v_uid, auth.uid(), 'SHIFT_CHECK_IN', 'staff_attendance', v_att.id,
      COALESCE(v_prof.display_name, 'Staff') || ' checked in on duty',
      jsonb_build_object('shiftAssignmentId', p_shift_assignment_id)
    );
  ELSIF v_act = 'BREAK_START' THEN
    IF v_att.id IS NULL THEN
      RAISE EXCEPTION 'Must be checked in before starting a break' USING ERRCODE = '22023';
    END IF;
    IF v_att.break_started_at IS NOT NULL THEN
      RAISE EXCEPTION 'Break is already active' USING ERRCODE = '22023';
    END IF;

    UPDATE public.staff_attendance
    SET status = 'ON_BREAK', break_started_at = v_now
    WHERE id = v_att.id
    RETURNING * INTO v_att;

    UPDATE public.staff_profiles
    SET availability_status = 'ON_BREAK', availability_updated_at = v_now
    WHERE restaurant_id = p_restaurant_id AND user_id = v_uid AND availability_status <> 'INACTIVE';

    PERFORM public.day12_log_staff_activity(
      p_restaurant_id, v_uid, auth.uid(), 'BREAK_START', 'staff_attendance', v_att.id,
      COALESCE(v_prof.display_name, 'Staff') || ' started break', '{}' ::jsonb
    );
  ELSIF v_act = 'BREAK_END' THEN
    IF v_att.id IS NULL OR v_att.break_started_at IS NULL THEN
      RAISE EXCEPTION 'No active break found to resume from' USING ERRCODE = '22023';
    END IF;

    v_break_delta := GREATEST(0, floor(extract(epoch FROM (v_now - v_att.break_started_at)) / 60.0)::integer);

    UPDATE public.staff_attendance
    SET
      status = 'CHECKED_IN',
      break_started_at = NULL,
      total_break_minutes = total_break_minutes + v_break_delta
    WHERE id = v_att.id
    RETURNING * INTO v_att;

    UPDATE public.staff_profiles
    SET availability_status = 'AVAILABLE', availability_updated_at = v_now
    WHERE restaurant_id = p_restaurant_id AND user_id = v_uid AND availability_status <> 'INACTIVE';

    PERFORM public.day12_log_staff_activity(
      p_restaurant_id, v_uid, auth.uid(), 'BREAK_END', 'staff_attendance', v_att.id,
      COALESCE(v_prof.display_name, 'Staff') || ' resumed duty (+' || v_break_delta || 'm break)',
      jsonb_build_object('breakMinutes', v_break_delta)
    );
  ELSIF v_act = 'CHECK_OUT' THEN
    IF v_att.id IS NULL THEN
      RAISE EXCEPTION 'No active check-in session found to check out' USING ERRCODE = '22023';
    END IF;

    IF v_att.break_started_at IS NOT NULL THEN
      v_break_delta := GREATEST(0, floor(extract(epoch FROM (v_now - v_att.break_started_at)) / 60.0)::integer);
    END IF;

    v_worked_mins := GREATEST(
      0,
      floor(extract(epoch FROM (v_now - v_att.check_in_at)) / 60.0)::integer - (v_att.total_break_minutes + v_break_delta)
    );

    UPDATE public.staff_attendance
    SET
      status = 'CHECKED_OUT',
      check_out_at = v_now,
      break_started_at = NULL,
      total_break_minutes = total_break_minutes + v_break_delta,
      total_worked_minutes = v_worked_mins,
      notes = COALESCE(NULLIF(trim(COALESCE(p_notes, '')), ''), notes)
    WHERE id = v_att.id
    RETURNING * INTO v_att;

    IF v_att.shift_assignment_id IS NOT NULL THEN
      UPDATE public.staff_shift_assignments
      SET status = 'COMPLETED'
      WHERE id = v_att.shift_assignment_id AND restaurant_id = p_restaurant_id;
    END IF;

    UPDATE public.staff_profiles
    SET availability_status = 'OFF_DUTY', availability_updated_at = v_now
    WHERE restaurant_id = p_restaurant_id AND user_id = v_uid AND availability_status <> 'INACTIVE';

    PERFORM public.day12_log_staff_activity(
      p_restaurant_id, v_uid, auth.uid(), 'SHIFT_CHECK_OUT', 'staff_attendance', v_att.id,
      COALESCE(v_prof.display_name, 'Staff') || ' checked out (' || v_worked_mins || 'm worked)',
      jsonb_build_object('workedMinutes', v_worked_mins, 'breakMinutes', v_att.total_break_minutes)
    );
  ELSE
    RAISE EXCEPTION 'Invalid attendance action: %', p_action USING ERRCODE = '22023';
  END IF;

  RETURN to_jsonb(v_att);
END;
$$;

REVOKE ALL ON FUNCTION public.record_staff_attendance(UUID, TEXT, UUID, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_staff_attendance(UUID, TEXT, UUID, TEXT, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.correct_staff_attendance(
  p_restaurant_id UUID,
  p_attendance_id UUID,
  p_check_in_at TIMESTAMPTZ,
  p_check_out_at TIMESTAMPTZ DEFAULT NULL,
  p_break_minutes INTEGER DEFAULT 0,
  p_reason TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_att public.staff_attendance%ROWTYPE;
  v_clean_reason TEXT := NULLIF(trim(COALESCE(p_reason, '')), '');
  v_worked INTEGER := NULL;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'staff.attendance.manage') THEN
    RAISE EXCEPTION 'Unauthorized to correct employee attendance records' USING ERRCODE = '42501';
  END IF;

  IF v_clean_reason IS NULL OR char_length(v_clean_reason) < 5 THEN
    RAISE EXCEPTION 'Mandatory correction reason (minimum 5 characters) is required' USING ERRCODE = '22023';
  END IF;

  IF p_check_out_at IS NOT NULL AND p_check_out_at <= p_check_in_at THEN
    RAISE EXCEPTION 'Check-out timestamp must be strictly after check-in timestamp' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_att
  FROM public.staff_attendance
  WHERE id = p_attendance_id AND restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_att.id IS NULL THEN
    RAISE EXCEPTION 'Attendance record not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_check_out_at IS NOT NULL THEN
    v_worked := GREATEST(
      0,
      floor(extract(epoch FROM (p_check_out_at - p_check_in_at)) / 60.0)::integer - GREATEST(0, COALESCE(p_break_minutes, 0))
    );
  END IF;

  UPDATE public.staff_attendance
  SET
    check_in_at = p_check_in_at,
    check_out_at = p_check_out_at,
    total_break_minutes = GREATEST(0, COALESCE(p_break_minutes, 0)),
    total_worked_minutes = v_worked,
    status = 'CORRECTED',
    corrected_by = auth.uid(),
    correction_reason = v_clean_reason,
    corrected_at = timezone('utc', now())
  WHERE id = v_att.id
  RETURNING * INTO v_att;

  PERFORM public.day12_log_staff_activity(
    p_restaurant_id,
    v_att.user_id,
    auth.uid(),
    'ATTENDANCE_CORRECTED',
    'staff_attendance',
    v_att.id,
    'Manager corrected attendance: ' || v_clean_reason,
    jsonb_build_object('checkInAt', p_check_in_at, 'checkOutAt', p_check_out_at, 'breakMinutes', p_break_minutes)
  );

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'ATTENDANCE_CORRECTED',
    'staff_attendance',
    v_att.id,
    NULL,
    jsonb_build_object('reason', v_clean_reason, 'workedMinutes', v_worked)
  );

  RETURN to_jsonb(v_att);
END;
$$;

REVOKE ALL ON FUNCTION public.correct_staff_attendance(UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.correct_staff_attendance(UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, TEXT) TO authenticated;

-- 13. Enhanced Service Request Transition (adds IN_PROGRESS + Activity Logging)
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
  v_tbl_name TEXT;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'service_request.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage table service requests' USING ERRCODE = '42501';
  END IF;

  IF v_clean_to NOT IN ('ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'CANCELLED') THEN
    RAISE EXCEPTION 'Invalid target service request status %', v_clean_to USING ERRCODE = '22023';
  END IF;

  IF p_assigned_staff_id IS NOT NULL THEN
    PERFORM public.day12_assert_active_employee(p_restaurant_id, p_assigned_staff_id);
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
    acknowledged_by = CASE WHEN v_clean_to IN ('ACKNOWLEDGED', 'IN_PROGRESS') THEN COALESCE(acknowledged_by, auth.uid()) ELSE acknowledged_by END,
    acknowledged_at = CASE WHEN v_clean_to IN ('ACKNOWLEDGED', 'IN_PROGRESS') THEN COALESCE(acknowledged_at, timezone('utc', now())) ELSE acknowledged_at END,
    in_progress_by = CASE WHEN v_clean_to = 'IN_PROGRESS' THEN auth.uid() ELSE in_progress_by END,
    in_progress_at = CASE WHEN v_clean_to = 'IN_PROGRESS' THEN timezone('utc', now()) ELSE in_progress_at END,
    resolved_by = CASE WHEN v_clean_to = 'RESOLVED' THEN auth.uid() ELSE resolved_by END,
    resolved_at = CASE WHEN v_clean_to = 'RESOLVED' THEN timezone('utc', now()) ELSE resolved_at END,
    cancelled_at = CASE WHEN v_clean_to = 'CANCELLED' THEN timezone('utc', now()) ELSE cancelled_at END
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  SELECT display_name INTO v_tbl_name FROM public.restaurant_tables WHERE id = v_req.table_id;

  IF v_clean_to IN ('ACKNOWLEDGED', 'RESOLVED') THEN
    PERFORM public.day12_log_staff_activity(
      p_restaurant_id,
      COALESCE(v_req.assigned_staff_id, auth.uid()),
      auth.uid(),
      CASE WHEN v_clean_to = 'RESOLVED' THEN 'REQUEST_RESOLVED' ELSE 'REQUEST_ACKNOWLEDGED' END,
      'service_request',
      v_req.id,
      replace(v_req.request_type, '_', ' ') || ' for ' || COALESCE(v_tbl_name, 'Table') || ' marked ' || v_clean_to,
      jsonb_build_object('tableId', v_req.table_id, 'requestType', v_req.request_type)
    );
  END IF;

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

-- 14. Kitchen Food-Ready Partial & Full Delivery Confirmation (synchronizes orders.status -> SERVED safely)
CREATE OR REPLACE FUNCTION public.confirm_kitchen_food_delivery(
  p_restaurant_id UUID,
  p_order_id UUID,
  p_ticket_item_id UUID DEFAULT NULL,
  p_serve_quantity INTEGER DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_order public.orders%ROWTYPE;
  v_item public.kitchen_ticket_items%ROWTYPE;
  v_avail_to_serve INTEGER;
  v_move INTEGER;
  v_served_units_total INTEGER := 0;
  v_remaining_unserved INTEGER := 0;
  v_remaining_unfinished INTEGER := 0;
  v_order_transitioned BOOLEAN := false;
  v_tbl_name TEXT;
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'kitchen.delivery.confirm')
    OR public.has_permission(p_restaurant_id, 'order.approve')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to confirm food delivery' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id AND restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status IN ('PENDING', 'NEW', 'REJECTED', 'CANCELLED', 'SERVED') THEN
    RAISE EXCEPTION 'Order % (%) is not eligible for food delivery confirmation', v_order.order_number, v_order.status USING ERRCODE = '22023';
  END IF;

  SELECT display_name INTO v_tbl_name FROM public.restaurant_tables WHERE id = v_order.table_id;

  IF p_ticket_item_id IS NOT NULL THEN
    SELECT * INTO v_item
    FROM public.kitchen_ticket_items
    WHERE id = p_ticket_item_id
      AND order_id = v_order.id
      AND restaurant_id = p_restaurant_id
    FOR UPDATE;

    IF v_item.id IS NULL THEN
      RAISE EXCEPTION 'Kitchen ticket item not found for this order' USING ERRCODE = 'P0002';
    END IF;

    v_avail_to_serve := GREATEST(0, v_item.ready_quantity - v_item.served_quantity);
    IF v_avail_to_serve <= 0 THEN
      RAISE EXCEPTION 'No ready unserved portions available for "%"', v_item.item_name_snapshot USING ERRCODE = '22023';
    END IF;

    v_move := COALESCE(p_serve_quantity, v_avail_to_serve);
    IF v_move < 1 OR v_move > v_avail_to_serve THEN
      RAISE EXCEPTION 'Delivery quantity (%) cannot exceed ready unserved quantity (%)', v_move, v_avail_to_serve USING ERRCODE = '22023';
    END IF;

    UPDATE public.kitchen_ticket_items
    SET
      served_quantity = served_quantity + v_move,
      served_at = v_now,
      served_by = auth.uid(),
      version = version + 1
    WHERE id = v_item.id
    RETURNING * INTO v_item;

    v_served_units_total := v_move;
  ELSE
    -- Deliver all currently ready & unserved portions across active KOT items of this order
    FOR v_item IN
      SELECT kti.*
      FROM public.kitchen_ticket_items kti
      JOIN public.kitchen_tickets kt ON kt.id = kti.ticket_id
      WHERE kti.restaurant_id = p_restaurant_id
        AND kti.order_id = v_order.id
        AND kt.status <> 'CANCELLED'
        AND kti.status <> 'CANCELLED'
        AND kti.ready_quantity > kti.served_quantity
      FOR UPDATE
    LOOP
      v_avail_to_serve := v_item.ready_quantity - v_item.served_quantity;
      UPDATE public.kitchen_ticket_items
      SET
        served_quantity = ready_quantity,
        served_at = v_now,
        served_by = auth.uid(),
        version = version + 1
      WHERE id = v_item.id;
      v_served_units_total := v_served_units_total + v_avail_to_serve;
    END LOOP;

    IF v_served_units_total = 0 THEN
      RAISE EXCEPTION 'No kitchen-ready items are awaiting delivery on %', v_order.order_number USING ERRCODE = '22023';
    END IF;
  END IF;

  INSERT INTO public.order_events (
    restaurant_id, order_id, session_id, table_id, event_type, actor_user_id, actor_type, payload
  )
  VALUES (
    p_restaurant_id, v_order.id, v_order.session_id, v_order.table_id,
    'FOOD_DELIVERED', auth.uid(), 'STAFF',
    jsonb_build_object(
      'orderNumber', v_order.order_number,
      'ticketItemId', p_ticket_item_id,
      'servedUnits', v_served_units_total,
      'notes', p_notes
    )
  );

  PERFORM public.day12_log_staff_activity(
    p_restaurant_id,
    auth.uid(),
    auth.uid(),
    'FOOD_DELIVERY_CONFIRMED',
    'order',
    v_order.id,
    'Delivered ' || v_served_units_total || ' portion(s) for ' || v_order.order_number || ' (' || COALESCE(v_tbl_name, 'Table') || ')',
    jsonb_build_object('orderNumber', v_order.order_number, 'servedUnits', v_served_units_total)
  );

  -- Transition order to SERVED ONLY when every active item across all KOTs is ready & delivered
  SELECT
    count(*) FILTER (WHERE kti.ready_quantity < (kti.ordered_quantity - kti.cancelled_quantity)),
    count(*) FILTER (WHERE kti.served_quantity < (kti.ordered_quantity - kti.cancelled_quantity))
  INTO v_remaining_unfinished, v_remaining_unserved
  FROM public.kitchen_ticket_items kti
  JOIN public.kitchen_tickets kt ON kt.id = kti.ticket_id
  WHERE kti.restaurant_id = p_restaurant_id
    AND kti.order_id = v_order.id
    AND kt.status <> 'CANCELLED'
    AND kti.status <> 'CANCELLED';

  IF v_remaining_unfinished = 0 AND v_remaining_unserved = 0 THEN
    UPDATE public.orders
    SET status = 'SERVED', version = version + 1
    WHERE id = v_order.id AND status <> 'SERVED';

    INSERT INTO public.order_status_history (
      restaurant_id, order_id, from_status, to_status, changed_by, source, actor_type, reason
    )
    VALUES (
      p_restaurant_id, v_order.id, v_order.status, 'SERVED', auth.uid(), v_order.source, 'STAFF',
      COALESCE(NULLIF(trim(COALESCE(p_notes, '')), ''), 'All kitchen-ready items delivered to table')
    );

    IF v_order.placed_credential_id IS NOT NULL THEN
      PERFORM public.day10_touch_tracking_channel(v_order.placed_credential_id, NULL);
    END IF;

    v_order_transitioned := true;
  END IF;

  RETURN jsonb_build_object(
    'orderId', v_order.id,
    'orderNumber', v_order.order_number,
    'servedUnits', v_served_units_total,
    'orderServed', v_order_transitioned,
    'remainingUnservedItems', v_remaining_unserved
  );
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_kitchen_food_delivery(UUID, UUID, UUID, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_kitchen_food_delivery(UUID, UUID, UUID, INTEGER, TEXT) TO authenticated;

-- 15. Manager Operational Announcements, Notification Ack & Staff Settings RPCs
CREATE OR REPLACE FUNCTION public.send_manager_announcement(
  p_restaurant_id UUID,
  p_title TEXT,
  p_body TEXT,
  p_target_roles public.user_role[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean_title TEXT := trim(COALESCE(p_title, ''));
  v_clean_body TEXT := trim(COALESCE(p_body, ''));
  v_sent INTEGER := 0;
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'staff.manage')
    OR public.has_permission(p_restaurant_id, 'staff.assign')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to send operational announcements' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_clean_title) < 2 OR char_length(v_clean_body) < 2 THEN
    RAISE EXCEPTION 'Announcement title and message are required' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.notifications (
    restaurant_id, recipient_user_id, channel, notification_type, title, body
  )
  SELECT
    p_restaurant_id,
    rm.user_id,
    'IN_APP'::public.notification_channel,
    'MANAGER_ANNOUNCEMENT',
    v_clean_title,
    v_clean_body
  FROM public.restaurant_members rm
  WHERE rm.restaurant_id = p_restaurant_id
    AND rm.is_active = true
    AND (p_target_roles IS NULL OR rm.role = ANY (p_target_roles));
  GET DIAGNOSTICS v_sent = ROW_COUNT;

  PERFORM public.day12_log_staff_activity(
    p_restaurant_id, NULL, auth.uid(), 'MANAGER_ANNOUNCEMENT', 'restaurant', p_restaurant_id,
    'Broadcasted: ' || v_clean_title || ' (' || v_sent || ' recipients)',
    jsonb_build_object('recipients', v_sent)
  );

  RETURN jsonb_build_object('sentCount', v_sent);
END;
$$;

REVOKE ALL ON FUNCTION public.send_manager_announcement(UUID, TEXT, TEXT, public.user_role[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.send_manager_announcement(UUID, TEXT, TEXT, public.user_role[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.acknowledge_notifications(
  p_restaurant_id UUID,
  p_notification_ids UUID[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count INTEGER := 0;
BEGIN
  IF NOT public.is_restaurant_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'Unauthorized notification access' USING ERRCODE = '42501';
  END IF;

  UPDATE public.notifications
  SET
    is_read = true,
    acknowledged_at = COALESCE(acknowledged_at, timezone('utc', now()))
  WHERE restaurant_id = p_restaurant_id
    AND recipient_user_id = auth.uid()
    AND (p_notification_ids IS NULL OR id = ANY (p_notification_ids));
  GET DIAGNOSTICS v_count = ROW_COUNT;

  RETURN jsonb_build_object('acknowledgedCount', v_count);
END;
$$;

REVOKE ALL ON FUNCTION public.acknowledge_notifications(UUID, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.acknowledge_notifications(UUID, UUID[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_staff_settings(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.staff_settings%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'staff.settings.manage') THEN
    RAISE EXCEPTION 'Only Restaurant Admin can modify staff policy settings' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.staff_settings (
    restaurant_id,
    auto_route_requests_to_assigned_waiter,
    fallback_unassigned_to_managers,
    allow_waiter_self_availability,
    allow_staff_self_check_in,
    allow_multi_primary_table_assignment,
    default_shift_hours,
    break_grace_minutes,
    sound_alerts_waiter_enabled,
    waiter_theme_preference
  )
  VALUES (
    p_restaurant_id,
    COALESCE((p_payload->>'autoRouteRequestsToAssignedWaiter')::boolean, true),
    COALESCE((p_payload->>'fallbackUnassignedToManagers')::boolean, true),
    COALESCE((p_payload->>'allowWaiterSelfAvailability')::boolean, true),
    COALESCE((p_payload->>'allowStaffSelfCheckIn')::boolean, true),
    COALESCE((p_payload->>'allowMultiPrimaryTableAssignment')::boolean, false),
    COALESCE((p_payload->>'defaultShiftHours')::numeric(4,2), 8.00),
    COALESCE((p_payload->>'breakGraceMinutes')::integer, 15),
    COALESCE((p_payload->>'soundAlertsWaiterEnabled')::boolean, true),
    COALESCE(NULLIF(trim(p_payload->>'waiterThemePreference'), ''), 'system')
  )
  ON CONFLICT (restaurant_id) DO UPDATE
    SET
      auto_route_requests_to_assigned_waiter = EXCLUDED.auto_route_requests_to_assigned_waiter,
      fallback_unassigned_to_managers = EXCLUDED.fallback_unassigned_to_managers,
      allow_waiter_self_availability = EXCLUDED.allow_waiter_self_availability,
      allow_staff_self_check_in = EXCLUDED.allow_staff_self_check_in,
      allow_multi_primary_table_assignment = EXCLUDED.allow_multi_primary_table_assignment,
      default_shift_hours = EXCLUDED.default_shift_hours,
      break_grace_minutes = EXCLUDED.break_grace_minutes,
      sound_alerts_waiter_enabled = EXCLUDED.sound_alerts_waiter_enabled,
      waiter_theme_preference = EXCLUDED.waiter_theme_preference,
      version = public.staff_settings.version + 1
  RETURNING * INTO v_row;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'STAFF_SETTINGS_UPDATED',
    'staff_settings',
    v_row.id,
    NULL,
    p_payload
  );

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.update_staff_settings(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_staff_settings(UUID, JSONB) TO authenticated;
