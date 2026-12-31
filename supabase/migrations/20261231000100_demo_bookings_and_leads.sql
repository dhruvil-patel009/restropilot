-- RestroPilot Live Demo Booking, 7-Day Free Trial, Contact Enquiry & Lead Management System
-- Additive migration: preserves all existing tables, tenants, RBAC, and operational data.

BEGIN;

-- 1. Enums
DO $$ BEGIN
  CREATE TYPE public.demo_request_type AS ENUM ('LIVE_DEMO', 'FREE_TRIAL', 'CONTACT_ENQUIRY');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.demo_booking_status AS ENUM (
    'PENDING',
    'CONTACTED',
    'CONFIRMED',
    'RESCHEDULED',
    'COMPLETED',
    'FOLLOW_UP',
    'TRIAL_ACTIVE',
    'CONVERTED',
    'NOT_INTERESTED',
    'CANCELLED',
    'NO_SHOW'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Concurrency-safe booking reference sequences
CREATE SEQUENCE IF NOT EXISTS public.demo_booking_ref_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public.trial_booking_ref_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public.enquiry_booking_ref_seq START WITH 1 INCREMENT BY 1;

CREATE OR REPLACE FUNCTION public.generate_demo_booking_reference(
  p_request_type public.demo_request_type,
  p_ts TIMESTAMPTZ DEFAULT timezone('utc', now())
)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_year TEXT := to_char(p_ts AT TIME ZONE 'Asia/Kolkata', 'YYYY');
  v_seq BIGINT;
  v_prefix TEXT;
BEGIN
  IF p_request_type = 'FREE_TRIAL' THEN
    v_seq := nextval('public.trial_booking_ref_seq');
    v_prefix := 'RP-TRIAL-';
  ELSIF p_request_type = 'CONTACT_ENQUIRY' THEN
    v_seq := nextval('public.enquiry_booking_ref_seq');
    v_prefix := 'RP-ENQ-';
  ELSE
    v_seq := nextval('public.demo_booking_ref_seq');
    v_prefix := 'RP-DEMO-';
  END IF;

  RETURN v_prefix || v_year || '-' || lpad(v_seq::text, 6, '0');
END;
$$;

-- 3. Core demo_bookings table
CREATE TABLE IF NOT EXISTS public.demo_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference TEXT NOT NULL UNIQUE,
  request_type public.demo_request_type NOT NULL DEFAULT 'LIVE_DEMO',
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 100),
  restaurant_name TEXT NOT NULL CHECK (char_length(trim(restaurant_name)) BETWEEN 2 AND 150),
  phone TEXT NOT NULL CHECK (phone ~ '^\+91[6-9][0-9]{9}$'),
  email TEXT CHECK (email IS NULL OR email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  city TEXT NOT NULL CHECK (char_length(trim(city)) BETWEEN 2 AND 80),
  state TEXT,
  business_type TEXT NOT NULL CHECK (char_length(trim(business_type)) BETWEEN 2 AND 60),
  table_range TEXT,
  preferred_date DATE,
  preferred_start_at TIMESTAMPTZ,
  preferred_end_at TIMESTAMPTZ,
  preferred_slot_label TEXT,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  preferred_language TEXT NOT NULL DEFAULT 'English' CHECK (preferred_language IN ('Gujarati', 'Hindi', 'English')),
  interested_plan TEXT,
  message TEXT CHECK (message IS NULL OR char_length(message) <= 1000),
  status public.demo_booking_status NOT NULL DEFAULT 'PENDING',
  source TEXT NOT NULL DEFAULT 'website',
  idempotency_key TEXT UNIQUE,
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  confirmed_start_at TIMESTAMPTZ,
  confirmed_end_at TIMESTAMPTZ,
  meeting_url TEXT,
  next_follow_up_at TIMESTAMPTZ,
  trial_starts_at TIMESTAMPTZ,
  trial_ends_at TIMESTAMPTZ,
  converted_restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE SET NULL,
  consent_accepted_at TIMESTAMPTZ NOT NULL,
  consent_version TEXT NOT NULL DEFAULT 'v1.0',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  archived_at TIMESTAMPTZ
);

CREATE TRIGGER trg_demo_bookings_updated_at
  BEFORE UPDATE ON public.demo_bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_demo_bookings_reference ON public.demo_bookings (booking_reference);
