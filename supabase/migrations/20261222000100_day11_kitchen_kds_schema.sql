-- Migration 0025: Day 11 Kitchen Display System, Stations, Routing, KOT & Metrics Schema (Part 1)
-- Notes:
--   1. Declares new enums and tables in Part 1; policies, realtime publications, triggers & RPCs live in Part 2.
--   2. Reuses existing restaurants, restaurant_members, menu_categories, menu_items, table_sessions,
--      orders, order_items, order_item_addons, order_counters, order_events, notifications & audit_logs.
--   3. Composite tenant-scoped foreign keys enforce strict multi-tenant relational isolation.

-- 1. Kitchen domain enums
DO $$ BEGIN
  CREATE TYPE public.kitchen_ticket_status AS ENUM (
    'QUEUED',
    'PREPARING',
    'READY',
    'COMPLETED',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.kitchen_item_status AS ENUM (
    'QUEUED',
    'PREPARING',
    'READY',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.kitchen_priority AS ENUM (
    'NORMAL',
    'HIGH',
    'URGENT'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.kitchen_routing_mode AS ENUM (
    'ITEM_THEN_CATEGORY_THEN_FALLBACK',
    'CATEGORY_ONLY',
    'ALL_TO_DEFAULT'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Granular Day 11 Kitchen RBAC permissions
INSERT INTO public.role_permissions (role, permission)
VALUES
  ('RESTAURANT_ADMIN', 'kitchen.stations.manage'),
  ('RESTAURANT_ADMIN', 'kitchen.assign'),
  ('RESTAURANT_ADMIN', 'kitchen.priority.update'),
  ('RESTAURANT_ADMIN', 'kitchen.print'),
  ('RESTAURANT_ADMIN', 'kitchen.settings.manage'),
  ('MANAGER', 'kitchen.stations.manage'),
  ('MANAGER', 'kitchen.assign'),
  ('MANAGER', 'kitchen.priority.update'),
  ('MANAGER', 'kitchen.print'),
  ('MANAGER', 'kitchen.settings.manage'),
  ('KITCHEN_STAFF', 'kitchen.priority.update'),
  ('KITCHEN_STAFF', 'kitchen.print')
ON CONFLICT (role, permission) DO NOTHING;

-- 3. Extend order_counters for concurrency-safe KOT numbering per restaurant
ALTER TABLE public.order_counters
  ADD COLUMN IF NOT EXISTS last_kot_seq BIGINT NOT NULL DEFAULT 0 CHECK (last_kot_seq >= 0);

-- 4. Kitchen Stations
CREATE TABLE IF NOT EXISTS public.kitchen_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 80),
  code TEXT NOT NULL CHECK (code ~ '^[A-Z0-9_-]{2,24}$'),
  description TEXT,
  color_hex TEXT NOT NULL DEFAULT '#8B5CF6' CHECK (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  default_prep_minutes INTEGER NOT NULL DEFAULT 15 CHECK (default_prep_minutes BETWEEN 1 AND 180),
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_default_fallback BOOLEAN NOT NULL DEFAULT false,
  deleted_at TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id)
);

ALTER TABLE public.kitchen_stations ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS uq_kitchen_stations_name_active
  ON public.kitchen_stations (restaurant_id, lower(trim(name)))
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_kitchen_stations_code_active
  ON public.kitchen_stations (restaurant_id, code)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_kitchen_stations_restaurant_sort
  ON public.kitchen_stations (restaurant_id, display_order ASC)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_kitchen_stations_updated_at ON public.kitchen_stations;
CREATE TRIGGER trg_kitchen_stations_updated_at
  BEFORE UPDATE ON public.kitchen_stations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_kitchen_stations_immutable_tenant ON public.kitchen_stations;
CREATE TRIGGER trg_kitchen_stations_immutable_tenant
  BEFORE UPDATE ON public.kitchen_stations
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 5. Kitchen Station Members (Chef/Staff Assignment per Station using restaurant_members)
CREATE TABLE IF NOT EXISTS public.kitchen_station_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  station_id UUID NOT NULL,
  user_id UUID NOT NULL,
  is_lead BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, station_id, user_id),
  FOREIGN KEY (restaurant_id, station_id)
    REFERENCES public.kitchen_stations(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, user_id)
    REFERENCES public.restaurant_members(restaurant_id, user_id) ON DELETE CASCADE
);

ALTER TABLE public.kitchen_station_members ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_kitchen_station_members_user
  ON public.kitchen_station_members (restaurant_id, user_id)
  WHERE is_active = true;

