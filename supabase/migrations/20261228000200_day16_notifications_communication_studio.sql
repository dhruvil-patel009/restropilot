-- Migration: Day 16 Advanced Notifications, Realtime Alerts & Communication Automation Studio
-- Incremental, non-destructive migration reusing existing public.notifications and public.push_subscriptions.

-- 1. Extend notification_channel enum safely (cannot use new enum values in same txn for defaults, so keep IN_APP default)
ALTER TYPE public.notification_channel ADD VALUE IF NOT EXISTS 'WEB_PUSH';
ALTER TYPE public.notification_channel ADD VALUE IF NOT EXISTS 'EMAIL';
ALTER TYPE public.notification_channel ADD VALUE IF NOT EXISTS 'DESKTOP';
ALTER TYPE public.notification_channel ADD VALUE IF NOT EXISTS 'MOBILE_PUSH';

-- 2. Day 16 Enums
DO $$ BEGIN
  CREATE TYPE public.notification_priority AS ENUM ('LOW', 'NORMAL', 'HIGH', 'CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.notification_category AS ENUM (
    'ORDERS', 'KITCHEN', 'WAITER', 'BILLING', 'INVENTORY', 'STAFF', 'REPORTS', 'SUBSCRIPTION', 'SYSTEM'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.delivery_job_status AS ENUM (
    'PENDING', 'PROCESSING', 'PROVIDER_ACCEPTED', 'DELIVERED', 'FAILED', 'RETRY_SCHEDULED', 'CANCELLED', 'DEAD_LETTER'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3. Notification Events (Transactional Outbox)
CREATE TABLE IF NOT EXISTS public.notification_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (char_length(trim(event_type)) >= 3),
  category public.notification_category NOT NULL DEFAULT 'SYSTEM',
  priority public.notification_priority NOT NULL DEFAULT 'NORMAL',
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  entity_type TEXT,
  entity_id UUID,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.notification_events ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS idx_notification_events_idempotency
  ON public.notification_events (restaurant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notification_events_restaurant_created
  ON public.notification_events (restaurant_id, created_at DESC);

-- 4. Extend existing public.notifications
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES public.notification_events(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS category public.notification_category NOT NULL DEFAULT 'SYSTEM',
  ADD COLUMN IF NOT EXISTS priority public.notification_priority NOT NULL DEFAULT 'NORMAL',
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_recipient_idempotency
  ON public.notifications (restaurant_id, recipient_user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_inbox_query
  ON public.notifications (restaurant_id, recipient_user_id, is_archived, is_read, created_at DESC);

-- 5. Extend existing public.push_subscriptions
ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS user_agent TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());

-- 6. Future Mobile & Desktop Device Tokens
CREATE TABLE IF NOT EXISTS public.device_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('ANDROID', 'IOS', 'DESKTOP')),
  token TEXT NOT NULL CHECK (char_length(trim(token)) >= 8),
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_used_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, platform, token)
);

ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_device_tokens_updated_at ON public.device_tokens;
CREATE TRIGGER trg_device_tokens_updated_at
  BEFORE UPDATE ON public.device_tokens
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Multilingual Notification Templates
CREATE TABLE IF NOT EXISTS public.notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  event_type TEXT NOT NULL,
  channel public.notification_channel NOT NULL DEFAULT 'IN_APP',
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'gu')),
  title_template TEXT NOT NULL CHECK (char_length(trim(title_template)) >= 1),
  body_template TEXT NOT NULL CHECK (char_length(trim(body_template)) >= 1),
  version INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, event_type, channel, language)
);

ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_notification_templates_updated_at ON public.notification_templates;
CREATE TRIGGER trg_notification_templates_updated_at
  BEFORE UPDATE ON public.notification_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Communication Automation Rules