CREATE INDEX IF NOT EXISTS idx_demo_bookings_status ON public.demo_bookings (status) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_demo_bookings_created_at ON public.demo_bookings (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_demo_bookings_preferred_date ON public.demo_bookings (preferred_date);
CREATE INDEX IF NOT EXISTS idx_demo_bookings_confirmed_start ON public.demo_bookings (confirmed_start_at);
CREATE INDEX IF NOT EXISTS idx_demo_bookings_follow_up ON public.demo_bookings (next_follow_up_at);
CREATE INDEX IF NOT EXISTS idx_demo_bookings_assigned_to ON public.demo_bookings (assigned_to);
CREATE INDEX IF NOT EXISTS idx_demo_bookings_phone ON public.demo_bookings (phone);
CREATE INDEX IF NOT EXISTS idx_demo_bookings_email_lower ON public.demo_bookings (lower(email)) WHERE email IS NOT NULL;

-- 4. Activity timeline
CREATE TABLE IF NOT EXISTS public.demo_booking_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.demo_bookings(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  previous_status public.demo_booking_status,
  new_status public.demo_booking_status,
  description TEXT NOT NULL,
  performed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_demo_booking_activities_booking ON public.demo_booking_activities (booking_id, created_at DESC);

-- 5. Private internal notes
CREATE TABLE IF NOT EXISTS public.demo_booking_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.demo_bookings(id) ON DELETE CASCADE,
  note TEXT NOT NULL CHECK (char_length(trim(note)) BETWEEN 1 AND 2000),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_demo_booking_notes_updated_at
  BEFORE UPDATE ON public.demo_booking_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_demo_booking_notes_booking ON public.demo_booking_notes (booking_id, created_at DESC);

-- 6. Demo availability rules (IST working days & time slots)
CREATE TABLE IF NOT EXISTS public.demo_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday .. 6=Saturday
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  capacity INTEGER NOT NULL DEFAULT 2 CHECK (capacity BETWEEN 1 AND 20),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (day_of_week, start_time, end_time)
);

CREATE TRIGGER trg_demo_availability_updated_at
  BEFORE UPDATE ON public.demo_availability
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed default Mon-Sat (1..6) IST slots if empty
INSERT INTO public.demo_availability (day_of_week, start_time, end_time, timezone, capacity, is_active)
SELECT d, s.start_t::time, s.end_t::time, 'Asia/Kolkata', 2, true
FROM generate_series(1, 6) AS d
CROSS JOIN (VALUES
  ('10:00', '11:00'),
  ('11:00', '12:00'),
  ('12:00', '13:00'),
  ('14:00', '15:00'),
  ('15:00', '16:00'),
  ('16:00', '17:00'),
  ('17:00', '18:00')
) AS s(start_t, end_t)
ON CONFLICT (day_of_week, start_time, end_time) DO NOTHING;

-- 7. Blocked / unavailable dates
CREATE TABLE IF NOT EXISTS public.demo_unavailable_dates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unavailable_date DATE NOT NULL UNIQUE,
  reason TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 8. Retryable Notification & Email Outbox
CREATE TABLE IF NOT EXISTS public.demo_notification_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.demo_bookings(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL,
  delivery_channel TEXT NOT NULL DEFAULT 'EMAIL',
  recipient TEXT,
  subject TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  delivery_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (delivery_status IN ('PENDING', 'SENT', 'FAILED', 'SKIPPED')),
  last_error TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_demo_notification_outbox_booking ON public.demo_notification_outbox (booking_id, created_at DESC);

-- 9. Submission rate-limiting buckets (server-side only)
CREATE TABLE IF NOT EXISTS public.demo_submission_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  attempt_count INTEGER NOT NULL DEFAULT 1,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 10. Row Level Security (strict isolation)
ALTER TABLE public.demo_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_booking_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_booking_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_unavailable_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_notification_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_submission_rate_limits ENABLE ROW LEVEL SECURITY;

-- Super Admin policies (via existing trusted is_platform_admin())
CREATE POLICY "Platform admins manage demo_bookings"
  ON public.demo_bookings FOR ALL
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE POLICY "Platform admins manage demo_booking_activities"
  ON public.demo_booking_activities FOR ALL
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE POLICY "Platform admins manage demo_booking_notes"
  ON public.demo_booking_notes FOR ALL
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE POLICY "Platform admins manage demo_availability"
  ON public.demo_availability FOR ALL
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE POLICY "Platform admins manage demo_unavailable_dates"
  ON public.demo_unavailable_dates FOR ALL
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE POLICY "Platform admins manage demo_notification_outbox"
  ON public.demo_notification_outbox FOR ALL
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- Sanitized public availability RPC (no PII exposed)
CREATE OR REPLACE FUNCTION public.get_public_demo_slot_availability(p_date DATE)
RETURNS TABLE (
  slot_id UUID,
  start_time TEXT,
  end_time TEXT,
  capacity INTEGER,
  booked_count INTEGER,
  is_available BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_dow SMALLINT := EXTRACT(DOW FROM p_date)::SMALLINT;
  v_blocked BOOLEAN;
  v_now_ist TIMESTAMPTZ := timezone('Asia/Kolkata', now());
  v_today_ist DATE := v_now_ist::DATE;
  v_current_time_ist TIME := v_now_ist::TIME;
BEGIN
  IF p_date < v_today_ist THEN
    RETURN;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.demo_unavailable_dates WHERE unavailable_date = p_date
  ) INTO v_blocked;

  IF v_blocked THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    a.id AS slot_id,
    to_char(a.start_time, 'HH24:MI') AS start_time,
    to_char(a.end_time, 'HH24:MI') AS end_time,
    a.capacity,
    COALESCE((
      SELECT count(*)::INTEGER
      FROM public.demo_bookings b
      WHERE b.archived_at IS NULL
        AND b.status IN ('CONFIRMED', 'RESCHEDULED')
        AND b.confirmed_start_at IS NOT NULL
        AND (b.confirmed_start_at AT TIME ZONE 'Asia/Kolkata')::DATE = p_date
        AND (b.confirmed_start_at AT TIME ZONE 'Asia/Kolkata')::TIME = a.start_time
    ), 0) AS booked_count,
    (
      a.is_active
      AND (p_date > v_today_ist OR a.start_time > v_current_time_ist)
      AND COALESCE((
        SELECT count(*)::INTEGER
        FROM public.demo_bookings b
        WHERE b.archived_at IS NULL
          AND b.status IN ('CONFIRMED', 'RESCHEDULED')
          AND b.confirmed_start_at IS NOT NULL
          AND (b.confirmed_start_at AT TIME ZONE 'Asia/Kolkata')::DATE = p_date
          AND (b.confirmed_start_at AT TIME ZONE 'Asia/Kolkata')::TIME = a.start_time
      ), 0) < a.capacity
    ) AS is_available
  FROM public.demo_availability a
  WHERE a.day_of_week = v_dow
    AND a.is_active = true
  ORDER BY a.start_time ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_demo_slot_availability(DATE) TO anon, authenticated;

-- Transaction-safe Super Admin confirm / reschedule RPC with capacity guard
CREATE OR REPLACE FUNCTION public.confirm_or_reschedule_demo_booking(
  p_booking_id UUID,
  p_start_at TIMESTAMPTZ,
  p_end_at TIMESTAMPTZ,
  p_meeting_url TEXT DEFAULT NULL,
  p_new_status public.demo_booking_status DEFAULT 'CONFIRMED',
  p_actor_user_id UUID DEFAULT auth.uid()
)
RETURNS public.demo_bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_booking public.demo_bookings%ROWTYPE;
  v_date_ist DATE;
  v_time_ist TIME;
  v_dow SMALLINT;
  v_capacity INTEGER;
  v_existing_count INTEGER;
  v_is_blocked BOOLEAN;
BEGIN
  IF NOT public.is_platform_admin() AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: Super Admin required' USING ERRCODE = '42501';
  END IF;

  IF p_new_status NOT IN ('CONFIRMED', 'RESCHEDULED') THEN
    RAISE EXCEPTION 'Invalid status for scheduling' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_booking FROM public.demo_bookings WHERE id = p_booking_id FOR UPDATE;
  IF v_booking.id IS NULL THEN
    RAISE EXCEPTION 'Booking not found' USING ERRCODE = 'P0002';
  END IF;

  v_date_ist := (p_start_at AT TIME ZONE 'Asia/Kolkata')::DATE;
  v_time_ist := (p_start_at AT TIME ZONE 'Asia/Kolkata')::TIME;
  v_dow := EXTRACT(DOW FROM v_date_ist)::SMALLINT;

  SELECT EXISTS (
    SELECT 1 FROM public.demo_unavailable_dates WHERE unavailable_date = v_date_ist
  ) INTO v_is_blocked;
  IF v_is_blocked THEN
    RAISE EXCEPTION 'Selected date is marked unavailable' USING ERRCODE = '22023';
  END IF;

  SELECT capacity INTO v_capacity
  FROM public.demo_availability
  WHERE day_of_week = v_dow
    AND start_time = v_time_ist
    AND is_active = true
  LIMIT 1;

  IF v_capacity IS NULL THEN
    v_capacity := 2; -- Fallback if admin schedules custom time outside template
  END IF;

  SELECT count(*)::INTEGER INTO v_existing_count
  FROM public.demo_bookings
  WHERE id <> p_booking_id
    AND archived_at IS NULL
    AND status IN ('CONFIRMED', 'RESCHEDULED')
    AND confirmed_start_at = p_start_at;

  IF v_existing_count >= v_capacity THEN
    RAISE EXCEPTION 'Selected time slot is at full capacity (%/% booked)', v_existing_count, v_capacity USING ERRCODE = '23505';
  END IF;

  UPDATE public.demo_bookings
  SET
    status = p_new_status,
    confirmed_start_at = p_start_at,
    confirmed_end_at = p_end_at,
    meeting_url = COALESCE(NULLIF(trim(COALESCE(p_meeting_url, '')), ''), meeting_url),
    assigned_to = COALESCE(assigned_to, p_actor_user_id)
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.demo_booking_activities (
    booking_id, action_type, previous_status, new_status, description, performed_by
  )
  VALUES (
    p_booking_id,
    CASE WHEN p_new_status = 'RESCHEDULED' THEN 'DEMO_RESCHEDULED' ELSE 'DEMO_CONFIRMED' END,
    v_booking.status,
    p_new_status,
    'Scheduled for ' || to_char(p_start_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY HH12:MI AM') || ' IST',
    p_actor_user_id
  );

  RETURN v_booking;
END;
$$;

GRANT EXECUTE ON FUNCTION public.confirm_or_reschedule_demo_booking(UUID, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, public.demo_booking_status, UUID) TO authenticated;

COMMIT;
