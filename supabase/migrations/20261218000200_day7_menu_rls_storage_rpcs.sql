-- Migration 0019: Day 7 Menu RLS Policies, Storage Policies, and Audited Transactional RPCs

-- 1. Refined Tenant-Scoped SELECT Policies (deny-by-default maintained for direct table writes)
DROP POLICY IF EXISTS menu_categories_select_member ON public.menu_categories;
DROP POLICY IF EXISTS menu_categories_select_scoped ON public.menu_categories;
CREATE POLICY menu_categories_select_scoped
  ON public.menu_categories
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'menu.manage')
    OR (
      deleted_at IS NULL
      AND is_active = true
      AND public.has_permission(restaurant_id, 'menu.read')
    )
  );

DROP POLICY IF EXISTS menu_items_select_member ON public.menu_items;
DROP POLICY IF EXISTS menu_items_select_scoped ON public.menu_items;
CREATE POLICY menu_items_select_scoped
  ON public.menu_items
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'menu.manage')
    OR (
      deleted_at IS NULL
      AND availability_status <> 'HIDDEN'
      AND public.has_permission(restaurant_id, 'menu.read')
    )
  );

DROP POLICY IF EXISTS menu_item_variants_select_member ON public.menu_item_variants;
DROP POLICY IF EXISTS menu_item_variants_select_scoped ON public.menu_item_variants;
CREATE POLICY menu_item_variants_select_scoped
  ON public.menu_item_variants
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'menu.read'));

DROP POLICY IF EXISTS menu_addon_groups_select_scoped ON public.menu_addon_groups;
CREATE POLICY menu_addon_groups_select_scoped
  ON public.menu_addon_groups
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'menu.manage')
    OR (
      deleted_at IS NULL
      AND is_active = true
      AND public.has_permission(restaurant_id, 'menu.read')
    )
  );

DROP POLICY IF EXISTS menu_addons_select_scoped ON public.menu_addons;
CREATE POLICY menu_addons_select_scoped
  ON public.menu_addons
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'menu.manage')
    OR (
      deleted_at IS NULL
      AND public.has_permission(restaurant_id, 'menu.read')
    )
  );

DROP POLICY IF EXISTS menu_item_addon_groups_select_scoped ON public.menu_item_addon_groups;
CREATE POLICY menu_item_addon_groups_select_scoped
  ON public.menu_item_addon_groups
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'menu.read'));

DROP POLICY IF EXISTS menu_item_images_select_scoped ON public.menu_item_images;
CREATE POLICY menu_item_images_select_scoped
  ON public.menu_item_images
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'menu.read'));

DROP POLICY IF EXISTS menu_schedules_select_scoped ON public.menu_schedules;
CREATE POLICY menu_schedules_select_scoped
  ON public.menu_schedules
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'menu.manage')
    OR (
      deleted_at IS NULL
      AND is_enabled = true
      AND public.has_permission(restaurant_id, 'menu.read')
    )
  );

DROP POLICY IF EXISTS menu_item_schedules_select_scoped ON public.menu_item_schedules;
CREATE POLICY menu_item_schedules_select_scoped
  ON public.menu_item_schedules
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'menu.read'));

-- 2. Tenant-Scoped Menu Storage Policies (extends private restaurant-assets bucket)
-- Paths: <restaurant_id>/menu/categories/<file> or <restaurant_id>/menu/items/<file>
DROP POLICY IF EXISTS restaurant_assets_menu_select ON storage.objects;
CREATE POLICY restaurant_assets_menu_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'restaurant-assets'
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (storage.foldername(name))[2] = 'menu'
    AND (storage.foldername(name))[3] IN ('categories', 'items')
    AND public.has_permission(((storage.foldername(name))[1])::uuid, 'menu.read')
  );

DROP POLICY IF EXISTS restaurant_assets_menu_insert ON storage.objects;
CREATE POLICY restaurant_assets_menu_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'restaurant-assets'
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (storage.foldername(name))[2] = 'menu'
    AND (storage.foldername(name))[3] IN ('categories', 'items')
    AND public.has_permission(((storage.foldername(name))[1])::uuid, 'menu.manage')
  );

DROP POLICY IF EXISTS restaurant_assets_menu_update ON storage.objects;
CREATE POLICY restaurant_assets_menu_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'restaurant-assets'
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (storage.foldername(name))[2] = 'menu'
    AND (storage.foldername(name))[3] IN ('categories', 'items')
    AND public.has_permission(((storage.foldername(name))[1])::uuid, 'menu.manage')
  )
  WITH CHECK (
    bucket_id = 'restaurant-assets'
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (storage.foldername(name))[2] = 'menu'
    AND (storage.foldername(name))[3] IN ('categories', 'items')
    AND public.has_permission(((storage.foldername(name))[1])::uuid, 'menu.manage')
  );

DROP POLICY IF EXISTS restaurant_assets_menu_delete ON storage.objects;
CREATE POLICY restaurant_assets_menu_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'restaurant-assets'
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (storage.foldername(name))[2] = 'menu'
    AND (storage.foldername(name))[3] IN ('categories', 'items')
    AND public.has_permission(((storage.foldername(name))[1])::uuid, 'menu.manage')
  );

-- 3. Internal Slug Helper
CREATE OR REPLACE FUNCTION public.normalize_menu_slug(p_input TEXT, p_fallback TEXT DEFAULT 'item')
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    NULLIF(trim(both '-' from regexp_replace(lower(trim(COALESCE(p_input, ''))), '[^a-z0-9]+', '-', 'g')), ''),
    p_fallback
  );
$$;

REVOKE ALL ON FUNCTION public.normalize_menu_slug(TEXT, TEXT) FROM PUBLIC;