CREATE TABLE IF NOT EXISTS public.notification_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  trigger_event TEXT NOT NULL,
  conditions JSONB NOT NULL DEFAULT '{}'::jsonb,
  recipient_strategy TEXT NOT NULL CHECK (recipient_strategy IN (
    'ASSIGNED_WAITER', 'KITCHEN_STAFF', 'CASHIER', 'MANAGER', 'RESTAURANT_ADMIN', 'INVENTORY_MANAGER', 'CUSTOMER_SESSION'
  )),
  channel public.notification_channel NOT NULL DEFAULT 'IN_APP',
  template_id UUID REFERENCES public.notification_templates(id) ON DELETE SET NULL,
  delay_seconds INTEGER NOT NULL DEFAULT 0 CHECK (delay_seconds BETWEEN 0 AND 86400),
  cooldown_seconds INTEGER NOT NULL DEFAULT 60 CHECK (cooldown_seconds BETWEEN 0 AND 86400),
  respect_quiet_hours BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.notification_rules ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_notification_rules_updated_at ON public.notification_rules;
CREATE TRIGGER trg_notification_rules_updated_at
  BEFORE UPDATE ON public.notification_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. User Notification Preferences
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT true,
  web_push_enabled BOOLEAN NOT NULL DEFAULT false,
  email_enabled BOOLEAN NOT NULL DEFAULT true,
  desktop_enabled BOOLEAN NOT NULL DEFAULT true,
  sound_enabled BOOLEAN NOT NULL DEFAULT true,
  sound_volume SMALLINT NOT NULL DEFAULT 70 CHECK (sound_volume BETWEEN 0 AND 100),
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi', 'gu')),
  quiet_hours_start TEXT,
  quiet_hours_end TEXT,
  category_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  report_subscriptions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, user_id)
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_notification_preferences_updated_at ON public.notification_preferences;
CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. Scheduled Reports & Subscription Reminders
CREATE TABLE IF NOT EXISTS public.scheduled_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  report_type TEXT NOT NULL CHECK (report_type IN (
    'DAILY_SALES', 'WEEKLY_BUSINESS', 'MONTHLY_PERFORMANCE', 'INVENTORY_HEALTH', 'OUTSTANDING_PAYMENTS', 'SUBSCRIPTION_REMINDER'
  )),
  schedule_cron TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  channel public.notification_channel NOT NULL DEFAULT 'IN_APP',
  recipient_roles TEXT[] NOT NULL DEFAULT ARRAY['RESTAURANT_ADMIN']::TEXT[],
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  last_run_at TIMESTAMPTZ,
  next_run_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.scheduled_notifications ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_scheduled_notifications_updated_at ON public.scheduled_notifications;
CREATE TRIGGER trg_scheduled_notifications_updated_at
  BEFORE UPDATE ON public.scheduled_notifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. Durable Delivery Queue & Sanitized Logs
