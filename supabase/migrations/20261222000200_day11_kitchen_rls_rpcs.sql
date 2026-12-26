-- Migration 0026: Day 11 Kitchen Display RLS Policies, Realtime, Auto-KOT Engine & RPCs (Part 2)

-- 1. Scoped Tenant RLS Policies (deny-by-default for writes; reads gated strictly by RBAC permissions)

DROP POLICY IF EXISTS kitchen_stations_select_scoped ON public.kitchen_stations;
CREATE POLICY kitchen_stations_select_scoped
  ON public.kitchen_stations
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'kitchen.stations.manage')
    OR public.has_permission(restaurant_id, 'menu.manage')
    OR (
      deleted_at IS NULL
      AND (
        public.has_permission(restaurant_id, 'kitchen.read')
        OR public.has_permission(restaurant_id, 'menu.read')
      )
    )
  );

DROP POLICY IF EXISTS kitchen_station_members_select_scoped ON public.kitchen_station_members;
CREATE POLICY kitchen_station_members_select_scoped
  ON public.kitchen_station_members
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'kitchen.read')
    OR public.has_permission(restaurant_id, 'kitchen.stations.manage')
    OR public.has_permission(restaurant_id, 'staff.read')
  );

DROP POLICY IF EXISTS menu_item_station_routes_select_scoped ON public.menu_item_station_routes;
CREATE POLICY menu_item_station_routes_select_scoped
  ON public.menu_item_station_routes
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'kitchen.read')
    OR public.has_permission(restaurant_id, 'menu.read')
  );

DROP POLICY IF EXISTS kitchen_settings_select_scoped ON public.kitchen_settings;
CREATE POLICY kitchen_settings_select_scoped
  ON public.kitchen_settings
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'kitchen.read')
    OR public.has_permission(restaurant_id, 'kitchen.settings.manage')
    OR public.has_permission(restaurant_id, 'restaurant.update')
  );

DROP POLICY IF EXISTS kitchen_tickets_select_scoped ON public.kitchen_tickets;
CREATE POLICY kitchen_tickets_select_scoped
  ON public.kitchen_tickets
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'kitchen.read'));

DROP POLICY IF EXISTS kitchen_ticket_items_select_scoped ON public.kitchen_ticket_items;
CREATE POLICY kitchen_ticket_items_select_scoped
  ON public.kitchen_ticket_items
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'kitchen.read'));

DROP POLICY IF EXISTS kitchen_status_history_select_scoped ON public.kitchen_status_history;
CREATE POLICY kitchen_status_history_select_scoped
  ON public.kitchen_status_history
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'kitchen.read'));

DROP POLICY IF EXISTS kitchen_print_jobs_select_scoped ON public.kitchen_print_jobs;
CREATE POLICY kitchen_print_jobs_select_scoped
  ON public.kitchen_print_jobs
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'kitchen.read'));

-- Public Food-Ready Signal contains ONLY opaque 64-char channel_key & revision counter
DROP POLICY IF EXISTS public_food_ready_signals_select_public ON public.public_food_ready_signals;
CREATE POLICY public_food_ready_signals_select_public
  ON public.public_food_ready_signals
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- 2. Realtime Publications for Live Kitchen Command Center & Public Food-Ready Signals
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.kitchen_stations; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.kitchen_station_members; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.menu_item_station_routes; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.kitchen_settings; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.kitchen_tickets; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.kitchen_ticket_items; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.kitchen_status_history; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.public_food_ready_signals; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Station Archival / Disable Integrity Trigger
CREATE OR REPLACE FUNCTION public.day11_guard_kitchen_station_archive()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_open_tickets INTEGER := 0;
BEGIN
  IF TG_OP = 'UPDATE' AND (
    (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL)
    OR (OLD.is_active = true AND NEW.is_active = false)
  ) THEN
    SELECT count(*) INTO v_open_tickets
    FROM public.kitchen_tickets kt
    WHERE kt.restaurant_id = NEW.restaurant_id
      AND kt.station_id = NEW.id
      AND kt.status IN ('QUEUED', 'PREPARING', 'READY');

    IF v_open_tickets > 0 THEN
      RAISE EXCEPTION 'Cannot archive or disable station "%" while % active ticket(s) remain unresolved. Reassign active tickets first.',
        NEW.name, v_open_tickets USING ERRCODE = '22023';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_kitchen_stations_guard_archive ON public.kitchen_stations;
CREATE TRIGGER trg_kitchen_stations_guard_archive
  BEFORE UPDATE ON public.kitchen_stations
  FOR EACH ROW EXECUTE FUNCTION public.day11_guard_kitchen_station_archive();

-- 4. Internal Helpers (SECURITY DEFINER, strictly revoked from client callers)