-- 4. Category Management RPCs
CREATE OR REPLACE FUNCTION public.upsert_menu_category(
  p_restaurant_id UUID,
  p_category_id UUID DEFAULT NULL,
  p_name TEXT DEFAULT '',
  p_slug TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_parent_category_id UUID DEFAULT NULL,
  p_image_path TEXT DEFAULT NULL,
  p_icon_name TEXT DEFAULT NULL,
  p_sort_order INTEGER DEFAULT 0,
  p_is_active BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_name TEXT := trim(COALESCE(p_name, ''));
  v_slug TEXT;
  v_image_path TEXT := NULLIF(trim(COALESCE(p_image_path, '')), '');
  v_id UUID;
  v_version INTEGER;
  v_conflict BOOLEAN;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage menu categories' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 1 OR char_length(v_name) > 80 THEN
    RAISE EXCEPTION 'Category name must be between 1 and 80 characters' USING ERRCODE = '22023';
  END IF;

  IF v_image_path IS NOT NULL THEN
    IF v_image_path LIKE '%..%' OR v_image_path NOT LIKE (p_restaurant_id::text || '/menu/categories/%') THEN
      RAISE EXCEPTION 'Invalid category image storage path for restaurant' USING ERRCODE = '42501';
    END IF;
  END IF;

  v_slug := public.normalize_menu_slug(COALESCE(NULLIF(trim(COALESCE(p_slug, '')), ''), v_name), 'category');

  SELECT EXISTS (
    SELECT 1 FROM public.menu_categories
    WHERE restaurant_id = p_restaurant_id
      AND slug = v_slug
      AND deleted_at IS NULL
      AND (p_category_id IS NULL OR id <> p_category_id)
  ) INTO v_conflict;

  IF v_conflict THEN
    IF p_slug IS NOT NULL AND char_length(trim(p_slug)) > 0 THEN
      RAISE EXCEPTION 'Category slug "%" is already in use for this restaurant', v_slug USING ERRCODE = '23505';
    END IF;
    v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 4);
  END IF;

  IF p_category_id IS NULL THEN
    INSERT INTO public.menu_categories (
      restaurant_id, parent_category_id, name, slug, description,
      image_path, icon_name, sort_order, is_active
    )
    VALUES (
      p_restaurant_id, p_parent_category_id, v_name, v_slug,
      NULLIF(trim(COALESCE(p_description, '')), ''),
      v_image_path,
      NULLIF(trim(COALESCE(p_icon_name, '')), ''),
      COALESCE(p_sort_order, 0),
      COALESCE(p_is_active, true)
    )
    RETURNING id, version INTO v_id, v_version;

    PERFORM public.record_audit_log(
      p_restaurant_id, auth.uid(), 'MENU_CATEGORY_CREATED', 'menu_category', v_id, NULL,
      jsonb_build_object('name', v_name, 'slug', v_slug)
    );
  ELSE
    UPDATE public.menu_categories
    SET
      parent_category_id = p_parent_category_id,
      name = v_name,
      slug = v_slug,
      description = NULLIF(trim(COALESCE(p_description, '')), ''),
      image_path = v_image_path,
      icon_name = NULLIF(trim(COALESCE(p_icon_name, '')), ''),
      sort_order = COALESCE(p_sort_order, sort_order),
      is_active = COALESCE(p_is_active, is_active),
      version = version + 1
    WHERE id = p_category_id
      AND restaurant_id = p_restaurant_id
      AND deleted_at IS NULL
    RETURNING id, version INTO v_id, v_version;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Category not found or archived' USING ERRCODE = 'P0002';
    END IF;

    PERFORM public.record_audit_log(
      p_restaurant_id, auth.uid(), 'MENU_CATEGORY_UPDATED', 'menu_category', v_id, NULL,
      jsonb_build_object('name', v_name, 'slug', v_slug, 'version', v_version)
    );
  END IF;

  RETURN jsonb_build_object('id', v_id, 'slug', v_slug, 'version', v_version);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_menu_category(UUID, UUID, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, INTEGER, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_menu_category(UUID, UUID, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, INTEGER, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.reorder_menu_categories(
  p_restaurant_id UUID,
  p_orders JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_entry JSONB;
  v_cat_id UUID;
  v_sort INTEGER;
  v_updated INTEGER := 0;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to reorder categories' USING ERRCODE = '42501';
  END IF;

  IF p_orders IS NULL OR jsonb_typeof(p_orders) <> 'array' THEN
    RAISE EXCEPTION 'Invalid category ordering payload' USING ERRCODE = '22023';
  END IF;

  FOR v_entry IN SELECT * FROM jsonb_array_elements(p_orders)
  LOOP
    v_cat_id := (v_entry ->> 'id')::uuid;
    v_sort := (v_entry ->> 'sortOrder')::integer;

    UPDATE public.menu_categories
    SET
      sort_order = v_sort,
      parent_category_id = CASE
        WHEN v_entry ? 'parentCategoryId'
          THEN NULLIF(v_entry ->> 'parentCategoryId', '')::uuid
        ELSE parent_category_id
      END,
      version = version + 1
    WHERE id = v_cat_id
      AND restaurant_id = p_restaurant_id
      AND deleted_at IS NULL;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Category % does not belong to restaurant or is archived', v_cat_id USING ERRCODE = '23503';
    END IF;
    v_updated := v_updated + 1;
  END LOOP;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'MENU_CATEGORIES_REORDERED', 'menu_category', p_restaurant_id, NULL,
    jsonb_build_object('count', v_updated)
  );

  RETURN jsonb_build_object('updated', v_updated);
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_menu_categories(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reorder_menu_categories(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_menu_category(
  p_restaurant_id UUID,
  p_category_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_active_children INTEGER;
  v_active_items INTEGER;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to archive menu category' USING ERRCODE = '42501';
  END IF;

  PERFORM 1 FROM public.menu_categories
  WHERE id = p_category_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Menu category not found or already archived' USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*) INTO v_active_children
  FROM public.menu_categories
  WHERE restaurant_id = p_restaurant_id AND parent_category_id = p_category_id AND deleted_at IS NULL;

  IF v_active_children > 0 THEN
    RAISE EXCEPTION 'Cannot archive category with % active subcategories', v_active_children USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO v_active_items
  FROM public.menu_items
  WHERE restaurant_id = p_restaurant_id
    AND (category_id = p_category_id OR subcategory_id = p_category_id)
    AND deleted_at IS NULL;

  IF v_active_items > 0 THEN
    RAISE EXCEPTION 'Cannot archive category containing % active menu items. Move or archive items first.', v_active_items USING ERRCODE = '22023';
  END IF;

  UPDATE public.menu_categories
  SET deleted_at = timezone('utc', now()), is_active = false, version = version + 1
  WHERE id = p_category_id AND restaurant_id = p_restaurant_id;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'MENU_CATEGORY_ARCHIVED', 'menu_category', p_category_id, NULL, '{}'::jsonb
  );

  RETURN jsonb_build_object('archived', true, 'id', p_category_id);
END;
$$;

REVOKE ALL ON FUNCTION public.archive_menu_category(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archive_menu_category(UUID, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_menu_category(
  p_restaurant_id UUID,
  p_category_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cat public.menu_categories%ROWTYPE;
  v_parent_deleted TIMESTAMPTZ;
  v_next_slug TEXT;
  v_conflict BOOLEAN;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to restore menu category' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_cat
  FROM public.menu_categories
  WHERE id = p_category_id AND restaurant_id = p_restaurant_id AND deleted_at IS NOT NULL
  FOR UPDATE;

  IF v_cat.id IS NULL THEN
    RAISE EXCEPTION 'Archived category not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_cat.parent_category_id IS NOT NULL THEN
    SELECT deleted_at INTO v_parent_deleted
    FROM public.menu_categories
    WHERE id = v_cat.parent_category_id AND restaurant_id = p_restaurant_id;

    IF v_parent_deleted IS NOT NULL THEN
      RAISE EXCEPTION 'Restore the parent category before restoring this subcategory' USING ERRCODE = '22023';
    END IF;
  END IF;

  v_next_slug := v_cat.slug;
  SELECT EXISTS (
    SELECT 1 FROM public.menu_categories
    WHERE restaurant_id = p_restaurant_id AND slug = v_next_slug AND deleted_at IS NULL
  ) INTO v_conflict;

  IF v_conflict THEN
    v_next_slug := v_next_slug || '-' || substr(v_cat.id::text, 1, 4);
  END IF;

  UPDATE public.menu_categories
  SET deleted_at = NULL, is_active = true, slug = v_next_slug, version = version + 1
  WHERE id = p_category_id AND restaurant_id = p_restaurant_id;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'MENU_CATEGORY_RESTORED', 'menu_category', p_category_id, NULL,
    jsonb_build_object('slug', v_next_slug)
  );

  RETURN jsonb_build_object('restored', true, 'id', p_category_id, 'slug', v_next_slug);
END;
$$;

REVOKE ALL ON FUNCTION public.restore_menu_category(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.restore_menu_category(UUID, UUID) TO authenticated;

-- 5. Menu Item Full Upsert RPC (item + variants + add-on links + images + schedules)
CREATE OR REPLACE FUNCTION public.upsert_menu_item_full(
  p_restaurant_id UUID,
  p_item_id UUID DEFAULT NULL,
  p_expected_version INTEGER DEFAULT NULL,
  p_category_id UUID DEFAULT NULL,
  p_subcategory_id UUID DEFAULT NULL,
  p_name TEXT DEFAULT '',
  p_slug TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_base_price_paise BIGINT DEFAULT 0,
  p_promo_price_paise BIGINT DEFAULT NULL,
  p_dietary_tags public.menu_dietary_tag[] DEFAULT ARRAY['VEG']::public.menu_dietary_tag[],
  p_allergens TEXT[] DEFAULT '{}'::text[],
  p_allergen_notes TEXT DEFAULT NULL,
  p_prep_time_minutes INTEGER DEFAULT 15,
  p_spice_level public.menu_spice_level DEFAULT 'NONE',
  p_is_bestseller BOOLEAN DEFAULT false,
  p_is_chef_recommended BOOLEAN DEFAULT false,
  p_is_featured BOOLEAN DEFAULT false,
  p_availability_status public.menu_item_availability DEFAULT 'AVAILABLE',
  p_sort_order INTEGER DEFAULT 0,
  p_tax_category_name TEXT DEFAULT NULL,
  p_tax_rate_bps_override INTEGER DEFAULT NULL,
  p_variants JSONB DEFAULT '[]'::jsonb,
  p_addon_group_links JSONB DEFAULT '[]'::jsonb,
  p_images JSONB DEFAULT '[]'::jsonb,
  p_schedule_ids UUID[] DEFAULT '{}'::uuid[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_name TEXT := trim(COALESCE(p_name, ''));
  v_slug TEXT;
  v_slug_conflict BOOLEAN;
  v_item_id UUID;
  v_version INTEGER;
  v_primary_image_path TEXT := NULL;
  v_img JSONB;
  v_img_idx INTEGER := 0;
  v_has_primary_img BOOLEAN := false;
  v_var JSONB;
  v_var_idx INTEGER := 0;
  v_has_default_var BOOLEAN := false;
  v_keep_variant_ids UUID[] := '{}'::uuid[];
  v_var_id UUID;
  v_link JSONB;
  v_link_idx INTEGER := 0;
  v_sched_id UUID;
  v_addon_group_id UUID;
  v_min_ov INTEGER;
  v_max_ov INTEGER;
  v_req_ov BOOLEAN;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage menu items' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 1 OR char_length(v_name) > 120 THEN
    RAISE EXCEPTION 'Item name must be between 1 and 120 characters' USING ERRCODE = '22023';
  END IF;

  IF p_category_id IS NULL THEN
    RAISE EXCEPTION 'Category is required' USING ERRCODE = '22023';
  END IF;

  IF p_base_price_paise IS NULL OR p_base_price_paise < 0 THEN
    RAISE EXCEPTION 'Base price must be non-negative integer minor units' USING ERRCODE = '22023';
  END IF;

  IF p_promo_price_paise IS NOT NULL AND (p_promo_price_paise < 0 OR p_promo_price_paise >= p_base_price_paise) THEN
    RAISE EXCEPTION 'Promotional price must be >= 0 and strictly lower than base price' USING ERRCODE = '22023';
  END IF;

  v_slug := public.normalize_menu_slug(COALESCE(NULLIF(trim(COALESCE(p_slug, '')), ''), v_name), 'dish');

  SELECT EXISTS (
    SELECT 1 FROM public.menu_items
    WHERE restaurant_id = p_restaurant_id
      AND slug = v_slug
      AND deleted_at IS NULL
      AND (p_item_id IS NULL OR id <> p_item_id)
  ) INTO v_slug_conflict;

  IF v_slug_conflict THEN
    IF p_slug IS NOT NULL AND char_length(trim(p_slug)) > 0 THEN
      RAISE EXCEPTION 'Menu item slug "%" is already in use for this restaurant', v_slug USING ERRCODE = '23505';
    END IF;
    v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 4);
  END IF;

  -- Determine primary image path up front
  IF p_images IS NOT NULL AND jsonb_typeof(p_images) = 'array' THEN
    FOR v_img IN SELECT * FROM jsonb_array_elements(p_images)
    LOOP
      IF COALESCE(v_img ->> 'storagePath', '') LIKE '%..%'
        OR COALESCE(v_img ->> 'storagePath', '') NOT LIKE (p_restaurant_id::text || '/menu/items/%') THEN
        RAISE EXCEPTION 'Invalid menu item image storage path' USING ERRCODE = '42501';
      END IF;
      IF COALESCE((v_img ->> 'isPrimary')::boolean, false) AND NOT v_has_primary_img THEN
        v_has_primary_img := true;
        v_primary_image_path := v_img ->> 'storagePath';
      END IF;
    END LOOP;
    IF NOT v_has_primary_img AND jsonb_array_length(p_images) > 0 THEN
      v_primary_image_path := (p_images -> 0) ->> 'storagePath';
    END IF;
  END IF;

  IF p_item_id IS NULL THEN
    INSERT INTO public.menu_items (
      restaurant_id, category_id, subcategory_id, name, slug, description,
      base_price_paise, promo_price_paise, dietary_tags, allergens, allergen_notes,
      prep_time_minutes, spice_level, is_bestseller, is_chef_recommended, is_featured,
      availability_status, sort_order, tax_category_name, tax_rate_bps_override, image_path
    )
    VALUES (
      p_restaurant_id, p_category_id, p_subcategory_id, v_name, v_slug,
      NULLIF(trim(COALESCE(p_description, '')), ''),
      p_base_price_paise, p_promo_price_paise,
      COALESCE(p_dietary_tags, ARRAY['VEG']::public.menu_dietary_tag[]),
      COALESCE(p_allergens, '{}'::text[]),
      NULLIF(trim(COALESCE(p_allergen_notes, '')), ''),
      COALESCE(p_prep_time_minutes, 15),
      COALESCE(p_spice_level, 'NONE'),
      COALESCE(p_is_bestseller, false),
      COALESCE(p_is_chef_recommended, false),
      COALESCE(p_is_featured, false),
      COALESCE(p_availability_status, 'AVAILABLE'),
      COALESCE(p_sort_order, 0),
      NULLIF(trim(COALESCE(p_tax_category_name, '')), ''),
      p_tax_rate_bps_override,
      v_primary_image_path
    )
    RETURNING id, version INTO v_item_id, v_version;
  ELSE
    UPDATE public.menu_items
    SET
      category_id = p_category_id,
      subcategory_id = p_subcategory_id,
      name = v_name,
      slug = v_slug,
      description = NULLIF(trim(COALESCE(p_description, '')), ''),
      base_price_paise = p_base_price_paise,
      promo_price_paise = p_promo_price_paise,
      dietary_tags = COALESCE(p_dietary_tags, ARRAY['VEG']::public.menu_dietary_tag[]),
      allergens = COALESCE(p_allergens, '{}'::text[]),
      allergen_notes = NULLIF(trim(COALESCE(p_allergen_notes, '')), ''),
      prep_time_minutes = COALESCE(p_prep_time_minutes, 15),
      spice_level = COALESCE(p_spice_level, 'NONE'),
      is_bestseller = COALESCE(p_is_bestseller, false),
      is_chef_recommended = COALESCE(p_is_chef_recommended, false),
      is_featured = COALESCE(p_is_featured, false),
      availability_status = COALESCE(p_availability_status, 'AVAILABLE'),
      sort_order = COALESCE(p_sort_order, 0),
      tax_category_name = NULLIF(trim(COALESCE(p_tax_category_name, '')), ''),
      tax_rate_bps_override = p_tax_rate_bps_override,
      image_path = v_primary_image_path,
      deleted_at = CASE WHEN p_availability_status = 'ARCHIVED' THEN COALESCE(deleted_at, timezone('utc', now())) ELSE NULL END,
      version = version + 1
    WHERE id = p_item_id
      AND restaurant_id = p_restaurant_id
      AND (p_expected_version IS NULL OR version = p_expected_version)
    RETURNING id, version INTO v_item_id, v_version;

    IF v_item_id IS NULL THEN
      RAISE EXCEPTION 'Menu item not found or version conflict occurred' USING ERRCODE = '40001';
    END IF;
  END IF;

  -- Sync Variants (validate uniqueness, clean removals, avoid swap collisions)
  UPDATE public.menu_item_variants
  SET is_default = false
  WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_item_id;

  IF p_variants IS NOT NULL AND jsonb_typeof(p_variants) = 'array' THEN
    -- Validate variant inputs & collect explicit IDs to keep
    FOR v_var IN SELECT * FROM jsonb_array_elements(p_variants)
    LOOP
      IF trim(COALESCE(v_var ->> 'name', '')) = '' THEN
        RAISE EXCEPTION 'Variant name cannot be empty' USING ERRCODE = '22023';
      END IF;
      IF (v_var ->> 'pricePaise')::bigint < 0 THEN
        RAISE EXCEPTION 'Variant price must be non-negative' USING ERRCODE = '22023';
      END IF;
      v_var_id := NULLIF(v_var ->> 'id', '')::uuid;
      IF v_var_id IS NOT NULL THEN
        v_keep_variant_ids := array_append(v_keep_variant_ids, v_var_id);
      END IF;
    END LOOP;

    -- Reject duplicate case-insensitive variant names in payload
    IF EXISTS (
      SELECT lower(trim(elem ->> 'name'))
      FROM jsonb_array_elements(p_variants) AS elem
      GROUP BY lower(trim(elem ->> 'name'))
      HAVING count(*) > 1
    ) THEN
      RAISE EXCEPTION 'Duplicate variant names are not allowed on the same item' USING ERRCODE = '23505';
    END IF;
  END IF;

  -- Remove variants not in payload (disable if already referenced by order_items)
  DELETE FROM public.menu_item_variants AS v
  WHERE v.restaurant_id = p_restaurant_id
    AND v.menu_item_id = v_item_id
    AND NOT (v.id = ANY (v_keep_variant_ids))
    AND NOT EXISTS (
      SELECT 1 FROM public.order_items AS oi
      WHERE oi.restaurant_id = p_restaurant_id AND oi.variant_id = v.id
    );

  UPDATE public.menu_item_variants AS v
  SET is_available = false, is_default = false
  WHERE v.restaurant_id = p_restaurant_id
    AND v.menu_item_id = v_item_id
    AND NOT (v.id = ANY (v_keep_variant_ids));

  -- Temporarily disambiguate names of kept variants so swapping names never hits unique index
  UPDATE public.menu_item_variants AS v
  SET name = '__tmp_' || v.id::text
  WHERE v.restaurant_id = p_restaurant_id
    AND v.menu_item_id = v_item_id
    AND v.id = ANY (v_keep_variant_ids);

  v_keep_variant_ids := '{}'::uuid[];

  IF p_variants IS NOT NULL AND jsonb_typeof(p_variants) = 'array' THEN
    FOR v_var IN SELECT * FROM jsonb_array_elements(p_variants)
    LOOP
      v_var_id := NULLIF(v_var ->> 'id', '')::uuid;

      IF v_var_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.menu_item_variants
        WHERE id = v_var_id AND restaurant_id = p_restaurant_id AND menu_item_id = v_item_id
      ) THEN
        UPDATE public.menu_item_variants
        SET
          name = trim(v_var ->> 'name'),
          price_paise = (v_var ->> 'pricePaise')::bigint,
          is_available = COALESCE((v_var ->> 'isAvailable')::boolean, true),
          sort_order = COALESCE((v_var ->> 'sortOrder')::integer, v_var_idx),
          is_default = CASE
            WHEN NOT v_has_default_var AND COALESCE((v_var ->> 'isDefault')::boolean, false) THEN true
            ELSE false
          END,
          sku_code = NULLIF(trim(COALESCE(v_var ->> 'skuCode', '')), '')
        WHERE id = v_var_id AND restaurant_id = p_restaurant_id;
      ELSE
        INSERT INTO public.menu_item_variants (
          restaurant_id, menu_item_id, name, price_paise, is_available, sort_order, is_default, sku_code
        )
        VALUES (
          p_restaurant_id,
          v_item_id,
          trim(v_var ->> 'name'),
          (v_var ->> 'pricePaise')::bigint,
          COALESCE((v_var ->> 'isAvailable')::boolean, true),
          COALESCE((v_var ->> 'sortOrder')::integer, v_var_idx),
          CASE
            WHEN NOT v_has_default_var AND COALESCE((v_var ->> 'isDefault')::boolean, false) THEN true
            ELSE false
          END,
          NULLIF(trim(COALESCE(v_var ->> 'skuCode', '')), '')
        )
        RETURNING id INTO v_var_id;
      END IF;

      IF COALESCE((v_var ->> 'isDefault')::boolean, false) THEN
        v_has_default_var := true;
      END IF;

      v_keep_variant_ids := array_append(v_keep_variant_ids, v_var_id);
      v_var_idx := v_var_idx + 1;
    END LOOP;
  END IF;

  IF NOT v_has_default_var AND array_length(v_keep_variant_ids, 1) > 0 THEN
    UPDATE public.menu_item_variants
    SET is_default = true
    WHERE id = v_keep_variant_ids[1] AND restaurant_id = p_restaurant_id;
  END IF;

  -- Sync Add-on Group Links
  DELETE FROM public.menu_item_addon_groups
  WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_item_id;

  IF p_addon_group_links IS NOT NULL AND jsonb_typeof(p_addon_group_links) = 'array' THEN
    FOR v_link IN SELECT * FROM jsonb_array_elements(p_addon_group_links)
    LOOP
      v_addon_group_id := (v_link ->> 'addonGroupId')::uuid;
      IF NOT EXISTS (
        SELECT 1 FROM public.menu_addon_groups
        WHERE id = v_addon_group_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
      ) THEN
        RAISE EXCEPTION 'Add-on group % does not belong to this restaurant', v_addon_group_id USING ERRCODE = '23503';
      END IF;

      v_req_ov := CASE WHEN v_link ? 'isRequiredOverride' AND v_link ->> 'isRequiredOverride' IS NOT NULL
        THEN (v_link ->> 'isRequiredOverride')::boolean ELSE NULL END;
      v_min_ov := CASE WHEN v_link ? 'minSelectionsOverride' AND v_link ->> 'minSelectionsOverride' IS NOT NULL
        THEN (v_link ->> 'minSelectionsOverride')::integer ELSE NULL END;
      v_max_ov := CASE WHEN v_link ? 'maxSelectionsOverride' AND v_link ->> 'maxSelectionsOverride' IS NOT NULL
        THEN (v_link ->> 'maxSelectionsOverride')::integer ELSE NULL END;

      INSERT INTO public.menu_item_addon_groups (
        restaurant_id, menu_item_id, addon_group_id, sort_order,
        is_required_override, min_selections_override, max_selections_override
      )
      VALUES (
        p_restaurant_id, v_item_id, v_addon_group_id,
        COALESCE((v_link ->> 'sortOrder')::integer, v_link_idx),
        v_req_ov, v_min_ov, v_max_ov
      );
      v_link_idx := v_link_idx + 1;
    END LOOP;
  END IF;

  -- Sync Images
  DELETE FROM public.menu_item_images
  WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_item_id;

  IF p_images IS NOT NULL AND jsonb_typeof(p_images) = 'array' THEN
    v_has_primary_img := false;
    FOR v_img IN SELECT * FROM jsonb_array_elements(p_images)
    LOOP
      INSERT INTO public.menu_item_images (
        restaurant_id, menu_item_id, storage_path, is_primary, sort_order, alt_text, mime_type, file_size_bytes
      )
      VALUES (
        p_restaurant_id,
        v_item_id,
        v_img ->> 'storagePath',
        CASE
          WHEN NOT v_has_primary_img AND (COALESCE((v_img ->> 'isPrimary')::boolean, false) OR v_img ->> 'storagePath' = v_primary_image_path)
          THEN true ELSE false
        END,
        COALESCE((v_img ->> 'sortOrder')::integer, v_img_idx),
        NULLIF(trim(COALESCE(v_img ->> 'altText', '')), ''),
        NULLIF(trim(COALESCE(v_img ->> 'mimeType', '')), ''),
        CASE WHEN v_img ? 'fileSizeBytes' AND v_img ->> 'fileSizeBytes' IS NOT NULL
          THEN (v_img ->> 'fileSizeBytes')::integer ELSE NULL END
      );
      IF (COALESCE((v_img ->> 'isPrimary')::boolean, false) OR v_img ->> 'storagePath' = v_primary_image_path) THEN
        v_has_primary_img := true;
      END IF;
      v_img_idx := v_img_idx + 1;
    END LOOP;
  END IF;

  -- Sync Schedule Links
  DELETE FROM public.menu_item_schedules
  WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_item_id;

  IF p_schedule_ids IS NOT NULL AND array_length(p_schedule_ids, 1) > 0 THEN
    FOREACH v_sched_id IN ARRAY p_schedule_ids
    LOOP
      IF NOT EXISTS (
        SELECT 1 FROM public.menu_schedules
        WHERE id = v_sched_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
      ) THEN
        RAISE EXCEPTION 'Menu schedule % does not belong to this restaurant', v_sched_id USING ERRCODE = '23503';
      END IF;

      INSERT INTO public.menu_item_schedules (restaurant_id, menu_item_id, schedule_id)
      VALUES (p_restaurant_id, v_item_id, v_sched_id)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(),
    CASE WHEN p_item_id IS NULL THEN 'MENU_ITEM_CREATED' ELSE 'MENU_ITEM_UPDATED' END,
    'menu_item', v_item_id, NULL,
    jsonb_build_object('name', v_name, 'slug', v_slug, 'version', v_version)
  );

  RETURN jsonb_build_object('id', v_item_id, 'slug', v_slug, 'version', v_version);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_menu_item_full(
  UUID, UUID, INTEGER, UUID, UUID, TEXT, TEXT, TEXT, BIGINT, BIGINT,
  public.menu_dietary_tag[], TEXT[], TEXT, INTEGER, public.menu_spice_level,
  BOOLEAN, BOOLEAN, BOOLEAN, public.menu_item_availability, INTEGER, TEXT, INTEGER,
  JSONB, JSONB, JSONB, UUID[]
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_menu_item_full(
  UUID, UUID, INTEGER, UUID, UUID, TEXT, TEXT, TEXT, BIGINT, BIGINT,
  public.menu_dietary_tag[], TEXT[], TEXT, INTEGER, public.menu_spice_level,
  BOOLEAN, BOOLEAN, BOOLEAN, public.menu_item_availability, INTEGER, TEXT, INTEGER,
  JSONB, JSONB, JSONB, UUID[]
) TO authenticated;

-- 6. Duplicate Menu Item RPC
CREATE OR REPLACE FUNCTION public.duplicate_menu_item(
  p_restaurant_id UUID,
  p_menu_item_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_src public.menu_items%ROWTYPE;
  v_new_id UUID;
  v_new_name TEXT;
  v_new_slug TEXT;
  v_suffix INTEGER := 1;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to duplicate menu items' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_src
  FROM public.menu_items
  WHERE id = p_menu_item_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL;

  IF v_src.id IS NULL THEN
    RAISE EXCEPTION 'Menu item not found or archived' USING ERRCODE = 'P0002';
  END IF;

  v_new_name := left(v_src.name, 108) || ' (Copy)';
  v_new_slug := v_src.slug || '-copy';
  WHILE EXISTS (
    SELECT 1 FROM public.menu_items
    WHERE restaurant_id = p_restaurant_id AND slug = v_new_slug AND deleted_at IS NULL
  ) LOOP
    v_suffix := v_suffix + 1;
    v_new_slug := v_src.slug || '-copy-' || v_suffix::text;
  END LOOP;

  INSERT INTO public.menu_items (
    restaurant_id, category_id, subcategory_id, name, slug, description,
    base_price_paise, promo_price_paise, dietary_tags, allergens, allergen_notes,
    prep_time_minutes, spice_level, is_bestseller, is_chef_recommended, is_featured,
    availability_status, sort_order, tax_category_name, tax_rate_bps_override, image_path
  )
  VALUES (
    p_restaurant_id, v_src.category_id, v_src.subcategory_id, v_new_name, v_new_slug, v_src.description,
    v_src.base_price_paise, v_src.promo_price_paise, v_src.dietary_tags, v_src.allergens, v_src.allergen_notes,
    v_src.prep_time_minutes, v_src.spice_level, false, v_src.is_chef_recommended, false,
    'HIDDEN', v_src.sort_order + 1, v_src.tax_category_name, v_src.tax_rate_bps_override, v_src.image_path
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.menu_item_variants (
    restaurant_id, menu_item_id, name, price_paise, is_available, sort_order, is_default, sku_code
  )
  SELECT p_restaurant_id, v_new_id, name, price_paise, is_available, sort_order, is_default, sku_code
  FROM public.menu_item_variants
  WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_src.id;

  INSERT INTO public.menu_item_addon_groups (
    restaurant_id, menu_item_id, addon_group_id, sort_order,
    is_required_override, min_selections_override, max_selections_override
  )
  SELECT p_restaurant_id, v_new_id, addon_group_id, sort_order,
    is_required_override, min_selections_override, max_selections_override
  FROM public.menu_item_addon_groups
  WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_src.id;

  INSERT INTO public.menu_item_images (
    restaurant_id, menu_item_id, storage_path, is_primary, sort_order, alt_text, mime_type, file_size_bytes
  )
  SELECT p_restaurant_id, v_new_id, storage_path, is_primary, sort_order, alt_text, mime_type, file_size_bytes
  FROM public.menu_item_images
  WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_src.id;

  INSERT INTO public.menu_item_schedules (restaurant_id, menu_item_id, schedule_id)
  SELECT p_restaurant_id, v_new_id, schedule_id
  FROM public.menu_item_schedules
  WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_src.id;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'MENU_ITEM_DUPLICATED', 'menu_item', v_new_id, NULL,
    jsonb_build_object('sourceItemId', v_src.id, 'slug', v_new_slug)
  );

  RETURN jsonb_build_object('id', v_new_id, 'slug', v_new_slug);
END;
$$;

REVOKE ALL ON FUNCTION public.duplicate_menu_item(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.duplicate_menu_item(UUID, UUID) TO authenticated;

-- 7. Bulk Availability / Archive / Restore RPCs
CREATE OR REPLACE FUNCTION public.bulk_update_menu_item_availability(
  p_restaurant_id UUID,
  p_menu_item_ids UUID[],
  p_availability_status public.menu_item_availability
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_updated INTEGER := 0;
  v_item RECORD;
  v_next_slug TEXT;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to update menu availability' USING ERRCODE = '42501';
  END IF;

  IF p_menu_item_ids IS NULL OR cardinality(p_menu_item_ids) = 0 THEN
    RETURN jsonb_build_object('updated', 0);
  END IF;

  IF p_availability_status = 'ARCHIVED' THEN
    UPDATE public.menu_items
    SET
      availability_status = 'ARCHIVED',
      is_available = false,
      deleted_at = COALESCE(deleted_at, timezone('utc', now())),
      version = version + 1
    WHERE restaurant_id = p_restaurant_id
      AND id = ANY (p_menu_item_ids);
    GET DIAGNOSTICS v_updated = ROW_COUNT;
  ELSE
    -- When restoring or changing status, ensure category isn't archived and slug doesn't clash
    FOR v_item IN
      SELECT * FROM public.menu_items
      WHERE restaurant_id = p_restaurant_id AND id = ANY (p_menu_item_ids)
      FOR UPDATE
    LOOP
      v_next_slug := v_item.slug;
      IF v_item.deleted_at IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.menu_items
        WHERE restaurant_id = p_restaurant_id
          AND slug = v_next_slug
          AND deleted_at IS NULL
          AND id <> v_item.id
      ) THEN
        v_next_slug := v_next_slug || '-' || substr(v_item.id::text, 1, 4);
      END IF;

      UPDATE public.menu_items
      SET
        availability_status = p_availability_status,
        is_available = (p_availability_status = 'AVAILABLE'),
        deleted_at = NULL,
        slug = v_next_slug,
        version = version + 1
      WHERE id = v_item.id AND restaurant_id = p_restaurant_id;

      v_updated := v_updated + 1;
    END LOOP;
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'MENU_ITEMS_AVAILABILITY_UPDATED', 'menu_item', NULL, NULL,
    jsonb_build_object('status', p_availability_status, 'count', v_updated)
  );

  RETURN jsonb_build_object('updated', v_updated, 'status', p_availability_status);
END;
$$;

REVOKE ALL ON FUNCTION public.bulk_update_menu_item_availability(UUID, UUID[], public.menu_item_availability) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bulk_update_menu_item_availability(UUID, UUID[], public.menu_item_availability) TO authenticated;

-- 8. Reusable Add-on Group & Add-ons RPCs
CREATE OR REPLACE FUNCTION public.upsert_menu_addon_group(
  p_restaurant_id UUID,
  p_group_id UUID DEFAULT NULL,
  p_name TEXT DEFAULT '',
  p_description TEXT DEFAULT NULL,
  p_is_required BOOLEAN DEFAULT false,
  p_min_selections INTEGER DEFAULT 0,
  p_max_selections INTEGER DEFAULT 1,
  p_sort_order INTEGER DEFAULT 0,
  p_is_active BOOLEAN DEFAULT true,
  p_addons JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_name TEXT := trim(COALESCE(p_name, ''));
  v_group_id UUID;
  v_addon JSONB;
  v_addon_id UUID;
  v_keep_addon_ids UUID[] := '{}'::uuid[];
  v_idx INTEGER := 0;
  v_available_count INTEGER := 0;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage add-on groups' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 1 OR char_length(v_name) > 80 THEN
    RAISE EXCEPTION 'Add-on group name must be between 1 and 80 characters' USING ERRCODE = '22023';
  END IF;

  IF p_min_selections < 0 OR p_max_selections < 1 OR p_max_selections < p_min_selections THEN
    RAISE EXCEPTION 'Invalid min/max selection limits' USING ERRCODE = '22023';
  END IF;

  IF p_is_required AND p_min_selections < 1 THEN
    RAISE EXCEPTION 'Required add-on groups must have minimum selections >= 1' USING ERRCODE = '22023';
  END IF;

  IF p_addons IS NOT NULL AND jsonb_typeof(p_addons) = 'array' THEN
    FOR v_addon IN SELECT * FROM jsonb_array_elements(p_addons)
    LOOP
      IF trim(COALESCE(v_addon ->> 'name', '')) = '' THEN
        RAISE EXCEPTION 'Add-on name cannot be empty' USING ERRCODE = '22023';
      END IF;
      IF (v_addon ->> 'pricePaise')::bigint < 0 THEN
        RAISE EXCEPTION 'Add-on price must be non-negative' USING ERRCODE = '22023';
      END IF;
      IF COALESCE((v_addon ->> 'isAvailable')::boolean, true) THEN
        v_available_count := v_available_count + 1;
      END IF;
    END LOOP;
  END IF;

  IF p_is_required AND p_is_active AND v_available_count < p_min_selections THEN
    RAISE EXCEPTION 'Required add-on group needs at least % available add-on option(s)', p_min_selections USING ERRCODE = '22023';
  END IF;

  IF p_group_id IS NULL THEN
    INSERT INTO public.menu_addon_groups (
      restaurant_id, name, description, is_required, min_selections, max_selections, sort_order, is_active
    )
    VALUES (
      p_restaurant_id, v_name, NULLIF(trim(COALESCE(p_description, '')), ''),
      p_is_required, p_min_selections, p_max_selections, COALESCE(p_sort_order, 0), COALESCE(p_is_active, true)
    )
    RETURNING id INTO v_group_id;
  ELSE
    UPDATE public.menu_addon_groups
    SET
      name = v_name,
      description = NULLIF(trim(COALESCE(p_description, '')), ''),
      is_required = p_is_required,
      min_selections = p_min_selections,
      max_selections = p_max_selections,
      sort_order = COALESCE(p_sort_order, 0),
      is_active = COALESCE(p_is_active, true)
    WHERE id = p_group_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
    RETURNING id INTO v_group_id;

    IF v_group_id IS NULL THEN
      RAISE EXCEPTION 'Add-on group not found or archived' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  IF p_addons IS NOT NULL AND jsonb_typeof(p_addons) = 'array' THEN
    FOR v_addon IN SELECT * FROM jsonb_array_elements(p_addons)
    LOOP
      v_addon_id := NULLIF(v_addon ->> 'id', '')::uuid;
      IF v_addon_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.menu_addons
        WHERE id = v_addon_id AND restaurant_id = p_restaurant_id AND addon_group_id = v_group_id
      ) THEN
        UPDATE public.menu_addons
        SET
          name = trim(v_addon ->> 'name'),
          price_paise = (v_addon ->> 'pricePaise')::bigint,
          is_veg = COALESCE((v_addon ->> 'isVeg')::boolean, true),
          is_available = COALESCE((v_addon ->> 'isAvailable')::boolean, true),
          sort_order = COALESCE((v_addon ->> 'sortOrder')::integer, v_idx),
          deleted_at = NULL
        WHERE id = v_addon_id AND restaurant_id = p_restaurant_id;
      ELSE
        INSERT INTO public.menu_addons (
          restaurant_id, addon_group_id, name, price_paise, is_veg, is_available, sort_order
        )
        VALUES (
          p_restaurant_id,
          v_group_id,
          trim(v_addon ->> 'name'),
          (v_addon ->> 'pricePaise')::bigint,
          COALESCE((v_addon ->> 'isVeg')::boolean, true),
          COALESCE((v_addon ->> 'isAvailable')::boolean, true),
          COALESCE((v_addon ->> 'sortOrder')::integer, v_idx)
        )
        RETURNING id INTO v_addon_id;
      END IF;
      v_keep_addon_ids := array_append(v_keep_addon_ids, v_addon_id);
      v_idx := v_idx + 1;
    END LOOP;
  END IF;

  UPDATE public.menu_addons
  SET deleted_at = timezone('utc', now()), is_available = false
  WHERE restaurant_id = p_restaurant_id
    AND addon_group_id = v_group_id
    AND deleted_at IS NULL
    AND NOT (id = ANY (v_keep_addon_ids));

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(),
    CASE WHEN p_group_id IS NULL THEN 'MENU_ADDON_GROUP_CREATED' ELSE 'MENU_ADDON_GROUP_UPDATED' END,
    'menu_addon_group', v_group_id, NULL,
    jsonb_build_object('name', v_name, 'addonsCount', array_length(v_keep_addon_ids, 1))
  );

  RETURN jsonb_build_object('id', v_group_id);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_menu_addon_group(UUID, UUID, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER, INTEGER, BOOLEAN, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_menu_addon_group(UUID, UUID, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER, INTEGER, BOOLEAN, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_menu_addon_group(
  p_restaurant_id UUID,
  p_group_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to archive add-on group' USING ERRCODE = '42501';
  END IF;

  UPDATE public.menu_addon_groups
  SET deleted_at = timezone('utc', now()), is_active = false
  WHERE id = p_group_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Add-on group not found or already archived' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.menu_item_addon_groups
  WHERE restaurant_id = p_restaurant_id AND addon_group_id = p_group_id;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'MENU_ADDON_GROUP_ARCHIVED', 'menu_addon_group', p_group_id, NULL, '{}'::jsonb
  );

  RETURN jsonb_build_object('archived', true, 'id', p_group_id);
END;
$$;

REVOKE ALL ON FUNCTION public.archive_menu_addon_group(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archive_menu_addon_group(UUID, UUID) TO authenticated;

-- 9. Menu Scheduling RPCs
CREATE OR REPLACE FUNCTION public.upsert_menu_schedule(
  p_restaurant_id UUID,
  p_schedule_id UUID DEFAULT NULL,
  p_name TEXT DEFAULT '',
  p_schedule_type public.menu_schedule_type DEFAULT 'CUSTOM',
  p_description TEXT DEFAULT NULL,
  p_days_of_week SMALLINT[] DEFAULT '{0,1,2,3,4,5,6}'::smallint[],
  p_start_time TIME DEFAULT '09:00',
  p_end_time TIME DEFAULT '22:00',
  p_is_enabled BOOLEAN DEFAULT true,
  p_priority INTEGER DEFAULT 0,
  p_item_ids UUID[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_name TEXT := trim(COALESCE(p_name, ''));
  v_schedule_id UUID;
  v_item_id UUID;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage menu schedules' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 1 OR char_length(v_name) > 80 THEN
    RAISE EXCEPTION 'Schedule name must be between 1 and 80 characters' USING ERRCODE = '22023';
  END IF;

  IF p_start_time = p_end_time THEN
    RAISE EXCEPTION 'Schedule start and end times cannot be identical' USING ERRCODE = '22023';
  END IF;

  IF p_days_of_week IS NULL OR cardinality(p_days_of_week) = 0 OR NOT (p_days_of_week <@ ARRAY[0,1,2,3,4,5,6]::smallint[]) THEN
    RAISE EXCEPTION 'Select at least one valid day of week (0..6)' USING ERRCODE = '22023';
  END IF;

  IF p_schedule_id IS NULL THEN
    INSERT INTO public.menu_schedules (
      restaurant_id, name, schedule_type, description, days_of_week,
      start_time, end_time, is_enabled, priority
    )
    VALUES (
      p_restaurant_id, v_name, COALESCE(p_schedule_type, 'CUSTOM'),
      NULLIF(trim(COALESCE(p_description, '')), ''),
      p_days_of_week, p_start_time, p_end_time, COALESCE(p_is_enabled, true), COALESCE(p_priority, 0)
    )
    RETURNING id INTO v_schedule_id;
  ELSE
    UPDATE public.menu_schedules
    SET
      name = v_name,
      schedule_type = COALESCE(p_schedule_type, 'CUSTOM'),
      description = NULLIF(trim(COALESCE(p_description, '')), ''),
      days_of_week = p_days_of_week,
      start_time = p_start_time,
      end_time = p_end_time,
      is_enabled = COALESCE(p_is_enabled, true),
      priority = COALESCE(p_priority, 0)
    WHERE id = p_schedule_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
    RETURNING id INTO v_schedule_id;

    IF v_schedule_id IS NULL THEN
      RAISE EXCEPTION 'Menu schedule not found or archived' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  IF p_item_ids IS NOT NULL THEN
    DELETE FROM public.menu_item_schedules
    WHERE restaurant_id = p_restaurant_id AND schedule_id = v_schedule_id;

    FOREACH v_item_id IN ARRAY p_item_ids
    LOOP
      IF NOT EXISTS (
        SELECT 1 FROM public.menu_items
        WHERE id = v_item_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
      ) THEN
        RAISE EXCEPTION 'Menu item % does not belong to this restaurant', v_item_id USING ERRCODE = '23503';
      END IF;
      INSERT INTO public.menu_item_schedules (restaurant_id, menu_item_id, schedule_id)
      VALUES (p_restaurant_id, v_item_id, v_schedule_id)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(),
    CASE WHEN p_schedule_id IS NULL THEN 'MENU_SCHEDULE_CREATED' ELSE 'MENU_SCHEDULE_UPDATED' END,
    'menu_schedule', v_schedule_id, NULL,
    jsonb_build_object('name', v_name, 'type', p_schedule_type)
  );

  RETURN jsonb_build_object('id', v_schedule_id);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_menu_schedule(UUID, UUID, TEXT, public.menu_schedule_type, TEXT, SMALLINT[], TIME, TIME, BOOLEAN, INTEGER, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_menu_schedule(UUID, UUID, TEXT, public.menu_schedule_type, TEXT, SMALLINT[], TIME, TIME, BOOLEAN, INTEGER, UUID[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.toggle_menu_schedule(
  p_restaurant_id UUID,
  p_schedule_id UUID,
  p_is_enabled BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to toggle menu schedule' USING ERRCODE = '42501';
  END IF;

  UPDATE public.menu_schedules
  SET is_enabled = p_is_enabled
  WHERE id = p_schedule_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Menu schedule not found' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'MENU_SCHEDULE_TOGGLED', 'menu_schedule', p_schedule_id, NULL,
    jsonb_build_object('isEnabled', p_is_enabled)
  );

  RETURN jsonb_build_object('id', p_schedule_id, 'isEnabled', p_is_enabled);
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_menu_schedule(UUID, UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.toggle_menu_schedule(UUID, UUID, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_menu_schedule(
  p_restaurant_id UUID,
  p_schedule_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.manage') THEN
    RAISE EXCEPTION 'Unauthorized to archive menu schedule' USING ERRCODE = '42501';
  END IF;

  UPDATE public.menu_schedules
  SET deleted_at = timezone('utc', now()), is_enabled = false
  WHERE id = p_schedule_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Menu schedule not found or already archived' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.menu_item_schedules
  WHERE restaurant_id = p_restaurant_id AND schedule_id = p_schedule_id;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'MENU_SCHEDULE_ARCHIVED', 'menu_schedule', p_schedule_id, NULL, '{}'::jsonb
  );

  RETURN jsonb_build_object('archived', true, 'id', p_schedule_id);
END;
$$;

REVOKE ALL ON FUNCTION public.archive_menu_schedule(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archive_menu_schedule(UUID, UUID) TO authenticated;

-- 10. Trusted Backend Variant & Add-on Selection + Pricing Validator
-- Enforces variant ownership, item availability, and min/max/required add-on rules server-side.
CREATE OR REPLACE FUNCTION public.validate_menu_item_selection(
  p_restaurant_id UUID,
  p_menu_item_id UUID,
  p_variant_id UUID DEFAULT NULL,
  p_addon_ids UUID[] DEFAULT '{}'::uuid[]
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item public.menu_items%ROWTYPE;
  v_variant public.menu_item_variants%ROWTYPE;
  v_has_variants BOOLEAN;
  v_unit_price_paise BIGINT;
  v_addons_total_paise BIGINT := 0;
  v_group RECORD;
  v_selected_in_group INTEGER;
  v_eff_required BOOLEAN;
  v_eff_min INTEGER;
  v_eff_max INTEGER;
  v_addon_id UUID;
  v_addon RECORD;
  v_addon_snapshots JSONB := '[]'::jsonb;
  v_unique_addons UUID[];
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'menu.read') THEN
    RAISE EXCEPTION 'Unauthorized to access restaurant menu' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_item
  FROM public.menu_items
  WHERE id = p_menu_item_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL;

  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Menu item not found or archived' USING ERRCODE = 'P0002';
  END IF;

  IF v_item.availability_status <> 'AVAILABLE' THEN
    RAISE EXCEPTION 'Menu item "%" is currently %', v_item.name, v_item.availability_status USING ERRCODE = '22023';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.menu_item_variants
    WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_item.id AND is_available = true
  ) INTO v_has_variants;

  IF p_variant_id IS NOT NULL THEN
    SELECT * INTO v_variant
    FROM public.menu_item_variants
    WHERE id = p_variant_id AND restaurant_id = p_restaurant_id AND menu_item_id = v_item.id;

    IF v_variant.id IS NULL THEN
      RAISE EXCEPTION 'Selected variant does not belong to this menu item' USING ERRCODE = '23503';
    END IF;
    IF NOT v_variant.is_available THEN
      RAISE EXCEPTION 'Selected variant "%" is unavailable', v_variant.name USING ERRCODE = '22023';
    END IF;
    v_unit_price_paise := v_variant.price_paise;
  ELSE
    IF v_has_variants THEN
      SELECT * INTO v_variant
      FROM public.menu_item_variants
      WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_item.id AND is_available = true
      ORDER BY is_default DESC, sort_order ASC
      LIMIT 1;
      IF v_variant.id IS NOT NULL THEN
        v_unit_price_paise := v_variant.price_paise;
      ELSE
        v_unit_price_paise := COALESCE(v_item.promo_price_paise, v_item.base_price_paise);
      END IF;
    ELSE
      v_unit_price_paise := COALESCE(v_item.promo_price_paise, v_item.base_price_paise);
    END IF;
  END IF;

  -- Deduplicate selected add-on IDs and validate each belongs to an attached active group of this item
  SELECT COALESCE(array_agg(DISTINCT x), '{}'::uuid[]) INTO v_unique_addons
  FROM unnest(COALESCE(p_addon_ids, '{}'::uuid[])) AS x
  WHERE x IS NOT NULL;

  FOREACH v_addon_id IN ARRAY v_unique_addons
  LOOP
    SELECT a.*, g.id AS group_id, g.name AS group_name
    INTO v_addon
    FROM public.menu_addons AS a
    JOIN public.menu_addon_groups AS g ON g.id = a.addon_group_id AND g.restaurant_id = a.restaurant_id
    JOIN public.menu_item_addon_groups AS link ON link.addon_group_id = g.id AND link.restaurant_id = g.restaurant_id
    WHERE a.id = v_addon_id
      AND a.restaurant_id = p_restaurant_id
      AND a.deleted_at IS NULL
      AND g.deleted_at IS NULL
      AND g.is_active = true
      AND link.menu_item_id = v_item.id;

    IF v_addon.id IS NULL THEN
      RAISE EXCEPTION 'Selected add-on % is invalid for this menu item', v_addon_id USING ERRCODE = '23503';
    END IF;
    IF NOT v_addon.is_available THEN
      RAISE EXCEPTION 'Selected add-on "%" is unavailable', v_addon.name USING ERRCODE = '22023';
    END IF;

    v_addons_total_paise := v_addons_total_paise + v_addon.price_paise;
    v_addon_snapshots := v_addon_snapshots || jsonb_build_object(
      'addonId', v_addon.id,
      'groupId', v_addon.group_id,
      'groupName', v_addon.group_name,
      'name', v_addon.name,
      'pricePaise', v_addon.price_paise
    );
  END LOOP;

  -- Validate min/max/required constraints across all active add-on groups linked to this item
  FOR v_group IN
    SELECT
      g.id,
      g.name,
      COALESCE(link.is_required_override, g.is_required) AS eff_required,
      COALESCE(link.min_selections_override, g.min_selections) AS eff_min,
      COALESCE(link.max_selections_override, g.max_selections) AS eff_max
    FROM public.menu_item_addon_groups AS link
    JOIN public.menu_addon_groups AS g ON g.id = link.addon_group_id AND g.restaurant_id = link.restaurant_id
    WHERE link.restaurant_id = p_restaurant_id
      AND link.menu_item_id = v_item.id
      AND g.deleted_at IS NULL
      AND g.is_active = true
  LOOP
    v_eff_required := v_group.eff_required;
    v_eff_min := CASE WHEN v_eff_required THEN GREATEST(1, v_group.eff_min) ELSE v_group.eff_min END;
    v_eff_max := GREATEST(v_eff_min, v_group.eff_max);

    SELECT count(*) INTO v_selected_in_group
    FROM public.menu_addons AS a
    WHERE a.restaurant_id = p_restaurant_id
      AND a.addon_group_id = v_group.id
      AND a.id = ANY (v_unique_addons);

    IF v_selected_in_group < v_eff_min THEN
      RAISE EXCEPTION 'Add-on group "%" requires at least % selection(s)', v_group.name, v_eff_min USING ERRCODE = '22023';
    END IF;
    IF v_selected_in_group > v_eff_max THEN
      RAISE EXCEPTION 'Add-on group "%" allows at most % selection(s)', v_group.name, v_eff_max USING ERRCODE = '22023';
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'menuItemId', v_item.id,
    'itemName', v_item.name,
    'variantId', v_variant.id,
    'variantName', v_variant.name,
    'unitPricePaise', v_unit_price_paise,
    'addonsTotalPaise', v_addons_total_paise,
    'totalPricePaise', v_unit_price_paise + v_addons_total_paise,
    'addons', v_addon_snapshots
  );
END;
$$;

REVOKE ALL ON FUNCTION public.validate_menu_item_selection(UUID, UUID, UUID, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_menu_item_selection(UUID, UUID, UUID, UUID[]) TO authenticated;
