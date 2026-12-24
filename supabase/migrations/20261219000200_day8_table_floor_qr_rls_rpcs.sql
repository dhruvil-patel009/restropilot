-- Migration 0021: Day 8 Table, Floor & QR RLS Policies, Realtime and Transactional RPCs (Part 2)

-- 1. Helper: verify active QR management / layout / operational permissions cleanly
-- NOTE: Direct client INSERT/UPDATE/DELETE remains denied by RLS; mutations go through audited SECURITY DEFINER RPCs.

-- restaurant_floors SELECT policy (active members with table.read)
DROP POLICY IF EXISTS restaurant_floors_select_scoped ON public.restaurant_floors;
CREATE POLICY restaurant_floors_select_scoped
  ON public.restaurant_floors
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'table.read'));

-- restaurant_sections SELECT policy
DROP POLICY IF EXISTS restaurant_sections_select_scoped ON public.restaurant_sections;
CREATE POLICY restaurant_sections_select_scoped
  ON public.restaurant_sections
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'table.read'));

-- table_layouts SELECT policy
DROP POLICY IF EXISTS table_layouts_select_scoped ON public.table_layouts;
CREATE POLICY table_layouts_select_scoped
  ON public.table_layouts
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'table.read'));

-- table_qr_codes SELECT policy: managers/admins see full QR lifecycle; floor staff with table.read see active QRs
DROP POLICY IF EXISTS table_qr_codes_select_scoped ON public.table_qr_codes;
CREATE POLICY table_qr_codes_select_scoped
  ON public.table_qr_codes
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'table.qr.manage')
    OR (
      is_active = true
      AND public.has_permission(restaurant_id, 'table.read')
    )
  );

-- table_status_history SELECT policy
DROP POLICY IF EXISTS table_status_history_select_scoped ON public.table_status_history;
CREATE POLICY table_status_history_select_scoped
  ON public.table_status_history
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'table.read'));

-- qr_resolution_rate_limits has ZERO client policies (service_role & SECURITY DEFINER only)