CREATE OR REPLACE FUNCTION public.day11_touch_food_ready_channel(
  p_restaurant_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_channel TEXT;
BEGIN
  SELECT food_ready_channel_key INTO v_channel
  FROM public.kitchen_settings
  WHERE restaurant_id = p_restaurant_id
    AND food_ready_display_enabled = true
    AND food_ready_channel_key IS NOT NULL;

  IF v_channel IS NOT NULL THEN
    INSERT INTO public.public_food_ready_signals (channel_key, revision)
    VALUES (v_channel, 1)
    ON CONFLICT (channel_key) DO UPDATE
    SET
      revision = public.public_food_ready_signals.revision + 1,
      updated_at = timezone('utc', now());
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.day11_touch_food_ready_channel(UUID) FROM PUBLIC, anon, authenticated;

-- Recompute parent ticket status & synchronize parent order status transactionally without circular loops
CREATE OR REPLACE FUNCTION public.day11_sync_ticket_and_order_state(
  p_ticket_id UUID,
  p_actor_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ticket public.kitchen_tickets%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_from_ticket public.kitchen_ticket_status;
  v_to_ticket public.kitchen_ticket_status;
  v_tbl_name TEXT;
  v_assigned_waiter UUID;
  v_total_ticket_items INTEGER := 0;
  v_cancelled_ticket_items INTEGER := 0;
  v_ready_ticket_items INTEGER := 0;
  v_active_ticket_progress INTEGER := 0;
  -- Order-wide counts across all stations
  v_order_active_items INTEGER := 0;
  v_order_unfinished_items INTEGER := 0;
  v_order_progress_items INTEGER := 0;
  v_from_order public.order_status;
BEGIN
  SELECT * INTO v_ticket
  FROM public.kitchen_tickets
  WHERE id = p_ticket_id
  FOR UPDATE;

  IF v_ticket.id IS NULL THEN
    RETURN;
  END IF;

  -- Skip recalculation if ticket already manually archived to COMPLETED
  IF v_ticket.status = 'COMPLETED' THEN
    RETURN;
  END IF;

  SELECT
    count(*),
    count(*) FILTER (WHERE status = 'CANCELLED'),
    count(*) FILTER (WHERE status = 'READY'),
    count(*) FILTER (WHERE status IN ('PREPARING', 'READY') OR preparing_quantity > 0 OR ready_quantity > 0)
  INTO v_total_ticket_items, v_cancelled_ticket_items, v_ready_ticket_items, v_active_ticket_progress
  FROM public.kitchen_ticket_items
  WHERE ticket_id = v_ticket.id;

  IF v_total_ticket_items = 0 THEN
    RETURN;
  END IF;

  v_from_ticket := v_ticket.status;
  IF v_cancelled_ticket_items = v_total_ticket_items THEN
    v_to_ticket := 'CANCELLED'::public.kitchen_ticket_status;
  ELSIF v_ready_ticket_items = (v_total_ticket_items - v_cancelled_ticket_items) THEN
    v_to_ticket := 'READY'::public.kitchen_ticket_status;
  ELSIF v_active_ticket_progress > 0 THEN
    v_to_ticket := 'PREPARING'::public.kitchen_ticket_status;
  ELSE
    v_to_ticket := 'QUEUED'::public.kitchen_ticket_status;
  END IF;

  IF v_to_ticket IS DISTINCT FROM v_from_ticket THEN
    UPDATE public.kitchen_tickets
    SET
      status = v_to_ticket,
      prep_started_at = CASE
        WHEN v_to_ticket IN ('PREPARING', 'READY') THEN COALESCE(prep_started_at, timezone('utc', now()))
        ELSE prep_started_at
      END,
      ready_at = CASE
        WHEN v_to_ticket = 'READY' THEN COALESCE(ready_at, timezone('utc', now()))
        ELSE ready_at
      END,
      cancelled_at = CASE
        WHEN v_to_ticket = 'CANCELLED' THEN COALESCE(cancelled_at, timezone('utc', now()))
        ELSE cancelled_at
      END,
      version = version + 1
    WHERE id = v_ticket.id
    RETURNING * INTO v_ticket;

    INSERT INTO public.kitchen_status_history (
      restaurant_id, ticket_id, event_kind, from_status, to_status, changed_by, reason
    )
    VALUES (
      v_ticket.restaurant_id,
      v_ticket.id,
      'TICKET_STATUS',
      v_from_ticket::text,
      v_to_ticket::text,
      p_actor_id,
      'Derived from kitchen item updates'
    );

    INSERT INTO public.order_events (
      restaurant_id, order_id, session_id, table_id, event_type, actor_user_id, actor_type, payload
    )
    VALUES (
      v_ticket.restaurant_id,
      v_ticket.order_id,
      v_ticket.session_id,
      v_ticket.table_id,
      CASE v_to_ticket
        WHEN 'READY' THEN 'KOT_TICKET_READY'
        ELSE 'KOT_STATUS_CHANGED'
      END,
      p_actor_id,
      'STAFF',
      jsonb_build_object(
        'ticketId', v_ticket.id,
        'ticketNumber', v_ticket.ticket_number,
        'stationName', v_ticket.station_name_snapshot,
        'fromStatus', v_from_ticket::text,
        'toStatus', v_to_ticket::text
      )
    );
  END IF;

  -- Synchronize parent order state across all stations cleanly
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = v_ticket.order_id
    AND restaurant_id = v_ticket.restaurant_id
  FOR UPDATE;

  IF v_order.id IS NULL OR v_order.status IN ('SERVED', 'REJECTED', 'CANCELLED') THEN
    PERFORM public.day11_touch_food_ready_channel(v_ticket.restaurant_id);
    RETURN;
  END IF;

  SELECT
    count(*) FILTER (WHERE status <> 'CANCELLED'),
    count(*) FILTER (WHERE status IN ('QUEUED', 'PREPARING')),
    count(*) FILTER (WHERE status IN ('PREPARING', 'READY') OR preparing_quantity > 0 OR ready_quantity > 0)
  INTO v_order_active_items, v_order_unfinished_items, v_order_progress_items
  FROM public.kitchen_ticket_items
  WHERE restaurant_id = v_order.restaurant_id
    AND order_id = v_order.id;

  SELECT display_name INTO v_tbl_name FROM public.restaurant_tables WHERE id = v_order.table_id;
  SELECT assigned_staff_id INTO v_assigned_waiter FROM public.table_sessions WHERE id = v_order.session_id;

  -- Notify assigned waiter & operations when one station's ticket finishes while others continue preparing
  IF v_to_ticket = 'READY' AND v_from_ticket <> 'READY' AND v_order_unfinished_items > 0 THEN
    IF v_assigned_waiter IS NOT NULL THEN
      INSERT INTO public.notifications (restaurant_id, recipient_user_id, channel, title, body)
      SELECT
        v_order.restaurant_id,
        v_assigned_waiter,
        'IN_APP'::public.notification_channel,
        'Station Ready · ' || v_order.order_number,
        COALESCE(v_tbl_name, 'Table') || ' (' || v_ticket.station_name_snapshot || ') items ready'
      WHERE EXISTS (
        SELECT 1 FROM public.restaurant_members rm
        WHERE rm.restaurant_id = v_order.restaurant_id AND rm.user_id = v_assigned_waiter AND rm.is_active = true
      );
    END IF;
    PERFORM public.day10_notify_restaurant_roles(
      v_order.restaurant_id,
      ARRAY['WAITER', 'MANAGER', 'RESTAURANT_ADMIN']::public.user_role[],
      'Station Ready · ' || v_order.order_number,
      COALESCE(v_tbl_name, 'Table') || ' — ' || v_ticket.station_name_snapshot || ' items ready',
      'notify_food_ready'
    );
  END IF;

  v_from_order := v_order.status;

  IF v_order_active_items > 0 AND v_order_unfinished_items = 0 AND v_order.status IN ('ACCEPTED', 'CONFIRMED', 'PREPARING') THEN
    UPDATE public.orders
    SET status = 'READY', version = version + 1
    WHERE id = v_order.id;

    INSERT INTO public.order_status_history (
      restaurant_id, order_id, from_status, to_status, changed_by, source, actor_type, reason
    )
    VALUES (
      v_order.restaurant_id,
      v_order.id,
      v_from_order,
      'READY',
      p_actor_id,
      v_order.source,
      CASE WHEN p_actor_id IS NULL THEN 'SYSTEM' ELSE 'STAFF' END,
      'All kitchen station items marked ready'
    );

    INSERT INTO public.order_events (
      restaurant_id, order_id, session_id, table_id, event_type, actor_user_id, actor_type, payload
    )
    VALUES (
      v_order.restaurant_id,
      v_order.id,
      v_order.session_id,
      v_order.table_id,
      'ORDER_STATUS_CHANGED',
      p_actor_id,
      'STAFF',
      jsonb_build_object(
        'orderNumber', v_order.order_number,
        'fromStatus', v_from_order::text,
        'toStatus', 'READY',
        'source', 'KDS'
      )
    );

    PERFORM public.day10_notify_restaurant_roles(
      v_order.restaurant_id,
      ARRAY['WAITER', 'MANAGER', 'RESTAURANT_ADMIN']::public.user_role[],
      'Food Ready · ' || v_order.order_number,
      COALESCE(v_tbl_name, 'Table') || ' complete order ready to serve',
      'notify_food_ready'
    );

    IF v_order.placed_credential_id IS NOT NULL THEN
      PERFORM public.day10_touch_tracking_channel(v_order.placed_credential_id, NULL);
    END IF;
  ELSIF v_order_progress_items > 0 AND v_order.status IN ('ACCEPTED', 'CONFIRMED') THEN
    UPDATE public.orders
    SET status = 'PREPARING', version = version + 1
    WHERE id = v_order.id;

    INSERT INTO public.order_status_history (
      restaurant_id, order_id, from_status, to_status, changed_by, source, actor_type, reason
    )
    VALUES (
      v_order.restaurant_id,
      v_order.id,
      v_from_order,
      'PREPARING',
      p_actor_id,
      v_order.source,
      CASE WHEN p_actor_id IS NULL THEN 'SYSTEM' ELSE 'STAFF' END,
      'Kitchen preparation started'
    );

    INSERT INTO public.order_events (
      restaurant_id, order_id, session_id, table_id, event_type, actor_user_id, actor_type, payload
    )
    VALUES (
      v_order.restaurant_id,
      v_order.id,
      v_order.session_id,
      v_order.table_id,
      'ORDER_STATUS_CHANGED',
      p_actor_id,
      'STAFF',
      jsonb_build_object(
        'orderNumber', v_order.order_number,
        'fromStatus', v_from_order::text,
        'toStatus', 'PREPARING',
        'source', 'KDS'
      )
    );

    IF v_order.placed_credential_id IS NOT NULL THEN
      PERFORM public.day10_touch_tracking_channel(v_order.placed_credential_id, NULL);
    END IF;
  END IF;

  PERFORM public.day11_touch_food_ready_channel(v_ticket.restaurant_id);
END;
$$;

REVOKE ALL ON FUNCTION public.day11_sync_ticket_and_order_state(UUID, UUID) FROM PUBLIC, anon, authenticated;

-- Idempotent Automatic KOT Generator per Accepted Order
CREATE OR REPLACE FUNCTION public.day11_generate_kots_for_order(
  p_order_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_settings public.kitchen_settings%ROWTYPE;
  v_routing_mode public.kitchen_routing_mode;
  v_tbl public.restaurant_tables%ROWTYPE;
  v_floor_name TEXT;
  v_section_name TEXT;
  v_floor_section TEXT;
  v_oi RECORD;
  v_station RECORD;
  v_default_station RECORD;
  v_route_found BOOLEAN;
  v_cat_station_id UUID;
  v_zero_uuid UUID := '00000000-0000-0000-0000-000000000000'::uuid;
  v_station_dedup UUID;
  v_ticket_id UUID;
  v_seq BIGINT;
  v_kot_num TEXT;
  v_had_fallback BOOLEAN := false;
  v_created_count INTEGER := 0;
  v_expected_prep INTEGER;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF v_order.id IS NULL OR v_order.status NOT IN ('ACCEPTED', 'CONFIRMED') THEN
    RETURN jsonb_build_object('generated', 0, 'skipped', true);
  END IF;

  -- Wait until create_order_atomic has inserted order_items
  IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = v_order.id) THEN
    RETURN jsonb_build_object('generated', 0, 'skipped', true);
  END IF;

  SELECT * INTO v_settings
  FROM public.kitchen_settings
  WHERE restaurant_id = v_order.restaurant_id;

  v_routing_mode := COALESCE(v_settings.routing_mode, 'ITEM_THEN_CATEGORY_THEN_FALLBACK'::public.kitchen_routing_mode);

  SELECT * INTO v_tbl FROM public.restaurant_tables WHERE id = v_order.table_id;
  IF v_tbl.floor_id IS NOT NULL THEN
    SELECT name INTO v_floor_name FROM public.restaurant_floors WHERE id = v_tbl.floor_id;
  END IF;
  IF v_tbl.section_id IS NOT NULL THEN
    SELECT name INTO v_section_name FROM public.restaurant_sections WHERE id = v_tbl.section_id;
  END IF;
  v_floor_section := NULLIF(
    trim(both ' ·' FROM COALESCE(v_floor_name, v_tbl.floor_name, '') || CASE WHEN v_section_name IS NOT NULL THEN ' · ' || v_section_name ELSE '' END),
    ''
  );

  -- Resolve restaurant default fallback station
  SELECT * INTO v_default_station
  FROM public.kitchen_stations ks
  WHERE ks.restaurant_id = v_order.restaurant_id
    AND ks.deleted_at IS NULL
    AND ks.is_active = true
    AND (
      (v_settings.default_station_id IS NOT NULL AND ks.id = v_settings.default_station_id)
      OR ks.is_default_fallback = true
    )
  ORDER BY (ks.id = v_settings.default_station_id) DESC, ks.display_order ASC
  LIMIT 1;

  -- Temporary per-transaction staging using PL/pgSQL loop directly with idempotent upserts
  FOR v_oi IN
    SELECT
      oi.*,
      mi.category_id,
      mi.subcategory_id,
      mi.allergens,
      mi.allergen_notes,
      mi.dietary_tags,
      COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'groupName', oa.addon_group_name_snapshot,
            'addonName', oa.addon_name_snapshot
          ) ORDER BY oa.created_at ASC
        )
        FROM public.order_item_addons oa
        WHERE oa.order_item_id = oi.id
      ), '[]'::jsonb) AS addons_json
    FROM public.order_items oi
    JOIN public.menu_items mi ON mi.id = oi.menu_item_id AND mi.restaurant_id = oi.restaurant_id
    WHERE oi.restaurant_id = v_order.restaurant_id
      AND oi.order_id = v_order.id
    ORDER BY oi.created_at ASC
  LOOP
    v_route_found := false;

    -- 1. Item-level explicit station route(s) (supports single or multi-station complex dishes)
    IF v_routing_mode = 'ITEM_THEN_CATEGORY_THEN_FALLBACK' THEN
      FOR v_station IN
        SELECT ks.id, ks.name, ks.color_hex, ks.default_prep_minutes, r.prep_time_override_minutes
        FROM public.menu_item_station_routes r
        JOIN public.kitchen_stations ks
          ON ks.id = r.station_id AND ks.restaurant_id = r.restaurant_id
        WHERE r.restaurant_id = v_order.restaurant_id
          AND r.menu_item_id = v_oi.menu_item_id
          AND ks.deleted_at IS NULL
          AND ks.is_active = true
        ORDER BY r.is_primary DESC, r.sort_order ASC
      LOOP
        v_route_found := true;
        v_station_dedup := v_station.id;
        v_expected_prep := COALESCE(v_station.prep_time_override_minutes, v_oi.prep_time_minutes_snapshot, v_station.default_prep_minutes, v_settings.default_prep_minutes, 15);

        SELECT id INTO v_ticket_id
        FROM public.kitchen_tickets
        WHERE order_id = v_order.id AND station_dedup_key = v_station_dedup
        LIMIT 1;

        IF v_ticket_id IS NULL THEN
          INSERT INTO public.order_counters (restaurant_id, last_order_seq, last_session_seq, last_kot_seq)
          VALUES (v_order.restaurant_id, 0, 0, 1)
          ON CONFLICT (restaurant_id)
          DO UPDATE SET last_kot_seq = public.order_counters.last_kot_seq + 1
          RETURNING last_kot_seq INTO v_seq;

          v_kot_num := 'KOT-' || lpad(v_seq::text, 6, '0');

          INSERT INTO public.kitchen_tickets (
            restaurant_id, order_id, table_id, session_id, station_id, station_dedup_key,
            ticket_number, order_number_snapshot, table_label_snapshot, floor_section_snapshot,
            station_name_snapshot, station_color_snapshot, order_source, status, priority,
            is_fallback_unassigned, expected_prep_minutes, accepted_at
          )
          VALUES (
            v_order.restaurant_id, v_order.id, v_order.table_id, v_order.session_id, v_station.id, v_station_dedup,
            v_kot_num, v_order.order_number, COALESCE(v_tbl.display_name, 'Table'), v_floor_section,
            v_station.name, v_station.color_hex, v_order.source, 'QUEUED', 'NORMAL',
            false, v_expected_prep, COALESCE(v_order.accepted_at, timezone('utc', now()))
          )
          ON CONFLICT (order_id, station_dedup_key) DO NOTHING
          RETURNING id INTO v_ticket_id;

          IF v_ticket_id IS NOT NULL THEN
            v_created_count := v_created_count + 1;
            INSERT INTO public.kitchen_status_history (
              restaurant_id, ticket_id, event_kind, to_status, reason, metadata
            )
            VALUES (
              v_order.restaurant_id, v_ticket_id, 'TICKET_GENERATED', 'QUEUED',
              'Auto-generated upon order acceptance',
              jsonb_build_object('stationName', v_station.name, 'orderNumber', v_order.order_number)
            );
          ELSE
            SELECT id INTO v_ticket_id
            FROM public.kitchen_tickets
            WHERE order_id = v_order.id AND station_dedup_key = v_station_dedup;
          END IF;
        END IF;

        INSERT INTO public.kitchen_ticket_items (
          restaurant_id, ticket_id, order_id, order_item_id, menu_item_id, station_id, station_dedup_key,
          item_name_snapshot, variant_name_snapshot, addons_summary_snapshot,
          allergens_snapshot, allergen_notes_snapshot, dietary_tags_snapshot,
          special_instructions, ordered_quantity, expected_prep_minutes
        )
        VALUES (
          v_order.restaurant_id, v_ticket_id, v_order.id, v_oi.id, v_oi.menu_item_id, v_station.id, v_station_dedup,
          v_oi.item_name_snapshot, v_oi.variant_name_snapshot, v_oi.addons_json,
          COALESCE(v_oi.allergens, '{}'::text[]), v_oi.allergen_notes,
          COALESCE(v_oi.dietary_tags::text[], '{}'::text[]),
          COALESCE(v_oi.special_instructions, v_order.customer_instructions),
          v_oi.quantity, v_expected_prep
        )
        ON CONFLICT (order_item_id, station_dedup_key) DO NOTHING;

        UPDATE public.kitchen_tickets
        SET expected_prep_minutes = GREATEST(expected_prep_minutes, v_expected_prep)
        WHERE id = v_ticket_id;
      END LOOP;
    END IF;

    -- 2. Category-level default station (checks subcategory then parent category)
    IF NOT v_route_found AND v_routing_mode IN ('ITEM_THEN_CATEGORY_THEN_FALLBACK', 'CATEGORY_ONLY') THEN
      v_cat_station_id := NULL;
      IF v_oi.subcategory_id IS NOT NULL THEN
        SELECT c.default_kitchen_station_id INTO v_cat_station_id
        FROM public.menu_categories c
        JOIN public.kitchen_stations ks
          ON ks.id = c.default_kitchen_station_id AND ks.restaurant_id = c.restaurant_id
        WHERE c.id = v_oi.subcategory_id
          AND c.restaurant_id = v_order.restaurant_id
          AND ks.deleted_at IS NULL
          AND ks.is_active = true;
      END IF;

      IF v_cat_station_id IS NULL THEN
        SELECT c.default_kitchen_station_id INTO v_cat_station_id
        FROM public.menu_categories c
        JOIN public.kitchen_stations ks
          ON ks.id = c.default_kitchen_station_id AND ks.restaurant_id = c.restaurant_id
        WHERE c.id = v_oi.category_id
          AND c.restaurant_id = v_order.restaurant_id
          AND ks.deleted_at IS NULL
          AND ks.is_active = true;
      END IF;

      IF v_cat_station_id IS NOT NULL THEN
        SELECT * INTO v_station
        FROM public.kitchen_stations
        WHERE id = v_cat_station_id AND restaurant_id = v_order.restaurant_id;

        IF v_station.id IS NOT NULL THEN
          v_route_found := true;
          v_station_dedup := v_station.id;
          v_expected_prep := COALESCE(v_oi.prep_time_minutes_snapshot, v_station.default_prep_minutes, v_settings.default_prep_minutes, 15);

          SELECT id INTO v_ticket_id
          FROM public.kitchen_tickets
          WHERE order_id = v_order.id AND station_dedup_key = v_station_dedup
          LIMIT 1;

          IF v_ticket_id IS NULL THEN
            INSERT INTO public.order_counters (restaurant_id, last_order_seq, last_session_seq, last_kot_seq)
            VALUES (v_order.restaurant_id, 0, 0, 1)
            ON CONFLICT (restaurant_id)
            DO UPDATE SET last_kot_seq = public.order_counters.last_kot_seq + 1
            RETURNING last_kot_seq INTO v_seq;

            v_kot_num := 'KOT-' || lpad(v_seq::text, 6, '0');

            INSERT INTO public.kitchen_tickets (
              restaurant_id, order_id, table_id, session_id, station_id, station_dedup_key,
              ticket_number, order_number_snapshot, table_label_snapshot, floor_section_snapshot,
              station_name_snapshot, station_color_snapshot, order_source, status, priority,
              is_fallback_unassigned, expected_prep_minutes, accepted_at
            )
            VALUES (
              v_order.restaurant_id, v_order.id, v_order.table_id, v_order.session_id, v_station.id, v_station_dedup,
              v_kot_num, v_order.order_number, COALESCE(v_tbl.display_name, 'Table'), v_floor_section,
              v_station.name, v_station.color_hex, v_order.source, 'QUEUED', 'NORMAL',
              false, v_expected_prep, COALESCE(v_order.accepted_at, timezone('utc', now()))
            )
            ON CONFLICT (order_id, station_dedup_key) DO NOTHING
            RETURNING id INTO v_ticket_id;

            IF v_ticket_id IS NOT NULL THEN
              v_created_count := v_created_count + 1;
              INSERT INTO public.kitchen_status_history (
                restaurant_id, ticket_id, event_kind, to_status, reason, metadata
              )
              VALUES (
                v_order.restaurant_id, v_ticket_id, 'TICKET_GENERATED', 'QUEUED',
                'Auto-generated via category default station',
                jsonb_build_object('stationName', v_station.name, 'orderNumber', v_order.order_number)
              );
            ELSE
              SELECT id INTO v_ticket_id
              FROM public.kitchen_tickets
              WHERE order_id = v_order.id AND station_dedup_key = v_station_dedup;
            END IF;
          END IF;

          INSERT INTO public.kitchen_ticket_items (
            restaurant_id, ticket_id, order_id, order_item_id, menu_item_id, station_id, station_dedup_key,
            item_name_snapshot, variant_name_snapshot, addons_summary_snapshot,
            allergens_snapshot, allergen_notes_snapshot, dietary_tags_snapshot,
            special_instructions, ordered_quantity, expected_prep_minutes
          )
          VALUES (
            v_order.restaurant_id, v_ticket_id, v_order.id, v_oi.id, v_oi.menu_item_id, v_station.id, v_station_dedup,
            v_oi.item_name_snapshot, v_oi.variant_name_snapshot, v_oi.addons_json,
            COALESCE(v_oi.allergens, '{}'::text[]), v_oi.allergen_notes,
            COALESCE(v_oi.dietary_tags::text[], '{}'::text[]),
            COALESCE(v_oi.special_instructions, v_order.customer_instructions),
            v_oi.quantity, v_expected_prep
          )
          ON CONFLICT (order_item_id, station_dedup_key) DO NOTHING;

          UPDATE public.kitchen_tickets
          SET expected_prep_minutes = GREATEST(expected_prep_minutes, v_expected_prep)
          WHERE id = v_ticket_id;
        END IF;
      END IF;
    END IF;

    -- 3. Default Fallback Station OR Unassigned Fallback Queue (never silently drop items!)
    IF NOT v_route_found THEN
      IF v_default_station.id IS NOT NULL THEN
        v_station_dedup := v_default_station.id;
        v_expected_prep := COALESCE(v_oi.prep_time_minutes_snapshot, v_default_station.default_prep_minutes, v_settings.default_prep_minutes, 15);
      ELSE
        v_had_fallback := true;
        v_station_dedup := v_zero_uuid;
        v_expected_prep := COALESCE(v_oi.prep_time_minutes_snapshot, v_settings.default_prep_minutes, 15);
      END IF;

      SELECT id INTO v_ticket_id
      FROM public.kitchen_tickets
      WHERE order_id = v_order.id AND station_dedup_key = v_station_dedup
      LIMIT 1;

      IF v_ticket_id IS NULL THEN
        INSERT INTO public.order_counters (restaurant_id, last_order_seq, last_session_seq, last_kot_seq)
        VALUES (v_order.restaurant_id, 0, 0, 1)
        ON CONFLICT (restaurant_id)
        DO UPDATE SET last_kot_seq = public.order_counters.last_kot_seq + 1
        RETURNING last_kot_seq INTO v_seq;

        v_kot_num := 'KOT-' || lpad(v_seq::text, 6, '0');

        INSERT INTO public.kitchen_tickets (
          restaurant_id, order_id, table_id, session_id, station_id, station_dedup_key,
          ticket_number, order_number_snapshot, table_label_snapshot, floor_section_snapshot,
          station_name_snapshot, station_color_snapshot, order_source, status, priority,
          is_fallback_unassigned, expected_prep_minutes, accepted_at
        )
        VALUES (
          v_order.restaurant_id,
          v_order.id,
          v_order.table_id,
          v_order.session_id,
          v_default_station.id,
          v_station_dedup,
          v_kot_num,
          v_order.order_number,
          COALESCE(v_tbl.display_name, 'Table'),
          v_floor_section,
          COALESCE(v_default_station.name, 'Unassigned Fallback Queue'),
          COALESCE(v_default_station.color_hex, '#F59E0B'),
          v_order.source,
          'QUEUED',
          'NORMAL',
          v_default_station.id IS NULL,
          v_expected_prep,
          COALESCE(v_order.accepted_at, timezone('utc', now()))
        )
        ON CONFLICT (order_id, station_dedup_key) DO NOTHING
        RETURNING id INTO v_ticket_id;

        IF v_ticket_id IS NOT NULL THEN
          v_created_count := v_created_count + 1;
          INSERT INTO public.kitchen_status_history (
            restaurant_id, ticket_id, event_kind, to_status, reason, metadata
          )
          VALUES (
            v_order.restaurant_id, v_ticket_id, 'TICKET_GENERATED', 'QUEUED',
            CASE WHEN v_default_station.id IS NOT NULL
              THEN 'Routed via restaurant default fallback station'
              ELSE 'Routed to Unassigned Fallback Queue (no active kitchen station mapped)'
            END,
            jsonb_build_object('orderNumber', v_order.order_number)
          );
        ELSE
          SELECT id INTO v_ticket_id
          FROM public.kitchen_tickets
          WHERE order_id = v_order.id AND station_dedup_key = v_station_dedup;
        END IF;
      END IF;

      INSERT INTO public.kitchen_ticket_items (
        restaurant_id, ticket_id, order_id, order_item_id, menu_item_id, station_id, station_dedup_key,
        item_name_snapshot, variant_name_snapshot, addons_summary_snapshot,
        allergens_snapshot, allergen_notes_snapshot, dietary_tags_snapshot,
        special_instructions, ordered_quantity, expected_prep_minutes
      )
      VALUES (
        v_order.restaurant_id,
        v_ticket_id,
        v_order.id,
        v_oi.id,
        v_oi.menu_item_id,
        v_default_station.id,
        v_station_dedup,
        v_oi.item_name_snapshot,
        v_oi.variant_name_snapshot,
        v_oi.addons_json,
        COALESCE(v_oi.allergens, '{}'::text[]),
        v_oi.allergen_notes,
        COALESCE(v_oi.dietary_tags::text[], '{}'::text[]),
        COALESCE(v_oi.special_instructions, v_order.customer_instructions),
        v_oi.quantity,
        v_expected_prep
      )
      ON CONFLICT (order_item_id, station_dedup_key) DO NOTHING;

      UPDATE public.kitchen_tickets
      SET expected_prep_minutes = GREATEST(expected_prep_minutes, v_expected_prep)
      WHERE id = v_ticket_id;
    END IF;
  END LOOP;

  IF v_created_count > 0 THEN
    INSERT INTO public.order_events (
      restaurant_id, order_id, session_id, table_id, event_type, actor_type, payload
    )
    VALUES (
      v_order.restaurant_id,
      v_order.id,
      v_order.session_id,
      v_order.table_id,
      'KOT_GENERATED',
      'SYSTEM',
      jsonb_build_object(
        'orderNumber', v_order.order_number,
        'ticketCount', v_created_count,
        'hadUnassignedFallback', v_had_fallback
      )
    );

    IF v_had_fallback THEN
      PERFORM public.day10_notify_restaurant_roles(
        v_order.restaurant_id,
        ARRAY['RESTAURANT_ADMIN', 'MANAGER', 'KITCHEN_STAFF']::public.user_role[],
        'Unassigned Station Route · ' || v_order.order_number,
        'Configure kitchen stations & menu routes. Items placed in Unassigned Fallback Queue.',
        'notify_new_order'
      );
    END IF;

    PERFORM public.day11_touch_food_ready_channel(v_order.restaurant_id);
  END IF;

  RETURN jsonb_build_object('generated', v_created_count, 'hadUnassignedFallback', v_had_fallback);