CREATE TABLE IF NOT EXISTS public.notification_delivery_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE,
  event_id UUID REFERENCES public.notification_events(id) ON DELETE CASCADE,
  notification_id UUID REFERENCES public.notifications(id) ON DELETE SET NULL,
  channel public.notification_channel NOT NULL,
  recipient_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  recipient_target TEXT,
  status public.delivery_job_status NOT NULL DEFAULT 'PENDING',
  retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  max_retries INTEGER NOT NULL DEFAULT 3 CHECK (max_retries BETWEEN 0 AND 10),
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  locked_by TEXT,
  lease_expires_at TIMESTAMPTZ,
  idempotency_key TEXT,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.notification_delivery_jobs ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS idx_delivery_jobs_idempotency
  ON public.notification_delivery_jobs (restaurant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_delivery_jobs_queue_poll
  ON public.notification_delivery_jobs (status, next_attempt_at ASC);

DROP TRIGGER IF EXISTS trg_delivery_jobs_updated_at ON public.notification_delivery_jobs;
CREATE TRIGGER trg_delivery_jobs_updated_at
  BEFORE UPDATE ON public.notification_delivery_jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.notification_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES public.notification_delivery_jobs(id) ON DELETE CASCADE,
  channel public.notification_channel NOT NULL,
  status public.delivery_job_status NOT NULL,
  provider_name TEXT NOT NULL DEFAULT 'internal',
  provider_message_id TEXT,
  sanitized_error TEXT,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.notification_delivery_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_delivery_logs_restaurant_attempted
  ON public.notification_delivery_logs (restaurant_id, attempted_at DESC);

-- 12. Tenant Communication Settings
CREATE TABLE IF NOT EXISTS public.communication_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
  enabled_channels TEXT[] NOT NULL DEFAULT ARRAY['IN_APP', 'WEB_PUSH']::TEXT[],
  sender_display_name TEXT NOT NULL DEFAULT 'RestroPilot Alerts',
  default_language TEXT NOT NULL DEFAULT 'en' CHECK (default_language IN ('en', 'hi', 'gu')),
  max_retries INTEGER NOT NULL DEFAULT 3 CHECK (max_retries BETWEEN 1 AND 5),
  receipt_sharing_enabled BOOLEAN NOT NULL DEFAULT true,
  whatsapp_manual_share_enabled BOOLEAN NOT NULL DEFAULT true,
  sound_defaults JSONB NOT NULL DEFAULT '{"new_order":true,"kitchen_ready":true,"service_request":true}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.communication_settings ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_communication_settings_updated_at ON public.communication_settings;
CREATE TRIGGER trg_communication_settings_updated_at
  BEFORE UPDATE ON public.communication_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 13. RLS Policies (Strict Multi-Tenant Isolation)
DROP POLICY IF EXISTS notification_events_select_scoped ON public.notification_events;
CREATE POLICY notification_events_select_scoped
  ON public.notification_events FOR SELECT TO authenticated
  USING (
    (restaurant_id IS NULL AND public.is_platform_admin())
    OR (restaurant_id IS NOT NULL AND public.is_restaurant_member(restaurant_id))
  );

DROP POLICY IF EXISTS device_tokens_own ON public.device_tokens;
CREATE POLICY device_tokens_own
  ON public.device_tokens FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.is_restaurant_member(restaurant_id))
  WITH CHECK (auth.uid() = user_id AND public.is_restaurant_member(restaurant_id));

DROP POLICY IF EXISTS notification_templates_select_member ON public.notification_templates;
CREATE POLICY notification_templates_select_member
  ON public.notification_templates FOR SELECT TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

DROP POLICY IF EXISTS notification_templates_write_admin ON public.notification_templates;
CREATE POLICY notification_templates_write_admin
  ON public.notification_templates FOR ALL TO authenticated
  USING (public.has_permission(restaurant_id, 'restaurant.update'))
  WITH CHECK (public.has_permission(restaurant_id, 'restaurant.update'));

DROP POLICY IF EXISTS notification_rules_select_member ON public.notification_rules;
CREATE POLICY notification_rules_select_member
  ON public.notification_rules FOR SELECT TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

DROP POLICY IF EXISTS notification_rules_write_admin ON public.notification_rules;
CREATE POLICY notification_rules_write_admin
  ON public.notification_rules FOR ALL TO authenticated
  USING (public.has_permission(restaurant_id, 'restaurant.update'))
  WITH CHECK (public.has_permission(restaurant_id, 'restaurant.update'));

DROP POLICY IF EXISTS notification_preferences_own ON public.notification_preferences;
CREATE POLICY notification_preferences_own
  ON public.notification_preferences FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.is_restaurant_member(restaurant_id))
  WITH CHECK (auth.uid() = user_id AND public.is_restaurant_member(restaurant_id));

DROP POLICY IF EXISTS scheduled_notifications_select_scoped ON public.scheduled_notifications;
CREATE POLICY scheduled_notifications_select_scoped
  ON public.scheduled_notifications FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'report.read') OR public.has_permission(restaurant_id, 'restaurant.update'));

