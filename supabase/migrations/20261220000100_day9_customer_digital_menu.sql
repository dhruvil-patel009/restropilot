-- Migration 0022: Day 9 Customer Digital Menu, Translations, Settings & Public Projection
-- Reuses existing restaurant_settings, operating hours, menu_*, table_qr_codes, and rate limits tables.
-- Never opens private menu/restaurant tables to anonymous SELECT or Realtime subscriptions.

-- 1. Optional multilingual translation columns on menu entities
-- Format: { "hi": { "name": "...", "description": "..." }, "gu": { "name": "...", "description": "..." } }
ALTER TABLE public.menu_categories
  ADD COLUMN IF NOT EXISTS translations JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS translations JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.menu_item_variants
  ADD COLUMN IF NOT EXISTS translations JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.menu_addon_groups
  ADD COLUMN IF NOT EXISTS translations JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.menu_addons
  ADD COLUMN IF NOT EXISTS translations JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Extend public.restaurant_settings with public Customer Digital Menu display configuration
ALTER TABLE public.restaurant_settings
  ADD COLUMN IF NOT EXISTS customer_menu_settings JSONB NOT NULL DEFAULT jsonb_build_object(
    'isPublicMenuEnabled', true,
    'showWelcomeScreen', true,
    'welcomeMessage', '',
    'supportedLanguages', jsonb_build_array('en', 'hi', 'gu'),
    'showPublicContact', true,
    'showPublicAddress', true,
    'displayStyle', 'GRID',
    'showFeaturedSection', true,
    'showBestsellersSection', true,
    'showChefRecommendedSection', true,
    'promotionalBannerEnabled', false,
    'promotionalBannerText', '',
    'allowRequestWater', true,
    'allowRequestAssistance', true,
    'publicPolicies', ''
  );

-- 3. Scoped Public Realtime Synchronization Projection
-- Internal restaurant_id <-> opaque channel_key map stays strictly hidden from anon/authenticated
CREATE TABLE IF NOT EXISTS public.public_menu_sync_keys (
  restaurant_id UUID PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  channel_key TEXT NOT NULL UNIQUE CHECK (char_length(channel_key) = 64)
);

ALTER TABLE public.public_menu_sync_keys ENABLE ROW LEVEL SECURITY;

