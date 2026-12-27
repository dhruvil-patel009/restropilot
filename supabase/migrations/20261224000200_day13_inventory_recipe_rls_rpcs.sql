-- Migration 0030: Day 13 Inventory RBAC, RLS, Storage Policies, Automatic Consumption & Audited RPCs (Part 2)

-- 1. Granular Day 13 RBAC Permissions
INSERT INTO public.role_permissions (role, permission)
VALUES
  ('RESTAURANT_ADMIN', 'inventory.adjust'),
  ('RESTAURANT_ADMIN', 'inventory.suppliers.manage'),
  ('RESTAURANT_ADMIN', 'inventory.purchases.manage'),
  ('RESTAURANT_ADMIN', 'inventory.purchases.approve'),
  ('RESTAURANT_ADMIN', 'inventory.recipes.manage'),
  ('RESTAURANT_ADMIN', 'inventory.costing.read'),
  ('RESTAURANT_ADMIN', 'inventory.wastage.manage'),
  ('RESTAURANT_ADMIN', 'inventory.audit.manage'),
  ('RESTAURANT_ADMIN', 'inventory.reports.read'),
  ('RESTAURANT_ADMIN', 'inventory.settings.manage'),

  ('MANAGER', 'inventory.adjust'),
  ('MANAGER', 'inventory.suppliers.manage'),
  ('MANAGER', 'inventory.purchases.manage'),
  ('MANAGER', 'inventory.purchases.approve'),
  ('MANAGER', 'inventory.recipes.manage'),
  ('MANAGER', 'inventory.costing.read'),
  ('MANAGER', 'inventory.wastage.manage'),
  ('MANAGER', 'inventory.audit.manage'),
  ('MANAGER', 'inventory.reports.read'),
  ('MANAGER', 'inventory.settings.manage'),

  ('INVENTORY_MANAGER', 'inventory.adjust'),
  ('INVENTORY_MANAGER', 'inventory.suppliers.manage'),
  ('INVENTORY_MANAGER', 'inventory.purchases.manage'),
  ('INVENTORY_MANAGER', 'inventory.purchases.approve'),
  ('INVENTORY_MANAGER', 'inventory.recipes.manage'),
  ('INVENTORY_MANAGER', 'inventory.costing.read'),
  ('INVENTORY_MANAGER', 'inventory.wastage.manage'),
  ('INVENTORY_MANAGER', 'inventory.audit.manage'),
  ('INVENTORY_MANAGER', 'inventory.reports.read'),
  ('INVENTORY_MANAGER', 'inventory.settings.manage')
ON CONFLICT (role, permission) DO NOTHING;

-- 2. Scoped RLS SELECT Policies & Revoke Direct Client Mutations
DO $$
DECLARE
  v_tbl TEXT;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'inventory_categories',
    'inventory_units',
    'inventory_locations',
    'suppliers',
    'inventory_items',
    'inventory_item_unit_conversions',
    'inventory_stock_balances',
    'purchase_orders',
    'purchase_order_items',
    'goods_receipts',
    'goods_receipt_items',
    'inventory_batches',
    'stock_movements',
    'recipes',
    'recipe_ingredients',
    'inventory_consumptions',
    'inventory_wastage',
    'inventory_stock_counts',
    'inventory_stock_count_items',
    'inventory_alerts',
    'inventory_settings'
  ] LOOP
    EXECUTE format('REVOKE INSERT, UPDATE, DELETE ON public.%I FROM PUBLIC, anon, authenticated', v_tbl);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', v_tbl);
  END LOOP;
END $$;

DROP POLICY IF EXISTS inventory_categories_select_scoped ON public.inventory_categories;
CREATE POLICY inventory_categories_select_scoped
  ON public.inventory_categories FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS inventory_units_select_scoped ON public.inventory_units;
CREATE POLICY inventory_units_select_scoped
  ON public.inventory_units FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS inventory_locations_select_scoped ON public.inventory_locations;
CREATE POLICY inventory_locations_select_scoped
  ON public.inventory_locations FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS inventory_item_unit_conversions_select_scoped ON public.inventory_item_unit_conversions;
CREATE POLICY inventory_item_unit_conversions_select_scoped
  ON public.inventory_item_unit_conversions FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS inventory_stock_balances_select_scoped ON public.inventory_stock_balances;
CREATE POLICY inventory_stock_balances_select_scoped
  ON public.inventory_stock_balances FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

-- Restrict private supplier directory strictly to supplier/purchasing roles
DROP POLICY IF EXISTS suppliers_select_scoped ON public.suppliers;
CREATE POLICY suppliers_select_scoped
  ON public.suppliers FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'inventory.suppliers.manage')
    OR public.has_permission(restaurant_id, 'inventory.purchases.manage')
  );

-- Restrict POs and Goods Receipts strictly to purchasing, costing & reports roles
DROP POLICY IF EXISTS purchase_orders_select_scoped ON public.purchase_orders;
CREATE POLICY purchase_orders_select_scoped
  ON public.purchase_orders FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'inventory.purchases.manage')
    OR public.has_permission(restaurant_id, 'inventory.costing.read')
    OR public.has_permission(restaurant_id, 'inventory.reports.read')
  );

DROP POLICY IF EXISTS purchase_order_items_select_scoped ON public.purchase_order_items;
CREATE POLICY purchase_order_items_select_scoped
  ON public.purchase_order_items FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'inventory.purchases.manage')
    OR public.has_permission(restaurant_id, 'inventory.costing.read')
    OR public.has_permission(restaurant_id, 'inventory.reports.read')
  );

DROP POLICY IF EXISTS goods_receipts_select_scoped ON public.goods_receipts;
CREATE POLICY goods_receipts_select_scoped
  ON public.goods_receipts FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'inventory.purchases.manage')
    OR public.has_permission(restaurant_id, 'inventory.costing.read')
    OR public.has_permission(restaurant_id, 'inventory.reports.read')
  );

DROP POLICY IF EXISTS goods_receipt_items_select_scoped ON public.goods_receipt_items;
CREATE POLICY goods_receipt_items_select_scoped
  ON public.goods_receipt_items FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'inventory.purchases.manage')
    OR public.has_permission(restaurant_id, 'inventory.costing.read')
    OR public.has_permission(restaurant_id, 'inventory.reports.read')
  );

DROP POLICY IF EXISTS inventory_batches_select_scoped ON public.inventory_batches;
CREATE POLICY inventory_batches_select_scoped
  ON public.inventory_batches FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS recipes_select_scoped ON public.recipes;
CREATE POLICY recipes_select_scoped
  ON public.recipes FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'inventory.read')
    OR public.has_permission(restaurant_id, 'inventory.recipes.manage')
  );

DROP POLICY IF EXISTS recipe_ingredients_select_scoped ON public.recipe_ingredients;
CREATE POLICY recipe_ingredients_select_scoped
  ON public.recipe_ingredients FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'inventory.read')
    OR public.has_permission(restaurant_id, 'inventory.recipes.manage')
  );

DROP POLICY IF EXISTS inventory_consumptions_select_scoped ON public.inventory_consumptions;
CREATE POLICY inventory_consumptions_select_scoped
  ON public.inventory_consumptions FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'inventory.read')
    OR public.has_permission(restaurant_id, 'inventory.costing.read')
  );

DROP POLICY IF EXISTS inventory_wastage_select_scoped ON public.inventory_wastage;
CREATE POLICY inventory_wastage_select_scoped
  ON public.inventory_wastage FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS inventory_stock_counts_select_scoped ON public.inventory_stock_counts;
CREATE POLICY inventory_stock_counts_select_scoped
  ON public.inventory_stock_counts FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS inventory_stock_count_items_select_scoped ON public.inventory_stock_count_items;
CREATE POLICY inventory_stock_count_items_select_scoped
  ON public.inventory_stock_count_items FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS inventory_alerts_select_scoped ON public.inventory_alerts;
CREATE POLICY inventory_alerts_select_scoped
  ON public.inventory_alerts FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS inventory_settings_select_scoped ON public.inventory_settings;
CREATE POLICY inventory_settings_select_scoped
  ON public.inventory_settings FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

-- 3. Tenant-Scoped Storage Policies for Ingredient Images (<restaurant_id>/inventory/items/<file>)
DROP POLICY IF EXISTS restaurant_assets_inventory_select ON storage.objects;
CREATE POLICY restaurant_assets_inventory_select
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'restaurant-assets'
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (storage.foldername(name))[2] = 'inventory'
    AND (storage.foldername(name))[3] = 'items'
    AND public.has_permission(((storage.foldername(name))[1])::uuid, 'inventory.read')
  );

DROP POLICY IF EXISTS restaurant_assets_inventory_insert ON storage.objects;
CREATE POLICY restaurant_assets_inventory_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'restaurant-assets'
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (storage.foldername(name))[2] = 'inventory'
    AND (storage.foldername(name))[3] = 'items'
    AND public.has_permission(((storage.foldername(name))[1])::uuid, 'inventory.manage')
  );

DROP POLICY IF EXISTS restaurant_assets_inventory_update ON storage.objects;
CREATE POLICY restaurant_assets_inventory_update
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'restaurant-assets'
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (storage.foldername(name))[2] = 'inventory'
    AND (storage.foldername(name))[3] = 'items'
    AND public.has_permission(((storage.foldername(name))[1])::uuid, 'inventory.manage')
  )
  WITH CHECK (
    bucket_id = 'restaurant-assets'
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (storage.foldername(name))[2] = 'inventory'
    AND (storage.foldername(name))[3] = 'items'
    AND public.has_permission(((storage.foldername(name))[1])::uuid, 'inventory.manage')
  );

DROP POLICY IF EXISTS restaurant_assets_inventory_delete ON storage.objects;
CREATE POLICY restaurant_assets_inventory_delete
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'restaurant-assets'
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (storage.foldername(name))[2] = 'inventory'
    AND (storage.foldername(name))[3] = 'items'
    AND public.has_permission(((storage.foldername(name))[1])::uuid, 'inventory.manage')
  );

-- 4. Publish Day 13 tables cleanly to Supabase Realtime
DO $$
DECLARE
  v_tbl TEXT;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'inventory_items',
    'inventory_stock_balances',
    'inventory_batches',
    'stock_movements',
    'purchase_orders',
    'goods_receipts',
    'recipes',
    'inventory_consumptions',
    'inventory_wastage',
    'inventory_stock_counts',
    'inventory_alerts',
    'inventory_settings'
  ] LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_tbl);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
      WHEN undefined_object THEN NULL;
    END;
  END LOOP;
END $$;

-- 5. Unit Conversion Helper (prevents Weight <-> Volume conversion unless explicitly configured per item)
CREATE OR REPLACE FUNCTION public.day13_resolve_unit_conversion(
  p_restaurant_id UUID,
  p_inventory_item_id UUID,
  p_from_unit_id UUID,
  p_to_unit_id UUID
)
RETURNS NUMERIC
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_from public.inventory_units%ROWTYPE;
  v_to public.inventory_units%ROWTYPE;
  v_custom_factor NUMERIC(18, 6);
BEGIN
  IF p_from_unit_id IS NULL OR p_to_unit_id IS NULL THEN
    RETURN 1;
  END IF;
  IF p_from_unit_id = p_to_unit_id THEN
    RETURN 1;
  END IF;

  SELECT * INTO v_from FROM public.inventory_units WHERE id = p_from_unit_id AND restaurant_id = p_restaurant_id;
  SELECT * INTO v_to FROM public.inventory_units WHERE id = p_to_unit_id AND restaurant_id = p_restaurant_id;

  IF v_from.id IS NULL OR v_to.id IS NULL THEN
    RAISE EXCEPTION 'Invalid measurement unit for restaurant' USING ERRCODE = '22023';
  END IF;

  IF p_inventory_item_id IS NOT NULL THEN
    SELECT factor INTO v_custom_factor
    FROM public.inventory_item_unit_conversions
    WHERE restaurant_id = p_restaurant_id
      AND inventory_item_id = p_inventory_item_id
      AND from_unit_id = p_from_unit_id
      AND to_unit_id = p_to_unit_id;
    IF v_custom_factor IS NOT NULL THEN
      RETURN v_custom_factor;
    END IF;

    SELECT round((1.0 / factor)::numeric, 6) INTO v_custom_factor
    FROM public.inventory_item_unit_conversions
    WHERE restaurant_id = p_restaurant_id
      AND inventory_item_id = p_inventory_item_id
      AND from_unit_id = p_to_unit_id
      AND to_unit_id = p_from_unit_id;
    IF v_custom_factor IS NOT NULL THEN
      RETURN v_custom_factor;
    END IF;
  END IF;

  IF v_from.unit_family <> v_to.unit_family THEN
    RAISE EXCEPTION 'Incompatible unit conversion from % (%) to % (%) without ingredient-specific conversion rule',
      v_from.code, v_from.unit_family, v_to.code, v_to.unit_family USING ERRCODE = '22023';
  END IF;

  RETURN round((v_from.conversion_factor_to_base / NULLIF(v_to.conversion_factor_to_base, 0))::numeric, 6);
END;
$$;

