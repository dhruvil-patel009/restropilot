-- Migration 0017: Day 6 Storage Bucket (restaurant-assets) and Audited Settings RPCs

-- 1. Create private restaurant-assets bucket (JPEG, PNG, WebP only; max 5 MB; SVG/executables rejected)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'restaurant-assets',
  'restaurant-assets',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET
    public = false,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- Tenant-scoped storage policies: only active RESTAURANT_ADMIN of that restaurant_id folder
DROP POLICY IF EXISTS restaurant_assets_select_admin ON storage.objects;
CREATE POLICY restaurant_assets_select_admin
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'restaurant-assets'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.has_restaurant_role(
      ((storage.foldername(name))[1])::uuid,
      ARRAY['RESTAURANT_ADMIN', 'MANAGER']::public.user_role[]
    )
  );

DROP POLICY IF EXISTS restaurant_assets_insert_admin ON storage.objects;
CREATE POLICY restaurant_assets_insert_admin
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'restaurant-assets'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (storage.foldername(name))[2] = 'branding'
    AND public.has_restaurant_role(
      ((storage.foldername(name))[1])::uuid,
      ARRAY['RESTAURANT_ADMIN']::public.user_role[]
    )
  );

DROP POLICY IF EXISTS restaurant_assets_update_admin ON storage.objects;
CREATE POLICY restaurant_assets_update_admin
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'restaurant-assets'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.has_restaurant_role(
      ((storage.foldername(name))[1])::uuid,
      ARRAY['RESTAURANT_ADMIN']::public.user_role[]
    )
  );

DROP POLICY IF EXISTS restaurant_assets_delete_admin ON storage.objects;
CREATE POLICY restaurant_assets_delete_admin
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'restaurant-assets'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.has_restaurant_role(
      ((storage.foldername(name))[1])::uuid,
      ARRAY['RESTAURANT_ADMIN']::public.user_role[]
    )
  );

-- 2. Audited Business Profile Update RPC (allowlist only; protects slug, status, subscription)
CREATE OR REPLACE FUNCTION public.update_restaurant_business_profile(
  p_restaurant_id UUID,
  p_expected_version INTEGER,
  p_name TEXT,
  p_legal_name TEXT,
  p_business_type TEXT,
  p_description TEXT,
  p_tagline TEXT,
  p_contact_name TEXT,
  p_contact_email TEXT,
  p_contact_phone TEXT,
  p_address_line TEXT,
  p_city TEXT,
  p_state TEXT,
  p_postal_code TEXT,
  p_country TEXT,
  p_gstin TEXT,
  p_fssai_number TEXT,
  p_website_url TEXT,
  p_social_links JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_new_version INTEGER;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update restaurant business profile' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurants
  SET
    name = trim(p_name),
    legal_name = NULLIF(trim(COALESCE(p_legal_name, '')), ''),
    business_type = trim(p_business_type),
    description = NULLIF(trim(COALESCE(p_description, '')), ''),
    tagline = NULLIF(trim(COALESCE(p_tagline, '')), ''),
    contact_name = NULLIF(trim(COALESCE(p_contact_name, '')), ''),
    contact_email = NULLIF(lower(trim(COALESCE(p_contact_email, ''))), ''),
    contact_phone = NULLIF(trim(COALESCE(p_contact_phone, '')), ''),
    address_line = NULLIF(trim(COALESCE(p_address_line, '')), ''),
    city = NULLIF(trim(COALESCE(p_city, '')), ''),
    state = NULLIF(trim(COALESCE(p_state, '')), ''),
    postal_code = NULLIF(trim(COALESCE(p_postal_code, '')), ''),
    country = COALESCE(NULLIF(trim(COALESCE(p_country, '')), ''), 'India'),
    gstin = NULLIF(upper(trim(COALESCE(p_gstin, ''))), ''),
    fssai_number = NULLIF(trim(COALESCE(p_fssai_number, '')), ''),
    website_url = NULLIF(trim(COALESCE(p_website_url, '')), ''),
    social_links = COALESCE(p_social_links, '{}'::jsonb),
    version = version + 1
  WHERE id = p_restaurant_id
    AND version = p_expected_version
    AND deleted_at IS NULL
  RETURNING version INTO v_new_version;

  IF v_new_version IS NULL THEN
    RAISE EXCEPTION 'Concurrency conflict or restaurant not found' USING ERRCODE = '40001';
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'BUSINESS_PROFILE_UPDATED',
    'restaurant',
    p_restaurant_id,
    NULL,
    jsonb_build_object('name', trim(p_name), 'version', v_new_version)
  );

  RETURN jsonb_build_object('version', v_new_version);