-- 2. Enable Supabase Realtime synchronization for authorized staff devices
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurant_floors;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurant_sections;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurant_tables;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.table_layouts;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.table_qr_codes;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.table_status_history;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3. Floor Management RPCs
CREATE OR REPLACE FUNCTION public.save_restaurant_floor(
  p_restaurant_id UUID,
  p_floor_id UUID DEFAULT NULL,
  p_name TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_display_order INTEGER DEFAULT 0,
  p_canvas_width INTEGER DEFAULT 1200,
  p_canvas_height INTEGER DEFAULT 800,
  p_grid_size INTEGER DEFAULT 20,
  p_is_active BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean_name TEXT := NULLIF(trim(COALESCE(p_name, '')), '');
  v_floor public.restaurant_floors%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage restaurant floors' USING ERRCODE = '42501';
  END IF;

  IF v_clean_name IS NULL OR char_length(v_clean_name) > 80 THEN
    RAISE EXCEPTION 'Floor name must be between 1 and 80 characters' USING ERRCODE = '22023';
  END IF;

  IF p_floor_id IS NULL THEN
    INSERT INTO public.restaurant_floors (
      restaurant_id,
      name,
      description,
      display_order,
      canvas_width,
      canvas_height,
      grid_size,
      is_active
    )
    VALUES (
      p_restaurant_id,
      v_clean_name,
      NULLIF(trim(COALESCE(p_description, '')), ''),
      GREATEST(0, COALESCE(p_display_order, 0)),
      GREATEST(400, LEAST(4000, COALESCE(p_canvas_width, 1200))),
      GREATEST(300, LEAST(4000, COALESCE(p_canvas_height, 800))),
      GREATEST(5, LEAST(100, COALESCE(p_grid_size, 20))),
      COALESCE(p_is_active, true)
    )
    RETURNING * INTO v_floor;

    PERFORM public.record_audit_log(
      p_restaurant_id,
      auth.uid(),
      'FLOOR_CREATED',
      'restaurant_floor',
      v_floor.id,
      NULL,
      jsonb_build_object('name', v_floor.name, 'displayOrder', v_floor.display_order)
    );
  ELSE
    UPDATE public.restaurant_floors
    SET
      name = v_clean_name,
      description = NULLIF(trim(COALESCE(p_description, '')), ''),
      display_order = GREATEST(0, COALESCE(p_display_order, display_order)),
      canvas_width = GREATEST(400, LEAST(4000, COALESCE(p_canvas_width, canvas_width))),
      canvas_height = GREATEST(300, LEAST(4000, COALESCE(p_canvas_height, canvas_height))),
      grid_size = GREATEST(5, LEAST(100, COALESCE(p_grid_size, grid_size))),
      is_active = COALESCE(p_is_active, is_active),
      version = version + 1
    WHERE id = p_floor_id
      AND restaurant_id = p_restaurant_id
      AND deleted_at IS NULL
    RETURNING * INTO v_floor;

    IF v_floor.id IS NULL THEN
      RAISE EXCEPTION 'Floor not found or already archived' USING ERRCODE = 'P0002';
    END IF;

    -- Keep legacy restaurant_tables.floor_name synchronized
    UPDATE public.restaurant_tables
    SET floor_name = v_floor.name
    WHERE restaurant_id = p_restaurant_id
      AND floor_id = v_floor.id
      AND floor_name IS DISTINCT FROM v_floor.name;

    PERFORM public.record_audit_log(
      p_restaurant_id,
      auth.uid(),
      'FLOOR_UPDATED',
      'restaurant_floor',
      v_floor.id,
      NULL,
      jsonb_build_object('name', v_floor.name, 'version', v_floor.version)
    );
  END IF;

  RETURN to_jsonb(v_floor);
END;
$$;

REVOKE ALL ON FUNCTION public.save_restaurant_floor(UUID, UUID, TEXT, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_restaurant_floor(UUID, UUID, TEXT, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.reorder_restaurant_floors(
  p_restaurant_id UUID,
  p_floor_ids UUID[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_idx INTEGER := 0;
  v_fid UUID;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to reorder floors' USING ERRCODE = '42501';
  END IF;

  IF p_floor_ids IS NULL OR array_length(p_floor_ids, 1) IS NULL THEN
    RETURN jsonb_build_object('updated', 0);
  END IF;

  FOREACH v_fid IN ARRAY p_floor_ids
  LOOP
    UPDATE public.restaurant_floors
    SET display_order = v_idx
    WHERE id = v_fid
      AND restaurant_id = p_restaurant_id
      AND deleted_at IS NULL;
    v_idx := v_idx + 1;
  END LOOP;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'FLOORS_REORDERED',
    'restaurant_floor',
    NULL,
    NULL,
    jsonb_build_object('count', v_idx)
  );

  RETURN jsonb_build_object('updated', v_idx);
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_restaurant_floors(UUID, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reorder_restaurant_floors(UUID, UUID[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_restaurant_floor(
  p_restaurant_id UUID,
  p_floor_id UUID,
  p_reassign_floor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_active_table_count INTEGER;
  v_target_floor public.restaurant_floors%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to archive floors' USING ERRCODE = '42501';
  END IF;

  SELECT COUNT(*) INTO v_active_table_count
  FROM public.restaurant_tables t
  WHERE t.restaurant_id = p_restaurant_id
    AND t.floor_id = p_floor_id
    AND t.deleted_at IS NULL;

  IF v_active_table_count > 0 THEN
    IF p_reassign_floor_id IS NULL OR p_reassign_floor_id = p_floor_id THEN
      RAISE EXCEPTION 'Cannot archive a floor with % active table(s). Reassign active tables to another floor first.', v_active_table_count
        USING ERRCODE = '23503';
    END IF;

    SELECT * INTO v_target_floor
    FROM public.restaurant_floors f
    WHERE f.id = p_reassign_floor_id
      AND f.restaurant_id = p_restaurant_id
      AND f.deleted_at IS NULL;

    IF v_target_floor.id IS NULL THEN
      RAISE EXCEPTION 'Target reassignment floor not found or archived' USING ERRCODE = 'P0002';
    END IF;

    -- Reassign sections & tables atomically before archiving source floor
    UPDATE public.restaurant_sections
    SET floor_id = v_target_floor.id
    WHERE restaurant_id = p_restaurant_id
      AND floor_id = p_floor_id;

    UPDATE public.restaurant_tables
    SET
      floor_id = v_target_floor.id,
      floor_name = v_target_floor.name
    WHERE restaurant_id = p_restaurant_id
      AND floor_id = p_floor_id;
  END IF;

  UPDATE public.restaurant_floors
  SET
    is_active = false,
    deleted_at = timezone('utc', now()),
    version = version + 1
  WHERE id = p_floor_id
    AND restaurant_id = p_restaurant_id
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Floor not found or already archived' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'FLOOR_ARCHIVED',
    'restaurant_floor',
    p_floor_id,
    NULL,
    jsonb_build_object('reassignedTables', v_active_table_count, 'reassignFloorId', p_reassign_floor_id)
  );

  RETURN jsonb_build_object('archivedFloorId', p_floor_id, 'reassignedTables', v_active_table_count);
END;
$$;

REVOKE ALL ON FUNCTION public.archive_restaurant_floor(UUID, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archive_restaurant_floor(UUID, UUID, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_restaurant_floor(
  p_restaurant_id UUID,
  p_floor_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_floor public.restaurant_floors%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to restore floors' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurant_floors
  SET
    is_active = true,
    deleted_at = NULL,
    version = version + 1
  WHERE id = p_floor_id
    AND restaurant_id = p_restaurant_id
    AND deleted_at IS NOT NULL
  RETURNING * INTO v_floor;

  IF v_floor.id IS NULL THEN
    RAISE EXCEPTION 'Archived floor not found' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'FLOOR_RESTORED',
    'restaurant_floor',
    v_floor.id,
    NULL,
    jsonb_build_object('name', v_floor.name)
  );

  RETURN to_jsonb(v_floor);
END;
$$;

REVOKE ALL ON FUNCTION public.restore_restaurant_floor(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.restore_restaurant_floor(UUID, UUID) TO authenticated;

-- 4. Section Management RPCs
CREATE OR REPLACE FUNCTION public.save_restaurant_section(
  p_restaurant_id UUID,
  p_section_id UUID DEFAULT NULL,
  p_floor_id UUID DEFAULT NULL,
  p_name TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_color_hex TEXT DEFAULT '#10B981',
  p_display_order INTEGER DEFAULT 0,
  p_is_active BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean_name TEXT := NULLIF(trim(COALESCE(p_name, '')), '');
  v_color TEXT := COALESCE(NULLIF(trim(COALESCE(p_color_hex, '')), ''), '#10B981');
  v_section public.restaurant_sections%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage restaurant sections' USING ERRCODE = '42501';
  END IF;

  IF v_clean_name IS NULL OR char_length(v_clean_name) > 80 THEN
    RAISE EXCEPTION 'Section name must be between 1 and 80 characters' USING ERRCODE = '22023';
  END IF;

  IF v_color !~ '^#[0-9A-Fa-f]{6}$' THEN
    RAISE EXCEPTION 'Invalid section color hex format' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.restaurant_floors f
    WHERE f.id = p_floor_id
      AND f.restaurant_id = p_restaurant_id
      AND f.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Active floor belonging to this restaurant is required' USING ERRCODE = '23503';
  END IF;

  IF p_section_id IS NULL THEN
    INSERT INTO public.restaurant_sections (
      restaurant_id,
      floor_id,
      name,
      description,
      color_hex,
      display_order,
      is_active
    )
    VALUES (
      p_restaurant_id,
      p_floor_id,
      v_clean_name,
      NULLIF(trim(COALESCE(p_description, '')), ''),
      upper(v_color),
      GREATEST(0, COALESCE(p_display_order, 0)),
      COALESCE(p_is_active, true)
    )
    RETURNING * INTO v_section;

    PERFORM public.record_audit_log(
      p_restaurant_id,
      auth.uid(),
      'SECTION_CREATED',
      'restaurant_section',
      v_section.id,
      NULL,
      jsonb_build_object('name', v_section.name, 'floorId', v_section.floor_id)
    );
  ELSE
    -- If moving section to a different floor, keep tables synchronized cleanly
    UPDATE public.restaurant_tables
    SET floor_id = p_floor_id
    WHERE restaurant_id = p_restaurant_id
      AND section_id = p_section_id
      AND floor_id IS DISTINCT FROM p_floor_id;

    UPDATE public.restaurant_sections
    SET
      floor_id = p_floor_id,
      name = v_clean_name,
      description = NULLIF(trim(COALESCE(p_description, '')), ''),
      color_hex = upper(v_color),
      display_order = GREATEST(0, COALESCE(p_display_order, display_order)),
      is_active = COALESCE(p_is_active, is_active)
    WHERE id = p_section_id
      AND restaurant_id = p_restaurant_id
      AND deleted_at IS NULL
    RETURNING * INTO v_section;

    IF v_section.id IS NULL THEN
      RAISE EXCEPTION 'Section not found or already archived' USING ERRCODE = 'P0002';
    END IF;

    PERFORM public.record_audit_log(
      p_restaurant_id,
      auth.uid(),
      'SECTION_UPDATED',
      'restaurant_section',
      v_section.id,
      NULL,
      jsonb_build_object('name', v_section.name, 'floorId', v_section.floor_id)
    );
  END IF;

  RETURN to_jsonb(v_section);
END;
$$;

REVOKE ALL ON FUNCTION public.save_restaurant_section(UUID, UUID, UUID, TEXT, TEXT, TEXT, INTEGER, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_restaurant_section(UUID, UUID, UUID, TEXT, TEXT, TEXT, INTEGER, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_restaurant_section(
  p_restaurant_id UUID,
  p_section_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cleared_tables INTEGER := 0;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to archive sections' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurant_tables
  SET section_id = NULL
  WHERE restaurant_id = p_restaurant_id
    AND section_id = p_section_id
    AND deleted_at IS NULL;
  GET DIAGNOSTICS v_cleared_tables = ROW_COUNT;

  UPDATE public.restaurant_sections
  SET
    is_active = false,
    deleted_at = timezone('utc', now())
  WHERE id = p_section_id
    AND restaurant_id = p_restaurant_id
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Section not found or already archived' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'SECTION_ARCHIVED',
    'restaurant_section',
    p_section_id,
    NULL,
    jsonb_build_object('detachedTables', v_cleared_tables)
  );

  RETURN jsonb_build_object('archivedSectionId', p_section_id, 'detachedTables', v_cleared_tables);
END;
$$;

REVOKE ALL ON FUNCTION public.archive_restaurant_section(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archive_restaurant_section(UUID, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_restaurant_section(
  p_restaurant_id UUID,
  p_section_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_section public.restaurant_sections%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to restore sections' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_section
  FROM public.restaurant_sections s
  WHERE s.id = p_section_id
    AND s.restaurant_id = p_restaurant_id
    AND s.deleted_at IS NOT NULL;

  IF v_section.id IS NULL THEN
    RAISE EXCEPTION 'Archived section not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.restaurant_floors f
    WHERE f.id = v_section.floor_id AND f.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Restore the parent floor before restoring this section' USING ERRCODE = '23503';
  END IF;

  UPDATE public.restaurant_sections
  SET
    is_active = true,
    deleted_at = NULL
  WHERE id = p_section_id
  RETURNING * INTO v_section;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'SECTION_RESTORED',
    'restaurant_section',
    v_section.id,
    NULL,
    jsonb_build_object('name', v_section.name)
  );

  RETURN to_jsonb(v_section);
END;
$$;

REVOKE ALL ON FUNCTION public.restore_restaurant_section(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.restore_restaurant_section(UUID, UUID) TO authenticated;

-- 5. Table CRUD, Bulk Create, Duplicate, Archive & Restore
CREATE OR REPLACE FUNCTION public.save_restaurant_table(
  p_restaurant_id UUID,
  p_table_id UUID DEFAULT NULL,
  p_floor_id UUID DEFAULT NULL,
  p_section_id UUID DEFAULT NULL,
  p_table_code TEXT DEFAULT NULL,
  p_display_name TEXT DEFAULT NULL,
  p_capacity INTEGER DEFAULT 4,
  p_shape public.table_shape DEFAULT 'SQUARE',
  p_position_x NUMERIC DEFAULT 80,
  p_position_y NUMERIC DEFAULT 80,
  p_width NUMERIC DEFAULT 96,
  p_height NUMERIC DEFAULT 96,
  p_rotation_deg INTEGER DEFAULT 0,
  p_display_order INTEGER DEFAULT 0,
  p_notes TEXT DEFAULT NULL,
  p_status public.table_status DEFAULT 'AVAILABLE',
  p_is_active BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_code TEXT := upper(NULLIF(trim(COALESCE(p_table_code, '')), ''));
  v_name TEXT := NULLIF(trim(COALESCE(p_display_name, '')), '');
  v_floor_name TEXT;
  v_token TEXT;
  v_existing public.restaurant_tables%ROWTYPE;
  v_table public.restaurant_tables%ROWTYPE;
  v_qr public.table_qr_codes%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to create or edit tables' USING ERRCODE = '42501';
  END IF;

  IF v_code IS NULL OR char_length(v_code) > 24 THEN
    RAISE EXCEPTION 'Table code is required and must be at most 24 characters' USING ERRCODE = '22023';
  END IF;

  IF v_name IS NULL THEN
    v_name := v_code;
  END IF;

  IF p_capacity IS NULL OR p_capacity < 1 OR p_capacity > 40 THEN
    RAISE EXCEPTION 'Seating capacity must be between 1 and 40' USING ERRCODE = '22023';
  END IF;

  SELECT f.name INTO v_floor_name
  FROM public.restaurant_floors f
  WHERE f.id = p_floor_id
    AND f.restaurant_id = p_restaurant_id
    AND f.deleted_at IS NULL;

  IF v_floor_name IS NULL THEN
    RAISE EXCEPTION 'Active floor belonging to this restaurant is required' USING ERRCODE = '23503';
  END IF;

  IF p_table_id IS NULL THEN
    v_token := public.generate_opaque_qr_token();

    INSERT INTO public.restaurant_tables (
      restaurant_id,
      floor_id,
      section_id,
      table_code,
      display_name,
      capacity,
      floor_name,
      shape,
      position_x,
      position_y,
      width,
      height,
      rotation_deg,
      display_order,
      notes,
      status,
      qr_token,
      is_active
    )
    VALUES (
      p_restaurant_id,
      p_floor_id,
      p_section_id,
      v_code,
      v_name,
      p_capacity,
      v_floor_name,
      COALESCE(p_shape, 'SQUARE'),
      GREATEST(0, LEAST(4000, COALESCE(p_position_x, 80))),
      GREATEST(0, LEAST(4000, COALESCE(p_position_y, 80))),
      GREATEST(32, LEAST(600, COALESCE(p_width, 96))),
      GREATEST(32, LEAST(600, COALESCE(p_height, 96))),
      GREATEST(-360, LEAST(360, COALESCE(p_rotation_deg, 0))),
      GREATEST(0, COALESCE(p_display_order, 0)),
      NULLIF(trim(COALESCE(p_notes, '')), ''),
      COALESCE(p_status, 'AVAILABLE'),
      v_token,
      COALESCE(p_is_active, true)
    )
    RETURNING * INTO v_table;

    INSERT INTO public.table_qr_codes (
      restaurant_id,
      table_id,
      token,
      token_version,
      is_active,
      generated_by
    )
    VALUES (
      p_restaurant_id,
      v_table.id,
      v_token,
      1,
      COALESCE(p_is_active, true),
      auth.uid()
    )
    RETURNING * INTO v_qr;

    PERFORM public.record_audit_log(
      p_restaurant_id,
      auth.uid(),
      'TABLE_CREATED',
      'restaurant_table',
      v_table.id,
      NULL,
      jsonb_build_object('tableCode', v_table.table_code, 'floorId', v_table.floor_id, 'capacity', v_table.capacity)
    );
  ELSE
    SELECT * INTO v_existing
    FROM public.restaurant_tables t
    WHERE t.id = p_table_id
      AND t.restaurant_id = p_restaurant_id
      AND t.deleted_at IS NULL
    FOR UPDATE;

    IF v_existing.id IS NULL THEN
      RAISE EXCEPTION 'Table not found or already archived' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.restaurant_tables
    SET
      floor_id = p_floor_id,
      section_id = p_section_id,
      table_code = v_code,
      display_name = v_name,
      capacity = p_capacity,
      floor_name = v_floor_name,
      shape = COALESCE(p_shape, shape),
      position_x = GREATEST(0, LEAST(4000, COALESCE(p_position_x, position_x))),
      position_y = GREATEST(0, LEAST(4000, COALESCE(p_position_y, position_y))),
      width = GREATEST(32, LEAST(600, COALESCE(p_width, width))),
      height = GREATEST(32, LEAST(600, COALESCE(p_height, height))),
      rotation_deg = GREATEST(-360, LEAST(360, COALESCE(p_rotation_deg, rotation_deg))),
      display_order = GREATEST(0, COALESCE(p_display_order, display_order)),
      notes = NULLIF(trim(COALESCE(p_notes, '')), ''),
      status = COALESCE(p_status, status),
      is_active = COALESCE(p_is_active, is_active)
    WHERE id = p_table_id
    RETURNING * INTO v_table;

    IF v_existing.status IS DISTINCT FROM v_table.status THEN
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
        v_table.id,
        v_existing.status,
        v_table.status,
        auth.uid(),
        'Updated from table editor'
      );
    END IF;

    SELECT * INTO v_qr
    FROM public.table_qr_codes q
    WHERE q.table_id = v_table.id
      AND q.is_active = true
    LIMIT 1;

    PERFORM public.record_audit_log(
      p_restaurant_id,
      auth.uid(),
      'TABLE_UPDATED',
      'restaurant_table',
      v_table.id,
      NULL,
      jsonb_build_object('tableCode', v_table.table_code, 'floorId', v_table.floor_id)
    );
  END IF;

  RETURN jsonb_build_object(
    'table', to_jsonb(v_table),
    'qrCode', CASE WHEN v_qr.id IS NOT NULL THEN to_jsonb(v_qr) ELSE NULL END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_restaurant_table(UUID, UUID, UUID, UUID, TEXT, TEXT, INTEGER, public.table_shape, NUMERIC, NUMERIC, NUMERIC, NUMERIC, INTEGER, INTEGER, TEXT, public.table_status, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_restaurant_table(UUID, UUID, UUID, UUID, TEXT, TEXT, INTEGER, public.table_shape, NUMERIC, NUMERIC, NUMERIC, NUMERIC, INTEGER, INTEGER, TEXT, public.table_status, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.bulk_create_restaurant_tables(
  p_restaurant_id UUID,
  p_floor_id UUID,
  p_section_id UUID DEFAULT NULL,
  p_prefix TEXT DEFAULT 'T',
  p_start_number INTEGER DEFAULT 1,
  p_end_number INTEGER DEFAULT 10,
  p_pad_width INTEGER DEFAULT 2,
  p_capacity INTEGER DEFAULT 4,
  p_shape public.table_shape DEFAULT 'SQUARE'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_clean_prefix TEXT := upper(NULLIF(trim(COALESCE(p_prefix, '')), ''));
  v_floor_name TEXT;
  v_i INTEGER;
  v_offset INTEGER := 0;
  v_code TEXT;
  v_token TEXT;
  v_created_count INTEGER := 0;
  v_tbl_id UUID;
  v_created_ids UUID[] := ARRAY[]::UUID[];
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to bulk-create tables' USING ERRCODE = '42501';
  END IF;

  IF v_clean_prefix IS NULL OR v_clean_prefix !~ '^[A-Z0-9_-]{1,8}$' THEN
    RAISE EXCEPTION 'Prefix must be 1-8 alphanumeric characters' USING ERRCODE = '22023';
  END IF;

  IF p_start_number < 1 OR p_end_number < p_start_number OR (p_end_number - p_start_number + 1) > 50 THEN
    RAISE EXCEPTION 'Bulk creation range must be between 1 and 50 tables' USING ERRCODE = '22023';
  END IF;

  IF p_capacity < 1 OR p_capacity > 40 THEN
    RAISE EXCEPTION 'Seating capacity must be between 1 and 40' USING ERRCODE = '22023';
  END IF;

  SELECT f.name INTO v_floor_name
  FROM public.restaurant_floors f
  WHERE f.id = p_floor_id
    AND f.restaurant_id = p_restaurant_id
    AND f.deleted_at IS NULL;

  IF v_floor_name IS NULL THEN
    RAISE EXCEPTION 'Active floor required for bulk table creation' USING ERRCODE = '23503';
  END IF;

  FOR v_i IN p_start_number..p_end_number
  LOOP
    v_code := v_clean_prefix || lpad(v_i::text, GREATEST(1, LEAST(4, COALESCE(p_pad_width, 2))), '0');

    IF EXISTS (
      SELECT 1 FROM public.restaurant_tables t
      WHERE t.restaurant_id = p_restaurant_id
        AND upper(trim(t.table_code)) = v_code
        AND t.deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION 'Duplicate table identifier already exists: %', v_code USING ERRCODE = '23505';
    END IF;

    v_token := public.generate_opaque_qr_token();

    INSERT INTO public.restaurant_tables (
      restaurant_id,
      floor_id,
      section_id,
      table_code,
      display_name,
      capacity,
      floor_name,
      shape,
      position_x,
      position_y,
      width,
      height,
      display_order,
      status,
      qr_token,
      is_active
    )
    VALUES (
      p_restaurant_id,
      p_floor_id,
      p_section_id,
      v_code,
      'Table ' || v_code,
      p_capacity,
      v_floor_name,
      COALESCE(p_shape, 'SQUARE'),
      60 + ((v_offset % 6) * 140),
      60 + ((v_offset / 6) * 140),
      CASE WHEN p_shape = 'RECTANGLE' OR p_shape = 'BOOTH' THEN 128 WHEN p_shape = 'COUNTER' THEN 140 ELSE 96 END,
      CASE WHEN p_shape = 'COUNTER' THEN 56 ELSE 96 END,
      v_i,
      'AVAILABLE',
      v_token,
      true
    )
    RETURNING id INTO v_tbl_id;

    INSERT INTO public.table_qr_codes (
      restaurant_id,
      table_id,
      token,
      token_version,
      is_active,
      generated_by
    )
    VALUES (
      p_restaurant_id,
      v_tbl_id,
      v_token,
      1,
      true,
      auth.uid()
    );

    v_created_ids := array_append(v_created_ids, v_tbl_id);
    v_created_count := v_created_count + 1;
    v_offset := v_offset + 1;
  END LOOP;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'TABLES_BULK_CREATED',
    'restaurant_table',
    NULL,
    NULL,
    jsonb_build_object('count', v_created_count, 'prefix', v_clean_prefix, 'floorId', p_floor_id)
  );

  RETURN jsonb_build_object('createdCount', v_created_count, 'tableIds', to_jsonb(v_created_ids));
END;
$$;

REVOKE ALL ON FUNCTION public.bulk_create_restaurant_tables(UUID, UUID, UUID, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, public.table_shape) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bulk_create_restaurant_tables(UUID, UUID, UUID, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, public.table_shape) TO authenticated;

CREATE OR REPLACE FUNCTION public.duplicate_restaurant_table(
  p_restaurant_id UUID,
  p_source_table_id UUID,
  p_new_table_code TEXT,
  p_new_display_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_src public.restaurant_tables%ROWTYPE;
  v_code TEXT := upper(NULLIF(trim(COALESCE(p_new_table_code, '')), ''));
  v_name TEXT;
  v_token TEXT;
  v_copy public.restaurant_tables%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to duplicate tables' USING ERRCODE = '42501';
  END IF;

  IF v_code IS NULL THEN
    RAISE EXCEPTION 'New table identifier is required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_src
  FROM public.restaurant_tables t
  WHERE t.id = p_source_table_id
    AND t.restaurant_id = p_restaurant_id
    AND t.deleted_at IS NULL;

  IF v_src.id IS NULL THEN
    RAISE EXCEPTION 'Source table not found' USING ERRCODE = 'P0002';
  END IF;

  v_name := COALESCE(NULLIF(trim(COALESCE(p_new_display_name, '')), ''), v_src.display_name || ' (' || v_code || ')');
  v_token := public.generate_opaque_qr_token();

  INSERT INTO public.restaurant_tables (
    restaurant_id,
    floor_id,
    section_id,
    table_code,
    display_name,
    capacity,
    floor_name,
    shape,
    position_x,
    position_y,
    width,
    height,
    rotation_deg,
    display_order,
    notes,
    status,
    qr_token,
    is_active
  )
  VALUES (
    v_src.restaurant_id,
    v_src.floor_id,
    v_src.section_id,
    v_code,
    v_name,
    v_src.capacity,
    v_src.floor_name,
    v_src.shape,
    LEAST(3800, v_src.position_x + 32),
    LEAST(3800, v_src.position_y + 32),
    v_src.width,
    v_src.height,
    v_src.rotation_deg,
    v_src.display_order + 1,
    v_src.notes,
    'AVAILABLE',
    v_token,
    true
  )
  RETURNING * INTO v_copy;

  INSERT INTO public.table_qr_codes (
    restaurant_id,
    table_id,
    token,
    token_version,
    is_active,
    generated_by
  )
  VALUES (
    v_copy.restaurant_id,
    v_copy.id,
    v_token,
    1,
    true,
    auth.uid()
  );

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'TABLE_DUPLICATED',
    'restaurant_table',
    v_copy.id,
    NULL,
    jsonb_build_object('sourceTableId', v_src.id, 'newTableCode', v_copy.table_code)
  );

  RETURN to_jsonb(v_copy);
END;
$$;

REVOKE ALL ON FUNCTION public.duplicate_restaurant_table(UUID, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.duplicate_restaurant_table(UUID, UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_restaurant_table(
  p_restaurant_id UUID,
  p_table_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to archive tables' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.table_sessions s
    WHERE s.restaurant_id = p_restaurant_id
      AND s.table_id = p_table_id
      AND s.status <> 'CLOSED'
  ) THEN
    RAISE EXCEPTION 'Cannot archive a table with an active dining session' USING ERRCODE = '23503';
  END IF;

  UPDATE public.restaurant_tables
  SET
    is_active = false,
    deleted_at = timezone('utc', now())
  WHERE id = p_table_id
    AND restaurant_id = p_restaurant_id
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Table not found or already archived' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.table_qr_codes
  SET
    is_active = false,
    deactivated_by = auth.uid(),
    deactivated_at = timezone('utc', now()),
    deactivation_reason = 'TABLE_ARCHIVED'
  WHERE restaurant_id = p_restaurant_id
    AND table_id = p_table_id
    AND is_active = true;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'TABLE_ARCHIVED',
    'restaurant_table',
    p_table_id,
    NULL,
    '{}'::jsonb
  );

  RETURN jsonb_build_object('archivedTableId', p_table_id);
END;
$$;

REVOKE ALL ON FUNCTION public.archive_restaurant_table(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archive_restaurant_table(UUID, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_restaurant_table(
  p_restaurant_id UUID,
  p_table_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_tbl public.restaurant_tables%ROWTYPE;
  v_latest_qr public.table_qr_codes%ROWTYPE;
  v_new_tok TEXT;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to restore tables' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_tbl
  FROM public.restaurant_tables t
  WHERE t.id = p_table_id
    AND t.restaurant_id = p_restaurant_id
    AND t.deleted_at IS NOT NULL;

  IF v_tbl.id IS NULL THEN
    RAISE EXCEPTION 'Archived table not found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.restaurant_tables
  SET
    is_active = true,
    deleted_at = NULL
  WHERE id = p_table_id
  RETURNING * INTO v_tbl;

  SELECT * INTO v_latest_qr
  FROM public.table_qr_codes q
  WHERE q.table_id = v_tbl.id
  ORDER BY q.token_version DESC, q.created_at DESC
  LIMIT 1;

  IF v_latest_qr.id IS NOT NULL AND v_latest_qr.deactivation_reason = 'TABLE_ARCHIVED' THEN
    UPDATE public.table_qr_codes
    SET
      is_active = true,
      deactivated_by = NULL,
      deactivated_at = NULL,
      deactivation_reason = NULL
    WHERE id = v_latest_qr.id;
  ELSIF v_latest_qr.id IS NULL THEN
    v_new_tok := public.generate_opaque_qr_token();
    UPDATE public.restaurant_tables SET qr_token = v_new_tok WHERE id = v_tbl.id RETURNING * INTO v_tbl;
    INSERT INTO public.table_qr_codes (restaurant_id, table_id, token, token_version, is_active, generated_by)
    VALUES (p_restaurant_id, v_tbl.id, v_new_tok, 1, true, auth.uid());
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'TABLE_RESTORED',
    'restaurant_table',
    v_tbl.id,
    NULL,
    jsonb_build_object('tableCode', v_tbl.table_code)
  );

  RETURN to_jsonb(v_tbl);
END;
$$;

REVOKE ALL ON FUNCTION public.restore_restaurant_table(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.restore_restaurant_table(UUID, UUID) TO authenticated;

-- 6. Table Status Management (Single & Bulk + History)
CREATE OR REPLACE FUNCTION public.update_table_status(
  p_restaurant_id UUID,
  p_table_id UUID,
  p_new_status public.table_status,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_prev public.table_status;
  v_tbl public.restaurant_tables%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.status.update') THEN
    RAISE EXCEPTION 'Unauthorized to update table status' USING ERRCODE = '42501';
  END IF;

  SELECT status INTO v_prev
  FROM public.restaurant_tables t
  WHERE t.id = p_table_id
    AND t.restaurant_id = p_restaurant_id
    AND t.deleted_at IS NULL
  FOR UPDATE;

  IF v_prev IS NULL THEN
    RAISE EXCEPTION 'Active table not found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.restaurant_tables
  SET status = p_new_status
  WHERE id = p_table_id
  RETURNING * INTO v_tbl;

  IF v_prev IS DISTINCT FROM p_new_status THEN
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
      p_table_id,
      v_prev,
      p_new_status,
      auth.uid(),
      NULLIF(trim(COALESCE(p_reason, '')), '')
    );

    PERFORM public.record_audit_log(
      p_restaurant_id,
      auth.uid(),
      'TABLE_STATUS_CHANGED',
      'restaurant_table',
      p_table_id,
      NULL,
      jsonb_build_object(
        'previousStatus', v_prev::text,
        'newStatus', p_new_status::text,
        'reason', NULLIF(trim(COALESCE(p_reason, '')), '')
      )
    );
  END IF;

  RETURN to_jsonb(v_tbl);
END;
$$;

REVOKE ALL ON FUNCTION public.update_table_status(UUID, UUID, public.table_status, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_table_status(UUID, UUID, public.table_status, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.bulk_update_table_status(
  p_restaurant_id UUID,
  p_table_ids UUID[],
  p_new_status public.table_status,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tid UUID;
  v_updated INTEGER := 0;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.status.update') THEN
    RAISE EXCEPTION 'Unauthorized to bulk-update table statuses' USING ERRCODE = '42501';
  END IF;

  IF p_table_ids IS NULL OR array_length(p_table_ids, 1) IS NULL THEN
    RETURN jsonb_build_object('updatedCount', 0);
  END IF;

  FOREACH v_tid IN ARRAY p_table_ids
  LOOP
    PERFORM public.update_table_status(p_restaurant_id, v_tid, p_new_status, p_reason);
    v_updated := v_updated + 1;
  END LOOP;

  RETURN jsonb_build_object('updatedCount', v_updated);
END;
$$;

REVOKE ALL ON FUNCTION public.bulk_update_table_status(UUID, UUID[], public.table_status, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bulk_update_table_status(UUID, UUID[], public.table_status, TEXT) TO authenticated;

-- 7. Interactive Floor Plan Batch Layout Save (optimistic locking on floor.version)
CREATE OR REPLACE FUNCTION public.save_floor_layout(
  p_restaurant_id UUID,
  p_floor_id UUID,
  p_expected_version INTEGER,
  p_tables JSONB DEFAULT '[]'::jsonb,
  p_elements JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_new_version INTEGER;
  v_item JSONB;
  v_elem_id UUID;
  v_kept_element_ids UUID[] := ARRAY[]::UUID[];
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.layout.manage') THEN
    RAISE EXCEPTION 'Unauthorized to modify floor layouts' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurant_floors
  SET version = version + 1
  WHERE id = p_floor_id
    AND restaurant_id = p_restaurant_id
    AND deleted_at IS NULL
    AND version = p_expected_version
  RETURNING version INTO v_new_version;

  IF v_new_version IS NULL THEN
    RAISE EXCEPTION 'Floor layout concurrency conflict or floor not found. Reload and retry.' USING ERRCODE = '40001';
  END IF;

  -- Update table canvas coordinates & dimensions strictly scoped to this (restaurant_id, floor_id)
  FOR v_item IN SELECT value FROM jsonb_array_elements(COALESCE(p_tables, '[]'::jsonb))
  LOOP
    UPDATE public.restaurant_tables
    SET
      position_x = GREATEST(0, LEAST(4000, (v_item->>'positionX')::numeric)),
      position_y = GREATEST(0, LEAST(4000, (v_item->>'positionY')::numeric)),
      width = GREATEST(32, LEAST(600, (v_item->>'width')::numeric)),
      height = GREATEST(32, LEAST(600, (v_item->>'height')::numeric)),
      rotation_deg = GREATEST(-360, LEAST(360, COALESCE((v_item->>'rotationDeg')::integer, 0))),
      shape = COALESCE((v_item->>'shape')::public.table_shape, shape),
      section_id = CASE
        WHEN v_item ? 'sectionId' THEN NULLIF(v_item->>'sectionId', '')::uuid
        ELSE section_id
      END
    WHERE id = (v_item->>'id')::uuid
      AND restaurant_id = p_restaurant_id
      AND floor_id = p_floor_id
      AND deleted_at IS NULL;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Table % does not belong to this restaurant and floor', v_item->>'id' USING ERRCODE = '23503';
    END IF;
  END LOOP;

  -- Sync non-table architectural elements for this floor
  FOR v_item IN SELECT value FROM jsonb_array_elements(COALESCE(p_elements, '[]'::jsonb))
  LOOP
    v_elem_id := NULLIF(v_item->>'id', '')::uuid;

    IF v_elem_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.table_layouts l
      WHERE l.id = v_elem_id
        AND l.restaurant_id = p_restaurant_id
        AND l.floor_id = p_floor_id
    ) THEN
      UPDATE public.table_layouts
      SET
        element_type = (v_item->>'elementType')::public.floor_layout_element_type,
        label = trim(COALESCE(v_item->>'label', 'Element')),
        position_x = GREATEST(0, LEAST(4000, (v_item->>'positionX')::numeric)),
        position_y = GREATEST(0, LEAST(4000, (v_item->>'positionY')::numeric)),
        width = GREATEST(16, LEAST(1600, (v_item->>'width')::numeric)),
        height = GREATEST(12, LEAST(1600, (v_item->>'height')::numeric)),
        rotation_deg = GREATEST(-360, LEAST(360, COALESCE((v_item->>'rotationDeg')::integer, 0))),
        color_hex = NULLIF(trim(COALESCE(v_item->>'colorHex', '')), ''),
        z_index = GREATEST(0, LEAST(100, COALESCE((v_item->>'zIndex')::integer, 1))),
        is_active = true,
        deleted_at = NULL
      WHERE id = v_elem_id;
    ELSE
      INSERT INTO public.table_layouts (
        restaurant_id,
        floor_id,
        element_type,
        label,
        position_x,
        position_y,
        width,
        height,
        rotation_deg,
        color_hex,
        z_index,
        is_active
      )
      VALUES (
        p_restaurant_id,
        p_floor_id,
        (v_item->>'elementType')::public.floor_layout_element_type,
        trim(COALESCE(v_item->>'label', 'Element')),
        GREATEST(0, LEAST(4000, (v_item->>'positionX')::numeric)),
        GREATEST(0, LEAST(4000, (v_item->>'positionY')::numeric)),
        GREATEST(16, LEAST(1600, (v_item->>'width')::numeric)),
        GREATEST(12, LEAST(1600, (v_item->>'height')::numeric)),
        GREATEST(-360, LEAST(360, COALESCE((v_item->>'rotationDeg')::integer, 0))),
        NULLIF(trim(COALESCE(v_item->>'colorHex', '')), ''),
        GREATEST(0, LEAST(100, COALESCE((v_item->>'zIndex')::integer, 1))),
        true
      )
      RETURNING id INTO v_elem_id;
    END IF;

    v_kept_element_ids := array_append(v_kept_element_ids, v_elem_id);
  END LOOP;

  -- Soft-archive layout elements removed in this layout save
  UPDATE public.table_layouts
  SET
    is_active = false,
    deleted_at = timezone('utc', now())
  WHERE restaurant_id = p_restaurant_id
    AND floor_id = p_floor_id
    AND deleted_at IS NULL
    AND NOT (id = ANY(v_kept_element_ids));

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'FLOOR_LAYOUT_SAVED',
    'restaurant_floor',
    p_floor_id,
    NULL,
    jsonb_build_object(
      'version', v_new_version,
      'tableCount', jsonb_array_length(COALESCE(p_tables, '[]'::jsonb)),
      'elementCount', jsonb_array_length(COALESCE(p_elements, '[]'::jsonb))
    )
  );

  RETURN jsonb_build_object('floorId', p_floor_id, 'version', v_new_version);
END;
$$;

REVOKE ALL ON FUNCTION public.save_floor_layout(UUID, UUID, INTEGER, JSONB, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_floor_layout(UUID, UUID, INTEGER, JSONB, JSONB) TO authenticated;

-- 8. QR Lifecycle Management RPCs
CREATE OR REPLACE FUNCTION public.regenerate_table_qr(
  p_restaurant_id UUID,
  p_table_id UUID,
  p_reason TEXT DEFAULT 'Manual regeneration'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_next_version INTEGER;
  v_new_token TEXT;
  v_qr public.table_qr_codes%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.qr.manage') THEN
    RAISE EXCEPTION 'Unauthorized to regenerate table QR codes' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.restaurant_tables t
    WHERE t.id = p_table_id
      AND t.restaurant_id = p_restaurant_id
      AND t.deleted_at IS NULL
      AND t.is_active = true
  ) THEN
    RAISE EXCEPTION 'Active table required for QR generation' USING ERRCODE = 'P0002';
  END IF;

  SELECT COALESCE(MAX(q.token_version), 0) + 1
    INTO v_next_version
  FROM public.table_qr_codes q
  WHERE q.table_id = p_table_id;

  -- Invalidate prior active token permanently
  UPDATE public.table_qr_codes
  SET
    is_active = false,
    deactivated_by = auth.uid(),
    deactivated_at = timezone('utc', now()),
    deactivation_reason = 'REGENERATED'
  WHERE restaurant_id = p_restaurant_id
    AND table_id = p_table_id
    AND is_active = true;

  v_new_token := public.generate_opaque_qr_token();

  UPDATE public.restaurant_tables
  SET qr_token = v_new_token
  WHERE id = p_table_id
    AND restaurant_id = p_restaurant_id;

  INSERT INTO public.table_qr_codes (
    restaurant_id,
    table_id,
    token,
    token_version,
    is_active,
    label,
    generated_by
  )
  VALUES (
    p_restaurant_id,
    p_table_id,
    v_new_token,
    v_next_version,
    true,
    NULLIF(trim(COALESCE(p_reason, '')), ''),
    auth.uid()
  )
  RETURNING * INTO v_qr;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'TABLE_QR_REGENERATED',
    'table_qr_code',
    v_qr.id,
    NULL,
    jsonb_build_object(
      'tableId', p_table_id,
      'tokenVersion', v_next_version,
      'reason', NULLIF(trim(COALESCE(p_reason, '')), '')
    )
  );

  RETURN to_jsonb(v_qr);
END;
$$;

REVOKE ALL ON FUNCTION public.regenerate_table_qr(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.regenerate_table_qr(UUID, UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_table_qr_active(
  p_restaurant_id UUID,
  p_table_id UUID,
  p_is_active BOOLEAN,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_latest public.table_qr_codes%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.qr.manage') THEN
    RAISE EXCEPTION 'Unauthorized to change table QR activation state' USING ERRCODE = '42501';
  END IF;

  IF p_is_active = false THEN
    UPDATE public.table_qr_codes
    SET
      is_active = false,
      deactivated_by = auth.uid(),
      deactivated_at = timezone('utc', now()),
      deactivation_reason = COALESCE(NULLIF(trim(COALESCE(p_reason, '')), ''), 'MANUAL_DEACTIVATION')
    WHERE restaurant_id = p_restaurant_id
      AND table_id = p_table_id
      AND is_active = true
    RETURNING * INTO v_latest;

    IF v_latest.id IS NULL THEN
      RAISE EXCEPTION 'No active QR code found for table' USING ERRCODE = 'P0002';
    END IF;

    PERFORM public.record_audit_log(
      p_restaurant_id,
      auth.uid(),
      'TABLE_QR_DEACTIVATED',
      'table_qr_code',
      v_latest.id,
      NULL,
      jsonb_build_object('tableId', p_table_id, 'reason', v_latest.deactivation_reason)
    );

    RETURN to_jsonb(v_latest);
  ELSE
    IF NOT EXISTS (
      SELECT 1 FROM public.restaurant_tables t
      WHERE t.id = p_table_id
        AND t.restaurant_id = p_restaurant_id
        AND t.deleted_at IS NULL
        AND t.is_active = true
    ) THEN
      RAISE EXCEPTION 'Restore or activate the table before reactivating its QR code' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_latest
    FROM public.table_qr_codes q
    WHERE q.restaurant_id = p_restaurant_id
      AND q.table_id = p_table_id
    ORDER BY q.token_version DESC, q.created_at DESC
    LIMIT 1;

    IF v_latest.id IS NULL OR v_latest.deactivation_reason = 'REGENERATED' THEN
      -- Never resurrect a superseded/regenerated token; issue a fresh token instead
      RETURN public.regenerate_table_qr(p_restaurant_id, p_table_id, COALESCE(p_reason, 'Reactivated with fresh token'));
    END IF;

    UPDATE public.table_qr_codes
    SET
      is_active = true,
      deactivated_by = NULL,
      deactivated_at = NULL,
      deactivation_reason = NULL
    WHERE id = v_latest.id
    RETURNING * INTO v_latest;

    PERFORM public.record_audit_log(
      p_restaurant_id,
      auth.uid(),
      'TABLE_QR_REACTIVATED',
      'table_qr_code',
      v_latest.id,
      NULL,
      jsonb_build_object('tableId', p_table_id, 'tokenVersion', v_latest.token_version)
    );

    RETURN to_jsonb(v_latest);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_table_qr_active(UUID, UUID, BOOLEAN, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_table_qr_active(UUID, UUID, BOOLEAN, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.bulk_generate_table_qrs(
  p_restaurant_id UUID,
  p_table_ids UUID[] DEFAULT NULL,
  p_regenerate_existing BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_tbl RECORD;
  v_count INTEGER := 0;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'table.qr.manage') THEN
    RAISE EXCEPTION 'Unauthorized to bulk-generate QR codes' USING ERRCODE = '42501';
  END IF;

  FOR v_tbl IN
    SELECT t.id
    FROM public.restaurant_tables t
    WHERE t.restaurant_id = p_restaurant_id
      AND t.deleted_at IS NULL
      AND t.is_active = true
      AND (p_table_ids IS NULL OR t.id = ANY(p_table_ids))
  LOOP
    IF p_regenerate_existing OR NOT EXISTS (
      SELECT 1 FROM public.table_qr_codes q
      WHERE q.table_id = v_tbl.id AND q.is_active = true
    ) THEN
      PERFORM public.regenerate_table_qr(p_restaurant_id, v_tbl.id, 'Bulk QR generation');
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('generatedCount', v_count);
END;
$$;

REVOKE ALL ON FUNCTION public.bulk_generate_table_qrs(UUID, UUID[], BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bulk_generate_table_qrs(UUID, UUID[], BOOLEAN) TO authenticated;

-- 9. Update Branded QR Card Template Settings
CREATE OR REPLACE FUNCTION public.update_qr_card_settings(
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
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'table.qr.manage')
    OR public.has_permission(p_restaurant_id, 'restaurant.update')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to update QR card settings' USING ERRCODE = '42501';
  END IF;

  UPDATE public.restaurant_settings
  SET qr_card_settings = COALESCE(p_settings, qr_card_settings)
  WHERE restaurant_id = p_restaurant_id
  RETURNING qr_card_settings INTO v_merged;

  IF v_merged IS NULL THEN
    RAISE EXCEPTION 'Restaurant settings record not found' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id,
    auth.uid(),
    'QR_CARD_SETTINGS_UPDATED',
    'restaurant_settings',
    p_restaurant_id,
    NULL,
    jsonb_build_object('preset', v_merged->>'preset', 'language', v_merged->>'language', 'cardSize', v_merged->>'cardSize')
  );

  RETURN v_merged;
END;
$$;

REVOKE ALL ON FUNCTION public.update_qr_card_settings(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_qr_card_settings(UUID, JSONB) TO authenticated;

-- 10. Public Scoped QR Token Resolution RPC (minimal safe public metadata only; zero operational/PII leak)
CREATE OR REPLACE FUNCTION public.resolve_public_table_qr(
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
  v_floor_name TEXT;
  v_section_name TEXT;
BEGIN
  -- 1. Rate limiting check (sliding 1-minute bucket; never trusts raw caller secrets)
  IF p_client_ip_hash IS NOT NULL AND char_length(trim(p_client_ip_hash)) >= 8 THEN
    INSERT INTO public.qr_resolution_rate_limits (scope, identifier_hash, window_start, request_count)
    VALUES ('ip', left(trim(p_client_ip_hash), 128), v_window, 1)
    ON CONFLICT (scope, identifier_hash, window_start)
    DO UPDATE SET request_count = public.qr_resolution_rate_limits.request_count + 1
    RETURNING request_count INTO v_ip_count;

    IF v_ip_count > 60 THEN
      RETURN jsonb_build_object(
        'status', 'RATE_LIMITED',
        'message', 'Too many menu lookups from this network. Please wait a moment and scan again.'
      );
    END IF;
  END IF;

  IF v_token = '' OR char_length(v_token) < 16 OR v_token !~ '^[A-Za-z0-9_-]+$' THEN
    RETURN jsonb_build_object(
      'status', 'INVALID',
      'message', 'This QR code is not recognized. Please ask restaurant staff for assistance.'
    );
  END IF;

  v_tok_hash := encode(digest(v_token, 'sha256'), 'hex');
  INSERT INTO public.qr_resolution_rate_limits (scope, identifier_hash, window_start, request_count)
  VALUES ('token', v_tok_hash, v_window, 1)
  ON CONFLICT (scope, identifier_hash, window_start)
  DO UPDATE SET request_count = public.qr_resolution_rate_limits.request_count + 1
  RETURNING request_count INTO v_tok_count;

  IF v_tok_count > 120 THEN
    RETURN jsonb_build_object(
      'status', 'RATE_LIMITED',
      'message', 'This table QR is temporarily busy. Please try again in a few seconds.'
    );
  END IF;

  -- Prune expired rate-limit windows opportunistically (keep DB lean)
  DELETE FROM public.qr_resolution_rate_limits
  WHERE window_start < timezone('utc', now()) - interval '15 minutes';

  -- 2. Lookup token strictly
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
        'message', 'This table QR code has been replaced with a newer card. Please scan the current card on your table.'
      );
    END IF;
    RETURN jsonb_build_object(
      'status', 'INACTIVE_QR',
      'message', 'This table QR code is currently paused by the restaurant.'
    );
  END IF;

  -- 3. Verify restaurant & table active state and strict tenant alignment
  SELECT * INTO v_rest
  FROM public.restaurants r
  WHERE r.id = v_qr.restaurant_id;

  IF v_rest.id IS NULL
     OR v_rest.deleted_at IS NOT NULL
     OR v_rest.is_active = false
     OR v_rest.status <> 'ACTIVE' THEN
    RETURN jsonb_build_object(
      'status', 'INACTIVE_RESTAURANT',
      'message', 'This restaurant digital welcome page is not currently active.'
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
      'message', 'This table is currently inactive. Please request assistance from staff.'
    );
  END IF;

  SELECT * INTO v_settings
  FROM public.restaurant_settings rs
  WHERE rs.restaurant_id = v_rest.id;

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

  -- Update scan analytics without exposing operational table status or tenant IDs
  UPDATE public.table_qr_codes
  SET
    scan_count = scan_count + 1,
    last_scanned_at = timezone('utc', now())
  WHERE id = v_qr.id;

  RETURN jsonb_build_object(
    'status', 'VALID',
    'message', 'Welcome to ' || v_rest.name,
    'restaurant', jsonb_build_object(
      'publicName', v_rest.name,
      'tagline', v_rest.tagline,
      'logoPath', v_settings.logo_path,
      'primaryColor', COALESCE(v_settings.primary_color, '#16A34A'),
      'accentColor', COALESCE(v_settings.accent_color, '#D97706'),
      'menuTheme', COALESCE(v_settings.menu_theme, 'emerald')
    ),
    'table', jsonb_build_object(
      'displayName', v_tbl.display_name,
      'tableCode', v_tbl.table_code,
      'floorName', COALESCE(v_floor_name, v_tbl.floor_name),
      'sectionName', v_section_name
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_public_table_qr(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_public_table_qr(TEXT, TEXT) TO anon, authenticated, service_role;