-- Public read-only projection containing zero tenant UUIDs, prices, or hidden records
CREATE TABLE IF NOT EXISTS public.public_menu_sync_signals (
  channel_key TEXT PRIMARY KEY,
  menu_revision BIGINT NOT NULL DEFAULT 1 CHECK (menu_revision >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.public_menu_sync_signals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS public_menu_sync_signals_select_public ON public.public_menu_sync_signals;
CREATE POLICY public_menu_sync_signals_select_public
  ON public.public_menu_sync_signals
  FOR SELECT
  TO anon, authenticated
  USING (true);

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.public_menu_sync_signals;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Ensure sync key/signal helper
CREATE OR REPLACE FUNCTION public.ensure_public_menu_sync_channel(p_restaurant_id UUID)
RETURNS TABLE(channel_key TEXT, menu_revision BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  v_key TEXT;
  v_rev BIGINT;
BEGIN
  SELECT k.channel_key INTO v_key
  FROM public.public_menu_sync_keys k
  WHERE k.restaurant_id = p_restaurant_id;

  IF v_key IS NULL THEN
    v_key := encode(digest(p_restaurant_id::text || '::' || encode(gen_random_bytes(16), 'hex'), 'sha256'), 'hex');
    INSERT INTO public.public_menu_sync_keys (restaurant_id, channel_key)
    VALUES (p_restaurant_id, v_key)
    ON CONFLICT (restaurant_id) DO UPDATE SET restaurant_id = EXCLUDED.restaurant_id
    RETURNING public.public_menu_sync_keys.channel_key INTO v_key;
  END IF;

  INSERT INTO public.public_menu_sync_signals (channel_key, menu_revision)
  VALUES (v_key, 1)
  ON CONFLICT (channel_key) DO NOTHING;

  SELECT s.menu_revision INTO v_rev
  FROM public.public_menu_sync_signals s
  WHERE s.channel_key = v_key;

  RETURN QUERY SELECT v_key, COALESCE(v_rev, 1);
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_public_menu_sync_channel(UUID) FROM PUBLIC;

-- Backfill existing restaurants into opaque realtime sync signals
DO $$
DECLARE
  v_rest_id UUID;
BEGIN
  FOR v_rest_id IN SELECT id FROM public.restaurants LOOP
    PERFORM public.ensure_public_menu_sync_channel(v_rest_id);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.day9_touch_public_menu_sync()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_rest_id UUID;
  v_key TEXT;
BEGIN
  IF TG_TABLE_NAME = 'restaurants' THEN
    v_rest_id := COALESCE(NEW.id, OLD.id);
  ELSE
    v_rest_id := COALESCE(NEW.restaurant_id, OLD.restaurant_id);
  END IF;

  IF v_rest_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT c.channel_key INTO v_key
  FROM public.ensure_public_menu_sync_channel(v_rest_id) c;

  UPDATE public.public_menu_sync_signals
  SET
    menu_revision = menu_revision + 1,
    updated_at = timezone('utc', now())
  WHERE channel_key = v_key;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_day9_sync_menu_categories ON public.menu_categories;
CREATE TRIGGER trg_day9_sync_menu_categories
  AFTER INSERT OR UPDATE OR DELETE ON public.menu_categories
  FOR EACH ROW EXECUTE FUNCTION public.day9_touch_public_menu_sync();

DROP TRIGGER IF EXISTS trg_day9_sync_menu_items ON public.menu_items;
CREATE TRIGGER trg_day9_sync_menu_items
  AFTER INSERT OR UPDATE OR DELETE ON public.menu_items
  FOR EACH ROW EXECUTE FUNCTION public.day9_touch_public_menu_sync();

DROP TRIGGER IF EXISTS trg_day9_sync_menu_item_variants ON public.menu_item_variants;
CREATE TRIGGER trg_day9_sync_menu_item_variants
  AFTER INSERT OR UPDATE OR DELETE ON public.menu_item_variants
  FOR EACH ROW EXECUTE FUNCTION public.day9_touch_public_menu_sync();

DROP TRIGGER IF EXISTS trg_day9_sync_menu_addon_groups ON public.menu_addon_groups;
CREATE TRIGGER trg_day9_sync_menu_addon_groups
  AFTER INSERT OR UPDATE OR DELETE ON public.menu_addon_groups
  FOR EACH ROW EXECUTE FUNCTION public.day9_touch_public_menu_sync();

DROP TRIGGER IF EXISTS trg_day9_sync_menu_addons ON public.menu_addons;
CREATE TRIGGER trg_day9_sync_menu_addons
  AFTER INSERT OR UPDATE OR DELETE ON public.menu_addons
  FOR EACH ROW EXECUTE FUNCTION public.day9_touch_public_menu_sync();

DROP TRIGGER IF EXISTS trg_day9_sync_menu_schedules ON public.menu_schedules;
CREATE TRIGGER trg_day9_sync_menu_schedules
  AFTER INSERT OR UPDATE OR DELETE ON public.menu_schedules
  FOR EACH ROW EXECUTE FUNCTION public.day9_touch_public_menu_sync();

DROP TRIGGER IF EXISTS trg_day9_sync_menu_item_images ON public.menu_item_images;
CREATE TRIGGER trg_day9_sync_menu_item_images
  AFTER INSERT OR UPDATE OR DELETE ON public.menu_item_images
  FOR EACH ROW EXECUTE FUNCTION public.day9_touch_public_menu_sync();

DROP TRIGGER IF EXISTS trg_day9_sync_restaurant_settings ON public.restaurant_settings;
CREATE TRIGGER trg_day9_sync_restaurant_settings
  AFTER UPDATE ON public.restaurant_settings
  FOR EACH ROW EXECUTE FUNCTION public.day9_touch_public_menu_sync();

DROP TRIGGER IF EXISTS trg_day9_sync_operating_hours ON public.restaurant_operating_hours;
CREATE TRIGGER trg_day9_sync_operating_hours
  AFTER INSERT OR UPDATE OR DELETE ON public.restaurant_operating_hours
  FOR EACH ROW EXECUTE FUNCTION public.day9_touch_public_menu_sync();

DROP TRIGGER IF EXISTS trg_day9_sync_special_hours ON public.restaurant_special_hours;
CREATE TRIGGER trg_day9_sync_special_hours
  AFTER INSERT OR UPDATE OR DELETE ON public.restaurant_special_hours
  FOR EACH ROW EXECUTE FUNCTION public.day9_touch_public_menu_sync();

DROP TRIGGER IF EXISTS trg_day9_sync_restaurants ON public.restaurants;
CREATE TRIGGER trg_day9_sync_restaurants
  AFTER UPDATE ON public.restaurants
  FOR EACH ROW EXECUTE FUNCTION public.day9_touch_public_menu_sync();

-- 4. Audited Admin Settings & Multilingual Translation RPCs
CREATE OR REPLACE FUNCTION public.update_customer_menu_settings(
  p_restaurant_id UUID,
  p_settings JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_merged JSONB;
  v_default_lang TEXT;
  v_allow_call_waiter BOOLEAN;
  v_allow_bill_request BOOLEAN;
  v_allow_special_instructions BOOLEAN;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'restaurant.update') THEN
    RAISE EXCEPTION 'Unauthorized to update customer menu settings' USING ERRCODE = '42501';
  END IF;

  v_default_lang := NULLIF(trim(COALESCE(p_settings->>'defaultLanguage', '')), '');
  v_allow_call_waiter := (p_settings->>'allowCallWaiter')::boolean;
  v_allow_bill_request := (p_settings->>'allowBillRequest')::boolean;
  v_allow_special_instructions := (p_settings->>'allowSpecialInstructions')::boolean;

  UPDATE public.restaurant_settings
  SET
    customer_menu_settings = COALESCE(customer_menu_settings, '{}'::jsonb) || (COALESCE(p_settings, '{}'::jsonb) - 'defaultLanguage' - 'allowCallWaiter' - 'allowBillRequest' - 'allowSpecialInstructions'),
    default_language = CASE
      WHEN v_default_lang IN ('en', 'hi', 'gu') THEN v_default_lang
      ELSE default_language
    END,
    allow_call_waiter = COALESCE(v_allow_call_waiter, allow_call_waiter),
    allow_bill_request = COALESCE(v_allow_bill_request, allow_bill_request),
    allow_special_instructions = COALESCE(v_allow_special_instructions, allow_special_instructions),
    version = version + 1
  WHERE restaurant_id = p_restaurant_id
  RETURNING customer_menu_settings INTO v_merged;

  IF v_merged IS NULL THEN
    RAISE EXCEPTION 'Restaurant settings record not found' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'CUSTOMER_MENU_SETTINGS_UPDATED',
    'restaurant_settings',
    p_restaurant_id,
    NULL,
    jsonb_build_object(
      'isPublicMenuEnabled', v_merged->'isPublicMenuEnabled',
      'showWelcomeScreen', v_merged->'showWelcomeScreen',
      'displayStyle', v_merged->'displayStyle'
    )
  );

  RETURN v_merged;
END;
$$;

REVOKE ALL ON FUNCTION public.update_customer_menu_settings(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_customer_menu_settings(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_menu_category_translations(
  p_restaurant_id UUID,
  p_category_id UUID,
  p_translations JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_updated JSONB;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to update category translations' USING ERRCODE = '42501';
  END IF;

  UPDATE public.menu_categories
  SET translations = COALESCE(p_translations, '{}'::jsonb)
  WHERE id = p_category_id
    AND restaurant_id = p_restaurant_id
    AND deleted_at IS NULL
  RETURNING translations INTO v_updated;

  IF v_updated IS NULL THEN
    RAISE EXCEPTION 'Menu category not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.update_menu_category_translations(UUID, UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_menu_category_translations(UUID, UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_menu_item_translations(
  p_restaurant_id UUID,
  p_item_id UUID,
  p_translations JSONB DEFAULT '{}'::jsonb,
  p_variant_translations JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_updated JSONB;
  v_entry JSONB;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to update dish translations' USING ERRCODE = '42501';
  END IF;

  UPDATE public.menu_items
  SET translations = COALESCE(p_translations, '{}'::jsonb)
  WHERE id = p_item_id
    AND restaurant_id = p_restaurant_id
    AND deleted_at IS NULL
  RETURNING translations INTO v_updated;

  IF v_updated IS NULL THEN
    RAISE EXCEPTION 'Menu item not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_variant_translations IS NOT NULL AND jsonb_typeof(p_variant_translations) = 'array' THEN
    FOR v_entry IN SELECT * FROM jsonb_array_elements(p_variant_translations)
    LOOP
      UPDATE public.menu_item_variants
      SET translations = COALESCE(v_entry->'translations', '{}'::jsonb)
      WHERE id = (v_entry->>'id')::uuid
        AND restaurant_id = p_restaurant_id
        AND menu_item_id = p_item_id;
    END LOOP;
  END IF;

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.update_menu_item_translations(UUID, UUID, JSONB, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_menu_item_translations(UUID, UUID, JSONB, JSONB) TO authenticated;

-- 5. Narrowly Scoped Public Customer Menu Projection RPC
-- Returns only customer-safe menu, schedule, branding & table display data.
-- Never returns raw tenant UUIDs unnecessarily, staff/audit data, inventory, notes, or private settings.
CREATE OR REPLACE FUNCTION public.get_public_customer_menu_by_token(
  p_token TEXT,
  p_client_ip_hash TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_token TEXT := trim(COALESCE(p_token, ''));
  v_window TIMESTAMPTZ := date_trunc('minute', timezone('utc', now()));
  v_ip_count INTEGER := 0;
  v_tok_count INTEGER := 0;
  v_tok_hash TEXT;
  v_qr public.table_qr_codes%ROWTYPE;
  v_tbl public.restaurant_tables%ROWTYPE;
  v_rest public.restaurants%ROWTYPE;
  v_settings public.restaurant_settings%ROWTYPE;
  v_menu_cfg JSONB;
  v_floor_name TEXT;
  v_section_name TEXT;
  v_sync_channel TEXT;
  v_sync_revision BIGINT;
  v_public_key TEXT;
  v_public_table_key TEXT;
  v_address TEXT;
  v_categories JSONB;
  v_items JSONB;
  v_addon_groups JSONB;
  v_schedules JSONB;
  v_weekly_hours JSONB;
  v_special_hours JSONB;
BEGIN
  -- 1. Rate limiting check (90 req/min per IP bucket, 180 req/min per token)
  IF p_client_ip_hash IS NOT NULL AND char_length(trim(p_client_ip_hash)) >= 8 THEN
    INSERT INTO public.qr_resolution_rate_limits (scope, identifier_hash, window_start, request_count)
    VALUES ('ip', left('menu:' || trim(p_client_ip_hash), 128), v_window, 1)
    ON CONFLICT (scope, identifier_hash, window_start)
    DO UPDATE SET request_count = public.qr_resolution_rate_limits.request_count + 1
    RETURNING request_count INTO v_ip_count;

    IF v_ip_count > 90 THEN
      RETURN jsonb_build_object(
        'status', 'RATE_LIMITED',
        'message', 'Too many menu refreshes from this network. Please wait a moment and try again.'
      );
    END IF;
  END IF;

  IF v_token = '' OR char_length(v_token) < 16 OR v_token !~ '^[A-Za-z0-9_-]+$' THEN
    RETURN jsonb_build_object(
      'status', 'INVALID',
      'message', 'This QR code is not recognized. Please ask restaurant staff for assistance.'
    );
  END IF;

  v_tok_hash := 'menu:' || encode(digest(v_token, 'sha256'), 'hex');
  INSERT INTO public.qr_resolution_rate_limits (scope, identifier_hash, window_start, request_count)
  VALUES ('token', left(v_tok_hash, 128), v_window, 1)
  ON CONFLICT (scope, identifier_hash, window_start)
  DO UPDATE SET request_count = public.qr_resolution_rate_limits.request_count + 1
  RETURNING request_count INTO v_tok_count;

  IF v_tok_count > 180 THEN
    RETURN jsonb_build_object(
      'status', 'RATE_LIMITED',
      'message', 'Menu service for this table is temporarily busy. Please try again shortly.'
    );
  END IF;

  -- 2. Verify QR token, table, and restaurant state strictly
  SELECT * INTO v_qr
  FROM public.table_qr_codes q
  WHERE q.token = v_token
  LIMIT 1;

  IF v_qr.id IS NULL THEN
    RETURN jsonb_build_object(
      'status', 'INVALID',
      'message', 'This QR code is invalid or no longer registered.'
    );
  END IF;

  IF v_qr.is_active = false THEN
    IF v_qr.deactivation_reason = 'REGENERATED' THEN
      RETURN jsonb_build_object(
        'status', 'REGENERATED',
        'message', 'This table QR code has been replaced with an updated card. Please scan the card currently on your table.'
      );
    END IF;
    RETURN jsonb_build_object(
      'status', 'INACTIVE_QR',
      'message', 'This table QR code is currently paused by the restaurant.'
    );
  END IF;

  SELECT * INTO v_rest
  FROM public.restaurants r
  WHERE r.id = v_qr.restaurant_id;

  IF v_rest.id IS NULL
     OR v_rest.deleted_at IS NOT NULL
     OR v_rest.is_active = false
     OR v_rest.status <> 'ACTIVE' THEN
    RETURN jsonb_build_object(
      'status', 'INACTIVE_RESTAURANT',
      'message', 'This restaurant digital menu is currently unavailable.'
    );
  END IF;

  SELECT * INTO v_tbl
  FROM public.restaurant_tables t
  WHERE t.id = v_qr.table_id
    AND t.restaurant_id = v_rest.id;

  IF v_tbl.id IS NULL
     OR v_tbl.deleted_at IS NOT NULL
     OR v_tbl.is_active = false THEN
    RETURN jsonb_build_object(
      'status', 'INACTIVE_TABLE',
      'message', 'This table is currently unavailable. Please request assistance from staff.'
    );
  END IF;

  SELECT * INTO v_settings
  FROM public.restaurant_settings rs
  WHERE rs.restaurant_id = v_rest.id;

  v_menu_cfg := COALESCE(v_settings.customer_menu_settings, '{}'::jsonb);
  IF COALESCE((v_menu_cfg->>'isPublicMenuEnabled')::boolean, true) = false THEN
    RETURN jsonb_build_object(
      'status', 'MENU_DISABLED',
      'message', v_rest.name || ' has temporarily paused its digital menu. Please ask your server for a printed menu.'
    );
  END IF;

  SELECT f.name INTO v_floor_name
  FROM public.restaurant_floors f
  WHERE f.id = v_tbl.floor_id
    AND f.restaurant_id = v_rest.id
    AND f.deleted_at IS NULL;

  SELECT s.name INTO v_section_name
  FROM public.restaurant_sections s
  WHERE s.id = v_tbl.section_id
    AND s.restaurant_id = v_rest.id
    AND s.deleted_at IS NULL;

  SELECT c.channel_key, c.menu_revision
    INTO v_sync_channel, v_sync_revision
  FROM public.ensure_public_menu_sync_channel(v_rest.id) c;

  -- Derived opaque keys isolate local carts strictly without leaking internal table/tenant primary keys
  v_public_key := left(encode(digest(v_rest.id::text || '::pub_rest_v1', 'sha256'), 'hex'), 24);
  v_public_table_key := left(encode(digest(v_tbl.id::text || '::pub_tbl_v1', 'sha256'), 'hex'), 24);

  IF COALESCE((v_menu_cfg->>'showPublicAddress')::boolean, true) THEN
    v_address := NULLIF(
      trim(
        both ', ' FROM concat_ws(', ', v_rest.address_line, v_rest.city, v_rest.state, v_rest.postal_code, v_rest.country)
      ),
      ''
    );
  END IF;

  -- 3. Weekly operating hours & upcoming/recent special hours
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'dayOfWeek', oh.day_of_week,
    'isOpen', oh.is_open,
    'intervals', oh.intervals
  ) ORDER BY oh.day_of_week ASC), '[]'::jsonb)
  INTO v_weekly_hours
  FROM public.restaurant_operating_hours oh
  WHERE oh.restaurant_id = v_rest.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'specialDate', sh.special_date,
    'label', sh.label,
    'isClosed', sh.is_closed,
    'intervals', sh.intervals
  ) ORDER BY sh.special_date ASC), '[]'::jsonb)
  INTO v_special_hours
  FROM public.restaurant_special_hours sh
  WHERE sh.restaurant_id = v_rest.id
    AND sh.special_date >= (timezone(v_rest.timezone, now())::date - 1)
    AND sh.special_date <= (timezone(v_rest.timezone, now())::date + 14);

  -- 4. Active unarchived categories (nested hierarchy preserved; translations included)
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'parentCategoryId', c.parent_category_id,
    'name', c.name,
    'slug', c.slug,
    'description', c.description,
    'imagePath', c.image_path,
    'iconName', c.icon_name,
    'sortOrder', c.sort_order,
    'translations', COALESCE(c.translations, '{}'::jsonb)
  ) ORDER BY c.sort_order ASC, c.name ASC), '[]'::jsonb)
  INTO v_categories
  FROM public.menu_categories c
  WHERE c.restaurant_id = v_rest.id
    AND c.deleted_at IS NULL
    AND c.is_active = true;

  -- 5. Publicly visible items (AVAILABLE + SOLD_OUT only; HIDDEN & ARCHIVED excluded strictly)
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', mi.id,
    'categoryId', mi.category_id,
    'subcategoryId', mi.subcategory_id,
    'name', mi.name,
    'slug', mi.slug,
    'description', mi.description,
    'basePricePaise', mi.base_price_paise,
    'promoPricePaise', mi.promo_price_paise,
    'dietaryTags', to_jsonb(mi.dietary_tags),
    'allergens', to_jsonb(mi.allergens),
    'allergenNotes', mi.allergen_notes,
    'prepTimeMinutes', mi.prep_time_minutes,
    'spiceLevel', mi.spice_level::text,
    'isVeg', mi.is_veg,
    'isBestseller', mi.is_bestseller,
    'isChefRecommended', mi.is_chef_recommended,
    'isFeatured', mi.is_featured,
    'availabilityStatus', mi.availability_status::text,
    'sortOrder', mi.sort_order,
    'taxCategoryName', mi.tax_category_name,
    'taxRateBpsOverride', mi.tax_rate_bps_override,
    'translations', COALESCE(mi.translations, '{}'::jsonb),
    'variants', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', v.id,
        'name', v.name,
        'pricePaise', v.price_paise,
        'isAvailable', v.is_available,
        'sortOrder', v.sort_order,
        'isDefault', v.is_default,
        'translations', COALESCE(v.translations, '{}'::jsonb)
      ) ORDER BY v.sort_order ASC, v.name ASC)
      FROM public.menu_item_variants v
      WHERE v.menu_item_id = mi.id
        AND v.restaurant_id = v_rest.id
    ), '[]'::jsonb),
    'images', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', img.id,
        'storagePath', img.storage_path,
        'isPrimary', img.is_primary,
        'sortOrder', img.sort_order,
        'altText', img.alt_text
      ) ORDER BY img.is_primary DESC, img.sort_order ASC)
      FROM public.menu_item_images img
      WHERE img.menu_item_id = mi.id
        AND img.restaurant_id = v_rest.id
    ), '[]'::jsonb),
    'addonGroupLinks', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', lnk.id,
        'addonGroupId', lnk.addon_group_id,
        'sortOrder', lnk.sort_order,
        'isRequiredOverride', lnk.is_required_override,
        'minSelectionsOverride', lnk.min_selections_override,
        'maxSelectionsOverride', lnk.max_selections_override
      ) ORDER BY lnk.sort_order ASC)
      FROM public.menu_item_addon_groups lnk
      WHERE lnk.menu_item_id = mi.id
        AND lnk.restaurant_id = v_rest.id
    ), '[]'::jsonb),
    'scheduleIds', COALESCE((
      SELECT jsonb_agg(mis.schedule_id)
      FROM public.menu_item_schedules mis
      WHERE mis.menu_item_id = mi.id
        AND mis.restaurant_id = v_rest.id
    ), '[]'::jsonb)
  ) ORDER BY mi.sort_order ASC, mi.name ASC), '[]'::jsonb)
  INTO v_items
  FROM public.menu_items mi
  JOIN public.menu_categories mc
    ON mc.id = mi.category_id
   AND mc.restaurant_id = mi.restaurant_id
   AND mc.deleted_at IS NULL
   AND mc.is_active = true
  WHERE mi.restaurant_id = v_rest.id
    AND mi.deleted_at IS NULL
    AND mi.availability_status IN ('AVAILABLE', 'SOLD_OUT');

  -- 6. Active Add-on Groups & Add-ons
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'description', g.description,
    'isRequired', g.is_required,
    'minSelections', g.min_selections,
    'maxSelections', g.max_selections,
    'sortOrder', g.sort_order,
    'translations', COALESCE(g.translations, '{}'::jsonb),
    'addons', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', a.id,
        'addonGroupId', a.addon_group_id,
        'name', a.name,
        'pricePaise', a.price_paise,
        'isVeg', a.is_veg,
        'isAvailable', a.is_available,
        'sortOrder', a.sort_order,
        'translations', COALESCE(a.translations, '{}'::jsonb)
      ) ORDER BY a.sort_order ASC, a.name ASC)
      FROM public.menu_addons a
      WHERE a.addon_group_id = g.id
        AND a.restaurant_id = v_rest.id
        AND a.deleted_at IS NULL
    ), '[]'::jsonb)
  ) ORDER BY g.sort_order ASC, g.name ASC), '[]'::jsonb)
  INTO v_addon_groups
  FROM public.menu_addon_groups g
  WHERE g.restaurant_id = v_rest.id
    AND g.deleted_at IS NULL
    AND g.is_active = true;

  -- 7. Active Menu Schedules
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', s.id,
    'name', s.name,
    'scheduleType', s.schedule_type::text,
    'description', s.description,
    'daysOfWeek', to_jsonb(s.days_of_week),
    'startTime', to_char(s.start_time, 'HH24:MI'),
    'endTime', to_char(s.end_time, 'HH24:MI'),
    'isEnabled', s.is_enabled,
    'priority', s.priority
  ) ORDER BY s.priority DESC, s.name ASC), '[]'::jsonb)
  INTO v_schedules
  FROM public.menu_schedules s
  WHERE s.restaurant_id = v_rest.id
    AND s.deleted_at IS NULL
    AND s.is_enabled = true;

  RETURN jsonb_build_object(
    'status', 'VALID',
    'message', 'Welcome to ' || v_rest.name,
    'syncChannelKey', v_sync_channel,
    'menuRevision', v_sync_revision,
    'fetchedAt', timezone('utc', now()),
    'restaurant', jsonb_build_object(
      'publicKey', v_public_key,
      'publicSlug', v_rest.slug,
      'publicName', v_rest.name,
      'tagline', v_rest.tagline,
      'description', v_rest.description,
      'currency', v_rest.currency,
      'timezone', v_rest.timezone,
      'logoPath', v_settings.logo_path,
      'coverPath', v_settings.cover_path,
      'primaryColor', COALESCE(v_settings.primary_color, '#16A34A'),
      'accentColor', COALESCE(v_settings.accent_color, '#D97706'),
      'menuTheme', COALESCE(v_settings.menu_theme, 'emerald'),
      'defaultLanguage', COALESCE(v_settings.default_language, 'en'),
      'supportedLanguages', COALESCE(v_menu_cfg->'supportedLanguages', jsonb_build_array('en', 'hi', 'gu')),
      'showWelcomeScreen', COALESCE((v_menu_cfg->>'showWelcomeScreen')::boolean, true),
      'welcomeMessage', NULLIF(trim(COALESCE(v_menu_cfg->>'welcomeMessage', '')), ''),
      'displayStyle', COALESCE(v_menu_cfg->>'displayStyle', 'GRID'),
      'showFeaturedSection', COALESCE((v_menu_cfg->>'showFeaturedSection')::boolean, true),
      'showBestsellersSection', COALESCE((v_menu_cfg->>'showBestsellersSection')::boolean, true),
      'showChefRecommendedSection', COALESCE((v_menu_cfg->>'showChefRecommendedSection')::boolean, true),
      'promotionalBannerEnabled', COALESCE((v_menu_cfg->>'promotionalBannerEnabled')::boolean, false),
      'promotionalBannerText', NULLIF(trim(COALESCE(v_menu_cfg->>'promotionalBannerText', '')), ''),
      'publicAddress', v_address,
      'publicPhone', CASE WHEN COALESCE((v_menu_cfg->>'showPublicContact')::boolean, true) THEN v_rest.contact_phone ELSE NULL END,
      'publicEmail', CASE WHEN COALESCE((v_menu_cfg->>'showPublicContact')::boolean, true) THEN v_rest.contact_email ELSE NULL END,
      'websiteUrl', CASE WHEN COALESCE((v_menu_cfg->>'showPublicContact')::boolean, true) THEN v_rest.website_url ELSE NULL END,
      'publicPolicies', NULLIF(trim(COALESCE(v_menu_cfg->>'publicPolicies', '')), ''),
      'dineInEnabled', COALESCE(v_settings.dine_in_enabled, true),
      'takeawayEnabled', COALESCE(v_settings.takeaway_enabled, false),
      'allowSpecialInstructions', COALESCE(v_settings.allow_special_instructions, true),
      'assistanceConfig', jsonb_build_object(
        'allowCallWaiter', COALESCE(v_settings.allow_call_waiter, true),
        'allowRequestWater', COALESCE((v_menu_cfg->>'allowRequestWater')::boolean, true),
        'allowRequestAssistance', COALESCE((v_menu_cfg->>'allowRequestAssistance')::boolean, true),
        'allowBillRequest', COALESCE(v_settings.allow_bill_request, true)
      ),
      'taxEstimateConfig', jsonb_build_object(
        'gstEnabled', COALESCE(v_settings.gst_enabled, false),
        'taxRateBps', COALESCE(v_settings.tax_rate_bps, 500),
        'serviceChargeBps', COALESCE(v_settings.service_charge_bps, 0),
        'taxInclusive', COALESCE(v_settings.tax_inclusive, false),
        'taxCategories', COALESCE(v_settings.tax_categories, '[]'::jsonb)
      )
    ),
    'table', jsonb_build_object(
      'publicTableKey', v_public_table_key,
      'displayName', v_tbl.display_name,
      'tableCode', v_tbl.table_code,
      'floorName', COALESCE(v_floor_name, v_tbl.floor_name),
      'sectionName', v_section_name
    ),
    'weeklyHours', v_weekly_hours,
    'specialHours', v_special_hours,
    'categories', v_categories,
    'items', v_items,
    'addonGroups', v_addon_groups,
    'schedules', v_schedules
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_customer_menu_by_token(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_customer_menu_by_token(TEXT, TEXT) TO anon, authenticated, service_role;