DROP POLICY IF EXISTS scheduled_notifications_write_scoped ON public.scheduled_notifications;
CREATE POLICY scheduled_notifications_write_scoped
  ON public.scheduled_notifications FOR ALL TO authenticated
  USING (public.has_permission(restaurant_id, 'restaurant.update'))
  WITH CHECK (public.has_permission(restaurant_id, 'restaurant.update'));

DROP POLICY IF EXISTS delivery_jobs_select_scoped ON public.notification_delivery_jobs;
CREATE POLICY delivery_jobs_select_scoped
  ON public.notification_delivery_jobs FOR SELECT TO authenticated
  USING (
    (restaurant_id IS NULL AND public.is_platform_admin())
    OR (restaurant_id IS NOT NULL AND (public.has_permission(restaurant_id, 'restaurant.update') OR public.is_platform_admin()))
  );

DROP POLICY IF EXISTS delivery_logs_select_scoped ON public.notification_delivery_logs;
CREATE POLICY delivery_logs_select_scoped
  ON public.notification_delivery_logs FOR SELECT TO authenticated
  USING (
    (restaurant_id IS NULL AND public.is_platform_admin())
    OR (restaurant_id IS NOT NULL AND (public.has_permission(restaurant_id, 'restaurant.update') OR public.is_platform_admin()))
  );

DROP POLICY IF EXISTS communication_settings_select_member ON public.communication_settings;
CREATE POLICY communication_settings_select_member
  ON public.communication_settings FOR SELECT TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

DROP POLICY IF EXISTS communication_settings_write_admin ON public.communication_settings;
CREATE POLICY communication_settings_write_admin
  ON public.communication_settings FOR ALL TO authenticated
  USING (public.has_permission(restaurant_id, 'restaurant.update'))
  WITH CHECK (public.has_permission(restaurant_id, 'restaurant.update'));

-- 14. Secure Notification State & Retry RPCs
CREATE OR REPLACE FUNCTION public.update_notification_read_state(
  p_restaurant_id UUID,
  p_notification_ids UUID[] DEFAULT NULL,
  p_mark_all BOOLEAN DEFAULT false,
  p_archive BOOLEAN DEFAULT false
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count INTEGER := 0;
BEGIN
  IF NOT public.is_restaurant_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'Forbidden: membership required for restaurant %', p_restaurant_id
      USING ERRCODE = '42501';
  END IF;

  IF p_archive THEN
    UPDATE public.notifications
    SET is_archived = true,
        archived_at = timezone('utc', now()),
        is_read = true,
        read_at = COALESCE(read_at, timezone('utc', now()))
    WHERE restaurant_id = p_restaurant_id
      AND (recipient_user_id IS NULL OR recipient_user_id = auth.uid())
      AND (p_mark_all OR id = ANY(COALESCE(p_notification_ids, ARRAY[]::UUID[])));
  ELSE
    UPDATE public.notifications
    SET is_read = true,
        read_at = COALESCE(read_at, timezone('utc', now()))
    WHERE restaurant_id = p_restaurant_id
      AND (recipient_user_id IS NULL OR recipient_user_id = auth.uid())
      AND (p_mark_all OR id = ANY(COALESCE(p_notification_ids, ARRAY[]::UUID[])));
  END IF;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.update_notification_read_state(UUID, UUID[], BOOLEAN, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_notification_read_state(UUID, UUID[], BOOLEAN, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.retry_notification_delivery_job(
  p_restaurant_id UUID,
  p_job_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Forbidden: restaurant.update permission required'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.notification_delivery_jobs
  SET status = 'RETRY_SCHEDULED',
      next_attempt_at = timezone('utc', now()),
      locked_by = NULL,
      lease_expires_at = NULL
  WHERE id = p_job_id
    AND restaurant_id = p_restaurant_id
    AND status IN ('FAILED', 'DEAD_LETTER');

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.retry_notification_delivery_job(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.retry_notification_delivery_job(UUID, UUID) TO authenticated;