-- 6. Low-Stock / Out-of-Stock Alert Sync + Notifications Helper
CREATE OR REPLACE FUNCTION public.day13_sync_item_stock_alerts(
  p_restaurant_id UUID,
  p_inventory_item_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item public.inventory_items%ROWTYPE;
  v_cfg public.inventory_settings%ROWTYPE;
  v_available NUMERIC(14, 4);
  v_threshold NUMERIC(14, 4);
  v_dedup_low TEXT;
  v_dedup_out TEXT;
BEGIN
  SELECT * INTO v_item FROM public.inventory_items WHERE id = p_inventory_item_id AND restaurant_id = p_restaurant_id;
  IF v_item.id IS NULL OR v_item.deleted_at IS NOT NULL OR NOT v_item.is_active THEN
    RETURN;
  END IF;

  SELECT * INTO v_cfg FROM public.inventory_settings WHERE restaurant_id = p_restaurant_id;
  v_available := GREATEST(0, v_item.current_quantity - v_item.reserved_quantity);
  v_threshold := round((v_item.low_stock_threshold * COALESCE(v_cfg.low_stock_threshold_multiplier, 1.0))::numeric, 4);
  v_dedup_low := 'LOW_STOCK:' || v_item.id::text;
  v_dedup_out := 'OUT_OF_STOCK:' || v_item.id::text;

  IF v_available <= 0 THEN
    UPDATE public.inventory_alerts
    SET status = 'RESOLVED', resolved_at = timezone('utc', now())
    WHERE restaurant_id = p_restaurant_id AND dedup_key = v_dedup_low AND status IN ('OPEN', 'ACKNOWLEDGED');

    INSERT INTO public.inventory_alerts (
      restaurant_id, alert_type, status, inventory_item_id, title, message, dedup_key
    )
    VALUES (
      p_restaurant_id,
      'OUT_OF_STOCK',
      'OPEN',
      v_item.id,
      'Out of Stock: ' || v_item.name,
      format('%s (%s) has 0 %s available on hand.', v_item.name, v_item.sku, v_item.unit),
      v_dedup_out
    )
    ON CONFLICT (restaurant_id, dedup_key) WHERE status IN ('OPEN', 'ACKNOWLEDGED') DO NOTHING;

    IF FOUND AND COALESCE(v_cfg.notify_low_stock_enabled, true) THEN
      INSERT INTO public.notifications (restaurant_id, recipient_user_id, channel, title, body)
      SELECT p_restaurant_id, rm.user_id, 'IN_APP', 'Out of Stock Alert',
        format('%s (%s) is out of stock.', v_item.name, v_item.sku)
      FROM public.restaurant_members rm
      WHERE rm.restaurant_id = p_restaurant_id AND rm.is_active = true
        AND rm.role IN ('RESTAURANT_ADMIN', 'MANAGER', 'INVENTORY_MANAGER');
    END IF;
  ELSIF v_threshold > 0 AND v_available <= v_threshold THEN
    UPDATE public.inventory_alerts
    SET status = 'RESOLVED', resolved_at = timezone('utc', now())
    WHERE restaurant_id = p_restaurant_id AND dedup_key = v_dedup_out AND status IN ('OPEN', 'ACKNOWLEDGED');

    INSERT INTO public.inventory_alerts (
      restaurant_id, alert_type, status, inventory_item_id, title, message, dedup_key
    )
    VALUES (
      p_restaurant_id,
      'LOW_STOCK',
      'OPEN',
      v_item.id,
      'Low Stock: ' || v_item.name,
      format('%s available %s %s is at or below reorder threshold (%s %s).', v_item.name, v_available, v_item.unit, v_threshold, v_item.unit),
      v_dedup_low
    )
    ON CONFLICT (restaurant_id, dedup_key) WHERE status IN ('OPEN', 'ACKNOWLEDGED') DO NOTHING;
  ELSE
    UPDATE public.inventory_alerts
    SET status = 'RESOLVED', resolved_at = timezone('utc', now())
    WHERE restaurant_id = p_restaurant_id
      AND dedup_key IN (v_dedup_low, v_dedup_out)
      AND status IN ('OPEN', 'ACKNOWLEDGED');
  END IF;
END;
$$;

-- 7. Recipe Cost Recomputation Helper (Integer Minor-Unit Paise)
CREATE OR REPLACE FUNCTION public.day13_recompute_recipe_estimated_cost(
  p_restaurant_id UUID,
  p_recipe_id UUID
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_yield NUMERIC(12, 3);
  v_total_paise BIGINT := 0;
  v_per_serving BIGINT := 0;
BEGIN
  SELECT yield_quantity INTO v_yield FROM public.recipes WHERE id = p_recipe_id AND restaurant_id = p_restaurant_id;
  IF v_yield IS NULL THEN
    RETURN 0;
  END IF;

  SELECT COALESCE(SUM(
    round(
      ri.quantity
      * ri.conversion_factor_to_base
      * (1.0 + (ri.wastage_factor_pct / 100.0))
      * COALESCE(NULLIF(ii.average_cost_paise, 0), ii.current_unit_cost_paise, 0)
    )
  ), 0)::bigint
  INTO v_total_paise
  FROM public.recipe_ingredients ri
  JOIN public.inventory_items ii ON ii.id = ri.inventory_item_id AND ii.restaurant_id = ri.restaurant_id
  WHERE ri.restaurant_id = p_restaurant_id
    AND ri.recipe_id = p_recipe_id
    AND ri.scope_type = 'BASE';

  v_per_serving := round((v_total_paise::numeric / GREATEST(v_yield, 1)))::bigint;

  UPDATE public.recipes
  SET estimated_cost_paise = GREATEST(0, v_per_serving)
  WHERE id = p_recipe_id AND restaurant_id = p_restaurant_id;

  RETURN GREATEST(0, v_per_serving);
END;
$$;

-- 8. Category, Unit, Item Conversion, Location & Supplier RPCs
CREATE OR REPLACE FUNCTION public.upsert_inventory_category(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id UUID := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_name TEXT := trim(COALESCE(p_payload->>'name', ''));
  v_slug TEXT;
  v_row public.inventory_categories%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage inventory categories' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_name) < 1 THEN
    RAISE EXCEPTION 'Category name is required' USING ERRCODE = '22023';
  END IF;

  v_slug := public.normalize_menu_slug(COALESCE(NULLIF(trim(p_payload->>'slug'), ''), v_name), 'category');

  IF v_id IS NULL THEN
    INSERT INTO public.inventory_categories (
      restaurant_id, name, slug, description, item_type, sort_order, is_active
    )
    VALUES (
      p_restaurant_id, v_name, v_slug, NULLIF(trim(COALESCE(p_payload->>'description', '')), ''),
      COALESCE(NULLIF(p_payload->>'itemType', ''), 'INGREDIENT')::public.inventory_item_type,
      COALESCE((p_payload->>'sortOrder')::integer, 0),
      COALESCE((p_payload->>'isActive')::boolean, true)
    )
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.inventory_categories
    SET
      name = v_name,
      slug = v_slug,
      description = NULLIF(trim(COALESCE(p_payload->>'description', '')), ''),
      item_type = COALESCE(NULLIF(p_payload->>'itemType', ''), item_type::text)::public.inventory_item_type,
      sort_order = COALESCE((p_payload->>'sortOrder')::integer, sort_order),
      is_active = COALESCE((p_payload->>'isActive')::boolean, is_active),
      deleted_at = CASE
        WHEN COALESCE((p_payload->>'archive')::boolean, false) THEN timezone('utc', now())
        WHEN (p_payload ? 'restore') AND COALESCE((p_payload->>'restore')::boolean, false) THEN NULL
        ELSE deleted_at
      END
    WHERE id = v_id AND restaurant_id = p_restaurant_id
    RETURNING * INTO v_row;
    IF v_row.id IS NULL THEN
      RAISE EXCEPTION 'Inventory category not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_inventory_category(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_inventory_category(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.upsert_inventory_unit(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code TEXT := lower(trim(COALESCE(p_payload->>'code', '')));
  v_name TEXT := trim(COALESCE(p_payload->>'name', ''));
  v_symbol TEXT := trim(COALESCE(p_payload->>'symbol', ''));
  v_family public.inventory_unit_family := COALESCE(NULLIF(p_payload->>'unitFamily', ''), 'COUNT')::public.inventory_unit_family;
  v_base_code TEXT := lower(trim(COALESCE(p_payload->>'baseUnitCode', v_code)));
  v_factor NUMERIC(18, 6) := COALESCE((p_payload->>'conversionFactorToBase')::numeric, 1);
  v_row public.inventory_units%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage measurement units' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_code) < 1 OR char_length(v_name) < 1 OR v_factor <= 0 THEN
    RAISE EXCEPTION 'Invalid measurement unit specification' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.inventory_units (
    restaurant_id, code, name, symbol, unit_family, is_base_unit, base_unit_code, conversion_factor_to_base, is_system
  )
  VALUES (
    p_restaurant_id, v_code, v_name, COALESCE(NULLIF(v_symbol, ''), v_code), v_family,
    v_code = v_base_code, v_base_code, v_factor, false
  )
  ON CONFLICT (restaurant_id, code) DO UPDATE SET
    name = EXCLUDED.name,
    symbol = EXCLUDED.symbol,
    conversion_factor_to_base = CASE WHEN public.inventory_units.is_system THEN public.inventory_units.conversion_factor_to_base ELSE EXCLUDED.conversion_factor_to_base END,
    is_active = COALESCE((p_payload->>'isActive')::boolean, true)
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_inventory_unit(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_inventory_unit(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.upsert_inventory_item_conversion(
  p_restaurant_id UUID,
  p_inventory_item_id UUID,
  p_from_unit_id UUID,
  p_to_unit_id UUID,
  p_factor NUMERIC,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.inventory_item_unit_conversions%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage ingredient unit conversions' USING ERRCODE = '42501';
  END IF;
  IF p_from_unit_id = p_to_unit_id OR p_factor IS NULL OR p_factor <= 0 THEN
    RAISE EXCEPTION 'Source and target units must differ and conversion factor must be positive' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.inventory_item_unit_conversions (
    restaurant_id, inventory_item_id, from_unit_id, to_unit_id, factor, notes
  )
  VALUES (
    p_restaurant_id, p_inventory_item_id, p_from_unit_id, p_to_unit_id, p_factor, NULLIF(trim(COALESCE(p_notes, '')), '')
  )
  ON CONFLICT (restaurant_id, inventory_item_id, from_unit_id, to_unit_id) DO UPDATE SET
    factor = EXCLUDED.factor,
    notes = EXCLUDED.notes
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_inventory_item_conversion(UUID, UUID, UUID, UUID, NUMERIC, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_inventory_item_conversion(UUID, UUID, UUID, UUID, NUMERIC, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.upsert_inventory_location(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id UUID := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_name TEXT := trim(COALESCE(p_payload->>'name', ''));
  v_code TEXT := upper(trim(COALESCE(p_payload->>'code', '')));
  v_is_default BOOLEAN := COALESCE((p_payload->>'isDefault')::boolean, false);
  v_row public.inventory_locations%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage storage locations' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_name) < 1 OR char_length(v_code) < 2 THEN
    RAISE EXCEPTION 'Location name and code are required' USING ERRCODE = '22023';
  END IF;

  IF v_is_default THEN
    UPDATE public.inventory_locations
    SET is_default = false
    WHERE restaurant_id = p_restaurant_id AND is_default = true AND (v_id IS NULL OR id <> v_id);
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.inventory_locations (
      restaurant_id, name, code, location_type, description, is_default, is_active
    )
    VALUES (
      p_restaurant_id, v_name, v_code,
      COALESCE(NULLIF(p_payload->>'locationType', ''), 'CUSTOM'),
      NULLIF(trim(COALESCE(p_payload->>'description', '')), ''),
      v_is_default,
      COALESCE((p_payload->>'isActive')::boolean, true)
    )
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.inventory_locations
    SET
      name = v_name,
      code = v_code,
      location_type = COALESCE(NULLIF(p_payload->>'locationType', ''), location_type),
      description = NULLIF(trim(COALESCE(p_payload->>'description', '')), ''),
      is_default = v_is_default,
      is_active = COALESCE((p_payload->>'isActive')::boolean, is_active)
    WHERE id = v_id AND restaurant_id = p_restaurant_id
    RETURNING * INTO v_row;
    IF v_row.id IS NULL THEN
      RAISE EXCEPTION 'Storage location not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_inventory_location(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_inventory_location(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.upsert_supplier(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id UUID := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_name TEXT := trim(COALESCE(p_payload->>'name', ''));
  v_cats TEXT[];
  v_row public.suppliers%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.suppliers.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage suppliers' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Supplier name must be at least 2 characters' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(array_agg(elem::text), ARRAY[]::text[])
  INTO v_cats
  FROM jsonb_array_elements_text(COALESCE(p_payload->'suppliedCategories', '[]'::jsonb)) elem;

  IF v_id IS NULL THEN
    INSERT INTO public.suppliers (
      restaurant_id, name, contact_name, phone, email, address, gstin, supplied_categories,
      payment_terms, lead_time_days, notes, is_active
    )
    VALUES (
      p_restaurant_id, v_name,
      NULLIF(trim(COALESCE(p_payload->>'contactName', '')), ''),
      NULLIF(trim(COALESCE(p_payload->>'phone', '')), ''),
      NULLIF(trim(COALESCE(p_payload->>'email', '')), ''),
      NULLIF(trim(COALESCE(p_payload->>'address', '')), ''),
      NULLIF(upper(trim(COALESCE(p_payload->>'gstin', ''))), ''),
      v_cats,
      NULLIF(trim(COALESCE(p_payload->>'paymentTerms', '')), ''),
      (NULLIF(trim(COALESCE(p_payload->>'leadTimeDays', '')), ''))::integer,
      NULLIF(trim(COALESCE(p_payload->>'notes', '')), ''),
      COALESCE((p_payload->>'isActive')::boolean, true)
    )
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.suppliers
    SET
      name = v_name,
      contact_name = NULLIF(trim(COALESCE(p_payload->>'contactName', '')), ''),
      phone = NULLIF(trim(COALESCE(p_payload->>'phone', '')), ''),
      email = NULLIF(trim(COALESCE(p_payload->>'email', '')), ''),
      address = NULLIF(trim(COALESCE(p_payload->>'address', '')), ''),
      gstin = NULLIF(upper(trim(COALESCE(p_payload->>'gstin', ''))), ''),
      supplied_categories = v_cats,
      payment_terms = NULLIF(trim(COALESCE(p_payload->>'paymentTerms', '')), ''),
      lead_time_days = (NULLIF(trim(COALESCE(p_payload->>'leadTimeDays', '')), ''))::integer,
      notes = NULLIF(trim(COALESCE(p_payload->>'notes', '')), ''),
      is_active = COALESCE((p_payload->>'isActive')::boolean, is_active)
    WHERE id = v_id AND restaurant_id = p_restaurant_id
    RETURNING * INTO v_row;
    IF v_row.id IS NULL THEN
      RAISE EXCEPTION 'Supplier not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_supplier(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_supplier(UUID, JSONB) TO authenticated;

-- 9. Ingredient Master CRUD + Archive/Restore
CREATE OR REPLACE FUNCTION public.upsert_inventory_item(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id UUID := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_sku TEXT := upper(trim(COALESCE(p_payload->>'sku', '')));
  v_name TEXT := trim(COALESCE(p_payload->>'name', ''));
  v_base_unit_id UUID := NULLIF(trim(COALESCE(p_payload->>'baseUnitId', '')), '')::uuid;
  v_purchase_unit_id UUID := NULLIF(trim(COALESCE(p_payload->>'purchaseUnitId', '')), '')::uuid;
  v_base_unit_code TEXT;
  v_purchase_unit_code TEXT;
  v_purchase_factor NUMERIC(18, 6) := 1;
  v_def_loc_id UUID := NULLIF(trim(COALESCE(p_payload->>'defaultLocationId', '')), '')::uuid;
  v_opening_qty NUMERIC(14, 4) := COALESCE((p_payload->>'openingQuantity')::numeric, 0);
  v_unit_cost BIGINT := COALESCE((p_payload->>'currentUnitCostPaise')::bigint, 0);
  v_row public.inventory_items%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage inventory items' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_name) < 1 OR char_length(v_sku) < 1 THEN
    RAISE EXCEPTION 'Ingredient name and SKU are required' USING ERRCODE = '22023';
  END IF;

  PERFORM public.day13_ensure_restaurant_inventory_defaults(p_restaurant_id);

  IF v_base_unit_id IS NOT NULL THEN
    SELECT code INTO v_base_unit_code FROM public.inventory_units WHERE id = v_base_unit_id AND restaurant_id = p_restaurant_id;
  END IF;
  v_base_unit_code := COALESCE(v_base_unit_code, NULLIF(trim(COALESCE(p_payload->>'unit', '')), ''), 'pc');

  IF v_purchase_unit_id IS NOT NULL THEN
    SELECT code INTO v_purchase_unit_code FROM public.inventory_units WHERE id = v_purchase_unit_id AND restaurant_id = p_restaurant_id;
    IF v_base_unit_id IS NOT NULL THEN
      v_purchase_factor := public.day13_resolve_unit_conversion(p_restaurant_id, v_id, v_purchase_unit_id, v_base_unit_id);
    END IF;
  ELSE
    v_purchase_unit_id := v_base_unit_id;
    v_purchase_unit_code := v_base_unit_code;
    v_purchase_factor := 1;
  END IF;

  IF v_def_loc_id IS NULL THEN
    SELECT default_location_id INTO v_def_loc_id FROM public.inventory_settings WHERE restaurant_id = p_restaurant_id;
  END IF;

  IF v_id IS NULL THEN
    IF v_opening_qty < 0 THEN
      RAISE EXCEPTION 'Opening stock quantity cannot be negative' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.inventory_items (
      restaurant_id, sku, name, category_id, item_type, image_path,
      unit, base_unit_id, purchase_unit_id, purchase_unit, purchase_to_base_factor,
      current_quantity, low_stock_threshold, max_stock_level,
      preferred_supplier_id, default_location_id,
      track_batches, track_expiry, expiry_warning_days,
      current_unit_cost_paise, average_cost_paise, last_purchase_cost_paise,
      notes, is_active
    )
    VALUES (
      p_restaurant_id, v_sku, v_name,
      NULLIF(trim(COALESCE(p_payload->>'categoryId', '')), '')::uuid,
      COALESCE(NULLIF(p_payload->>'itemType', ''), 'INGREDIENT')::public.inventory_item_type,
      NULLIF(trim(COALESCE(p_payload->>'imagePath', '')), ''),
      v_base_unit_code, v_base_unit_id, v_purchase_unit_id, COALESCE(v_purchase_unit_code, v_base_unit_code), v_purchase_factor,
      v_opening_qty,
      COALESCE((p_payload->>'lowStockThreshold')::numeric, 0),
      (NULLIF(trim(COALESCE(p_payload->>'maxStockLevel', '')), ''))::numeric,
      NULLIF(trim(COALESCE(p_payload->>'preferredSupplierId', '')), '')::uuid,
      v_def_loc_id,
      COALESCE((p_payload->>'trackBatches')::boolean, false),
      COALESCE((p_payload->>'trackExpiry')::boolean, false),
      COALESCE((p_payload->>'expiryWarningDays')::integer, 7),
      v_unit_cost, v_unit_cost, v_unit_cost,
      NULLIF(trim(COALESCE(p_payload->>'notes', '')), ''),
      COALESCE((p_payload->>'isActive')::boolean, true)
    )
    RETURNING * INTO v_row;

    IF v_def_loc_id IS NOT NULL THEN
      INSERT INTO public.inventory_stock_balances (
        restaurant_id, inventory_item_id, location_id, on_hand_quantity, reserved_quantity
      )
      VALUES (p_restaurant_id, v_row.id, v_def_loc_id, v_opening_qty, 0)
      ON CONFLICT (restaurant_id, inventory_item_id, location_id) DO NOTHING;
    END IF;

    IF v_opening_qty > 0 THEN
      INSERT INTO public.stock_movements (
        restaurant_id, inventory_item_id, movement_type, quantity_delta, previous_balance, balance_after,
        unit_code, original_quantity, unit_cost_paise, total_cost_paise, location_id, reason, recorded_by
      )
      VALUES (
        p_restaurant_id, v_row.id, 'OPENING_STOCK', v_opening_qty, 0, v_opening_qty,
        v_base_unit_code, v_opening_qty, v_unit_cost, round(v_opening_qty * v_unit_cost)::bigint,
        v_def_loc_id, 'Initial opening stock balance', auth.uid()
      );
    END IF;
  ELSE
    UPDATE public.inventory_items
    SET
      sku = v_sku,
      name = v_name,
      category_id = NULLIF(trim(COALESCE(p_payload->>'categoryId', '')), '')::uuid,
      item_type = COALESCE(NULLIF(p_payload->>'itemType', ''), item_type::text)::public.inventory_item_type,
      image_path = NULLIF(trim(COALESCE(p_payload->>'imagePath', '')), ''),
      unit = v_base_unit_code,
      base_unit_id = COALESCE(v_base_unit_id, base_unit_id),
      purchase_unit_id = COALESCE(v_purchase_unit_id, purchase_unit_id),
      purchase_unit = COALESCE(v_purchase_unit_code, purchase_unit),
      purchase_to_base_factor = v_purchase_factor,
      low_stock_threshold = COALESCE((p_payload->>'lowStockThreshold')::numeric, low_stock_threshold),
      max_stock_level = (NULLIF(trim(COALESCE(p_payload->>'maxStockLevel', '')), ''))::numeric,
      preferred_supplier_id = NULLIF(trim(COALESCE(p_payload->>'preferredSupplierId', '')), '')::uuid,
      default_location_id = COALESCE(v_def_loc_id, default_location_id),
      track_batches = COALESCE((p_payload->>'trackBatches')::boolean, track_batches),
      track_expiry = COALESCE((p_payload->>'trackExpiry')::boolean, track_expiry),
      expiry_warning_days = COALESCE((p_payload->>'expiryWarningDays')::integer, expiry_warning_days),
      current_unit_cost_paise = CASE WHEN p_payload ? 'currentUnitCostPaise' THEN GREATEST(0, v_unit_cost) ELSE current_unit_cost_paise END,
      notes = NULLIF(trim(COALESCE(p_payload->>'notes', '')), ''),
      is_active = COALESCE((p_payload->>'isActive')::boolean, is_active),
      version = version + 1
    WHERE id = v_id AND restaurant_id = p_restaurant_id
    RETURNING * INTO v_row;

    IF v_row.id IS NULL THEN
      RAISE EXCEPTION 'Ingredient not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  PERFORM public.day13_sync_item_stock_alerts(p_restaurant_id, v_row.id);
  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(),
    CASE WHEN v_id IS NULL THEN 'INVENTORY_ITEM_CREATED' ELSE 'INVENTORY_ITEM_UPDATED' END,
    'inventory_items', v_row.id, NULL, jsonb_build_object('sku', v_row.sku, 'name', v_row.name)
  );

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_inventory_item(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_inventory_item(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_or_restore_inventory_item(
  p_restaurant_id UUID,
  p_item_id UUID,
  p_action TEXT -- 'ARCHIVE' | 'RESTORE'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.inventory_items%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.manage') THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  UPDATE public.inventory_items
  SET
    deleted_at = CASE WHEN upper(p_action) = 'ARCHIVE' THEN timezone('utc', now()) ELSE NULL END,
    is_active = CASE WHEN upper(p_action) = 'ARCHIVE' THEN false ELSE true END,
    version = version + 1
  WHERE id = p_item_id AND restaurant_id = p_restaurant_id
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Ingredient not found' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(),
    CASE WHEN upper(p_action) = 'ARCHIVE' THEN 'INVENTORY_ITEM_ARCHIVED' ELSE 'INVENTORY_ITEM_RESTORED' END,
    'inventory_items', v_row.id, NULL, jsonb_build_object('sku', v_row.sku)
  );

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.archive_or_restore_inventory_item(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archive_or_restore_inventory_item(UUID, UUID, TEXT) TO authenticated;

-- 10. Trusted Internal Atomic Stock Movement Ledger & Batch FEFO/FIFO Engine
CREATE OR REPLACE FUNCTION public.day13_apply_stock_movement_internal(
  p_restaurant_id UUID,
  p_inventory_item_id UUID,
  p_location_id UUID,
  p_movement_type public.stock_movement_type,
  p_quantity_delta_base NUMERIC,
  p_unit_cost_paise BIGINT DEFAULT NULL,
  p_unit_code TEXT DEFAULT NULL,
  p_original_quantity NUMERIC DEFAULT NULL,
  p_batch_id UUID DEFAULT NULL,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL,
  p_target_location_id UUID DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_reason TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_actor_id UUID DEFAULT NULL
)
RETURNS public.stock_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing_mov public.stock_movements%ROWTYPE;
  v_item public.inventory_items%ROWTYPE;
  v_cfg public.inventory_settings%ROWTYPE;
  v_loc_id UUID := p_location_id;
  v_prev_bal NUMERIC(14, 4);
  v_new_bal NUMERIC(14, 4);
  v_loc_bal NUMERIC(14, 4);
  v_unit_cost BIGINT;
  v_total_cost BIGINT;
  v_new_avg_cost BIGINT;
  v_remaining_to_deduct NUMERIC(14, 4);
  v_take NUMERIC(14, 4);
  v_batch RECORD;
  v_first_batch_id UUID := p_batch_id;
  v_mov public.stock_movements%ROWTYPE;
  v_recipe_rec RECORD;
BEGIN
  IF p_quantity_delta_base IS NULL OR p_quantity_delta_base = 0 THEN
    RAISE EXCEPTION 'Stock movement quantity cannot be zero' USING ERRCODE = '22023';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_existing_mov
    FROM public.stock_movements
    WHERE restaurant_id = p_restaurant_id AND idempotency_key = p_idempotency_key;
    IF v_existing_mov.id IS NOT NULL THEN
      RETURN v_existing_mov;
    END IF;
  END IF;

  SELECT * INTO v_item FROM public.inventory_items
  WHERE id = p_inventory_item_id AND restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Inventory item not found for restaurant' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_cfg FROM public.inventory_settings WHERE restaurant_id = p_restaurant_id;
  IF v_loc_id IS NULL THEN
    v_loc_id := COALESCE(v_item.default_location_id, v_cfg.default_location_id);
  END IF;

  v_prev_bal := v_item.current_quantity;
  v_new_bal := v_prev_bal + p_quantity_delta_base;

  IF v_new_bal < 0 THEN
    RAISE EXCEPTION 'Insufficient stock for % (%). Available: %, requested change: %',
      v_item.name, v_item.sku, v_prev_bal, p_quantity_delta_base USING ERRCODE = '22023';
  END IF;

  IF v_loc_id IS NOT NULL THEN
    INSERT INTO public.inventory_stock_balances (restaurant_id, inventory_item_id, location_id, on_hand_quantity, reserved_quantity)
    VALUES (p_restaurant_id, v_item.id, v_loc_id, 0, 0)
    ON CONFLICT (restaurant_id, inventory_item_id, location_id) DO NOTHING;

    SELECT on_hand_quantity INTO v_loc_bal
    FROM public.inventory_stock_balances
    WHERE restaurant_id = p_restaurant_id AND inventory_item_id = v_item.id AND location_id = v_loc_id
    FOR UPDATE;

    IF (v_loc_bal + p_quantity_delta_base) < 0 THEN
      RAISE EXCEPTION 'Insufficient stock at selected storage location for % (available: %)',
        v_item.name, v_loc_bal USING ERRCODE = '22023';
    END IF;

    UPDATE public.inventory_stock_balances
    SET on_hand_quantity = on_hand_quantity + p_quantity_delta_base
    WHERE restaurant_id = p_restaurant_id AND inventory_item_id = v_item.id AND location_id = v_loc_id;
  END IF;

  v_unit_cost := COALESCE(p_unit_cost_paise, NULLIF(v_item.average_cost_paise, 0), v_item.current_unit_cost_paise, 0);
  v_total_cost := round((abs(p_quantity_delta_base) * v_unit_cost)::numeric)::bigint;

  -- Outbound batch deduction (strictly excludes EXPIRED, QUARANTINED, DEPLETED batches)
  IF p_quantity_delta_base < 0 THEN
    v_remaining_to_deduct := abs(p_quantity_delta_base);
    IF p_batch_id IS NOT NULL THEN
      SELECT * INTO v_batch FROM public.inventory_batches
      WHERE id = p_batch_id AND restaurant_id = p_restaurant_id AND inventory_item_id = v_item.id
      FOR UPDATE;
      IF v_batch.id IS NULL THEN
        RAISE EXCEPTION 'Specified batch does not belong to ingredient or restaurant' USING ERRCODE = 'P0002';
      END IF;
      IF v_batch.status IN ('EXPIRED', 'QUARANTINED') AND p_movement_type <> 'WASTAGE' THEN
        RAISE EXCEPTION 'Batch % is % and cannot be allocated', v_batch.batch_number, v_batch.status USING ERRCODE = '22023';
      END IF;
      v_take := LEAST(v_remaining_to_deduct, v_batch.remaining_quantity);
      UPDATE public.inventory_batches
      SET
        remaining_quantity = remaining_quantity - v_take,
        status = CASE
          WHEN remaining_quantity - v_take <= 0 THEN 'DEPLETED'::public.inventory_batch_status
          ELSE status
        END,
        version = version + 1
      WHERE id = v_batch.id;
    ELSIF EXISTS (
      SELECT 1 FROM public.inventory_batches
      WHERE restaurant_id = p_restaurant_id AND inventory_item_id = v_item.id
        AND status IN ('AVAILABLE', 'EXPIRING_SOON') AND remaining_quantity > 0
        AND (v_loc_id IS NULL OR location_id = v_loc_id)
    ) THEN
      FOR v_batch IN
        SELECT * FROM public.inventory_batches
        WHERE restaurant_id = p_restaurant_id AND inventory_item_id = v_item.id
          AND status IN ('AVAILABLE', 'EXPIRING_SOON') AND remaining_quantity > 0
          AND (expiry_date IS NULL OR expiry_date >= (timezone('utc', now()))::date)
          AND (v_loc_id IS NULL OR location_id = v_loc_id)
        ORDER BY
          CASE WHEN COALESCE(v_cfg.default_valuation_method, 'WEIGHTED_AVERAGE') = 'FIFO' THEN NULL ELSE expiry_date END ASC NULLS LAST,
          received_date ASC,
          created_at ASC
        FOR UPDATE
      LOOP
        EXIT WHEN v_remaining_to_deduct <= 0;
        v_take := LEAST(v_remaining_to_deduct, v_batch.remaining_quantity);
        IF v_first_batch_id IS NULL THEN
          v_first_batch_id := v_batch.id;
        END IF;
        UPDATE public.inventory_batches
        SET
          remaining_quantity = remaining_quantity - v_take,
          status = CASE WHEN remaining_quantity - v_take <= 0 THEN 'DEPLETED'::public.inventory_batch_status ELSE status END,
          version = version + 1
        WHERE id = v_batch.id;
        v_remaining_to_deduct := v_remaining_to_deduct - v_take;
      END LOOP;
    END IF;
  END IF;

  -- Weighted average cost update on stock receipt
  v_new_avg_cost := v_item.average_cost_paise;
  IF p_quantity_delta_base > 0 AND p_movement_type IN ('PURCHASE_RECEIPT', 'IN', 'OPENING_STOCK') AND p_unit_cost_paise IS NOT NULL THEN
    IF v_new_bal > 0 THEN
      v_new_avg_cost := round(
        ((GREATEST(v_prev_bal, 0) * COALESCE(NULLIF(v_item.average_cost_paise, 0), p_unit_cost_paise))
         + (p_quantity_delta_base * p_unit_cost_paise)) / v_new_bal
      )::bigint;
    ELSE
      v_new_avg_cost := p_unit_cost_paise;
    END IF;
  END IF;

  UPDATE public.inventory_items
  SET
    current_quantity = v_new_bal,
    average_cost_paise = GREATEST(0, COALESCE(v_new_avg_cost, average_cost_paise)),
    last_purchase_cost_paise = CASE
      WHEN p_movement_type = 'PURCHASE_RECEIPT' AND p_unit_cost_paise IS NOT NULL THEN p_unit_cost_paise
      ELSE last_purchase_cost_paise
    END,
    current_unit_cost_paise = CASE
      WHEN p_movement_type IN ('PURCHASE_RECEIPT', 'IN', 'OPENING_STOCK') AND p_unit_cost_paise IS NOT NULL THEN p_unit_cost_paise
      ELSE current_unit_cost_paise
    END,
    version = version + 1
  WHERE id = v_item.id;

  INSERT INTO public.stock_movements (
    restaurant_id, inventory_item_id, movement_type, quantity_delta, previous_balance, balance_after,
    unit_code, original_quantity, unit_cost_paise, total_cost_paise,
    location_id, target_location_id, batch_id,
    reference_type, reference_id, idempotency_key, reason, notes, recorded_by
  )
  VALUES (
    p_restaurant_id, v_item.id, p_movement_type, p_quantity_delta_base, v_prev_bal, v_new_bal,
    COALESCE(p_unit_code, v_item.unit), COALESCE(p_original_quantity, abs(p_quantity_delta_base)),
    v_unit_cost, v_total_cost,
    v_loc_id, p_target_location_id, v_first_batch_id,
    p_reference_type, p_reference_id, p_idempotency_key,
    NULLIF(trim(COALESCE(p_reason, '')), ''),
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    COALESCE(p_actor_id, auth.uid())
  )
  RETURNING * INTO v_mov;

  -- Refresh current estimated costs for active recipes referencing this ingredient
  IF p_movement_type IN ('PURCHASE_RECEIPT', 'IN', 'OPENING_STOCK') AND p_unit_cost_paise IS NOT NULL THEN
    FOR v_recipe_rec IN
      SELECT DISTINCT r.id
      FROM public.recipes r
      JOIN public.recipe_ingredients ri ON ri.recipe_id = r.id
      WHERE r.restaurant_id = p_restaurant_id
        AND r.is_active = true AND r.deleted_at IS NULL
        AND ri.inventory_item_id = v_item.id
    LOOP
      PERFORM public.day13_recompute_recipe_estimated_cost(p_restaurant_id, v_recipe_rec.id);
    END LOOP;
  END IF;

  PERFORM public.day13_sync_item_stock_alerts(p_restaurant_id, v_item.id);
  RETURN v_mov;
END;
$$;

-- 11. Manual Stock Movements, Adjustments & Atomic Transfers
CREATE OR REPLACE FUNCTION public.record_manual_stock_movement(
  p_restaurant_id UUID,
  p_inventory_item_id UUID,
  p_movement_type public.stock_movement_type,
  p_quantity NUMERIC,
  p_unit_id UUID DEFAULT NULL,
  p_location_id UUID DEFAULT NULL,
  p_batch_id UUID DEFAULT NULL,
  p_unit_cost_paise BIGINT DEFAULT NULL,
  p_reason TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item public.inventory_items%ROWTYPE;
  v_factor NUMERIC(18, 6) := 1;
  v_unit_code TEXT;
  v_base_qty NUMERIC(14, 4);
  v_delta NUMERIC(14, 4);
  v_mov public.stock_movements%ROWTYPE;
BEGIN
  IF p_movement_type NOT IN ('IN', 'OUT', 'OPENING_STOCK', 'SUPPLIER_RETURN', 'REVERSAL') THEN
    RAISE EXCEPTION 'Invalid manual movement type %', p_movement_type USING ERRCODE = '22023';
  END IF;
  IF NOT public.has_permission(p_restaurant_id, 'inventory.manage') THEN
    RAISE EXCEPTION 'Unauthorized to record stock movements' USING ERRCODE = '42501';
  END IF;
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_item FROM public.inventory_items WHERE id = p_inventory_item_id AND restaurant_id = p_restaurant_id;
  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Ingredient not found' USING ERRCODE = 'P0002';
  END IF;

  v_unit_code := v_item.unit;
  IF p_unit_id IS NOT NULL AND v_item.base_unit_id IS NOT NULL THEN
    v_factor := public.day13_resolve_unit_conversion(p_restaurant_id, v_item.id, p_unit_id, v_item.base_unit_id);
    SELECT code INTO v_unit_code FROM public.inventory_units WHERE id = p_unit_id AND restaurant_id = p_restaurant_id;
  END IF;

  v_base_qty := round((p_quantity * v_factor)::numeric, 4);
  v_delta := CASE
    WHEN p_movement_type IN ('OUT', 'SUPPLIER_RETURN') THEN -v_base_qty
    ELSE v_base_qty
  END;

  v_mov := public.day13_apply_stock_movement_internal(
    p_restaurant_id, v_item.id, p_location_id, p_movement_type, v_delta,
    p_unit_cost_paise, v_unit_code, p_quantity, p_batch_id,
    'MANUAL', NULL, NULL, p_idempotency_key,
    COALESCE(NULLIF(trim(COALESCE(p_reason, '')), ''), 'Manual ' || p_movement_type::text),
    NULL, auth.uid()
  );

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'INVENTORY_MOVEMENT_RECORDED', 'stock_movements', v_mov.id, p_idempotency_key,
    jsonb_build_object('movementType', p_movement_type, 'delta', v_delta, 'itemId', v_item.id)
  );

  RETURN to_jsonb(v_mov);
END;
$$;

REVOKE ALL ON FUNCTION public.record_manual_stock_movement(UUID, UUID, public.stock_movement_type, NUMERIC, UUID, UUID, UUID, BIGINT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_manual_stock_movement(UUID, UUID, public.stock_movement_type, NUMERIC, UUID, UUID, UUID, BIGINT, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.adjust_inventory_stock_signed(
  p_restaurant_id UUID,
  p_inventory_item_id UUID,
  p_signed_delta NUMERIC,
  p_location_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT 'Stock adjustment',
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_mov public.stock_movements%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.adjust') THEN
    RAISE EXCEPTION 'Unauthorized to adjust stock' USING ERRCODE = '42501';
  END IF;
  IF p_signed_delta IS NULL OR p_signed_delta = 0 THEN
    RAISE EXCEPTION 'Signed adjustment delta cannot be zero' USING ERRCODE = '22023';
  END IF;

  v_mov := public.day13_apply_stock_movement_internal(
    p_restaurant_id, p_inventory_item_id, p_location_id, 'ADJUSTMENT', round(p_signed_delta::numeric, 4),
    NULL, NULL, abs(p_signed_delta), NULL,
    'ADJUSTMENT', NULL, NULL, p_idempotency_key, p_reason, NULL, auth.uid()
  );

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'INVENTORY_ADJUSTED', 'stock_movements', v_mov.id, p_idempotency_key,
    jsonb_build_object('delta', p_signed_delta, 'reason', p_reason)
  );

  RETURN to_jsonb(v_mov);
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_inventory_stock_signed(UUID, UUID, NUMERIC, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.adjust_inventory_stock_signed(UUID, UUID, NUMERIC, UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.transfer_inventory_stock(
  p_restaurant_id UUID,
  p_inventory_item_id UUID,
  p_from_location_id UUID,
  p_to_location_id UUID,
  p_quantity NUMERIC,
  p_unit_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT 'Location transfer',
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item public.inventory_items%ROWTYPE;
  v_factor NUMERIC(18, 6) := 1;
  v_unit_code TEXT;
  v_base_qty NUMERIC(14, 4);
  v_mov_out public.stock_movements%ROWTYPE;
  v_mov_in public.stock_movements%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.manage') THEN
    RAISE EXCEPTION 'Unauthorized to transfer inventory' USING ERRCODE = '42501';
  END IF;
  IF p_from_location_id IS NULL OR p_to_location_id IS NULL OR p_from_location_id = p_to_location_id THEN
    RAISE EXCEPTION 'Source and destination storage locations must be distinct' USING ERRCODE = '22023';
  END IF;
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Transfer quantity must be positive' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_item FROM public.inventory_items WHERE id = p_inventory_item_id AND restaurant_id = p_restaurant_id;
  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Ingredient not found' USING ERRCODE = 'P0002';
  END IF;

  v_unit_code := v_item.unit;
  IF p_unit_id IS NOT NULL AND v_item.base_unit_id IS NOT NULL THEN
    v_factor := public.day13_resolve_unit_conversion(p_restaurant_id, v_item.id, p_unit_id, v_item.base_unit_id);
    SELECT code INTO v_unit_code FROM public.inventory_units WHERE id = p_unit_id AND restaurant_id = p_restaurant_id;
  END IF;

  v_base_qty := round((p_quantity * v_factor)::numeric, 4);

  v_mov_out := public.day13_apply_stock_movement_internal(
    p_restaurant_id, v_item.id, p_from_location_id, 'TRANSFER_OUT', -v_base_qty,
    NULL, v_unit_code, p_quantity, NULL,
    'LOCATION_TRANSFER', p_to_location_id, p_to_location_id,
    CASE WHEN p_idempotency_key IS NOT NULL THEN p_idempotency_key || ':OUT' ELSE NULL END,
    p_reason, 'Atomic location transfer OUT', auth.uid()
  );

  v_mov_in := public.day13_apply_stock_movement_internal(
    p_restaurant_id, v_item.id, p_to_location_id, 'TRANSFER_IN', v_base_qty,
    NULL, v_unit_code, p_quantity, NULL,
    'LOCATION_TRANSFER', p_from_location_id, p_from_location_id,
    CASE WHEN p_idempotency_key IS NOT NULL THEN p_idempotency_key || ':IN' ELSE NULL END,
    p_reason, 'Atomic location transfer IN', auth.uid()
  );

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'INVENTORY_TRANSFERRED', 'inventory_items', v_item.id, p_idempotency_key,
    jsonb_build_object('fromLocationId', p_from_location_id, 'toLocationId', p_to_location_id, 'baseQuantity', v_base_qty)
  );

  RETURN jsonb_build_object('outMovement', to_jsonb(v_mov_out), 'inMovement', to_jsonb(v_mov_in));
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_inventory_stock(UUID, UUID, UUID, UUID, NUMERIC, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transfer_inventory_stock(UUID, UUID, UUID, UUID, NUMERIC, UUID, TEXT, TEXT) TO authenticated;

-- 12. Purchase Order Lifecycle & Atomic Goods Receiving (GRN)
CREATE OR REPLACE FUNCTION public.upsert_purchase_order(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_po_id UUID := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_action TEXT := upper(trim(COALESCE(p_payload->>'action', 'SAVE_DRAFT'))); -- SAVE_DRAFT | SUBMIT_ORDER | CANCEL
  v_supplier_id UUID := NULLIF(trim(COALESCE(p_payload->>'supplierId', '')), '')::uuid;
  v_dest_loc_id UUID := NULLIF(trim(COALESCE(p_payload->>'destinationLocationId', '')), '')::uuid;
  v_cfg public.inventory_settings%ROWTYPE;
  v_existing public.purchase_orders%ROWTYPE;
  v_po_seq BIGINT;
  v_po_number TEXT;
  v_currency CHAR(3);
  v_subtotal BIGINT := 0;
  v_tax BIGINT := 0;
  v_total BIGINT := 0;
  v_line JSONB;
  v_qty NUMERIC(14, 4);
  v_cost BIGINT;
  v_bps INTEGER;
  v_line_sub BIGINT;
  v_line_tax BIGINT;
  v_next_status public.purchase_order_status;
  v_po public.purchase_orders%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.purchases.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage purchase orders' USING ERRCODE = '42501';
  END IF;

  PERFORM public.day13_ensure_restaurant_inventory_defaults(p_restaurant_id);
  SELECT * INTO v_cfg FROM public.inventory_settings WHERE restaurant_id = p_restaurant_id;

  IF v_action = 'SUBMIT_ORDER' AND COALESCE(v_cfg.purchase_approval_required, false)
     AND NOT public.has_permission(p_restaurant_id, 'inventory.purchases.approve') THEN
    RAISE EXCEPTION 'Purchase order approval permission required before ordering' USING ERRCODE = '42501';
  END IF;

  SELECT currency INTO v_currency FROM public.restaurants WHERE id = p_restaurant_id;

  IF v_po_id IS NOT NULL THEN
    SELECT * INTO v_existing FROM public.purchase_orders WHERE id = v_po_id AND restaurant_id = p_restaurant_id FOR UPDATE;
    IF v_existing.id IS NULL THEN
      RAISE EXCEPTION 'Purchase order not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  IF v_action = 'CANCEL' THEN
    IF v_existing.id IS NULL OR v_existing.status IN ('RECEIVED', 'PARTIALLY_RECEIVED', 'CANCELLED') THEN
      RAISE EXCEPTION 'Cannot cancel PO after goods receiving has started' USING ERRCODE = '22023';
    END IF;
    UPDATE public.purchase_orders
    SET
      status = 'CANCELLED',
      cancelled_by = auth.uid(),
      cancelled_at = timezone('utc', now()),
      cancellation_reason = COALESCE(NULLIF(trim(COALESCE(p_payload->>'cancellationReason', '')), ''), 'Cancelled'),
      version = version + 1
    WHERE id = v_existing.id
    RETURNING * INTO v_po;
    RETURN to_jsonb(v_po);
  END IF;

  IF v_existing.id IS NOT NULL AND v_existing.status <> 'DRAFT' THEN
    RAISE EXCEPTION 'Only DRAFT purchase orders can edit line items' USING ERRCODE = '22023';
  END IF;

  IF v_supplier_id IS NULL THEN
    RAISE EXCEPTION 'Supplier is required for a purchase order' USING ERRCODE = '22023';
  END IF;

  v_next_status := CASE WHEN v_action = 'SUBMIT_ORDER' THEN 'ORDERED'::public.purchase_order_status ELSE 'DRAFT'::public.purchase_order_status END;

  FOR v_line IN SELECT * FROM jsonb_array_elements(COALESCE(p_payload->'items', '[]'::jsonb)) LOOP
    v_qty := (v_line->>'orderedQuantity')::numeric;
    v_cost := COALESCE((v_line->>'unitCostPaise')::bigint, 0);
    v_bps := COALESCE((v_line->>'taxRateBps')::integer, 0);
    IF v_qty <= 0 OR v_cost < 0 THEN
      RAISE EXCEPTION 'Invalid PO line quantity or unit cost' USING ERRCODE = '22023';
    END IF;
    v_line_sub := round(v_qty * v_cost)::bigint;
    v_line_tax := round((v_line_sub * v_bps) / 10000.0)::bigint;
    v_subtotal := v_subtotal + v_line_sub;
    v_tax := v_tax + v_line_tax;
  END LOOP;
  v_total := v_subtotal + v_tax;

  IF v_existing.id IS NULL THEN
    INSERT INTO public.order_counters (restaurant_id) VALUES (p_restaurant_id) ON CONFLICT (restaurant_id) DO NOTHING;
    UPDATE public.order_counters SET last_po_seq = last_po_seq + 1 WHERE restaurant_id = p_restaurant_id RETURNING last_po_seq INTO v_po_seq;
    v_po_number := 'PO-' || lpad(v_po_seq::text, 6, '0');

    INSERT INTO public.purchase_orders (
      restaurant_id, po_number, supplier_id, destination_location_id, status, currency,
      subtotal_paise, tax_paise, total_paise, expected_delivery_date,
      ordered_at, approved_by, approved_at, notes, created_by
    )
    VALUES (
      p_restaurant_id, v_po_number, v_supplier_id, COALESCE(v_dest_loc_id, v_cfg.default_location_id), v_next_status, COALESCE(v_currency, 'INR'),
      v_subtotal, v_tax, v_total, (NULLIF(trim(COALESCE(p_payload->>'expectedDeliveryDate', '')), ''))::date,
      CASE WHEN v_next_status = 'ORDERED' THEN timezone('utc', now()) ELSE NULL END,
      CASE WHEN v_next_status = 'ORDERED' THEN auth.uid() ELSE NULL END,
      CASE WHEN v_next_status = 'ORDERED' THEN timezone('utc', now()) ELSE NULL END,
      NULLIF(trim(COALESCE(p_payload->>'notes', '')), ''), auth.uid()
    )
    RETURNING * INTO v_po;
  ELSE
    DELETE FROM public.purchase_order_items WHERE purchase_order_id = v_existing.id;
    UPDATE public.purchase_orders
    SET
      supplier_id = v_supplier_id,
      destination_location_id = COALESCE(v_dest_loc_id, destination_location_id),
      status = v_next_status,
      subtotal_paise = v_subtotal,
      tax_paise = v_tax,
      total_paise = v_total,
      expected_delivery_date = (NULLIF(trim(COALESCE(p_payload->>'expectedDeliveryDate', '')), ''))::date,
      ordered_at = CASE WHEN v_next_status = 'ORDERED' THEN timezone('utc', now()) ELSE ordered_at END,
      approved_by = CASE WHEN v_next_status = 'ORDERED' THEN auth.uid() ELSE approved_by END,
      approved_at = CASE WHEN v_next_status = 'ORDERED' THEN timezone('utc', now()) ELSE approved_at END,
      notes = NULLIF(trim(COALESCE(p_payload->>'notes', '')), ''),
      version = version + 1
    WHERE id = v_existing.id
    RETURNING * INTO v_po;
  END IF;

  FOR v_line IN SELECT * FROM jsonb_array_elements(COALESCE(p_payload->'items', '[]'::jsonb)) LOOP
    v_qty := (v_line->>'orderedQuantity')::numeric;
    v_cost := COALESCE((v_line->>'unitCostPaise')::bigint, 0);
    v_bps := COALESCE((v_line->>'taxRateBps')::integer, 0);
    v_line_sub := round(v_qty * v_cost)::bigint;
    v_line_tax := round((v_line_sub * v_bps) / 10000.0)::bigint;

    INSERT INTO public.purchase_order_items (
      restaurant_id, purchase_order_id, inventory_item_id, ordered_quantity,
      purchase_unit_code, base_conversion_factor, unit_cost_paise, tax_rate_bps, line_total_paise, notes
    )
    VALUES (
      p_restaurant_id, v_po.id, (v_line->>'inventoryItemId')::uuid, v_qty,
      COALESCE(NULLIF(trim(v_line->>'purchaseUnitCode'), ''), 'pc'),
      COALESCE((v_line->>'baseConversionFactor')::numeric, 1),
      v_cost, v_bps, v_line_sub + v_line_tax, NULLIF(trim(COALESCE(v_line->>'notes', '')), '')
    );
  END LOOP;

  RETURN to_jsonb(v_po);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_purchase_order(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_purchase_order(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.receive_purchase_order_goods(
  p_restaurant_id UUID,
  p_purchase_order_id UUID,
  p_items JSONB, -- [{ purchaseOrderItemId, receivedQuantity, unitCostPaise?, locationId?, batchNumber?, manufacturingDate?, expiryDate? }]
  p_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing_grn public.goods_receipts%ROWTYPE;
  v_po public.purchase_orders%ROWTYPE;
  v_grn_seq BIGINT;
  v_grn_number TEXT;
  v_grn public.goods_receipts%ROWTYPE;
  v_line JSONB;
  v_po_item public.purchase_order_items%ROWTYPE;
  v_item public.inventory_items%ROWTYPE;
  v_recv_qty NUMERIC(14, 4);
  v_remaining_allowed NUMERIC(14, 4);
  v_base_qty NUMERIC(14, 4);
  v_unit_cost_purchase BIGINT;
  v_unit_cost_base BIGINT;
  v_line_cost BIGINT;
  v_total_grn_cost BIGINT := 0;
  v_loc_id UUID;
  v_batch_id UUID;
  v_batch_no TEXT;
  v_mfg DATE;
  v_exp DATE;
  v_open_lines INTEGER;
  v_cfg public.inventory_settings%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.purchases.manage') THEN
    RAISE EXCEPTION 'Unauthorized to receive goods' USING ERRCODE = '42501';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_existing_grn
    FROM public.goods_receipts
    WHERE restaurant_id = p_restaurant_id AND idempotency_key = p_idempotency_key;
    IF v_existing_grn.id IS NOT NULL THEN
      RETURN to_jsonb(v_existing_grn);
    END IF;
  END IF;

  SELECT * INTO v_po FROM public.purchase_orders
  WHERE id = p_purchase_order_id AND restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_po.id IS NULL THEN
    RAISE EXCEPTION 'Purchase order not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_po.status NOT IN ('ORDERED', 'PARTIALLY_RECEIVED') THEN
    RAISE EXCEPTION 'PO % must be in ORDERED or PARTIALLY_RECEIVED status (currently %)', v_po.po_number, v_po.status USING ERRCODE = '22023';
  END IF;

  PERFORM public.day13_ensure_restaurant_inventory_defaults(p_restaurant_id);
  SELECT * INTO v_cfg FROM public.inventory_settings WHERE restaurant_id = p_restaurant_id;

  INSERT INTO public.order_counters (restaurant_id) VALUES (p_restaurant_id) ON CONFLICT (restaurant_id) DO NOTHING;
  UPDATE public.order_counters SET last_grn_seq = last_grn_seq + 1 WHERE restaurant_id = p_restaurant_id RETURNING last_grn_seq INTO v_grn_seq;
  v_grn_number := 'GRN-' || lpad(v_grn_seq::text, 6, '0');

  INSERT INTO public.goods_receipts (
    restaurant_id, purchase_order_id, supplier_id, grn_number, idempotency_key, notes, received_by
  )
  VALUES (
    p_restaurant_id, v_po.id, v_po.supplier_id, v_grn_number, p_idempotency_key, NULLIF(trim(COALESCE(p_notes, '')), ''), auth.uid()
  )
  RETURNING * INTO v_grn;

  FOR v_line IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) LOOP
    SELECT * INTO v_po_item FROM public.purchase_order_items
    WHERE id = (v_line->>'purchaseOrderItemId')::uuid
      AND purchase_order_id = v_po.id
      AND restaurant_id = p_restaurant_id
    FOR UPDATE;

    IF v_po_item.id IS NULL THEN
      RAISE EXCEPTION 'PO line item not found on %', v_po.po_number USING ERRCODE = 'P0002';
    END IF;

    v_recv_qty := COALESCE((v_line->>'receivedQuantity')::numeric, 0);
    v_remaining_allowed := v_po_item.ordered_quantity - v_po_item.received_quantity;

    IF v_recv_qty <= 0 THEN
      CONTINUE;
    END IF;
    IF v_recv_qty > v_remaining_allowed THEN
      RAISE EXCEPTION 'Over-receiving blocked: attempted % but only % remaining on PO line',
        v_recv_qty, v_remaining_allowed USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_item FROM public.inventory_items WHERE id = v_po_item.inventory_item_id;
    v_base_qty := round((v_recv_qty * v_po_item.base_conversion_factor)::numeric, 4);
    v_unit_cost_purchase := COALESCE((v_line->>'unitCostPaise')::bigint, v_po_item.unit_cost_paise);
    v_unit_cost_base := round((v_unit_cost_purchase::numeric / GREATEST(v_po_item.base_conversion_factor, 0.000001)))::bigint;
    v_line_cost := round((v_recv_qty * v_unit_cost_purchase)::numeric)::bigint;
    v_total_grn_cost := v_total_grn_cost + v_line_cost;

    v_loc_id := COALESCE(
      NULLIF(trim(COALESCE(v_line->>'locationId', '')), '')::uuid,
      v_po.destination_location_id,
      v_item.default_location_id,
      v_cfg.default_location_id
    );

    v_batch_id := NULL;
    v_mfg := (NULLIF(trim(COALESCE(v_line->>'manufacturingDate', '')), ''))::date;
    v_exp := (NULLIF(trim(COALESCE(v_line->>'expiryDate', '')), ''))::date;

    IF v_item.track_expiry AND v_exp IS NULL THEN
      RAISE EXCEPTION 'Expiry date required when receiving expiry-tracked ingredient %', v_item.name USING ERRCODE = '22023';
    END IF;

    IF v_item.track_batches OR v_item.track_expiry OR v_exp IS NOT NULL OR NULLIF(trim(COALESCE(v_line->>'batchNumber', '')), '') IS NOT NULL THEN
      v_batch_no := COALESCE(NULLIF(trim(COALESCE(v_line->>'batchNumber', '')), ''), v_grn_number || '-' || substr(v_item.sku, 1, 6));
      INSERT INTO public.inventory_batches (
        restaurant_id, inventory_item_id, location_id, supplier_id, goods_receipt_id,
        batch_number, manufacturing_date, received_date, expiry_date,
        original_quantity, remaining_quantity, unit_cost_paise, status
      )
      VALUES (
        p_restaurant_id, v_item.id, v_loc_id, v_po.supplier_id, v_grn.id,
        v_batch_no, v_mfg, (timezone('utc', now()))::date, v_exp,
        v_base_qty, v_base_qty, v_unit_cost_base,
        CASE
          WHEN v_exp IS NOT NULL AND v_exp < (timezone('utc', now()))::date THEN 'EXPIRED'::public.inventory_batch_status
          WHEN v_exp IS NOT NULL AND v_exp <= (timezone('utc', now()))::date + COALESCE(v_item.expiry_warning_days, 7) THEN 'EXPIRING_SOON'::public.inventory_batch_status
          ELSE 'AVAILABLE'::public.inventory_batch_status
        END
      )
      RETURNING id INTO v_batch_id;
    END IF;

    INSERT INTO public.goods_receipt_items (
      restaurant_id, goods_receipt_id, purchase_order_item_id, inventory_item_id, location_id, batch_id,
      batch_number, manufacturing_date, expiry_date, received_quantity, base_quantity, unit_cost_paise, line_total_paise
    )
    VALUES (
      p_restaurant_id, v_grn.id, v_po_item.id, v_item.id, v_loc_id, v_batch_id,
      v_batch_no, v_mfg, v_exp, v_recv_qty, v_base_qty, v_unit_cost_purchase, v_line_cost
    );

    UPDATE public.purchase_order_items
    SET received_quantity = received_quantity + v_recv_qty
    WHERE id = v_po_item.id;

    PERFORM public.day13_apply_stock_movement_internal(
      p_restaurant_id, v_item.id, v_loc_id, 'PURCHASE_RECEIPT', v_base_qty,
      v_unit_cost_base, v_po_item.purchase_unit_code, v_recv_qty, v_batch_id,
      'GOODS_RECEIPT', v_grn.id, NULL,
      CASE WHEN p_idempotency_key IS NOT NULL THEN p_idempotency_key || ':' || v_po_item.id::text ELSE NULL END,
      'Received against ' || v_po.po_number || ' (' || v_grn_number || ')',
      p_notes, auth.uid()
    );
  END LOOP;

  UPDATE public.goods_receipts SET total_cost_paise = v_total_grn_cost WHERE id = v_grn.id RETURNING * INTO v_grn;

  SELECT COUNT(*) INTO v_open_lines
  FROM public.purchase_order_items
  WHERE purchase_order_id = v_po.id AND received_quantity < ordered_quantity;

  UPDATE public.purchase_orders
  SET
    status = CASE WHEN v_open_lines = 0 THEN 'RECEIVED'::public.purchase_order_status ELSE 'PARTIALLY_RECEIVED'::public.purchase_order_status END,
    received_at = CASE WHEN v_open_lines = 0 THEN timezone('utc', now()) ELSE received_at END,
    version = version + 1
  WHERE id = v_po.id;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'GOODS_RECEIPT_POSTED', 'goods_receipts', v_grn.id, p_idempotency_key,
    jsonb_build_object('poNumber', v_po.po_number, 'grnNumber', v_grn_number, 'totalCostPaise', v_total_grn_cost)
  );

  RETURN to_jsonb(v_grn);
END;
$$;

REVOKE ALL ON FUNCTION public.receive_purchase_order_goods(UUID, UUID, JSONB, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.receive_purchase_order_goods(UUID, UUID, JSONB, TEXT, TEXT) TO authenticated;

-- 13. Batch Expiry Status Sync & Quarantine/Restore
CREATE OR REPLACE FUNCTION public.sync_inventory_batch_statuses(p_restaurant_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_today DATE := (timezone('utc', now()))::date;
  v_batch RECORD;
  v_expired_count INTEGER := 0;
  v_soon_count INTEGER := 0;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.read') THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  FOR v_batch IN
    SELECT b.*, ii.name AS item_name, COALESCE(ii.expiry_warning_days, 7) AS warn_days
    FROM public.inventory_batches b
    JOIN public.inventory_items ii ON ii.id = b.inventory_item_id
    WHERE b.restaurant_id = p_restaurant_id
      AND b.status NOT IN ('QUARANTINED', 'DEPLETED')
  LOOP
    IF v_batch.remaining_quantity <= 0 THEN
      UPDATE public.inventory_batches SET status = 'DEPLETED' WHERE id = v_batch.id;
    ELSIF v_batch.expiry_date IS NOT NULL AND v_batch.expiry_date < v_today THEN
      UPDATE public.inventory_batches SET status = 'EXPIRED' WHERE id = v_batch.id;
      v_expired_count := v_expired_count + 1;
      INSERT INTO public.inventory_alerts (
        restaurant_id, alert_type, status, inventory_item_id, batch_id, title, message, dedup_key
      )
      VALUES (
        p_restaurant_id, 'EXPIRED_BATCH', 'OPEN', v_batch.inventory_item_id, v_batch.id,
        'Expired Batch: ' || v_batch.item_name,
        format('Batch #%s expired on %s (%s remaining). Quarantined from prep allocation.', v_batch.batch_number, v_batch.expiry_date, v_batch.remaining_quantity),
        'EXPIRED_BATCH:' || v_batch.id::text
      )
      ON CONFLICT (restaurant_id, dedup_key) WHERE status IN ('OPEN', 'ACKNOWLEDGED') DO NOTHING;
    ELSIF v_batch.expiry_date IS NOT NULL AND v_batch.expiry_date <= v_today + v_batch.warn_days THEN
      UPDATE public.inventory_batches SET status = 'EXPIRING_SOON' WHERE id = v_batch.id;
      v_soon_count := v_soon_count + 1;
      INSERT INTO public.inventory_alerts (
        restaurant_id, alert_type, status, inventory_item_id, batch_id, title, message, dedup_key
      )
      VALUES (
        p_restaurant_id, 'EXPIRING_SOON', 'OPEN', v_batch.inventory_item_id, v_batch.id,
        'Expiring Soon: ' || v_batch.item_name,
        format('Batch #%s expires on %s.', v_batch.batch_number, v_batch.expiry_date),
        'EXPIRING_SOON:' || v_batch.id::text
      )
      ON CONFLICT (restaurant_id, dedup_key) WHERE status IN ('OPEN', 'ACKNOWLEDGED') DO NOTHING;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('expiredCount', v_expired_count, 'expiringSoonCount', v_soon_count);
END;
$$;

REVOKE ALL ON FUNCTION public.sync_inventory_batch_statuses(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_inventory_batch_statuses(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.quarantine_or_restore_batch(
  p_restaurant_id UUID,
  p_batch_id UUID,
  p_action TEXT -- 'QUARANTINE' | 'RESTORE'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_today DATE := (timezone('utc', now()))::date;
  v_batch public.inventory_batches%ROWTYPE;
  v_next_status public.inventory_batch_status;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.manage') THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_batch FROM public.inventory_batches WHERE id = p_batch_id AND restaurant_id = p_restaurant_id FOR UPDATE;
  IF v_batch.id IS NULL THEN
    RAISE EXCEPTION 'Batch not found' USING ERRCODE = 'P0002';
  END IF;

  IF upper(p_action) = 'QUARANTINE' THEN
    v_next_status := 'QUARANTINED';
  ELSE
    IF v_batch.remaining_quantity <= 0 THEN
      v_next_status := 'DEPLETED';
    ELSIF v_batch.expiry_date IS NOT NULL AND v_batch.expiry_date < v_today THEN
      RAISE EXCEPTION 'Cannot restore an already expired batch (%). Log wastage write-off instead.', v_batch.expiry_date USING ERRCODE = '22023';
    ELSE
      v_next_status := 'AVAILABLE';
    END IF;
  END IF;

  UPDATE public.inventory_batches SET status = v_next_status, version = version + 1 WHERE id = v_batch.id RETURNING * INTO v_batch;
  RETURN to_jsonb(v_batch);
END;
$$;

REVOKE ALL ON FUNCTION public.quarantine_or_restore_batch(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.quarantine_or_restore_batch(UUID, UUID, TEXT) TO authenticated;

-- 14. Versioned Recipe Studio CRUD
CREATE OR REPLACE FUNCTION public.upsert_recipe_version(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_menu_item_id UUID := (p_payload->>'menuItemId')::uuid;
  v_create_new_version BOOLEAN := COALESCE((p_payload->>'createNewVersion')::boolean, true);
  v_active public.recipes%ROWTYPE;
  v_next_version INTEGER := 1;
  v_recipe public.recipes%ROWTYPE;
  v_line JSONB;
  v_item public.inventory_items%ROWTYPE;
  v_unit_id UUID;
  v_unit_code TEXT;
  v_factor NUMERIC(18, 6) := 1;
  v_sort INTEGER := 0;
  v_cost_paise BIGINT := 0;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.recipes.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage recipes' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.menu_items WHERE id = v_menu_item_id AND restaurant_id = p_restaurant_id) THEN
    RAISE EXCEPTION 'Menu item does not belong to restaurant' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.day13_ensure_restaurant_inventory_defaults(p_restaurant_id);

  SELECT * INTO v_active
  FROM public.recipes
  WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_menu_item_id AND is_active = true AND deleted_at IS NULL
  FOR UPDATE;

  SELECT COALESCE(MAX(version_number), 0) + 1 INTO v_next_version
  FROM public.recipes
  WHERE restaurant_id = p_restaurant_id AND menu_item_id = v_menu_item_id;

  IF v_active.id IS NOT NULL AND NOT v_create_new_version THEN
    DELETE FROM public.recipe_ingredients WHERE recipe_id = v_active.id;
    UPDATE public.recipes
    SET
      recipe_name = trim(COALESCE(p_payload->>'recipeName', recipe_name)),
      yield_quantity = COALESCE((p_payload->>'yieldQuantity')::numeric, yield_quantity),
      yield_unit = COALESCE(NULLIF(trim(p_payload->>'yieldUnit'), ''), yield_unit),
      expected_prep_minutes = (NULLIF(trim(COALESCE(p_payload->>'expectedPrepMinutes', '')), ''))::integer,
      preparation_notes = NULLIF(trim(COALESCE(p_payload->>'preparationNotes', '')), '')
    WHERE id = v_active.id
    RETURNING * INTO v_recipe;
  ELSE
    IF v_active.id IS NOT NULL THEN
      UPDATE public.recipes SET is_active = false WHERE id = v_active.id;
    END IF;

    INSERT INTO public.recipes (
      restaurant_id, menu_item_id, recipe_name, version_number, is_active,
      yield_quantity, yield_unit, expected_prep_minutes, preparation_notes, created_by
    )
    VALUES (
      p_restaurant_id, v_menu_item_id,
      trim(COALESCE(p_payload->>'recipeName', 'Standard Recipe')),
      v_next_version, true,
      COALESCE((p_payload->>'yieldQuantity')::numeric, 1),
      COALESCE(NULLIF(trim(p_payload->>'yieldUnit'), ''), 'serving'),
      (NULLIF(trim(COALESCE(p_payload->>'expectedPrepMinutes', '')), ''))::integer,
      NULLIF(trim(COALESCE(p_payload->>'preparationNotes', '')), ''),
      auth.uid()
    )
    RETURNING * INTO v_recipe;
  END IF;

  FOR v_line IN SELECT * FROM jsonb_array_elements(COALESCE(p_payload->'ingredients', '[]'::jsonb)) LOOP
    SELECT * INTO v_item FROM public.inventory_items
    WHERE id = (v_line->>'inventoryItemId')::uuid AND restaurant_id = p_restaurant_id;
    IF v_item.id IS NULL THEN
      RAISE EXCEPTION 'Recipe ingredient item not found' USING ERRCODE = 'P0002';
    END IF;

    v_factor := 1;
    v_unit_id := NULLIF(trim(COALESCE(v_line->>'unitId', '')), '')::uuid;
    v_unit_code := COALESCE(NULLIF(trim(COALESCE(v_line->>'unitCode', '')), ''), v_item.unit);

    IF v_unit_id IS NOT NULL THEN
      SELECT code INTO v_unit_code FROM public.inventory_units WHERE id = v_unit_id AND restaurant_id = p_restaurant_id;
      IF v_item.base_unit_id IS NOT NULL THEN
        v_factor := public.day13_resolve_unit_conversion(p_restaurant_id, v_item.id, v_unit_id, v_item.base_unit_id);
      END IF;
    END IF;

    INSERT INTO public.recipe_ingredients (
      restaurant_id, recipe_id, inventory_item_id,
      scope_type, variant_id, addon_id, override_mode, replaces_inventory_item_id,
      quantity, unit_id, unit_code, conversion_factor_to_base, wastage_factor_pct, notes, sort_order
    )
    VALUES (
      p_restaurant_id, v_recipe.id, v_item.id,
      COALESCE(NULLIF(v_line->>'scopeType', ''), 'BASE'),
      NULLIF(trim(COALESCE(v_line->>'variantId', '')), '')::uuid,
      NULLIF(trim(COALESCE(v_line->>'addonId', '')), '')::uuid,
      COALESCE(NULLIF(v_line->>'overrideMode', ''), 'ADD'),
      NULLIF(trim(COALESCE(v_line->>'replacesInventoryItemId', '')), '')::uuid,
      (v_line->>'quantity')::numeric,
      v_unit_id,
      v_unit_code,
      v_factor,
      COALESCE((v_line->>'wastageFactorPct')::numeric, 0),
      NULLIF(trim(COALESCE(v_line->>'notes', '')), ''),
      v_sort
    );
    v_sort := v_sort + 1;
  END LOOP;

  v_cost_paise := public.day13_recompute_recipe_estimated_cost(p_restaurant_id, v_recipe.id);
  UPDATE public.inventory_alerts
  SET status = 'RESOLVED', resolved_at = timezone('utc', now())
  WHERE restaurant_id = p_restaurant_id
    AND dedup_key = 'UNMAPPED_RECIPE:' || v_menu_item_id::text
    AND status IN ('OPEN', 'ACKNOWLEDGED');

  SELECT * INTO v_recipe FROM public.recipes WHERE id = v_recipe.id;
  RETURN to_jsonb(v_recipe);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_recipe_version(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_recipe_version(UUID, JSONB) TO authenticated;

-- 15. Automatic Order / Kitchen Ingredient Consumption Engine (Cumulative per Order Item + Variant Replacement + Reversal/Retry)
CREATE OR REPLACE FUNCTION public.day13_process_order_inventory_event(
  p_restaurant_id UUID,
  p_order_id UUID,
  p_action TEXT, -- 'ON_ACCEPT' | 'ON_PREP_START' | 'ON_CANCEL' | 'RETRY_CONSUMPTION'
  p_only_order_item_id UUID DEFAULT NULL,
  p_kitchen_ticket_item_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.inventory_settings%ROWTYPE;
  v_oi public.order_items%ROWTYPE;
  v_recipe public.recipes%ROWTYPE;
  v_req RECORD;
  v_item public.inventory_items%ROWTYPE;
  v_addon_ids UUID[];
  v_replaced_item_ids UUID[];
  v_idem TEXT;
  v_available NUMERIC(14, 4);
  v_deduct NUMERIC(14, 4);
  v_shortage NUMERIC(14, 4);
  v_mov public.stock_movements%ROWTYPE;
  v_res_rec RECORD;
  v_has_consumed BOOLEAN;
  v_unit_cost BIGINT;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_restaurant_id::text, 1300));

  SELECT * INTO v_cfg FROM public.inventory_settings WHERE restaurant_id = p_restaurant_id;
  IF v_cfg.id IS NULL THEN
    PERFORM public.day13_ensure_restaurant_inventory_defaults(p_restaurant_id);
    SELECT * INTO v_cfg FROM public.inventory_settings WHERE restaurant_id = p_restaurant_id;
  END IF;
  IF NOT COALESCE(v_cfg.auto_consumption_enabled, true) AND p_action <> 'ON_CANCEL' AND p_action <> 'RETRY_CONSUMPTION' THEN
    RETURN;
  END IF;

  IF p_action = 'ON_CANCEL' THEN
    FOR v_res_rec IN
      SELECT c.*, ii.name AS item_name, ii.unit AS item_unit
      FROM public.inventory_consumptions c
      JOIN public.inventory_items ii ON ii.id = c.inventory_item_id
      WHERE c.restaurant_id = p_restaurant_id
        AND c.order_id = p_order_id
        AND c.event_stage = 'RESERVED'
        AND NOT EXISTS (
          SELECT 1 FROM public.inventory_consumptions c2
          WHERE c2.restaurant_id = p_restaurant_id
            AND c2.order_item_id = c.order_item_id
            AND c2.event_stage IN ('RELEASED', 'CONSUMED')
        )
    LOOP
      v_idem := 'RELEASE:' || v_res_rec.order_item_id::text || ':' || v_res_rec.inventory_item_id::text;
      UPDATE public.inventory_items
      SET reserved_quantity = GREATEST(0, reserved_quantity - v_res_rec.required_base_quantity)
      WHERE id = v_res_rec.inventory_item_id AND restaurant_id = p_restaurant_id;

      IF v_res_rec.location_id IS NOT NULL THEN
        UPDATE public.inventory_stock_balances
        SET reserved_quantity = GREATEST(0, reserved_quantity - v_res_rec.required_base_quantity)
        WHERE restaurant_id = p_restaurant_id AND inventory_item_id = v_res_rec.inventory_item_id AND location_id = v_res_rec.location_id;
      END IF;

      INSERT INTO public.inventory_consumptions (
        restaurant_id, order_id, order_item_id, menu_item_id, recipe_id, recipe_version,
        inventory_item_id, location_id, event_stage, idempotency_key,
        required_base_quantity, consumed_base_quantity, shortage_quantity, notes
      )
      VALUES (
        p_restaurant_id, v_res_rec.order_id, v_res_rec.order_item_id, v_res_rec.menu_item_id,
        v_res_rec.recipe_id, v_res_rec.recipe_version, v_res_rec.inventory_item_id,
        v_res_rec.location_id, 'RELEASED', v_idem,
        v_res_rec.required_base_quantity, 0, 0, 'Reservation released on pre-prep order cancellation'
      )
      ON CONFLICT (restaurant_id, idempotency_key) DO NOTHING;
    END LOOP;

    SELECT EXISTS (
      SELECT 1 FROM public.inventory_consumptions
      WHERE restaurant_id = p_restaurant_id AND order_id = p_order_id AND event_stage = 'CONSUMED' AND consumed_base_quantity > 0
    ) INTO v_has_consumed;

    IF v_has_consumed THEN
      INSERT INTO public.inventory_alerts (
        restaurant_id, alert_type, status, title, message, dedup_key
      )
      VALUES (
        p_restaurant_id, 'STOCK_DISCREPANCY', 'OPEN',
        'Cancelled Order After Prep Started',
        'Order had already consumed ingredients during kitchen preparation. Log cancelled-food wastage or authorized recovery reversal manually.',
        'CANCEL_AFTER_PREP:' || p_order_id::text
      )
      ON CONFLICT (restaurant_id, dedup_key) WHERE status IN ('OPEN', 'ACKNOWLEDGED') DO NOTHING;
    END IF;
    RETURN;
  END IF;

  -- Process ON_ACCEPT, ON_PREP_START, or RETRY_CONSUMPTION
  FOR v_oi IN
    SELECT * FROM public.order_items
    WHERE restaurant_id = p_restaurant_id
      AND order_id = p_order_id
      AND (p_only_order_item_id IS NULL OR id = p_only_order_item_id)
  LOOP
    SELECT * INTO v_recipe
    FROM public.recipes
    WHERE restaurant_id = p_restaurant_id
      AND menu_item_id = v_oi.menu_item_id
      AND is_active = true
      AND deleted_at IS NULL
    LIMIT 1;

    IF v_recipe.id IS NULL THEN
      IF COALESCE(v_cfg.notify_unmapped_recipe_enabled, true) THEN
        INSERT INTO public.inventory_alerts (
          restaurant_id, alert_type, status, menu_item_id, title, message, dedup_key
        )
        VALUES (
          p_restaurant_id, 'UNMAPPED_RECIPE', 'OPEN', v_oi.menu_item_id,
          'Unmapped Recipe: ' || v_oi.item_name_snapshot,
          format('Dish "%s" does not have an active recipe. No automatic stock deduction was performed.', v_oi.item_name_snapshot),
          'UNMAPPED_RECIPE:' || v_oi.menu_item_id::text
        )
        ON CONFLICT (restaurant_id, dedup_key) WHERE status IN ('OPEN', 'ACKNOWLEDGED') DO NOTHING;
      END IF;
      CONTINUE;
    END IF;

    SELECT COALESCE(array_agg(addon_id), ARRAY[]::uuid[]) INTO v_addon_ids
    FROM public.order_item_addons
    WHERE restaurant_id = p_restaurant_id AND order_item_id = v_oi.id AND addon_id IS NOT NULL;

    SELECT COALESCE(array_agg(replaces_inventory_item_id), ARRAY[]::uuid[]) INTO v_replaced_item_ids
    FROM public.recipe_ingredients
    WHERE restaurant_id = p_restaurant_id
      AND recipe_id = v_recipe.id
      AND scope_type = 'VARIANT'
      AND variant_id = v_oi.variant_id
      AND override_mode = 'REPLACE_BASE_INGREDIENT'
      AND replaces_inventory_item_id IS NOT NULL;

    FOR v_req IN
      SELECT
        ri.inventory_item_id,
        round((SUM(
          ((ri.quantity * ri.conversion_factor_to_base * (1.0 + (ri.wastage_factor_pct / 100.0))) / GREATEST(v_recipe.yield_quantity, 1))
          * v_oi.quantity
        ))::numeric, 4) AS required_base_qty
      FROM public.recipe_ingredients ri
      WHERE ri.restaurant_id = p_restaurant_id
        AND ri.recipe_id = v_recipe.id
        AND (
          (ri.scope_type = 'BASE' AND NOT (ri.inventory_item_id = ANY(v_replaced_item_ids)))
          OR (ri.scope_type = 'VARIANT' AND v_oi.variant_id IS NOT NULL AND ri.variant_id = v_oi.variant_id)
          OR (ri.scope_type = 'ADDON' AND ri.addon_id = ANY(v_addon_ids))
        )
      GROUP BY ri.inventory_item_id
    LOOP
      IF v_req.required_base_qty <= 0 THEN
        CONTINUE;
      END IF;

      SELECT * INTO v_item FROM public.inventory_items WHERE id = v_req.inventory_item_id AND restaurant_id = p_restaurant_id FOR UPDATE;
      v_unit_cost := COALESCE(NULLIF(v_item.average_cost_paise, 0), v_item.current_unit_cost_paise, 0);

      IF p_action = 'ON_ACCEPT' THEN
        IF COALESCE(v_cfg.reserve_stock_on_order_accept, false) THEN
          v_idem := 'RESERVE:' || v_oi.id::text || ':' || v_item.id::text;
          IF NOT EXISTS (SELECT 1 FROM public.inventory_consumptions WHERE restaurant_id = p_restaurant_id AND idempotency_key = v_idem) THEN
            UPDATE public.inventory_items
            SET reserved_quantity = reserved_quantity + v_req.required_base_qty
            WHERE id = v_item.id AND restaurant_id = p_restaurant_id;

            IF COALESCE(v_item.default_location_id, v_cfg.default_location_id) IS NOT NULL THEN
              INSERT INTO public.inventory_stock_balances (
                restaurant_id, inventory_item_id, location_id, on_hand_quantity, reserved_quantity
              )
              VALUES (
                p_restaurant_id, v_item.id, COALESCE(v_item.default_location_id, v_cfg.default_location_id), 0, v_req.required_base_qty
              )
              ON CONFLICT (restaurant_id, inventory_item_id, location_id) DO UPDATE
                SET reserved_quantity = public.inventory_stock_balances.reserved_quantity + EXCLUDED.reserved_quantity;
            END IF;

            INSERT INTO public.inventory_consumptions (
              restaurant_id, order_id, order_item_id, menu_item_id, recipe_id, recipe_version,
              inventory_item_id, location_id, event_stage, idempotency_key,
              required_base_quantity, consumed_base_quantity, shortage_quantity,
              unit_cost_paise_snapshot, total_cost_paise_snapshot, notes
            )
            VALUES (
              p_restaurant_id, p_order_id, v_oi.id, v_oi.menu_item_id, v_recipe.id, v_recipe.version_number,
              v_item.id, COALESCE(v_item.default_location_id, v_cfg.default_location_id), 'RESERVED', v_idem,
              v_req.required_base_qty, 0, 0, v_unit_cost, 0, 'Reserved upon order acceptance'
            )
            ON CONFLICT (restaurant_id, idempotency_key) DO NOTHING;
          END IF;
        END IF;

        IF v_cfg.consumption_trigger <> 'ON_ORDER_ACCEPT' THEN
          CONTINUE;
        END IF;
      END IF;

      -- Idempotent deduction check per (order_item_id, inventory_item_id) even across multiple kitchen stations
      v_idem := 'CONSUME:' || v_oi.id::text || ':' || v_item.id::text;
      IF EXISTS (SELECT 1 FROM public.inventory_consumptions WHERE restaurant_id = p_restaurant_id AND idempotency_key = v_idem AND shortage_quantity = 0) THEN
        CONTINUE;
      END IF;

      IF p_action = 'RETRY_CONSUMPTION' AND EXISTS (
        SELECT 1 FROM public.inventory_consumptions
        WHERE restaurant_id = p_restaurant_id AND idempotency_key = v_idem AND consumed_base_quantity >= v_req.required_base_qty
      ) THEN
        CONTINUE;
      END IF;

      -- Release prior reservation cleanly before posting final consumption
      IF EXISTS (
        SELECT 1 FROM public.inventory_consumptions
        WHERE restaurant_id = p_restaurant_id AND order_item_id = v_oi.id AND inventory_item_id = v_item.id AND event_stage = 'RESERVED'
      ) AND NOT EXISTS (
        SELECT 1 FROM public.inventory_consumptions
        WHERE restaurant_id = p_restaurant_id AND order_item_id = v_oi.id AND inventory_item_id = v_item.id AND event_stage = 'RELEASED'
      ) THEN
        UPDATE public.inventory_items
        SET reserved_quantity = GREATEST(0, reserved_quantity - v_req.required_base_qty)
        WHERE id = v_item.id;
        IF COALESCE(v_item.default_location_id, v_cfg.default_location_id) IS NOT NULL THEN
          UPDATE public.inventory_stock_balances
          SET reserved_quantity = GREATEST(0, reserved_quantity - v_req.required_base_qty)
          WHERE restaurant_id = p_restaurant_id
            AND inventory_item_id = v_item.id
            AND location_id = COALESCE(v_item.default_location_id, v_cfg.default_location_id);
        END IF;
        SELECT * INTO v_item FROM public.inventory_items WHERE id = v_item.id;
      END IF;

      v_available := v_item.current_quantity;

      -- For retry after earlier partial deduction, deduct only remaining unconsumed shortage
      IF p_action = 'RETRY_CONSUMPTION' THEN
        SELECT COALESCE(shortage_quantity, 0) INTO v_shortage
        FROM public.inventory_consumptions
        WHERE restaurant_id = p_restaurant_id AND idempotency_key = v_idem;
        IF v_shortage <= 0 THEN
          CONTINUE;
        END IF;
      ELSE
        v_shortage := v_req.required_base_qty;
      END IF;

      IF v_available < v_shortage THEN
        IF v_cfg.insufficient_stock_policy = 'STRICT_BLOCK' THEN
          RAISE EXCEPTION 'Insufficient stock for % (%): required %, available %',
            v_item.name, v_item.sku, v_shortage, v_available USING ERRCODE = '22023';
        ELSE
          v_deduct := LEAST(GREATEST(v_available, 0), v_shortage);
          v_shortage := v_shortage - v_deduct;
        END IF;
      ELSE
        v_deduct := v_shortage;
        v_shortage := 0;
      END IF;

      IF v_deduct > 0 THEN
        v_mov := public.day13_apply_stock_movement_internal(
          p_restaurant_id, v_item.id, COALESCE(v_item.default_location_id, v_cfg.default_location_id),
          'RECIPE_CONSUMPTION', -v_deduct, v_unit_cost, v_item.unit, v_deduct, NULL,
          'ORDER_ITEM', v_oi.id, NULL, v_idem || ':' || p_action || ':' || v_deduct::text,
          'Automatic recipe consumption for ' || v_oi.item_name_snapshot,
          format('Recipe v%s (%s)', v_recipe.version_number, p_action), auth.uid()
        );
      END IF;

      INSERT INTO public.inventory_consumptions (
        restaurant_id, order_id, order_item_id, kitchen_ticket_item_id, menu_item_id, recipe_id, recipe_version,
        inventory_item_id, location_id, batch_id, event_stage, idempotency_key,
        required_base_quantity, consumed_base_quantity, shortage_quantity,
        unit_cost_paise_snapshot, total_cost_paise_snapshot, stock_movement_id, notes, created_by
      )
      VALUES (
        p_restaurant_id, p_order_id, v_oi.id, p_kitchen_ticket_item_id, v_oi.menu_item_id, v_recipe.id, v_recipe.version_number,
        v_item.id, COALESCE(v_item.default_location_id, v_cfg.default_location_id), v_mov.batch_id, 'CONSUMED', v_idem,
        v_req.required_base_qty, v_deduct, v_shortage,
        v_unit_cost, round((v_deduct * v_unit_cost)::numeric)::bigint, v_mov.id,
        CASE WHEN v_shortage > 0 THEN format('Shortage recorded (%s %s pending replenishment)', v_shortage, v_item.unit) ELSE 'Auto-consumed' END,
        auth.uid()
      )
      ON CONFLICT (restaurant_id, idempotency_key) DO UPDATE SET
        consumed_base_quantity = public.inventory_consumptions.consumed_base_quantity + EXCLUDED.consumed_base_quantity,
        shortage_quantity = EXCLUDED.shortage_quantity,
        total_cost_paise_snapshot = public.inventory_consumptions.total_cost_paise_snapshot + EXCLUDED.total_cost_paise_snapshot,
        notes = EXCLUDED.notes;
    END LOOP;
  END LOOP;
END;
$$;

-- Trigger wrappers on Day 10 orders and Day 11 kitchen_ticket_items
CREATE OR REPLACE FUNCTION public.day13_on_order_update_inventory()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    IF NEW.status IN ('ACCEPTED', 'CONFIRMED') THEN
      PERFORM public.day13_process_order_inventory_event(NEW.restaurant_id, NEW.id, 'ON_ACCEPT');
    ELSIF NEW.status IN ('CANCELLED', 'REJECTED') THEN
      PERFORM public.day13_process_order_inventory_event(NEW.restaurant_id, NEW.id, 'ON_CANCEL');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_day13_inventory ON public.orders;
CREATE TRIGGER trg_orders_day13_inventory
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.day13_on_order_update_inventory();

-- Deferred insert trigger so auto-accepted POS/QR orders inserted as ACCEPTED see their order_items committed in the same tx
CREATE OR REPLACE FUNCTION public.day13_on_order_insert_inventory()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.status IN ('ACCEPTED', 'CONFIRMED') THEN
    PERFORM public.day13_process_order_inventory_event(NEW.restaurant_id, NEW.id, 'ON_ACCEPT');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_day13_inventory_insert ON public.orders;
CREATE CONSTRAINT TRIGGER trg_orders_day13_inventory_insert
  AFTER INSERT ON public.orders
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.day13_on_order_insert_inventory();

CREATE OR REPLACE FUNCTION public.day13_on_kitchen_item_prep_inventory()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (OLD.status IS DISTINCT FROM NEW.status OR OLD.preparing_quantity IS DISTINCT FROM NEW.preparing_quantity)
     AND NEW.status IN ('PREPARING', 'READY') THEN
    PERFORM public.day13_process_order_inventory_event(
      NEW.restaurant_id, NEW.order_id, 'ON_PREP_START', NEW.order_item_id, NEW.id
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_kitchen_items_day13_inventory ON public.kitchen_ticket_items;
CREATE TRIGGER trg_kitchen_items_day13_inventory
  AFTER UPDATE OF status, preparing_quantity ON public.kitchen_ticket_items
  FOR EACH ROW EXECUTE FUNCTION public.day13_on_kitchen_item_prep_inventory();

-- Authorized consumption recovery reversal & shortage retry RPCs
CREATE OR REPLACE FUNCTION public.reverse_order_consumption(
  p_restaurant_id UUID,
  p_consumption_id UUID,
  p_reason TEXT,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_c public.inventory_consumptions%ROWTYPE;
  v_mov public.stock_movements%ROWTYPE;
  v_idem TEXT;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.adjust') THEN
    RAISE EXCEPTION 'Unauthorized to reverse consumption' USING ERRCODE = '42501';
  END IF;
  IF char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'A reversal reason is required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_c FROM public.inventory_consumptions
  WHERE id = p_consumption_id AND restaurant_id = p_restaurant_id FOR UPDATE;
  IF v_c.id IS NULL OR v_c.event_stage <> 'CONSUMED' OR v_c.consumed_base_quantity <= 0 THEN
    RAISE EXCEPTION 'Consumable deduction record not found' USING ERRCODE = 'P0002';
  END IF;

  v_idem := COALESCE(NULLIF(trim(COALESCE(p_idempotency_key, '')), ''), 'REV_CONS:' || v_c.id::text);
  IF EXISTS (SELECT 1 FROM public.inventory_consumptions WHERE restaurant_id = p_restaurant_id AND idempotency_key = v_idem) THEN
    RETURN to_jsonb(v_c);
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.inventory_wastage
    WHERE restaurant_id = p_restaurant_id AND order_id = v_c.order_id AND inventory_item_id = v_c.inventory_item_id
  ) THEN
    RAISE EXCEPTION 'Cannot reverse consumption already classified as cancelled-food wastage' USING ERRCODE = '22023';
  END IF;

  v_mov := public.day13_apply_stock_movement_internal(
    p_restaurant_id, v_c.inventory_item_id, v_c.location_id,
    'REVERSAL', v_c.consumed_base_quantity, v_c.unit_cost_paise_snapshot, NULL, v_c.consumed_base_quantity,
    v_c.batch_id, 'CONSUMPTION_REVERSAL', v_c.id, NULL, v_idem, p_reason, NULL, auth.uid()
  );

  INSERT INTO public.inventory_consumptions (
    restaurant_id, order_id, order_item_id, menu_item_id, recipe_id, recipe_version,
    inventory_item_id, location_id, batch_id, event_stage, idempotency_key,
    required_base_quantity, consumed_base_quantity, shortage_quantity,
    unit_cost_paise_snapshot, total_cost_paise_snapshot, stock_movement_id, notes, created_by
  )
  VALUES (
    p_restaurant_id, v_c.order_id, v_c.order_item_id, v_c.menu_item_id, v_c.recipe_id, v_c.recipe_version,
    v_c.inventory_item_id, v_c.location_id, v_c.batch_id, 'REVERSED', v_idem,
    0, v_c.consumed_base_quantity, 0,
    v_c.unit_cost_paise_snapshot, v_c.total_cost_paise_snapshot, v_mov.id, p_reason, auth.uid()
  );

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'INVENTORY_CONSUMPTION_REVERSED', 'inventory_consumptions', v_c.id, v_idem,
    jsonb_build_object('reason', p_reason, 'restoredQty', v_c.consumed_base_quantity)
  );

  RETURN to_jsonb(v_mov);
END;
$$;

REVOKE ALL ON FUNCTION public.reverse_order_consumption(UUID, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reverse_order_consumption(UUID, UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.retry_pending_order_consumption(
  p_restaurant_id UUID,
  p_order_id UUID,
  p_order_item_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.adjust') THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;
  PERFORM public.day13_process_order_inventory_event(p_restaurant_id, p_order_id, 'RETRY_CONSUMPTION', p_order_item_id, NULL);
  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.retry_pending_order_consumption(UUID, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.retry_pending_order_consumption(UUID, UUID, UUID) TO authenticated;

-- 16. Wastage, Physical Stock Audits, Alerts & Inventory Settings RPCs
CREATE OR REPLACE FUNCTION public.record_inventory_wastage(
  p_restaurant_id UUID,
  p_inventory_item_id UUID,
  p_quantity NUMERIC,
  p_reason public.inventory_wastage_reason,
  p_unit_id UUID DEFAULT NULL,
  p_location_id UUID DEFAULT NULL,
  p_batch_id UUID DEFAULT NULL,
  p_order_id UUID DEFAULT NULL,
  p_already_consumed_in_prep BOOLEAN DEFAULT false,
  p_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item public.inventory_items%ROWTYPE;
  v_factor NUMERIC(18, 6) := 1;
  v_unit_code TEXT;
  v_base_qty NUMERIC(14, 4);
  v_unit_cost BIGINT;
  v_est_cost BIGINT;
  v_mov public.stock_movements%ROWTYPE;
  v_waste public.inventory_wastage%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.wastage.manage') THEN
    RAISE EXCEPTION 'Unauthorized to record wastage' USING ERRCODE = '42501';
  END IF;
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Wastage quantity must be positive' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_item FROM public.inventory_items WHERE id = p_inventory_item_id AND restaurant_id = p_restaurant_id;
  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Ingredient not found' USING ERRCODE = 'P0002';
  END IF;

  v_unit_code := v_item.unit;
  IF p_unit_id IS NOT NULL AND v_item.base_unit_id IS NOT NULL THEN
    v_factor := public.day13_resolve_unit_conversion(p_restaurant_id, v_item.id, p_unit_id, v_item.base_unit_id);
    SELECT code INTO v_unit_code FROM public.inventory_units WHERE id = p_unit_id AND restaurant_id = p_restaurant_id;
  END IF;

  v_base_qty := round((p_quantity * v_factor)::numeric, 4);
  v_unit_cost := COALESCE(NULLIF(v_item.average_cost_paise, 0), v_item.current_unit_cost_paise, 0);
  v_est_cost := round((v_base_qty * v_unit_cost)::numeric)::bigint;

  IF NOT COALESCE(p_already_consumed_in_prep, false) THEN
    v_mov := public.day13_apply_stock_movement_internal(
      p_restaurant_id, v_item.id, p_location_id, 'WASTAGE', -v_base_qty,
      v_unit_cost, v_unit_code, p_quantity, p_batch_id,
      'WASTAGE', p_order_id, NULL, p_idempotency_key,
      'Wastage: ' || p_reason::text, p_notes, auth.uid()
    );
  END IF;

  INSERT INTO public.inventory_wastage (
    restaurant_id, inventory_item_id, batch_id, location_id, order_id,
    quantity, unit_code, base_quantity, unit_cost_paise_snapshot, estimated_cost_paise,
    reason, notes, already_consumed_in_prep, stock_movement_id, recorded_by
  )
  VALUES (
    p_restaurant_id, v_item.id, p_batch_id, p_location_id, p_order_id,
    p_quantity, v_unit_code, v_base_qty, v_unit_cost, v_est_cost,
    p_reason, NULLIF(trim(COALESCE(p_notes, '')), ''), COALESCE(p_already_consumed_in_prep, false), v_mov.id, auth.uid()
  )
  RETURNING * INTO v_waste;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'INVENTORY_WASTAGE_RECORDED', 'inventory_wastage', v_waste.id, p_idempotency_key,
    jsonb_build_object('reason', p_reason, 'baseQty', v_base_qty, 'alreadyConsumedInPrep', p_already_consumed_in_prep)
  );

  RETURN to_jsonb(v_waste);
END;
$$;

REVOKE ALL ON FUNCTION public.record_inventory_wastage(UUID, UUID, NUMERIC, public.inventory_wastage_reason, UUID, UUID, UUID, UUID, BOOLEAN, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_inventory_wastage(UUID, UUID, NUMERIC, public.inventory_wastage_reason, UUID, UUID, UUID, UUID, BOOLEAN, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_inventory_stock_count(
  p_restaurant_id UUID,
  p_location_id UUID DEFAULT NULL,
  p_items JSONB DEFAULT '[]'::jsonb, -- [{ inventoryItemId, countedQuantity, adjustmentReason }]
  p_notes TEXT DEFAULT NULL,
  p_submit_for_approval BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_seq BIGINT;
  v_cnt public.inventory_stock_counts%ROWTYPE;
  v_line JSONB;
  v_exp NUMERIC(14, 4);
  v_cost BIGINT;
  v_ver INTEGER;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.audit.manage') THEN
    RAISE EXCEPTION 'Unauthorized to conduct stock audits' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.order_counters (restaurant_id) VALUES (p_restaurant_id) ON CONFLICT (restaurant_id) DO NOTHING;
  UPDATE public.order_counters SET last_count_seq = last_count_seq + 1 WHERE restaurant_id = p_restaurant_id RETURNING last_count_seq INTO v_seq;

  INSERT INTO public.inventory_stock_counts (
    restaurant_id, count_number, location_id, status, notes, started_by, submitted_by, submitted_at
  )
  VALUES (
    p_restaurant_id, 'CNT-' || lpad(v_seq::text, 6, '0'), p_location_id,
    CASE WHEN COALESCE(p_submit_for_approval, false) THEN 'PENDING_APPROVAL'::public.inventory_count_status ELSE 'IN_PROGRESS'::public.inventory_count_status END,
    NULLIF(trim(COALESCE(p_notes, '')), ''), auth.uid(),
    CASE WHEN COALESCE(p_submit_for_approval, false) THEN auth.uid() ELSE NULL END,
    CASE WHEN COALESCE(p_submit_for_approval, false) THEN timezone('utc', now()) ELSE NULL END
  )
  RETURNING * INTO v_cnt;

  FOR v_line IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) LOOP
    v_exp := NULL;
    IF p_location_id IS NOT NULL THEN
      SELECT b.on_hand_quantity INTO v_exp
      FROM public.inventory_stock_balances b
      WHERE b.restaurant_id = p_restaurant_id AND b.inventory_item_id = (v_line->>'inventoryItemId')::uuid AND b.location_id = p_location_id;
    END IF;
    SELECT ii.current_quantity, COALESCE(NULLIF(ii.average_cost_paise, 0), ii.current_unit_cost_paise, 0), ii.version
    INTO v_exp, v_cost, v_ver
    FROM public.inventory_items ii WHERE ii.id = (v_line->>'inventoryItemId')::uuid AND ii.restaurant_id = p_restaurant_id;

    INSERT INTO public.inventory_stock_count_items (
      restaurant_id, stock_count_id, inventory_item_id, expected_quantity, counted_quantity, unit_cost_paise_snapshot, item_version_snapshot, adjustment_reason
    )
    VALUES (
      p_restaurant_id, v_cnt.id, (v_line->>'inventoryItemId')::uuid, COALESCE(v_exp, 0),
      GREATEST(0, (v_line->>'countedQuantity')::numeric), COALESCE(v_cost, 0), COALESCE(v_ver, 1),
      NULLIF(trim(COALESCE(v_line->>'adjustmentReason', '')), '')
    );
  END LOOP;

  RETURN to_jsonb(v_cnt);
END;
$$;

REVOKE ALL ON FUNCTION public.create_inventory_stock_count(UUID, UUID, JSONB, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_inventory_stock_count(UUID, UUID, JSONB, TEXT, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.approve_inventory_stock_count(
  p_restaurant_id UUID,
  p_stock_count_id UUID,
  p_action TEXT DEFAULT 'APPROVE' -- 'APPROVE' | 'CANCEL'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cnt public.inventory_stock_counts%ROWTYPE;
  v_item RECORD;
  v_cur_ver INTEGER;
  v_mov public.stock_movements%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.audit.manage') THEN
    RAISE EXCEPTION 'Unauthorized to approve stock counts' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_cnt FROM public.inventory_stock_counts
  WHERE id = p_stock_count_id AND restaurant_id = p_restaurant_id FOR UPDATE;
  IF v_cnt.id IS NULL THEN
    RAISE EXCEPTION 'Stock count not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_cnt.status IN ('APPROVED', 'CANCELLED') THEN
    RAISE EXCEPTION 'Stock count % is already %', v_cnt.count_number, v_cnt.status USING ERRCODE = '22023';
  END IF;

  IF upper(p_action) = 'CANCEL' THEN
    UPDATE public.inventory_stock_counts SET status = 'CANCELLED' WHERE id = v_cnt.id RETURNING * INTO v_cnt;
    RETURN to_jsonb(v_cnt);
  END IF;

  FOR v_item IN
    SELECT * FROM public.inventory_stock_count_items WHERE stock_count_id = v_cnt.id AND restaurant_id = p_restaurant_id
  LOOP
    SELECT version INTO v_cur_ver FROM public.inventory_items
    WHERE id = v_item.inventory_item_id AND restaurant_id = p_restaurant_id FOR UPDATE;

    IF v_cur_ver IS DISTINCT FROM v_item.item_version_snapshot THEN
      RAISE EXCEPTION 'Stock changed concurrently during count %. Start a fresh count before approving.', v_cnt.count_number USING ERRCODE = '40001';
    END IF;

    IF v_item.variance_quantity <> 0 THEN
      v_mov := public.day13_apply_stock_movement_internal(
        p_restaurant_id, v_item.inventory_item_id, v_cnt.location_id, 'ADJUSTMENT', v_item.variance_quantity,
        v_item.unit_cost_paise_snapshot, NULL, abs(v_item.variance_quantity), NULL,
        'STOCK_COUNT', v_cnt.id, NULL, 'COUNT:' || v_cnt.id::text || ':' || v_item.inventory_item_id::text,
        COALESCE(v_item.adjustment_reason, 'Physical stock audit reconciliation ' || v_cnt.count_number),
        NULL, auth.uid()
      );
      UPDATE public.inventory_stock_count_items SET stock_movement_id = v_mov.id WHERE id = v_item.id;
    END IF;
  END LOOP;

  UPDATE public.inventory_stock_counts
  SET status = 'APPROVED', approved_by = auth.uid(), approved_at = timezone('utc', now())
  WHERE id = v_cnt.id
  RETURNING * INTO v_cnt;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'INVENTORY_COUNT_APPROVED', 'inventory_stock_counts', v_cnt.id, NULL,
    jsonb_build_object('countNumber', v_cnt.count_number)
  );

  RETURN to_jsonb(v_cnt);
END;
$$;

REVOKE ALL ON FUNCTION public.approve_inventory_stock_count(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_inventory_stock_count(UUID, UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_inventory_alert_status(
  p_restaurant_id UUID,
  p_alert_id UUID,
  p_status public.inventory_alert_status
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.inventory_alerts%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.manage') THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  UPDATE public.inventory_alerts
  SET
    status = p_status,
    acknowledged_by = CASE WHEN p_status = 'ACKNOWLEDGED' THEN auth.uid() ELSE acknowledged_by END,
    acknowledged_at = CASE WHEN p_status = 'ACKNOWLEDGED' THEN timezone('utc', now()) ELSE acknowledged_at END,
    resolved_by = CASE WHEN p_status = 'RESOLVED' THEN auth.uid() ELSE resolved_by END,
    resolved_at = CASE WHEN p_status = 'RESOLVED' THEN timezone('utc', now()) ELSE resolved_at END
  WHERE id = p_alert_id AND restaurant_id = p_restaurant_id
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Alert not found' USING ERRCODE = 'P0002';
  END IF;
  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.update_inventory_alert_status(UUID, UUID, public.inventory_alert_status) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_inventory_alert_status(UUID, UUID, public.inventory_alert_status) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_inventory_settings(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.inventory_settings%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'inventory.settings.manage') THEN
    RAISE EXCEPTION 'Unauthorized to update inventory settings' USING ERRCODE = '42501';
  END IF;

  PERFORM public.day13_ensure_restaurant_inventory_defaults(p_restaurant_id);

  UPDATE public.inventory_settings
  SET
    default_location_id = NULLIF(trim(COALESCE(p_payload->>'defaultLocationId', '')), '')::uuid,
    default_valuation_method = COALESCE(NULLIF(p_payload->>'defaultValuationMethod', ''), default_valuation_method::text)::public.inventory_valuation_method,
    low_stock_threshold_multiplier = COALESCE((p_payload->>'lowStockThresholdMultiplier')::numeric, low_stock_threshold_multiplier),
    expiry_warning_days = COALESCE((p_payload->>'expiryWarningDays')::integer, expiry_warning_days),
    auto_consumption_enabled = COALESCE((p_payload->>'autoConsumptionEnabled')::boolean, auto_consumption_enabled),
    consumption_trigger = COALESCE(NULLIF(p_payload->>'consumptionTrigger', ''), consumption_trigger::text)::public.inventory_consumption_trigger,
    reserve_stock_on_order_accept = COALESCE((p_payload->>'reserveStockOnOrderAccept')::boolean, reserve_stock_on_order_accept),
    insufficient_stock_policy = COALESCE(NULLIF(p_payload->>'insufficientStockPolicy', ''), insufficient_stock_policy::text)::public.inventory_shortage_policy,
    batch_tracking_default = COALESCE((p_payload->>'batchTrackingDefault')::boolean, batch_tracking_default),
    purchase_approval_required = COALESCE((p_payload->>'purchaseApprovalRequired')::boolean, purchase_approval_required),
    notify_low_stock_enabled = COALESCE((p_payload->>'notifyLowStockEnabled')::boolean, notify_low_stock_enabled),
    notify_expiry_enabled = COALESCE((p_payload->>'notifyExpiryEnabled')::boolean, notify_expiry_enabled),
    notify_unmapped_recipe_enabled = COALESCE((p_payload->>'notifyUnmappedRecipeEnabled')::boolean, notify_unmapped_recipe_enabled),
    version = version + 1
  WHERE restaurant_id = p_restaurant_id
  RETURNING * INTO v_row;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'INVENTORY_SETTINGS_UPDATED', 'inventory_settings', v_row.id, NULL, p_payload
  );

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.update_inventory_settings(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_inventory_settings(UUID, JSONB) TO authenticated;
