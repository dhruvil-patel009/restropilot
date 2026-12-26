-- Migration: Day 12 Advanced Staff & Waiter Management System Schema (Part 1)
-- Incremental, non-destructive schema extending existing RBAC, invitations, tables, sections,
-- kitchen_ticket_items, service_requests, and notifications without duplicating entities.

-- 1. Safely extend user_role enum to support INVENTORY_MANAGER cleanly alongside KITCHEN_STAFF (Chef)
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'INVENTORY_MANAGER';

-- 2. Day 12 Enums
DO $$ BEGIN
  CREATE TYPE public.staff_department AS ENUM (
    'MANAGEMENT',
    'SERVICE',
    'KITCHEN',
    'CASHIER',
    'INVENTORY',
    'SUPPORT'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.staff_employment_status AS ENUM (
    'ACTIVE',
    'INACTIVE',
    'ON_LEAVE',
    'TERMINATED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.staff_availability_status AS ENUM (
    'AVAILABLE',
    'BUSY',
    'ON_BREAK',
    'OFF_DUTY',
    'INACTIVE'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.shift_type AS ENUM (
    'MORNING',
    'AFTERNOON',
    'EVENING',
    'CUSTOM',
    'SPLIT'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.shift_assignment_status AS ENUM (
    'SCHEDULED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.attendance_status AS ENUM (
    'CHECKED_IN',
    'ON_BREAK',
    'CHECKED_OUT',
    'CORRECTED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.assignment_role_type AS ENUM (
    'PRIMARY',
    'BACKUP'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3. Safely update restaurant_members & restaurant_invitations role constraints using ::text
-- so INVENTORY_MANAGER is permitted while SUPER_ADMIN & CUSTOMER remain strictly blocked.
DO $$
DECLARE
  v_con RECORD;
BEGIN
  FOR v_con IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'restaurant_members'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%KITCHEN_STAFF%'
  LOOP
    EXECUTE format('ALTER TABLE public.restaurant_members DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.restaurant_members
    ADD CONSTRAINT chk_restaurant_members_allowed_roles
    CHECK (role::text IN ('RESTAURANT_ADMIN', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN_STAFF', 'INVENTORY_MANAGER'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
DECLARE
  v_con RECORD;
BEGIN
  FOR v_con IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'restaurant_invitations'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%KITCHEN_STAFF%'
  LOOP
    EXECUTE format('ALTER TABLE public.restaurant_invitations DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.restaurant_invitations
    ADD CONSTRAINT chk_restaurant_invitations_allowed_roles
    CHECK (intended_role::text IN ('RESTAURANT_ADMIN', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN_STAFF', 'INVENTORY_MANAGER'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 4. Reuse & extend restaurant_invitations for employee onboarding metadata & revocation audit
ALTER TABLE public.restaurant_invitations
  ADD COLUMN IF NOT EXISTS department public.staff_department NOT NULL DEFAULT 'SERVICE',
  ADD COLUMN IF NOT EXISTS job_title TEXT,
  ADD COLUMN IF NOT EXISTS employee_code_draft TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS revoked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS revoke_reason TEXT,
  ADD COLUMN IF NOT EXISTS invitation_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_restaurant_invitations_restaurant_status
  ON public.restaurant_invitations (restaurant_id, status, created_at DESC);

-- 5. Reuse & extend service_requests for IN_PROGRESS workflow & assignment tracking
DO $$
DECLARE
  v_con RECORD;
BEGIN
  FOR v_con IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'service_requests'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%ACKNOWLEDGED%'
  LOOP
    EXECUTE format('ALTER TABLE public.service_requests DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.service_requests
    ADD CONSTRAINT chk_service_requests_status_v2
    CHECK (status IN ('PENDING', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'CANCELLED'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.service_requests
  ADD COLUMN IF NOT EXISTS in_progress_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS in_progress_at TIMESTAMPTZ;

DROP INDEX IF EXISTS uq_service_requests_active_session_type;
CREATE UNIQUE INDEX IF NOT EXISTS uq_service_requests_active_session_type
  ON public.service_requests (session_id, request_type)
  WHERE status IN ('PENDING', 'ACKNOWLEDGED', 'IN_PROGRESS');

-- 6. Reuse & extend kitchen_ticket_items for waiter delivery / partial serving confirmation
ALTER TABLE public.kitchen_ticket_items
  ADD COLUMN IF NOT EXISTS served_quantity INTEGER NOT NULL DEFAULT 0 CHECK (served_quantity >= 0),
  ADD COLUMN IF NOT EXISTS served_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS served_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DO $$ BEGIN
  ALTER TABLE public.kitchen_ticket_items
    ADD CONSTRAINT chk_kitchen_ticket_items_served_le_ready
    CHECK (served_quantity <= ready_quantity);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 7. Reuse & extend notifications for categorized alerts & acknowledgements
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS notification_type TEXT NOT NULL DEFAULT 'GENERAL',
  ADD COLUMN IF NOT EXISTS action_url TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
  ON public.notifications (restaurant_id, recipient_user_id, is_read, created_at DESC);

-- 8. Staff Profiles (one tenant-scoped operational profile per restaurant member)
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  employee_code TEXT NOT NULL CHECK (char_length(trim(employee_code)) BETWEEN 2 AND 32),
  display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 1 AND 120),
  phone TEXT,
  avatar_path TEXT,
  department public.staff_department NOT NULL DEFAULT 'SERVICE',
  job_title TEXT,
  joining_date DATE,
  employment_status public.staff_employment_status NOT NULL DEFAULT 'ACTIVE',
  availability_status public.staff_availability_status NOT NULL DEFAULT 'OFF_DUTY',
  availability_note TEXT,
  availability_updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  default_station_id UUID,
  default_section_id UUID,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi', 'gu')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, user_id),
  FOREIGN KEY (restaurant_id, user_id)
    REFERENCES public.restaurant_members(restaurant_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, default_station_id)
    REFERENCES public.kitchen_stations(restaurant_id, id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id, default_section_id)
    REFERENCES public.restaurant_sections(restaurant_id, id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_profiles_employee_code
  ON public.staff_profiles (restaurant_id, lower(trim(employee_code)));

CREATE INDEX IF NOT EXISTS idx_staff_profiles_tenant_dept
  ON public.staff_profiles (restaurant_id, department, employment_status, availability_status);

ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_staff_profiles_updated_at ON public.staff_profiles;
CREATE TRIGGER trg_staff_profiles_updated_at
  BEFORE UPDATE ON public.staff_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_profiles_immutable_tenant ON public.staff_profiles;
CREATE TRIGGER trg_staff_profiles_immutable_tenant
  BEFORE UPDATE ON public.staff_profiles
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- Backfill any existing restaurant_members cleanly without losing data
INSERT INTO public.staff_profiles (
  restaurant_id,
  user_id,
  employee_code,
  display_name,
  phone,
  department,
  employment_status,
  availability_status
)
SELECT
  rm.restaurant_id,
  rm.user_id,
  'EMP-' || upper(substr(replace(rm.id::text, '-', ''), 1, 6)),
  COALESCE(NULLIF(trim(p.full_name), ''), split_part(COALESCE(p.email, 'Staff'), '@', 1)),
  p.phone,
  CASE rm.role::text
    WHEN 'RESTAURANT_ADMIN' THEN 'MANAGEMENT'::public.staff_department
    WHEN 'MANAGER' THEN 'MANAGEMENT'::public.staff_department
    WHEN 'KITCHEN_STAFF' THEN 'KITCHEN'::public.staff_department
    WHEN 'CASHIER' THEN 'CASHIER'::public.staff_department
    WHEN 'INVENTORY_MANAGER' THEN 'INVENTORY'::public.staff_department
    ELSE 'SERVICE'::public.staff_department
  END,
  CASE WHEN rm.is_active THEN 'ACTIVE'::public.staff_employment_status ELSE 'INACTIVE'::public.staff_employment_status END,
  CASE WHEN rm.is_active THEN 'OFF_DUTY'::public.staff_availability_status ELSE 'INACTIVE'::public.staff_availability_status END
FROM public.restaurant_members rm
LEFT JOIN public.profiles p ON p.id = rm.user_id
ON CONFLICT (restaurant_id, user_id) DO NOTHING;

-- 9. Staff Shifts (Templates supporting Morning, Afternoon, Evening, Custom, Split & Overnight)
CREATE TABLE IF NOT EXISTS public.staff_shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  shift_name TEXT NOT NULL CHECK (char_length(trim(shift_name)) BETWEEN 2 AND 80),
  shift_type public.shift_type NOT NULL DEFAULT 'CUSTOM',
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  break_minutes INTEGER NOT NULL DEFAULT 30 CHECK (break_minutes BETWEEN 0 AND 240),
  is_overnight BOOLEAN NOT NULL DEFAULT false,
  days_of_week SMALLINT[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}'::smallint[],
  color_hex TEXT NOT NULL DEFAULT '#8B5CF6' CHECK (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_staff_shifts_restaurant_active
  ON public.staff_shifts (restaurant_id, is_active, start_time)
  WHERE deleted_at IS NULL;

ALTER TABLE public.staff_shifts ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_staff_shifts_updated_at ON public.staff_shifts;
CREATE TRIGGER trg_staff_shifts_updated_at
  BEFORE UPDATE ON public.staff_shifts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_shifts_immutable_tenant ON public.staff_shifts;
CREATE TRIGGER trg_staff_shifts_immutable_tenant
  BEFORE UPDATE ON public.staff_shifts
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 10. Staff Shift Assignments (Daily & Weekly Roster with UTC window conflict enforcement)
CREATE TABLE IF NOT EXISTS public.staff_shift_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  shift_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shift_date DATE NOT NULL,
  department public.staff_department NOT NULL DEFAULT 'SERVICE',
  starts_at_utc TIMESTAMPTZ NOT NULL,
  ends_at_utc TIMESTAMPTZ NOT NULL,
  is_overnight BOOLEAN NOT NULL DEFAULT false,
  planned_break_minutes INTEGER NOT NULL DEFAULT 30 CHECK (planned_break_minutes BETWEEN 0 AND 240),
  status public.shift_assignment_status NOT NULL DEFAULT 'SCHEDULED',
  notes TEXT,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (ends_at_utc > starts_at_utc),
  UNIQUE (restaurant_id, id),
  FOREIGN KEY (restaurant_id, shift_id)
    REFERENCES public.staff_shifts(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, user_id)
    REFERENCES public.restaurant_members(restaurant_id, user_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_staff_shift_assignments_date
  ON public.staff_shift_assignments (restaurant_id, shift_date, user_id, starts_at_utc);

ALTER TABLE public.staff_shift_assignments ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_staff_shift_assignments_updated_at ON public.staff_shift_assignments;
CREATE TRIGGER trg_staff_shift_assignments_updated_at
  BEFORE UPDATE ON public.staff_shift_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_shift_assignments_immutable_tenant ON public.staff_shift_assignments;
CREATE TRIGGER trg_staff_shift_assignments_immutable_tenant
  BEFORE UPDATE ON public.staff_shift_assignments
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 11. Staff Attendance (Trusted server check-in/out & break timestamps; zero biometrics/GPS)
CREATE TABLE IF NOT EXISTS public.staff_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shift_assignment_id UUID,
  shift_date DATE NOT NULL,
  status public.attendance_status NOT NULL DEFAULT 'CHECKED_IN',
  check_in_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  check_out_at TIMESTAMPTZ,
  break_started_at TIMESTAMPTZ,
  total_break_minutes INTEGER NOT NULL DEFAULT 0 CHECK (total_break_minutes >= 0),
  total_worked_minutes INTEGER CHECK (total_worked_minutes IS NULL OR total_worked_minutes >= 0),
  notes TEXT,
  corrected_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  correction_reason TEXT,
  corrected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (check_out_at IS NULL OR check_out_at > check_in_at),
  FOREIGN KEY (restaurant_id, user_id)
    REFERENCES public.restaurant_members(restaurant_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, shift_assignment_id)
    REFERENCES public.staff_shift_assignments(restaurant_id, id) ON DELETE SET NULL
);

-- Prevents duplicate concurrent active attendance check-ins per staff member cleanly
CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_attendance_one_active_session
  ON public.staff_attendance (restaurant_id, user_id)
  WHERE check_out_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_staff_attendance_date
  ON public.staff_attendance (restaurant_id, shift_date DESC, check_in_at DESC);

ALTER TABLE public.staff_attendance ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_staff_attendance_updated_at ON public.staff_attendance;
CREATE TRIGGER trg_staff_attendance_updated_at
  BEFORE UPDATE ON public.staff_attendance
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_attendance_immutable_tenant ON public.staff_attendance;
CREATE TRIGGER trg_staff_attendance_immutable_tenant
  BEFORE UPDATE ON public.staff_attendance
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 12. Section Assignments (Waiter Primary / Backup per Restaurant Section)
CREATE TABLE IF NOT EXISTS public.staff_section_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  floor_id UUID NOT NULL,
  section_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assignment_role public.assignment_role_type NOT NULL DEFAULT 'PRIMARY',
  shift_assignment_id UUID,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  effective_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  unassigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  unassigned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, floor_id)
    REFERENCES public.restaurant_floors(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, section_id)
    REFERENCES public.restaurant_sections(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, user_id)
    REFERENCES public.restaurant_members(restaurant_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, shift_assignment_id)
    REFERENCES public.staff_shift_assignments(restaurant_id, id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_section_primary_active
  ON public.staff_section_assignments (restaurant_id, section_id)
  WHERE is_active = true AND assignment_role = 'PRIMARY';

CREATE INDEX IF NOT EXISTS idx_staff_section_assignments_active
  ON public.staff_section_assignments (restaurant_id, user_id, is_active);

ALTER TABLE public.staff_section_assignments ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_staff_section_assignments_updated_at ON public.staff_section_assignments;
CREATE TRIGGER trg_staff_section_assignments_updated_at
  BEFORE UPDATE ON public.staff_section_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_section_assignments_immutable_tenant ON public.staff_section_assignments;
CREATE TRIGGER trg_staff_section_assignments_immutable_tenant
  BEFORE UPDATE ON public.staff_section_assignments
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 13. Table Assignments (Waiter Primary / Backup per Dining Table, preserving full history)
CREATE TABLE IF NOT EXISTS public.staff_table_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assignment_role public.assignment_role_type NOT NULL DEFAULT 'PRIMARY',
  shift_assignment_id UUID,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  effective_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  unassigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  unassigned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, table_id)
    REFERENCES public.restaurant_tables(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, user_id)
    REFERENCES public.restaurant_members(restaurant_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, shift_assignment_id)
    REFERENCES public.staff_shift_assignments(restaurant_id, id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_table_primary_active
  ON public.staff_table_assignments (restaurant_id, table_id)
  WHERE is_active = true AND assignment_role = 'PRIMARY';

CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_table_user_role_active
  ON public.staff_table_assignments (restaurant_id, table_id, user_id, assignment_role)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_staff_table_assignments_user
  ON public.staff_table_assignments (restaurant_id, user_id, is_active);

ALTER TABLE public.staff_table_assignments ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_staff_table_assignments_updated_at ON public.staff_table_assignments;
CREATE TRIGGER trg_staff_table_assignments_updated_at
  BEFORE UPDATE ON public.staff_table_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_table_assignments_immutable_tenant ON public.staff_table_assignments;
CREATE TRIGGER trg_staff_table_assignments_immutable_tenant
  BEFORE UPDATE ON public.staff_table_assignments
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 14. Append-Only Operational Staff Activity Logs
CREATE TABLE IF NOT EXISTS public.staff_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  activity_type TEXT NOT NULL CHECK (char_length(trim(activity_type)) >= 3),
  entity_type TEXT NOT NULL CHECK (char_length(trim(entity_type)) >= 2),
  entity_id UUID,
  summary TEXT NOT NULL CHECK (char_length(trim(summary)) >= 2),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_staff_activity_logs_recent
  ON public.staff_activity_logs (restaurant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_staff_activity_logs_user
  ON public.staff_activity_logs (restaurant_id, user_id, created_at DESC);

ALTER TABLE public.staff_activity_logs ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_staff_activity_logs_immutable ON public.staff_activity_logs;
CREATE TRIGGER trg_staff_activity_logs_immutable
  BEFORE UPDATE OR DELETE ON public.staff_activity_logs
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_append_only_mutation();

-- 15. Staff & Waiter Operational Settings per Restaurant
CREATE TABLE IF NOT EXISTS public.staff_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
  auto_route_requests_to_assigned_waiter BOOLEAN NOT NULL DEFAULT true,
  fallback_unassigned_to_managers BOOLEAN NOT NULL DEFAULT true,
  allow_waiter_self_availability BOOLEAN NOT NULL DEFAULT true,
  allow_staff_self_check_in BOOLEAN NOT NULL DEFAULT true,
  allow_multi_primary_table_assignment BOOLEAN NOT NULL DEFAULT false,
  default_shift_hours NUMERIC(4,2) NOT NULL DEFAULT 8.00 CHECK (default_shift_hours BETWEEN 1.00 AND 16.00),
  break_grace_minutes INTEGER NOT NULL DEFAULT 15 CHECK (break_grace_minutes BETWEEN 0 AND 120),
  sound_alerts_waiter_enabled BOOLEAN NOT NULL DEFAULT true,
  waiter_theme_preference TEXT NOT NULL DEFAULT 'system'
    CHECK (waiter_theme_preference IN ('orbit-dark', 'ivory-luxe', 'midnight-ocean', 'royal-graphite', 'system')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.staff_settings ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_staff_settings_updated_at ON public.staff_settings;
CREATE TRIGGER trg_staff_settings_updated_at
  BEFORE UPDATE ON public.staff_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_settings_immutable_tenant ON public.staff_settings;
CREATE TRIGGER trg_staff_settings_immutable_tenant
  BEFORE UPDATE ON public.staff_settings
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

INSERT INTO public.staff_settings (restaurant_id)
SELECT id FROM public.restaurants WHERE deleted_at IS NULL
ON CONFLICT (restaurant_id) DO NOTHING;