DROP TRIGGER IF EXISTS trg_kitchen_station_members_updated_at ON public.kitchen_station_members;
CREATE TRIGGER trg_kitchen_station_members_updated_at
  BEFORE UPDATE ON public.kitchen_station_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_kitchen_station_members_immutable_tenant ON public.kitchen_station_members;
CREATE TRIGGER trg_kitchen_station_members_immutable_tenant
  BEFORE UPDATE ON public.kitchen_station_members
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 6. Extend menu_categories for optional category-level default station routing
ALTER TABLE public.menu_categories
  ADD COLUMN IF NOT EXISTS default_kitchen_station_id UUID;

DO $$ BEGIN
  ALTER TABLE public.menu_categories
    ADD CONSTRAINT fk_menu_categories_kitchen_station_same_tenant
    FOREIGN KEY (restaurant_id, default_kitchen_station_id)
    REFERENCES public.kitchen_stations(restaurant_id, id)
    ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 7. Item-level Kitchen Station Routes (supports explicit overrides & multi-station complex dishes)
CREATE TABLE IF NOT EXISTS public.menu_item_station_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL,
  station_id UUID NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT true,
  prep_time_override_minutes INTEGER CHECK (prep_time_override_minutes IS NULL OR prep_time_override_minutes BETWEEN 1 AND 180),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, menu_item_id, station_id),
  FOREIGN KEY (restaurant_id, menu_item_id)
    REFERENCES public.menu_items(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, station_id)
    REFERENCES public.kitchen_stations(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.menu_item_station_routes ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_menu_item_station_routes_station
  ON public.menu_item_station_routes (restaurant_id, station_id);

DROP TRIGGER IF EXISTS trg_menu_item_station_routes_updated_at ON public.menu_item_station_routes;
CREATE TRIGGER trg_menu_item_station_routes_updated_at
  BEFORE UPDATE ON public.menu_item_station_routes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_menu_item_station_routes_immutable_tenant ON public.menu_item_station_routes;
CREATE TRIGGER trg_menu_item_station_routes_immutable_tenant
  BEFORE UPDATE ON public.menu_item_station_routes
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 8. Kitchen Operational Settings per Restaurant
CREATE TABLE IF NOT EXISTS public.kitchen_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
  default_station_id UUID,
  ticket_display_density TEXT NOT NULL DEFAULT 'COMFORTABLE'
    CHECK (ticket_display_density IN ('COMPACT', 'COMFORTABLE', 'TOUCH_LARGE')),
  default_prep_minutes INTEGER NOT NULL DEFAULT 15 CHECK (default_prep_minutes BETWEEN 1 AND 180),
  delay_warning_minutes INTEGER NOT NULL DEFAULT 12 CHECK (delay_warning_minutes BETWEEN 1 AND 180),
  urgent_delay_minutes INTEGER NOT NULL DEFAULT 20 CHECK (urgent_delay_minutes BETWEEN 2 AND 240),
  sound_alerts_enabled BOOLEAN NOT NULL DEFAULT true,
  auto_print_on_accept BOOLEAN NOT NULL DEFAULT false,
  default_paper_size TEXT NOT NULL DEFAULT '80mm' CHECK (default_paper_size IN ('58mm', '80mm', 'A4')),
  routing_mode public.kitchen_routing_mode NOT NULL DEFAULT 'ITEM_THEN_CATEGORY_THEN_FALLBACK',
  food_ready_display_enabled BOOLEAN NOT NULL DEFAULT false,
  food_ready_token TEXT UNIQUE CHECK (food_ready_token IS NULL OR char_length(food_ready_token) >= 24),
  food_ready_channel_key TEXT UNIQUE CHECK (food_ready_channel_key IS NULL OR char_length(food_ready_channel_key) = 64),
  kitchen_theme_preference TEXT NOT NULL DEFAULT 'orbit-dark'
    CHECK (kitchen_theme_preference IN ('orbit-dark', 'ivory-luxe', 'midnight-ocean', 'royal-graphite', 'system')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, default_station_id)
    REFERENCES public.kitchen_stations(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.kitchen_settings ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_kitchen_settings_updated_at ON public.kitchen_settings;
CREATE TRIGGER trg_kitchen_settings_updated_at
  BEFORE UPDATE ON public.kitchen_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_kitchen_settings_immutable_tenant ON public.kitchen_settings;
CREATE TRIGGER trg_kitchen_settings_immutable_tenant
  BEFORE UPDATE ON public.kitchen_settings
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 9. Kitchen Order Tickets (KOT) per Order + Station
CREATE TABLE IF NOT EXISTS public.kitchen_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL,
  table_id UUID NOT NULL,
  session_id UUID NOT NULL,
  station_id UUID,
  station_dedup_key UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000'::uuid,
  ticket_number TEXT NOT NULL CHECK (char_length(trim(ticket_number)) >= 1),
  order_number_snapshot TEXT NOT NULL CHECK (char_length(trim(order_number_snapshot)) >= 1),
  table_label_snapshot TEXT NOT NULL CHECK (char_length(trim(table_label_snapshot)) >= 1),
  floor_section_snapshot TEXT,
  station_name_snapshot TEXT NOT NULL CHECK (char_length(trim(station_name_snapshot)) >= 1),
  station_color_snapshot TEXT NOT NULL DEFAULT '#8B5CF6',
  order_source public.order_source NOT NULL,
  status public.kitchen_ticket_status NOT NULL DEFAULT 'QUEUED',
  priority public.kitchen_priority NOT NULL DEFAULT 'NORMAL',
  priority_reason TEXT,
  assigned_chef_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  is_fallback_unassigned BOOLEAN NOT NULL DEFAULT false,
  expected_prep_minutes INTEGER NOT NULL DEFAULT 15 CHECK (expected_prep_minutes BETWEEN 1 AND 240),
  accepted_at TIMESTAMPTZ NOT NULL,
  prep_started_at TIMESTAMPTZ,
  ready_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  reprint_count INTEGER NOT NULL DEFAULT 0 CHECK (reprint_count >= 0),
  last_printed_at TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, ticket_number),
  UNIQUE (order_id, station_dedup_key),
  FOREIGN KEY (restaurant_id, order_id)
    REFERENCES public.orders(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, table_id)
    REFERENCES public.restaurant_tables(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, session_id)
    REFERENCES public.table_sessions(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, station_id)
    REFERENCES public.kitchen_stations(restaurant_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.kitchen_tickets ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_live_queue
  ON public.kitchen_tickets (restaurant_id, status, priority DESC, accepted_at ASC);

CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_station_status
  ON public.kitchen_tickets (restaurant_id, station_id, status, accepted_at ASC);

CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_order
  ON public.kitchen_tickets (restaurant_id, order_id);

CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_chef
  ON public.kitchen_tickets (restaurant_id, assigned_chef_id)
  WHERE assigned_chef_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_kitchen_tickets_updated_at ON public.kitchen_tickets;
CREATE TRIGGER trg_kitchen_tickets_updated_at
  BEFORE UPDATE ON public.kitchen_tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_kitchen_tickets_immutable_tenant ON public.kitchen_tickets;
CREATE TRIGGER trg_kitchen_tickets_immutable_tenant
  BEFORE UPDATE ON public.kitchen_tickets
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 10. Individual Kitchen Ticket Line Items (supports partial-quantity prep & verified allergens)
CREATE TABLE IF NOT EXISTS public.kitchen_ticket_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  ticket_id UUID NOT NULL,
  order_id UUID NOT NULL,
  order_item_id UUID NOT NULL,
  menu_item_id UUID NOT NULL,
  station_id UUID,
  station_dedup_key UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000'::uuid,
  item_name_snapshot TEXT NOT NULL CHECK (char_length(trim(item_name_snapshot)) >= 1),
  variant_name_snapshot TEXT,
  addons_summary_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  allergens_snapshot TEXT[] NOT NULL DEFAULT '{}'::text[],
  allergen_notes_snapshot TEXT,
  dietary_tags_snapshot TEXT[] NOT NULL DEFAULT '{}'::text[],
  special_instructions TEXT,
  ordered_quantity INTEGER NOT NULL CHECK (ordered_quantity > 0),
  preparing_quantity INTEGER NOT NULL DEFAULT 0 CHECK (preparing_quantity >= 0),
  ready_quantity INTEGER NOT NULL DEFAULT 0 CHECK (ready_quantity >= 0),
  cancelled_quantity INTEGER NOT NULL DEFAULT 0 CHECK (cancelled_quantity >= 0),
  status public.kitchen_item_status NOT NULL DEFAULT 'QUEUED',
  expected_prep_minutes INTEGER NOT NULL DEFAULT 15 CHECK (expected_prep_minutes BETWEEN 1 AND 240),
  started_at TIMESTAMPTZ,
  ready_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (order_item_id, station_dedup_key),
  CHECK (ready_quantity + cancelled_quantity <= ordered_quantity),
  CHECK (preparing_quantity + ready_quantity + cancelled_quantity <= ordered_quantity),
  FOREIGN KEY (restaurant_id, ticket_id)
    REFERENCES public.kitchen_tickets(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, order_id)
    REFERENCES public.orders(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, order_item_id)
    REFERENCES public.order_items(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, menu_item_id)
    REFERENCES public.menu_items(restaurant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (restaurant_id, station_id)
    REFERENCES public.kitchen_stations(restaurant_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.kitchen_ticket_items ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_kitchen_ticket_items_ticket
  ON public.kitchen_ticket_items (restaurant_id, ticket_id, status);

CREATE INDEX IF NOT EXISTS idx_kitchen_ticket_items_order
  ON public.kitchen_ticket_items (restaurant_id, order_id);

DROP TRIGGER IF EXISTS trg_kitchen_ticket_items_updated_at ON public.kitchen_ticket_items;
CREATE TRIGGER trg_kitchen_ticket_items_updated_at
  BEFORE UPDATE ON public.kitchen_ticket_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_kitchen_ticket_items_immutable_tenant ON public.kitchen_ticket_items;
CREATE TRIGGER trg_kitchen_ticket_items_immutable_tenant
  BEFORE UPDATE ON public.kitchen_ticket_items
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_restaurant_id_change();

-- 11. Append-only Kitchen Status & Priority Audit History
CREATE TABLE IF NOT EXISTS public.kitchen_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  ticket_id UUID NOT NULL,
  ticket_item_id UUID,
  event_kind TEXT NOT NULL CHECK (
    event_kind IN (
      'TICKET_GENERATED',
      'ITEM_STATUS',
      'TICKET_STATUS',
      'PRIORITY_CHANGED',
      'CHEF_ASSIGNED',
      'STATION_REASSIGNED',
      'ITEM_CANCELLED',
      'TICKET_REPRINTED'
    )
  ),
  from_status TEXT,
  to_status TEXT,
  quantity_delta INTEGER,
  from_priority TEXT,
  to_priority TEXT,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, ticket_id)
    REFERENCES public.kitchen_tickets(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, ticket_item_id)
    REFERENCES public.kitchen_ticket_items(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.kitchen_status_history ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_kitchen_status_history_ticket
  ON public.kitchen_status_history (restaurant_id, ticket_id, created_at ASC);

DROP TRIGGER IF EXISTS trg_kitchen_status_history_immutable ON public.kitchen_status_history;
CREATE TRIGGER trg_kitchen_status_history_immutable
  BEFORE UPDATE OR DELETE ON public.kitchen_status_history
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_append_only_mutation();

-- 12. Kitchen KOT Print Jobs Log (supports browser print audit & future Day 17 silent desktop printing)
CREATE TABLE IF NOT EXISTS public.kitchen_print_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  ticket_id UUID NOT NULL,
  station_id UUID,
  paper_size TEXT NOT NULL DEFAULT '80mm' CHECK (paper_size IN ('58mm', '80mm', 'A4')),
  is_reprint BOOLEAN NOT NULL DEFAULT false,
  print_sequence INTEGER NOT NULL DEFAULT 1 CHECK (print_sequence >= 1),
  status TEXT NOT NULL DEFAULT 'PRINTED' CHECK (status IN ('QUEUED', 'PRINTED', 'FAILED')),
  error_message TEXT,
  printed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, ticket_id)
    REFERENCES public.kitchen_tickets(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, station_id)
    REFERENCES public.kitchen_stations(restaurant_id, id) ON DELETE SET NULL
);

ALTER TABLE public.kitchen_print_jobs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_kitchen_print_jobs_ticket
  ON public.kitchen_print_jobs (restaurant_id, ticket_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_kitchen_print_jobs_immutable ON public.kitchen_print_jobs;
CREATE TRIGGER trg_kitchen_print_jobs_immutable
  BEFORE UPDATE OR DELETE ON public.kitchen_print_jobs
  FOR EACH ROW EXECUTE FUNCTION public.day10_prevent_append_only_mutation();

-- 13. Opaque Realtime Sync Signal for Public Food-Ready Waiting-Area Display
CREATE TABLE IF NOT EXISTS public.public_food_ready_signals (
  channel_key TEXT PRIMARY KEY CHECK (char_length(channel_key) = 64),
  revision BIGINT NOT NULL DEFAULT 1 CHECK (revision >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.public_food_ready_signals ENABLE ROW LEVEL SECURITY;