END;
$$;

REVOKE ALL ON FUNCTION public.day11_generate_kots_for_order(UUID) FROM PUBLIC, anon, authenticated;

-- 5. Order -> Kitchen Lifecycle Synchronization Trigger
CREATE OR REPLACE FUNCTION public.day11_on_order_update_sync_kitchen()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_kt RECORD;
  v_had_preparing BOOLEAN := false;
  v_reason TEXT;
  v_tbl_name TEXT;
BEGIN
  -- Auto-generate KOTs on order acceptance or when create_order_atomic finishes inserting order lines
  IF NEW.status IN ('ACCEPTED', 'CONFIRMED') THEN
    PERFORM public.day11_generate_kots_for_order(NEW.id);
  END IF;

  -- Mark READY / active KOTs completed once order is SERVED
  IF OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'SERVED' THEN
    FOR v_kt IN
      SELECT id, status
      FROM public.kitchen_tickets
      WHERE order_id = NEW.id
        AND restaurant_id = NEW.restaurant_id
        AND status IN ('QUEUED', 'PREPARING', 'READY')
      FOR UPDATE
    LOOP
      UPDATE public.kitchen_tickets
      SET
        status = 'COMPLETED',
        ready_at = COALESCE(ready_at, timezone('utc', now())),
        completed_at = COALESCE(completed_at, timezone('utc', now())),
        version = version + 1
      WHERE id = v_kt.id;

      INSERT INTO public.kitchen_status_history (
        restaurant_id, ticket_id, event_kind, from_status, to_status, reason
      )
      VALUES (
        NEW.restaurant_id, v_kt.id, 'TICKET_STATUS', v_kt.status::text, 'COMPLETED',
        'Order marked Served'
      );
    END LOOP;

    PERFORM public.day11_touch_food_ready_channel(NEW.restaurant_id);
  END IF;

  -- Safe Cancellation Synchronization (preserve historical records, notify kitchen if already preparing)
  IF OLD.status IS DISTINCT FROM NEW.status AND NEW.status IN ('CANCELLED', 'REJECTED') THEN
    v_reason := COALESCE(NULLIF(trim(COALESCE(NEW.cancellation_reason, '')), ''), NEW.rejection_reason, 'Order cancelled');

    FOR v_kt IN
      SELECT id, status, ticket_number, station_name_snapshot
      FROM public.kitchen_tickets
      WHERE order_id = NEW.id
        AND restaurant_id = NEW.restaurant_id
        AND status IN ('QUEUED', 'PREPARING', 'READY')
      FOR UPDATE
    LOOP
      IF v_kt.status = 'PREPARING' THEN
        v_had_preparing := true;
      END IF;

      UPDATE public.kitchen_ticket_items
      SET
        cancelled_quantity = ordered_quantity - ready_quantity,
        preparing_quantity = 0,
        status = 'CANCELLED',
        cancelled_at = COALESCE(cancelled_at, timezone('utc', now())),
        cancellation_reason = v_reason,
        version = version + 1
      WHERE ticket_id = v_kt.id
        AND status <> 'CANCELLED';

      UPDATE public.kitchen_tickets
      SET
        status = 'CANCELLED',
        cancelled_at = COALESCE(cancelled_at, timezone('utc', now())),
        cancellation_reason = v_reason,
        version = version + 1
      WHERE id = v_kt.id;

      INSERT INTO public.kitchen_status_history (
        restaurant_id, ticket_id, event_kind, from_status, to_status, reason
      )
      VALUES (
        NEW.restaurant_id, v_kt.id, 'ITEM_CANCELLED', v_kt.status::text, 'CANCELLED', v_reason
      );
    END LOOP;

    IF v_had_preparing THEN
      SELECT display_name INTO v_tbl_name FROM public.restaurant_tables WHERE id = NEW.table_id;
      PERFORM public.day10_notify_restaurant_roles(
        NEW.restaurant_id,
        ARRAY['KITCHEN_STAFF', 'MANAGER', 'RESTAURANT_ADMIN']::public.user_role[],
        'STOP PREP · ' || NEW.order_number || ' Cancelled',
        COALESCE(v_tbl_name, 'Table') || ': ' || v_reason,
        'notify_new_order'
      );
    END IF;

    PERFORM public.day11_touch_food_ready_channel(NEW.restaurant_id);
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status AND (NEW.status IN ('PREPARING', 'READY') OR OLD.status IN ('PREPARING', 'READY')) THEN
    PERFORM public.day11_touch_food_ready_channel(NEW.restaurant_id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_day11_kot_sync ON public.orders;
CREATE TRIGGER trg_orders_day11_kot_sync
  AFTER UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.day11_on_order_update_sync_kitchen();

-- Strengthen transition_order_status guard so an order with unfinished active KOT items cannot skip to READY
CREATE OR REPLACE FUNCTION public.day11_guard_order_ready_against_kots()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_unfinished INTEGER := 0;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'READY' THEN
    SELECT count(*) INTO v_unfinished
    FROM public.kitchen_ticket_items kti
    WHERE kti.restaurant_id = NEW.restaurant_id
      AND kti.order_id = NEW.id
      AND kti.status IN ('QUEUED', 'PREPARING');

    IF v_unfinished > 0 THEN
      RAISE EXCEPTION 'Cannot mark order % Ready while % item(s) are still Queued or Preparing in Kitchen',
        NEW.order_number, v_unfinished USING ERRCODE = '22023';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_day11_ready_guard ON public.orders;
CREATE TRIGGER trg_orders_day11_ready_guard
  BEFORE UPDATE OF status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.day11_guard_order_ready_against_kots();

-- 6. Staff RPCs: Kitchen Stations, Assignments & Menu Routing

CREATE OR REPLACE FUNCTION public.upsert_kitchen_station(
  p_restaurant_id UUID,
  p_station_id UUID DEFAULT NULL,
  p_name TEXT DEFAULT '',
  p_code TEXT DEFAULT '',
  p_description TEXT DEFAULT NULL,
  p_color_hex TEXT DEFAULT '#8B5CF6',
  p_display_order INTEGER DEFAULT 0,
  p_default_prep_minutes INTEGER DEFAULT 15,
  p_is_active BOOLEAN DEFAULT true,
  p_is_default_fallback BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_name TEXT := trim(COALESCE(p_name, ''));
  v_code TEXT := upper(regexp_replace(trim(COALESCE(p_code, '')), '[^A-Za-z0-9_-]+', '_', 'g'));
  v_color TEXT := upper(trim(COALESCE(p_color_hex, '#8B5CF6')));
  v_row public.kitchen_stations%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'kitchen.stations.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage kitchen stations' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 2 OR char_length(v_name) > 80 THEN
    RAISE EXCEPTION 'Station name must be 2 to 80 characters' USING ERRCODE = '22023';
  END IF;

  IF v_code !~ '^[A-Z0-9_-]{2,24}$' THEN
    RAISE EXCEPTION 'Station code must be 2 to 24 uppercase letters, numbers, underscores or hyphens' USING ERRCODE = '22023';
  END IF;

  IF v_color !~ '^#[0-9A-F]{6}$' THEN
    RAISE EXCEPTION 'Station color must be a valid hex value (#RRGGBB)' USING ERRCODE = '22023';
  END IF;

  IF COALESCE(p_is_default_fallback, false) THEN
    UPDATE public.kitchen_stations
    SET is_default_fallback = false
    WHERE restaurant_id = p_restaurant_id AND is_default_fallback = true;
  END IF;

  IF p_station_id IS NULL THEN
    INSERT INTO public.kitchen_stations (
      restaurant_id, name, code, description, color_hex,
      display_order, default_prep_minutes, is_active, is_default_fallback
    )
    VALUES (
      p_restaurant_id, v_name, v_code, NULLIF(trim(COALESCE(p_description, '')), ''),
      v_color, GREATEST(0, COALESCE(p_display_order, 0)),
      LEAST(180, GREATEST(1, COALESCE(p_default_prep_minutes, 15))),
      COALESCE(p_is_active, true), COALESCE(p_is_default_fallback, false)
    )
    RETURNING * INTO v_row;

    PERFORM public.record_audit_log(
      p_restaurant_id, auth.uid(), 'KITCHEN_STATION_CREATED', 'kitchen_station', v_row.id,
      NULL, jsonb_build_object('name', v_name, 'code', v_code)
    );
  ELSE
    UPDATE public.kitchen_stations
    SET
      name = v_name,
      code = v_code,
      description = NULLIF(trim(COALESCE(p_description, '')), ''),
      color_hex = v_color,
      display_order = GREATEST(0, COALESCE(p_display_order, display_order)),
      default_prep_minutes = LEAST(180, GREATEST(1, COALESCE(p_default_prep_minutes, default_prep_minutes))),
      is_active = COALESCE(p_is_active, is_active),
      is_default_fallback = COALESCE(p_is_default_fallback, is_default_fallback),
      version = version + 1
    WHERE id = p_station_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
    RETURNING * INTO v_row;

    IF v_row.id IS NULL THEN
      RAISE EXCEPTION 'Kitchen station not found or archived' USING ERRCODE = 'P0002';
    END IF;

    PERFORM public.record_audit_log(
      p_restaurant_id, auth.uid(), 'KITCHEN_STATION_UPDATED', 'kitchen_station', v_row.id,
      NULL, jsonb_build_object('name', v_name, 'code', v_code)
    );
  END IF;

  IF v_row.is_default_fallback THEN
    INSERT INTO public.kitchen_settings (restaurant_id, default_station_id)
    VALUES (p_restaurant_id, v_row.id)
    ON CONFLICT (restaurant_id) DO UPDATE SET default_station_id = v_row.id;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_kitchen_station(UUID, UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER, BOOLEAN, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_kitchen_station(UUID, UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER, BOOLEAN, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_or_restore_kitchen_station(
  p_restaurant_id UUID,
  p_station_id UUID,
  p_action TEXT, -- 'ARCHIVE' | 'RESTORE'
  p_reassign_to_station_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_station public.kitchen_stations%ROWTYPE;
  v_target public.kitchen_stations%ROWTYPE;
  v_act TEXT := upper(trim(COALESCE(p_action, '')));
  v_kt RECORD;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'kitchen.stations.manage') THEN
    RAISE EXCEPTION 'Unauthorized to archive or restore kitchen stations' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_station
  FROM public.kitchen_stations
  WHERE id = p_station_id AND restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_station.id IS NULL THEN
    RAISE EXCEPTION 'Kitchen station not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_act = 'RESTORE' THEN
    UPDATE public.kitchen_stations
    SET deleted_at = NULL, is_active = true, version = version + 1
    WHERE id = v_station.id
    RETURNING * INTO v_station;

    PERFORM public.record_audit_log(
      p_restaurant_id, auth.uid(), 'KITCHEN_STATION_RESTORED', 'kitchen_station', v_station.id, NULL, '{}'::jsonb
    );
    RETURN to_jsonb(v_station);
  END IF;

  IF v_act <> 'ARCHIVE' THEN
    RAISE EXCEPTION 'Action must be ARCHIVE or RESTORE' USING ERRCODE = '22023';
  END IF;

  IF p_reassign_to_station_id IS NOT NULL THEN
    IF p_reassign_to_station_id = p_station_id THEN
      RAISE EXCEPTION 'Cannot reassign active tickets to the station being archived' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_target
    FROM public.kitchen_stations
    WHERE id = p_reassign_to_station_id
      AND restaurant_id = p_restaurant_id
      AND deleted_at IS NULL
      AND is_active = true;
    IF v_target.id IS NULL THEN
      RAISE EXCEPTION 'Target reassignment station must be active and belong to this restaurant' USING ERRCODE = '23503';
    END IF;

    -- Reassign any active tickets & their items safely when order doesn't already have target station ticket
    FOR v_kt IN
      SELECT * FROM public.kitchen_tickets
      WHERE restaurant_id = p_restaurant_id
        AND station_id = p_station_id
        AND status IN ('QUEUED', 'PREPARING', 'READY')
      FOR UPDATE
    LOOP
      IF EXISTS (
        SELECT 1 FROM public.kitchen_tickets kt2
        WHERE kt2.order_id = v_kt.order_id AND kt2.station_dedup_key = v_target.id
      ) THEN
        -- Move ticket items directly into target station's existing ticket for same order
        UPDATE public.kitchen_ticket_items
        SET ticket_id = (
              SELECT id FROM public.kitchen_tickets kt3
              WHERE kt3.order_id = v_kt.order_id AND kt3.station_dedup_key = v_target.id LIMIT 1
            ),
            station_id = v_target.id,
            station_dedup_key = v_target.id,
            version = version + 1
        WHERE ticket_id = v_kt.id;

        UPDATE public.kitchen_tickets
        SET status = 'CANCELLED', cancelled_at = timezone('utc', now()), cancellation_reason = 'Merged into ' || v_target.name, version = version + 1
        WHERE id = v_kt.id;
      ELSE
        UPDATE public.kitchen_ticket_items
        SET station_id = v_target.id, station_dedup_key = v_target.id, version = version + 1
        WHERE ticket_id = v_kt.id;

        UPDATE public.kitchen_tickets
        SET
          station_id = v_target.id,
          station_dedup_key = v_target.id,
          station_name_snapshot = v_target.name,
          station_color_snapshot = v_target.color_hex,
          is_fallback_unassigned = false,
          version = version + 1
        WHERE id = v_kt.id;

        INSERT INTO public.kitchen_status_history (
          restaurant_id, ticket_id, event_kind, changed_by, reason, metadata
        )
        VALUES (
          p_restaurant_id, v_kt.id, 'STATION_REASSIGNED', auth.uid(),
          'Reassigned prior to archiving ' || v_station.name,
          jsonb_build_object('fromStation', v_station.name, 'toStation', v_target.name)
        );
      END IF;
    END LOOP;

    -- Re-point category defaults & item routes smoothly
    UPDATE public.menu_categories
    SET default_kitchen_station_id = v_target.id
    WHERE restaurant_id = p_restaurant_id AND default_kitchen_station_id = p_station_id;

    UPDATE public.menu_item_station_routes
    SET station_id = v_target.id
    WHERE restaurant_id = p_restaurant_id AND station_id = p_station_id
      AND NOT EXISTS (
        SELECT 1 FROM public.menu_item_station_routes r2
        WHERE r2.restaurant_id = p_restaurant_id AND r2.menu_item_id = menu_item_station_routes.menu_item_id AND r2.station_id = v_target.id
      );

    DELETE FROM public.menu_item_station_routes
    WHERE restaurant_id = p_restaurant_id AND station_id = p_station_id;
  END IF;

  UPDATE public.kitchen_stations
  SET deleted_at = timezone('utc', now()), is_active = false, is_default_fallback = false, version = version + 1
  WHERE id = v_station.id
  RETURNING * INTO v_station;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'KITCHEN_STATION_ARCHIVED', 'kitchen_station', v_station.id,
    NULL, jsonb_build_object('reassignedTo', p_reassign_to_station_id)
  );

  RETURN to_jsonb(v_station);
END;
$$;

REVOKE ALL ON FUNCTION public.archive_or_restore_kitchen_station(UUID, UUID, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archive_or_restore_kitchen_station(UUID, UUID, TEXT, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_kitchen_station_members(
  p_restaurant_id UUID,
  p_station_id UUID,
  p_members JSONB -- [{ userId, isLead }]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_entry JSONB;
  v_uid UUID;
  v_lead BOOLEAN;
  v_count INTEGER := 0;
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'kitchen.stations.manage')
    OR public.has_permission(p_restaurant_id, 'kitchen.assign')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to assign staff to kitchen stations' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.kitchen_stations
    WHERE id = p_station_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Kitchen station not found' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.kitchen_station_members
  WHERE restaurant_id = p_restaurant_id AND station_id = p_station_id;

  IF p_members IS NOT NULL AND jsonb_typeof(p_members) = 'array' THEN
    FOR v_entry IN SELECT value FROM jsonb_array_elements(p_members)
    LOOP
      v_uid := (v_entry->>'userId')::uuid;
      v_lead := COALESCE((v_entry->>'isLead')::boolean, false);

      IF NOT EXISTS (
        SELECT 1 FROM public.restaurant_members rm
        WHERE rm.restaurant_id = p_restaurant_id
          AND rm.user_id = v_uid
          AND rm.is_active = true
      ) THEN
        RAISE EXCEPTION 'Staff user % is not an active member of this restaurant', v_uid USING ERRCODE = '23503';
      END IF;

      INSERT INTO public.kitchen_station_members (
        restaurant_id, station_id, user_id, is_lead, is_active, assigned_by
      )
      VALUES (p_restaurant_id, p_station_id, v_uid, v_lead, true, auth.uid())
      ON CONFLICT (restaurant_id, station_id, user_id)
      DO UPDATE SET is_lead = v_lead, is_active = true, assigned_by = auth.uid();

      v_count := v_count + 1;
    END LOOP;
  END IF;

  RETURN jsonb_build_object('assignedCount', v_count);
END;
$$;

REVOKE ALL ON FUNCTION public.set_kitchen_station_members(UUID, UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_kitchen_station_members(UUID, UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_menu_category_kitchen_station(
  p_restaurant_id UUID,
  p_category_id UUID,
  p_station_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'menu.manage')
    OR public.has_permission(p_restaurant_id, 'kitchen.stations.manage')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to map category kitchen stations' USING ERRCODE = '42501';
  END IF;

  IF p_station_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.kitchen_stations
    WHERE id = p_station_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Kitchen station does not belong to this restaurant' USING ERRCODE = '23503';
  END IF;

  UPDATE public.menu_categories
  SET default_kitchen_station_id = p_station_id, version = version + 1
  WHERE id = p_category_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Menu category not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object('categoryId', p_category_id, 'stationId', p_station_id);
END;
$$;

REVOKE ALL ON FUNCTION public.set_menu_category_kitchen_station(UUID, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_menu_category_kitchen_station(UUID, UUID, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_menu_item_station_routes(
  p_restaurant_id UUID,
  p_menu_item_id UUID,
  p_routes JSONB -- [{ stationId, isPrimary, prepTimeOverrideMinutes, sortOrder }]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_entry JSONB;
  v_station_id UUID;
  v_idx INTEGER := 0;
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'menu.manage')
    OR public.has_permission(p_restaurant_id, 'kitchen.stations.manage')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to update item kitchen station routing' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.menu_items
    WHERE id = p_menu_item_id AND restaurant_id = p_restaurant_id
  ) THEN
    RAISE EXCEPTION 'Menu item does not belong to this restaurant' USING ERRCODE = '23503';
  END IF;

  DELETE FROM public.menu_item_station_routes
  WHERE restaurant_id = p_restaurant_id AND menu_item_id = p_menu_item_id;

  IF p_routes IS NOT NULL AND jsonb_typeof(p_routes) = 'array' THEN
    FOR v_entry IN SELECT value FROM jsonb_array_elements(p_routes)
    LOOP
      v_station_id := (v_entry->>'stationId')::uuid;
      IF NOT EXISTS (
        SELECT 1 FROM public.kitchen_stations
        WHERE id = v_station_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
      ) THEN
        RAISE EXCEPTION 'Kitchen station % does not belong to this restaurant', v_station_id USING ERRCODE = '23503';
      END IF;

      INSERT INTO public.menu_item_station_routes (
        restaurant_id, menu_item_id, station_id, is_primary, prep_time_override_minutes, sort_order
      )
      VALUES (
        p_restaurant_id,
        p_menu_item_id,
        v_station_id,
        CASE WHEN v_idx = 0 THEN true ELSE COALESCE((v_entry->>'isPrimary')::boolean, false) END,
        NULLIF(v_entry->>'prepTimeOverrideMinutes', '')::integer,
        COALESCE((v_entry->>'sortOrder')::integer, v_idx)
      )
      ON CONFLICT (restaurant_id, menu_item_id, station_id) DO NOTHING;
      v_idx := v_idx + 1;
    END LOOP;
  END IF;

  RETURN jsonb_build_object('routeCount', v_idx);
END;
$$;

REVOKE ALL ON FUNCTION public.set_menu_item_station_routes(UUID, UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_menu_item_station_routes(UUID, UUID, JSONB) TO authenticated;

-- 7. Kitchen Settings RPC (with opaque token generation for Food-Ready Display)
CREATE OR REPLACE FUNCTION public.update_kitchen_settings(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_existing public.kitchen_settings%ROWTYPE;
  v_default_station UUID := NULLIF(COALESCE(p_payload->>'defaultStationId', ''), '')::uuid;
  v_density TEXT := upper(trim(COALESCE(p_payload->>'ticketDisplayDensity', 'COMFORTABLE')));
  v_prep INTEGER := LEAST(180, GREATEST(1, COALESCE((p_payload->>'defaultPrepMinutes')::integer, 15)));
  v_warn INTEGER := LEAST(180, GREATEST(1, COALESCE((p_payload->>'delayWarningMinutes')::integer, 12)));
  v_urgent INTEGER := LEAST(240, GREATEST(v_warn + 1, COALESCE((p_payload->>'urgentDelayMinutes')::integer, 20)));
  v_sound BOOLEAN := COALESCE((p_payload->>'soundAlertsEnabled')::boolean, true);
  v_autoprint BOOLEAN := COALESCE((p_payload->>'autoPrintOnAccept')::boolean, false);
  v_paper TEXT := COALESCE(NULLIF(trim(COALESCE(p_payload->>'defaultPaperSize', '')), ''), '80mm');
  v_routing public.kitchen_routing_mode := COALESCE(
    NULLIF(trim(COALESCE(p_payload->>'routingMode', '')), ''),
    'ITEM_THEN_CATEGORY_THEN_FALLBACK'
  )::public.kitchen_routing_mode;
  v_food_ready BOOLEAN := COALESCE((p_payload->>'foodReadyDisplayEnabled')::boolean, false);
  v_regen_token BOOLEAN := COALESCE((p_payload->>'regenerateFoodReadyToken')::boolean, false);
  v_theme TEXT := lower(trim(COALESCE(p_payload->>'kitchenThemePreference', 'orbit-dark')));
  v_token TEXT;
  v_channel TEXT;
  v_saved public.kitchen_settings%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'kitchen.settings.manage') THEN
    RAISE EXCEPTION 'Unauthorized to update kitchen settings' USING ERRCODE = '42501';
  END IF;

  IF v_default_station IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.kitchen_stations
    WHERE id = v_default_station AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Default station does not belong to this restaurant' USING ERRCODE = '23503';
  END IF;

  SELECT * INTO v_existing FROM public.kitchen_settings WHERE restaurant_id = p_restaurant_id;

  v_token := v_existing.food_ready_token;
  v_channel := v_existing.food_ready_channel_key;

  IF (v_food_ready AND (v_token IS NULL OR v_channel IS NULL)) OR v_regen_token THEN
    v_token := translate(encode(gen_random_bytes(24), 'base64'), '+/=', '_-');
    v_channel := encode(digest(p_restaurant_id::text || '::kds_ready::' || encode(gen_random_bytes(16), 'hex'), 'sha256'), 'hex');
  END IF;

  INSERT INTO public.kitchen_settings (
    restaurant_id, default_station_id, ticket_display_density, default_prep_minutes,
    delay_warning_minutes, urgent_delay_minutes, sound_alerts_enabled, auto_print_on_accept,
    default_paper_size, routing_mode, food_ready_display_enabled,
    food_ready_token, food_ready_channel_key, kitchen_theme_preference
  )
  VALUES (
    p_restaurant_id, v_default_station, v_density, v_prep,
    v_warn, v_urgent, v_sound, v_autoprint,
    v_paper, v_routing, v_food_ready,
    v_token, v_channel, v_theme
  )
  ON CONFLICT (restaurant_id) DO UPDATE
  SET
    default_station_id = v_default_station,
    ticket_display_density = v_density,
    default_prep_minutes = v_prep,
    delay_warning_minutes = v_warn,
    urgent_delay_minutes = v_urgent,
    sound_alerts_enabled = v_sound,
    auto_print_on_accept = v_autoprint,
    default_paper_size = v_paper,
    routing_mode = v_routing,
    food_ready_display_enabled = v_food_ready,
    food_ready_token = v_token,
    food_ready_channel_key = v_channel,
    kitchen_theme_preference = v_theme,
    version = public.kitchen_settings.version + 1
  RETURNING * INTO v_saved;

  IF v_channel IS NOT NULL THEN
    INSERT INTO public.public_food_ready_signals (channel_key, revision)
    VALUES (v_channel, 1)
    ON CONFLICT (channel_key) DO UPDATE SET revision = public.public_food_ready_signals.revision + 1;
  END IF;

  PERFORM public.record_audit_log(
    p_restaurant_id, auth.uid(), 'KITCHEN_SETTINGS_UPDATED', 'kitchen_settings', p_restaurant_id,
    NULL, jsonb_build_object('routingMode', v_routing::text, 'foodReadyEnabled', v_food_ready)
  );

  RETURN to_jsonb(v_saved);
END;
$$;

REVOKE ALL ON FUNCTION public.update_kitchen_settings(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_kitchen_settings(UUID, JSONB) TO authenticated;

-- 8. Live Kitchen Operations RPCs (Chef Assignment, Priority, Item Prep, Ticket Bump & KOT Printing)

CREATE OR REPLACE FUNCTION public.assign_kitchen_ticket_chef(
  p_restaurant_id UUID,
  p_ticket_id UUID,
  p_chef_user_id UUID DEFAULT NULL,
  p_expected_version INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ticket public.kitchen_tickets%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'kitchen.assign') THEN
    RAISE EXCEPTION 'Unauthorized to assign chefs to kitchen tickets' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ticket
  FROM public.kitchen_tickets
  WHERE id = p_ticket_id AND restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_ticket.id IS NULL THEN
    RAISE EXCEPTION 'Kitchen ticket not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_expected_version IS NOT NULL AND v_ticket.version <> p_expected_version THEN
    RAISE EXCEPTION 'CONCURRENCY_CONFLICT: Ticket % was updated by another staff member', v_ticket.ticket_number USING ERRCODE = '40001';
  END IF;

  IF v_ticket.status IN ('COMPLETED', 'CANCELLED') THEN
    RAISE EXCEPTION 'Cannot reassign completed or cancelled kitchen ticket' USING ERRCODE = '22023';
  END IF;

  IF p_chef_user_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.restaurant_members rm
    WHERE rm.restaurant_id = p_restaurant_id AND rm.user_id = p_chef_user_id AND rm.is_active = true
  ) THEN
    RAISE EXCEPTION 'Assigned chef does not belong to this restaurant' USING ERRCODE = '23503';
  END IF;

  UPDATE public.kitchen_tickets
  SET assigned_chef_id = p_chef_user_id, version = version + 1
  WHERE id = v_ticket.id
  RETURNING * INTO v_ticket;

  INSERT INTO public.kitchen_status_history (
    restaurant_id, ticket_id, event_kind, changed_by, metadata
  )
  VALUES (
    p_restaurant_id, v_ticket.id, 'CHEF_ASSIGNED', auth.uid(),
    jsonb_build_object('assignedChefId', p_chef_user_id)
  );

  INSERT INTO public.order_events (
    restaurant_id, order_id, session_id, table_id, event_type, actor_user_id, actor_type, payload
  )
  VALUES (
    p_restaurant_id, v_ticket.order_id, v_ticket.session_id, v_ticket.table_id,
    'KOT_ASSIGNMENT_CHANGED', auth.uid(), 'STAFF',
    jsonb_build_object('ticketId', v_ticket.id, 'ticketNumber', v_ticket.ticket_number, 'assignedChefId', p_chef_user_id)
  );

  IF p_chef_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (restaurant_id, recipient_user_id, channel, title, body)
    VALUES (
      p_restaurant_id,
      p_chef_user_id,
      'IN_APP'::public.notification_channel,
      'Ticket Assigned · ' || v_ticket.ticket_number,
      v_ticket.table_label_snapshot || ' · ' || v_ticket.station_name_snapshot
    );
  END IF;

  RETURN to_jsonb(v_ticket);
END;
$$;

REVOKE ALL ON FUNCTION public.assign_kitchen_ticket_chef(UUID, UUID, UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_kitchen_ticket_chef(UUID, UUID, UUID, INTEGER) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_kitchen_ticket_priority(
  p_restaurant_id UUID,
  p_ticket_id UUID,
  p_priority public.kitchen_priority,
  p_reason TEXT DEFAULT NULL,
  p_expected_version INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ticket public.kitchen_tickets%ROWTYPE;
  v_from public.kitchen_priority;
  v_clean_reason TEXT := NULLIF(trim(COALESCE(p_reason, '')), '');
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'kitchen.priority.update') THEN
    RAISE EXCEPTION 'Unauthorized to change ticket priority' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ticket
  FROM public.kitchen_tickets
  WHERE id = p_ticket_id AND restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_ticket.id IS NULL THEN
    RAISE EXCEPTION 'Kitchen ticket not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_expected_version IS NOT NULL AND v_ticket.version <> p_expected_version THEN
    RAISE EXCEPTION 'CONCURRENCY_CONFLICT: Ticket % was modified concurrently', v_ticket.ticket_number USING ERRCODE = '40001';
  END IF;

  IF v_ticket.status IN ('COMPLETED', 'CANCELLED') THEN
    RAISE EXCEPTION 'Cannot update priority of % ticket', v_ticket.status USING ERRCODE = '22023';
  END IF;

  v_from := v_ticket.priority;
  IF (p_priority IN ('HIGH', 'URGENT') AND v_from IS DISTINCT FROM p_priority) AND v_clean_reason IS NULL THEN
    RAISE EXCEPTION 'A reason is required when escalating kitchen priority' USING ERRCODE = '22023';
  END IF;

  UPDATE public.kitchen_tickets
  SET priority = p_priority, priority_reason = v_clean_reason, version = version + 1
  WHERE id = v_ticket.id
  RETURNING * INTO v_ticket;

  INSERT INTO public.kitchen_status_history (
    restaurant_id, ticket_id, event_kind, from_priority, to_priority, changed_by, reason
  )
  VALUES (
    p_restaurant_id, v_ticket.id, 'PRIORITY_CHANGED', v_from::text, p_priority::text, auth.uid(), v_clean_reason
  );

  INSERT INTO public.order_events (
    restaurant_id, order_id, session_id, table_id, event_type, actor_user_id, actor_type, payload
  )
  VALUES (
    p_restaurant_id, v_ticket.order_id, v_ticket.session_id, v_ticket.table_id,
    'KOT_PRIORITY_CHANGED', auth.uid(), 'STAFF',
    jsonb_build_object(
      'ticketId', v_ticket.id, 'ticketNumber', v_ticket.ticket_number,
      'fromPriority', v_from::text, 'toPriority', p_priority::text, 'reason', v_clean_reason
    )
  );

  RETURN to_jsonb(v_ticket);
END;
$$;

REVOKE ALL ON FUNCTION public.update_kitchen_ticket_priority(UUID, UUID, public.kitchen_priority, TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_kitchen_ticket_priority(UUID, UUID, public.kitchen_priority, TEXT, INTEGER) TO authenticated;

-- Individual & Partial-Quantity Item Preparation RPC
CREATE OR REPLACE FUNCTION public.advance_kitchen_item_status(
  p_restaurant_id UUID,
  p_ticket_item_id UUID,
  p_target_status public.kitchen_item_status,
  p_delta_quantity INTEGER DEFAULT NULL,
  p_expected_version INTEGER DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item public.kitchen_ticket_items%ROWTYPE;
  v_ticket public.kitchen_tickets%ROWTYPE;
  v_from_status public.kitchen_item_status;
  v_remaining_queued INTEGER;
  v_remaining_completable INTEGER;
  v_move_qty INTEGER;
  v_new_prep INTEGER;
  v_new_ready INTEGER;
  v_next_status public.kitchen_item_status;
  v_assigned_waiter UUID;
  v_clean_reason TEXT := NULLIF(trim(COALESCE(p_reason, '')), '');
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'kitchen.update') THEN
    RAISE EXCEPTION 'Unauthorized to update kitchen item preparation' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_item
  FROM public.kitchen_ticket_items
  WHERE id = p_ticket_item_id AND restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Kitchen ticket item not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_expected_version IS NOT NULL AND v_item.version <> p_expected_version THEN
    RAISE EXCEPTION 'CONCURRENCY_CONFLICT: Item "%" was updated concurrently', v_item.item_name_snapshot USING ERRCODE = '40001';
  END IF;

  SELECT * INTO v_ticket FROM public.kitchen_tickets WHERE id = v_item.ticket_id;

  IF v_item.status = 'CANCELLED' OR v_ticket.status IN ('CANCELLED', 'COMPLETED') THEN
    RAISE EXCEPTION 'Cancelled or completed kitchen items cannot be transitioned without an order correction' USING ERRCODE = '22023';
  END IF;

  v_from_status := v_item.status;

  IF p_target_status = 'PREPARING' THEN
    v_remaining_queued := v_item.ordered_quantity - v_item.cancelled_quantity - v_item.ready_quantity - v_item.preparing_quantity;
    IF v_remaining_queued <= 0 THEN
      RAISE EXCEPTION 'No queued portions remain to start for "%"', v_item.item_name_snapshot USING ERRCODE = '22023';
    END IF;
    v_move_qty := COALESCE(p_delta_quantity, v_remaining_queued);
    IF v_move_qty < 1 OR v_move_qty > v_remaining_queued THEN
      RAISE EXCEPTION 'Quantity must be between 1 and % remaining queued portions', v_remaining_queued USING ERRCODE = '22023';
    END IF;
    v_new_prep := v_item.preparing_quantity + v_move_qty;
    v_new_ready := v_item.ready_quantity;
    v_next_status := 'PREPARING';
  ELSIF p_target_status = 'READY' THEN
    v_remaining_completable := v_item.ordered_quantity - v_item.cancelled_quantity - v_item.ready_quantity;
    IF v_remaining_completable <= 0 THEN
      RAISE EXCEPTION 'All portions of "%" are already ready', v_item.item_name_snapshot USING ERRCODE = '22023';
    END IF;
    v_move_qty := COALESCE(p_delta_quantity, v_remaining_completable);
    IF v_move_qty < 1 OR v_move_qty > v_remaining_completable THEN
      RAISE EXCEPTION 'Quantity ready cannot exceed % remaining ordered portions', v_remaining_completable USING ERRCODE = '22023';
    END IF;
    v_new_ready := v_item.ready_quantity + v_move_qty;
    v_new_prep := LEAST(v_item.preparing_quantity, GREATEST(0, v_item.ordered_quantity - v_item.cancelled_quantity - v_new_ready));
    IF v_new_ready = (v_item.ordered_quantity - v_item.cancelled_quantity) THEN
      v_next_status := 'READY';
    ELSE
      -- Partial ready keeps item active in PREPARING until final portion finishes
      v_next_status := 'PREPARING';
    END IF;
  ELSE
    RAISE EXCEPTION 'Use order cancellation workflow to cancel kitchen items' USING ERRCODE = '22023';
  END IF;

  UPDATE public.kitchen_ticket_items
  SET
    preparing_quantity = v_new_prep,
    ready_quantity = v_new_ready,
    status = v_next_status,
    started_at = CASE WHEN v_next_status IN ('PREPARING', 'READY') THEN COALESCE(started_at, timezone('utc', now())) ELSE started_at END,
    ready_at = CASE WHEN v_next_status = 'READY' THEN timezone('utc', now()) ELSE ready_at END,
    updated_by = auth.uid(),
    version = version + 1
  WHERE id = v_item.id
  RETURNING * INTO v_item;

  INSERT INTO public.kitchen_status_history (
    restaurant_id, ticket_id, ticket_item_id, event_kind, from_status, to_status,
    quantity_delta, changed_by, reason
  )
  VALUES (
    p_restaurant_id, v_item.ticket_id, v_item.id, 'ITEM_STATUS',
    v_from_status::text, v_item.status::text, v_move_qty, auth.uid(), v_clean_reason
  );

  -- Announce individual ready item cleanly without altering overall order status prematurely
  IF p_target_status = 'READY' THEN
    SELECT assigned_staff_id INTO v_assigned_waiter FROM public.table_sessions WHERE id = v_ticket.session_id;
    INSERT INTO public.order_events (
      restaurant_id, order_id, session_id, table_id, event_type, actor_user_id, actor_type, payload
    )
    VALUES (
      p_restaurant_id, v_ticket.order_id, v_ticket.session_id, v_ticket.table_id,
      'KOT_ITEM_READY', auth.uid(), 'STAFF',
      jsonb_build_object(
        'ticketId', v_ticket.id,
        'ticketNumber', v_ticket.ticket_number,
        'itemName', v_item.item_name_snapshot,
        'readyQty', v_move_qty,
        'assignedWaiterId', v_assigned_waiter
      )
    );
  END IF;

  PERFORM public.day11_sync_ticket_and_order_state(v_item.ticket_id, auth.uid());

  RETURN to_jsonb(v_item);
END;
$$;

REVOKE ALL ON FUNCTION public.advance_kitchen_item_status(UUID, UUID, public.kitchen_item_status, INTEGER, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.advance_kitchen_item_status(UUID, UUID, public.kitchen_item_status, INTEGER, INTEGER, TEXT) TO authenticated;

-- Ticket-level Bulk Bump RPC (Start All -> PREPARING, Finish All -> READY, Bump -> COMPLETED after SERVED)
CREATE OR REPLACE FUNCTION public.transition_kitchen_ticket_status(
  p_restaurant_id UUID,
  p_ticket_id UUID,
  p_target_status public.kitchen_ticket_status,
  p_expected_version INTEGER DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ticket public.kitchen_tickets%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_it public.kitchen_ticket_items%ROWTYPE;
  v_from public.kitchen_ticket_status;
  v_clean_reason TEXT := NULLIF(trim(COALESCE(p_reason, '')), '');
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'kitchen.update') THEN
    RAISE EXCEPTION 'Unauthorized to transition kitchen ticket' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ticket
  FROM public.kitchen_tickets
  WHERE id = p_ticket_id AND restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_ticket.id IS NULL THEN
    RAISE EXCEPTION 'Kitchen ticket not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_expected_version IS NOT NULL AND v_ticket.version <> p_expected_version THEN
    RAISE EXCEPTION 'CONCURRENCY_CONFLICT: Ticket % was updated concurrently', v_ticket.ticket_number USING ERRCODE = '40001';
  END IF;

  IF v_ticket.status IN ('CANCELLED', 'COMPLETED') THEN
    RAISE EXCEPTION 'Ticket % is % and cannot transition', v_ticket.ticket_number, v_ticket.status USING ERRCODE = '22023';
  END IF;

  v_from := v_ticket.status;

  IF p_target_status = 'PREPARING' THEN
    IF v_from NOT IN ('QUEUED', 'PREPARING') THEN
      RAISE EXCEPTION 'Cannot move % ticket to Preparing', v_from USING ERRCODE = '22023';
    END IF;
    FOR v_it IN
      SELECT * FROM public.kitchen_ticket_items
      WHERE ticket_id = v_ticket.id AND status = 'QUEUED' FOR UPDATE
    LOOP
      UPDATE public.kitchen_ticket_items
      SET
        preparing_quantity = GREATEST(preparing_quantity, ordered_quantity - cancelled_quantity - ready_quantity),
        status = 'PREPARING',
        started_at = COALESCE(started_at, timezone('utc', now())),
        updated_by = auth.uid(),
        version = version + 1
      WHERE id = v_it.id;

      INSERT INTO public.kitchen_status_history (
        restaurant_id, ticket_id, ticket_item_id, event_kind, from_status, to_status, changed_by, reason
      )
      VALUES (
        p_restaurant_id, v_ticket.id, v_it.id, 'ITEM_STATUS', 'QUEUED', 'PREPARING', auth.uid(), v_clean_reason
      );
    END LOOP;
    PERFORM public.day11_sync_ticket_and_order_state(v_ticket.id, auth.uid());
  ELSIF p_target_status = 'READY' THEN
    IF v_from NOT IN ('QUEUED', 'PREPARING') THEN
      RAISE EXCEPTION 'Ticket must be Queued or Preparing to mark Ready' USING ERRCODE = '22023';
    END IF;
    FOR v_it IN
      SELECT * FROM public.kitchen_ticket_items
      WHERE ticket_id = v_ticket.id AND status IN ('QUEUED', 'PREPARING') FOR UPDATE
    LOOP
      UPDATE public.kitchen_ticket_items
      SET
        ready_quantity = ordered_quantity - cancelled_quantity,
        preparing_quantity = 0,
        status = 'READY',
        started_at = COALESCE(started_at, timezone('utc', now())),
        ready_at = COALESCE(ready_at, timezone('utc', now())),
        updated_by = auth.uid(),
        version = version + 1
      WHERE id = v_it.id;

      INSERT INTO public.kitchen_status_history (
        restaurant_id, ticket_id, ticket_item_id, event_kind, from_status, to_status, changed_by, reason
      )
      VALUES (
        p_restaurant_id, v_ticket.id, v_it.id, 'ITEM_STATUS', v_it.status::text, 'READY', auth.uid(), v_clean_reason
      );
    END LOOP;
    PERFORM public.day11_sync_ticket_and_order_state(v_ticket.id, auth.uid());
  ELSIF p_target_status = 'COMPLETED' THEN
    IF v_from <> 'READY' THEN
      RAISE EXCEPTION 'Only Ready tickets can be cleared to Completed' USING ERRCODE = '22023';
    END IF;
    -- Bumping a READY ticket archives it from the live board WITHOUT altering orders.status -> SERVED
    SELECT * INTO v_order FROM public.orders WHERE id = v_ticket.order_id;
    UPDATE public.kitchen_tickets
    SET status = 'COMPLETED', completed_at = timezone('utc', now()), version = version + 1
    WHERE id = v_ticket.id;

    INSERT INTO public.kitchen_status_history (
      restaurant_id, ticket_id, event_kind, from_status, to_status, changed_by, reason
    )
    VALUES (
      p_restaurant_id, v_ticket.id, 'TICKET_STATUS', v_from::text, 'COMPLETED', auth.uid(),
      COALESCE(v_clean_reason, 'Cleared from ready pass')
    );
  ELSE
    RAISE EXCEPTION 'Unsupported target status % for kitchen ticket transition', p_target_status USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_ticket FROM public.kitchen_tickets WHERE id = p_ticket_id;
  RETURN to_jsonb(v_ticket);
END;
$$;

REVOKE ALL ON FUNCTION public.transition_kitchen_ticket_status(UUID, UUID, public.kitchen_ticket_status, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transition_kitchen_ticket_status(UUID, UUID, public.kitchen_ticket_status, INTEGER, TEXT) TO authenticated;

-- Record KOT Print / Reprint audit event
CREATE OR REPLACE FUNCTION public.record_kitchen_print_job(
  p_restaurant_id UUID,
  p_ticket_id UUID,
  p_paper_size TEXT DEFAULT '80mm',
  p_status TEXT DEFAULT 'PRINTED',
  p_error_message TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ticket public.kitchen_tickets%ROWTYPE;
  v_is_reprint BOOLEAN;
  v_seq INTEGER;
  v_job public.kitchen_print_jobs%ROWTYPE;
  v_paper TEXT := COALESCE(NULLIF(trim(COALESCE(p_paper_size, '')), ''), '80mm');
  v_clean_status TEXT := upper(trim(COALESCE(p_status, 'PRINTED')));
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'kitchen.print') THEN
    RAISE EXCEPTION 'Unauthorized to print kitchen tickets' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ticket
  FROM public.kitchen_tickets
  WHERE id = p_ticket_id AND restaurant_id = p_restaurant_id
  FOR UPDATE;

  IF v_ticket.id IS NULL THEN
    RAISE EXCEPTION 'Kitchen ticket not found' USING ERRCODE = 'P0002';
  END IF;

  v_is_reprint := v_ticket.last_printed_at IS NOT NULL OR v_ticket.reprint_count > 0;
  v_seq := v_ticket.reprint_count + 1;

  IF v_clean_status = 'PRINTED' THEN
    UPDATE public.kitchen_tickets
    SET
      reprint_count = CASE WHEN v_is_reprint THEN reprint_count + 1 ELSE reprint_count END,
      last_printed_at = timezone('utc', now()),
      version = version + 1
    WHERE id = v_ticket.id;
  END IF;

  INSERT INTO public.kitchen_print_jobs (
    restaurant_id, ticket_id, station_id, paper_size, is_reprint, print_sequence, status, error_message, printed_by
  )
  VALUES (
    p_restaurant_id, v_ticket.id, v_ticket.station_id, v_paper, v_is_reprint,
    v_seq, v_clean_status, NULLIF(trim(COALESCE(p_error_message, '')), ''), auth.uid()
  )
  RETURNING * INTO v_job;

  IF v_is_reprint AND v_clean_status = 'PRINTED' THEN
    INSERT INTO public.kitchen_status_history (
      restaurant_id, ticket_id, event_kind, changed_by, reason, metadata
    )
    VALUES (
      p_restaurant_id, v_ticket.id, 'TICKET_REPRINTED', auth.uid(),
      'Manual KOT reprint (' || v_paper || ')',
      jsonb_build_object('paperSize', v_paper, 'printSequence', v_seq)
    );
  END IF;

  RETURN to_jsonb(v_job);
END;
$$;

REVOKE ALL ON FUNCTION public.record_kitchen_print_job(UUID, UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_kitchen_print_job(UUID, UUID, TEXT, TEXT, TEXT) TO authenticated;

-- 9. Public Food-Ready Waiting Screen RPC (strictly minimal fields; service_role only)
CREATE OR REPLACE FUNCTION public.get_public_food_ready_display(
  p_token TEXT,
  p_client_ip_hash TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean_token TEXT := trim(COALESCE(p_token, ''));
  v_ks public.kitchen_settings%ROWTYPE;
  v_rest public.restaurants%ROWTYPE;
  v_rs public.restaurant_settings%ROWTYPE;
  v_orders JSONB;
BEGIN
  IF NOT public.day10_consume_rate_limit('ip', left('kds_ready:' || COALESCE(p_client_ip_hash, 'anon'), 128), 180) THEN
    RETURN jsonb_build_object('status', 'RATE_LIMITED', 'message', 'Too many display refreshes. Please wait a moment.');
  END IF;

  SELECT * INTO v_ks
  FROM public.kitchen_settings ks
  WHERE ks.food_ready_token = v_clean_token
  LIMIT 1;

  IF v_ks.id IS NULL THEN
    RETURN jsonb_build_object('status', 'INVALID', 'message', 'Invalid food ready display link.');
  END IF;

  IF NOT v_ks.food_ready_display_enabled THEN
    RETURN jsonb_build_object('status', 'DISABLED', 'message', 'Food ready waiting screen is currently disabled by this restaurant.');
  END IF;

  SELECT * INTO v_rest FROM public.restaurants r WHERE r.id = v_ks.restaurant_id;
  IF v_rest.id IS NULL OR v_rest.deleted_at IS NOT NULL OR NOT v_rest.is_active OR v_rest.status <> 'ACTIVE' THEN
    RETURN jsonb_build_object('status', 'UNAVAILABLE', 'message', 'Restaurant display is currently offline.');
  END IF;

  SELECT * INTO v_rs FROM public.restaurant_settings rs WHERE rs.restaurant_id = v_rest.id;

  -- Expose strictly public order_number + public status ('PREPARING' | 'READY') — zero PII, zero table/staff/items
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'orderNumber', o.order_number,
      'status', o.status::text,
      'updatedAt', o.updated_at
    ) ORDER BY (o.status = 'READY') DESC, o.updated_at DESC
  ), '[]'::jsonb)
  INTO v_orders
  FROM public.orders o
  WHERE o.restaurant_id = v_rest.id
    AND o.status IN ('PREPARING', 'READY')
    AND o.created_at >= timezone('utc', now()) - interval '14 hours';

  RETURN jsonb_build_object(
    'status', 'ACTIVE',
    'channelKey', v_ks.food_ready_channel_key,
    'themePreference', v_ks.kitchen_theme_preference,
    'restaurant', jsonb_build_object(
      'publicName', v_rest.name,
      'logoPath', v_rs.logo_path,
      'primaryColor', COALESCE(v_rs.primary_color, '#8B5CF6'),
      'accentColor', COALESCE(v_rs.accent_color, '#FF7849')
    ),
    'orders', v_orders,
    'fetchedAt', timezone('utc', now())
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_food_ready_display(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_food_ready_display(TEXT, TEXT) TO service_role;