END;
$$;

REVOKE ALL ON FUNCTION public.update_restaurant_business_profile(UUID, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_restaurant_business_profile(UUID, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated;

-- 3. Audited Branding Update RPC
CREATE OR REPLACE FUNCTION public.update_restaurant_branding(
  p_restaurant_id UUID,
  p_logo_path TEXT,
  p_cover_path TEXT,
  p_primary_color TEXT,
  p_accent_color TEXT,
  p_menu_theme TEXT,
  p_tagline TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update branding' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurant_settings
  SET
    logo_path = p_logo_path,
    cover_path = p_cover_path,
    primary_color = COALESCE(NULLIF(trim(p_primary_color), ''), '#16A34A'),
    accent_color = COALESCE(NULLIF(trim(p_accent_color), ''), '#4ADE80'),
    menu_theme = COALESCE(NULLIF(trim(p_menu_theme), ''), 'emerald'),
    version = version + 1
  WHERE restaurant_id = p_restaurant_id;

  UPDATE public.restaurants
  SET tagline = NULLIF(trim(COALESCE(p_tagline, '')), '')
  WHERE id = p_restaurant_id;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'BRANDING_UPDATED',
    'restaurant_settings',
    p_restaurant_id,
    NULL,
    jsonb_build_object('menuTheme', p_menu_theme, 'primaryColor', p_primary_color)
  );

  RETURN jsonb_build_object('updated', true);
END;
$$;

REVOKE ALL ON FUNCTION public.update_restaurant_branding(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_restaurant_branding(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- 4. Audited Weekly Operating Hours RPC
CREATE OR REPLACE FUNCTION public.update_restaurant_operating_hours(
  p_restaurant_id UUID,
  p_days JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item JSONB;
  v_day SMALLINT;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update operating hours' USING ERRCODE = '42501';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_days)
  LOOP
    v_day := (v_item ->> 'dayOfWeek')::smallint;
    INSERT INTO public.restaurant_operating_hours (restaurant_id, day_of_week, is_open, intervals)
    VALUES (
      p_restaurant_id,
      v_day,
      COALESCE((v_item ->> 'isOpen')::boolean, true),
      COALESCE(v_item -> 'intervals', '[]'::jsonb)
    )
    ON CONFLICT (restaurant_id, day_of_week) DO UPDATE
      SET is_open = EXCLUDED.is_open, intervals = EXCLUDED.intervals;
  END LOOP;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'OPERATING_HOURS_UPDATED',
    'restaurant_operating_hours',
    p_restaurant_id,
    NULL,
    jsonb_build_object('daysCount', jsonb_array_length(p_days))
  );

  RETURN jsonb_build_object('updated', true);
END;
$$;

REVOKE ALL ON FUNCTION public.update_restaurant_operating_hours(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_restaurant_operating_hours(UUID, JSONB) TO authenticated;

-- 5. Special Hours Upsert / Delete RPCs
CREATE OR REPLACE FUNCTION public.upsert_restaurant_special_hours(
  p_restaurant_id UUID,
  p_special_date DATE,
  p_label TEXT,
  p_is_closed BOOLEAN,
  p_intervals JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update special hours' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.restaurant_special_hours (restaurant_id, special_date, label, is_closed, intervals)
  VALUES (p_restaurant_id, p_special_date, trim(p_label), p_is_closed, COALESCE(p_intervals, '[]'::jsonb))
  ON CONFLICT (restaurant_id, special_date) DO UPDATE
    SET label = EXCLUDED.label, is_closed = EXCLUDED.is_closed, intervals = EXCLUDED.intervals
  RETURNING id INTO v_id;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'SPECIAL_HOURS_UPSERTED',
    'restaurant_special_hours',
    v_id,
    NULL,
    jsonb_build_object('date', p_special_date, 'isClosed', p_is_closed)
  );

  RETURN jsonb_build_object('id', v_id);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_restaurant_special_hours(UUID, DATE, TEXT, BOOLEAN, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_restaurant_special_hours(UUID, DATE, TEXT, BOOLEAN, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_restaurant_special_hours(
  p_restaurant_id UUID,
  p_special_hours_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to delete special hours' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.restaurant_special_hours
  WHERE id = p_special_hours_id AND restaurant_id = p_restaurant_id;

  RETURN jsonb_build_object('deleted', true);
END;
$$;

REVOKE ALL ON FUNCTION public.delete_restaurant_special_hours(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_restaurant_special_hours(UUID, UUID) TO authenticated;

-- 6. Regional, Tax, Invoice, Order, Notification & Onboarding RPCs
CREATE OR REPLACE FUNCTION public.update_restaurant_regional_settings(
  p_restaurant_id UUID,
  p_currency CHAR(3),
  p_timezone TEXT,
  p_default_language TEXT,
  p_date_format TEXT,
  p_time_format TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_has_financials BOOLEAN;
  v_current_currency CHAR(3);
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update regional settings' USING ERRCODE = '42501';
  END IF;

  SELECT currency INTO v_current_currency FROM public.restaurants WHERE id = p_restaurant_id;
  IF upper(trim(p_currency)) <> v_current_currency THEN
    SELECT EXISTS (
      SELECT 1 FROM public.invoices WHERE restaurant_id = p_restaurant_id
      UNION ALL
      SELECT 1 FROM public.orders WHERE restaurant_id = p_restaurant_id
    ) INTO v_has_financials;
    IF v_has_financials THEN
      RAISE EXCEPTION 'Currency cannot be changed once orders or invoices exist' USING ERRCODE = '22023';
    END IF;
  END IF;

  UPDATE public.restaurants
  SET currency = upper(trim(p_currency)), timezone = trim(p_timezone)
  WHERE id = p_restaurant_id;

  UPDATE public.restaurant_settings
  SET
    default_language = trim(p_default_language),
    date_format = trim(p_date_format),
    time_format = trim(p_time_format),
    version = version + 1
  WHERE restaurant_id = p_restaurant_id;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'REGIONAL_SETTINGS_UPDATED',
    'restaurant_settings',
    p_restaurant_id,
    NULL,
    jsonb_build_object('currency', upper(trim(p_currency)), 'timezone', trim(p_timezone))
  );

  RETURN jsonb_build_object('updated', true);
END;
$$;

REVOKE ALL ON FUNCTION public.update_restaurant_regional_settings(UUID, CHAR, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_restaurant_regional_settings(UUID, CHAR, TEXT, TEXT, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_restaurant_tax_settings(
  p_restaurant_id UUID,
  p_gst_enabled BOOLEAN,
  p_gstin TEXT,
  p_gst_legal_name TEXT,
  p_gst_registered_address TEXT,
  p_tax_rate_bps INTEGER,
  p_service_charge_bps INTEGER,
  p_tax_inclusive BOOLEAN,
  p_tax_categories JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update tax settings' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurants
  SET gstin = NULLIF(upper(trim(COALESCE(p_gstin, ''))), '')
  WHERE id = p_restaurant_id;

  UPDATE public.restaurant_settings
  SET
    gst_enabled = p_gst_enabled,
    gst_legal_name = NULLIF(trim(COALESCE(p_gst_legal_name, '')), ''),
    gst_registered_address = NULLIF(trim(COALESCE(p_gst_registered_address, '')), ''),
    tax_rate_bps = p_tax_rate_bps,
    service_charge_bps = p_service_charge_bps,
    tax_inclusive = p_tax_inclusive,
    tax_categories = COALESCE(p_tax_categories, '[]'::jsonb),
    version = version + 1
  WHERE restaurant_id = p_restaurant_id;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'TAX_SETTINGS_UPDATED',
    'restaurant_settings',
    p_restaurant_id,
    NULL,
    jsonb_build_object('gstEnabled', p_gst_enabled, 'taxRateBps', p_tax_rate_bps)
  );

  RETURN jsonb_build_object('updated', true);
END;
$$;

REVOKE ALL ON FUNCTION public.update_restaurant_tax_settings(UUID, BOOLEAN, TEXT, TEXT, TEXT, INTEGER, INTEGER, BOOLEAN, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_restaurant_tax_settings(UUID, BOOLEAN, TEXT, TEXT, TEXT, INTEGER, INTEGER, BOOLEAN, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_restaurant_invoice_settings(
  p_restaurant_id UUID,
  p_invoice_prefix TEXT,
  p_receipt_header TEXT,
  p_receipt_footer TEXT,
  p_show_logo_on_receipt BOOLEAN,
  p_show_contact_on_receipt BOOLEAN,
  p_show_tax_on_receipt BOOLEAN,
  p_thank_you_message TEXT,
  p_paper_size TEXT,
  p_a4_invoice_enabled BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update invoice settings' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurant_settings
  SET
    invoice_prefix = upper(trim(p_invoice_prefix)),
    receipt_header = NULLIF(trim(COALESCE(p_receipt_header, '')), ''),
    receipt_footer = NULLIF(trim(COALESCE(p_receipt_footer, '')), ''),
    show_logo_on_receipt = p_show_logo_on_receipt,
    show_contact_on_receipt = p_show_contact_on_receipt,
    show_tax_on_receipt = p_show_tax_on_receipt,
    thank_you_message = NULLIF(trim(COALESCE(p_thank_you_message, '')), ''),
    paper_size = p_paper_size,
    a4_invoice_enabled = p_a4_invoice_enabled,
    version = version + 1
  WHERE restaurant_id = p_restaurant_id;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'INVOICE_SETTINGS_UPDATED',
    'restaurant_settings',
    p_restaurant_id,
    NULL,
    jsonb_build_object('paperSize', p_paper_size)
  );

  RETURN jsonb_build_object('updated', true);
END;
$$;

REVOKE ALL ON FUNCTION public.update_restaurant_invoice_settings(UUID, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, TEXT, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_restaurant_invoice_settings(UUID, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, TEXT, TEXT, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_restaurant_order_settings(
  p_restaurant_id UUID,
  p_dine_in_enabled BOOLEAN,
  p_takeaway_enabled BOOLEAN,
  p_allow_customer_self_order BOOLEAN,
  p_require_waiter_approval BOOLEAN,
  p_allow_call_waiter BOOLEAN,
  p_allow_bill_request BOOLEAN,
  p_allow_special_instructions BOOLEAN,
  p_require_cancel_approval BOOLEAN,
  p_default_prep_minutes INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update order settings' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurant_settings
  SET
    dine_in_enabled = p_dine_in_enabled,
    takeaway_enabled = p_takeaway_enabled,
    allow_customer_self_order = p_allow_customer_self_order,
    require_waiter_approval = p_require_waiter_approval,
    allow_call_waiter = p_allow_call_waiter,
    allow_bill_request = p_allow_bill_request,
    allow_special_instructions = p_allow_special_instructions,
    require_cancel_approval = p_require_cancel_approval,
    default_prep_minutes = p_default_prep_minutes,
    version = version + 1
  WHERE restaurant_id = p_restaurant_id;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'ORDER_PREFERENCES_UPDATED',
    'restaurant_settings',
    p_restaurant_id,
    NULL,
    jsonb_build_object('allowCustomerSelfOrder', p_allow_customer_self_order)
  );

  RETURN jsonb_build_object('updated', true);
END;
$$;

REVOKE ALL ON FUNCTION public.update_restaurant_order_settings(UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_restaurant_order_settings(UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, INTEGER) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_restaurant_notification_settings(
  p_restaurant_id UUID,
  p_notify_new_order BOOLEAN,
  p_notify_waiter_request BOOLEAN,
  p_notify_food_ready BOOLEAN,
  p_notify_bill_request BOOLEAN,
  p_notify_low_stock BOOLEAN,
  p_notify_subscription_expiry BOOLEAN,
  p_sound_enabled BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update notification settings' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurant_settings
  SET
    notify_new_order = p_notify_new_order,
    notify_waiter_request = p_notify_waiter_request,
    notify_food_ready = p_notify_food_ready,
    notify_bill_request = p_notify_bill_request,
    notify_low_stock = p_notify_low_stock,
    notify_subscription_expiry = p_notify_subscription_expiry,
    sound_enabled = p_sound_enabled,
    version = version + 1
  WHERE restaurant_id = p_restaurant_id;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'NOTIFICATION_PREFERENCES_UPDATED',
    'restaurant_settings',
    p_restaurant_id,
    NULL,
    jsonb_build_object('soundEnabled', p_sound_enabled)
  );

  RETURN jsonb_build_object('updated', true);
END;
$$;

REVOKE ALL ON FUNCTION public.update_restaurant_notification_settings(UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_restaurant_notification_settings(UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_onboarding_progress(
  p_restaurant_id UUID,
  p_step INTEGER,
  p_completed BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update onboarding progress' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurant_settings
  SET
    onboarding_step = GREATEST(1, LEAST(7, p_step)),
    onboarding_completed_at = CASE
      WHEN p_completed THEN COALESCE(onboarding_completed_at, timezone('utc', now()))
      ELSE onboarding_completed_at
    END
  WHERE restaurant_id = p_restaurant_id;

  RETURN jsonb_build_object('step', p_step, 'completed', p_completed);
END;
$$;

REVOKE ALL ON FUNCTION public.update_onboarding_progress(UUID, INTEGER, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_onboarding_progress(UUID, INTEGER, BOOLEAN) TO authenticated;
