-- Migration 0020: Day 8 Table Management, Floor Studio & QR System Schema (Part 1)
-- Notes:
--   1. Adds RESERVED and OUT_OF_SERVICE to public.table_status cleanly before any references in Part 2.
--   2. Reuses and extends existing public.restaurant_tables without duplicating entities.
--   3. Uses composite (restaurant_id, id) foreign keys to block cross-tenant associations at DB level.

-- 1. Extend table operational status enum (keep Day 2 values for billing/session lifecycle compatibility)
ALTER TYPE public.table_status ADD VALUE IF NOT EXISTS 'RESERVED';
ALTER TYPE public.table_status ADD VALUE IF NOT EXISTS 'OUT_OF_SERVICE';

-- 2. New enums for visual shapes and non-table floor layout elements
DO $$ BEGIN
  CREATE TYPE public.table_shape AS ENUM (
    'ROUND',
    'SQUARE',
    'RECTANGLE',
    'BOOTH',
    'COUNTER'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.floor_layout_element_type AS ENUM (
    'ENTRANCE',
    'EXIT',
    'KITCHEN',
    'SERVICE_COUNTER',
    'RECEPTION',
    'DECORATIVE_WALL'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3. Granular RBAC permissions for Day 8 (preserve existing table.read & table.manage)
INSERT INTO public.role_permissions (role, permission)
VALUES
  ('RESTAURANT_ADMIN', 'table.status.update'),
  ('RESTAURANT_ADMIN', 'table.layout.manage'),
  ('RESTAURANT_ADMIN', 'table.qr.manage'),
  ('MANAGER', 'table.status.update'),
  ('MANAGER', 'table.layout.manage'),
  ('MANAGER', 'table.qr.manage'),
  ('WAITER', 'table.status.update')
ON CONFLICT (role, permission) DO NOTHING;

-- 4. Helper function: CSPRNG opaque URL-safe QR token (192-bit entropy -> 32 base64url chars)
CREATE OR REPLACE FUNCTION public.generate_opaque_qr_token()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_raw BYTEA;
BEGIN
  v_raw := gen_random_bytes(24);
  RETURN translate(encode(v_raw, 'base64'), '+/=', '_-');
END;
$$;

REVOKE ALL ON FUNCTION public.generate_opaque_qr_token() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_opaque_qr_token() TO service_role;

-- 5. Shared tenant-immutability trigger helper for Day 8 tables
CREATE OR REPLACE FUNCTION public.day8_prevent_restaurant_id_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.restaurant_id IS DISTINCT FROM OLD.restaurant_id THEN
    RAISE EXCEPTION 'Changing restaurant ownership (restaurant_id) is forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- 6. Restaurant Floors
CREATE TABLE IF NOT EXISTS public.restaurant_floors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  description TEXT,
  display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  canvas_width INTEGER NOT NULL DEFAULT 1200 CHECK (canvas_width BETWEEN 400 AND 4000),
  canvas_height INTEGER NOT NULL DEFAULT 800 CHECK (canvas_height BETWEEN 300 AND 4000),
  grid_size INTEGER NOT NULL DEFAULT 20 CHECK (grid_size BETWEEN 5 AND 100),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_restaurant_floors_tenant_id UNIQUE (restaurant_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_restaurant_floors_active_name
  ON public.restaurant_floors (restaurant_id, lower(trim(name)))
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_restaurant_floors_tenant_sort
  ON public.restaurant_floors (restaurant_id, display_order)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_restaurant_floors_updated_at ON public.restaurant_floors;
CREATE TRIGGER trg_restaurant_floors_updated_at
  BEFORE UPDATE ON public.restaurant_floors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_restaurant_floors_immutable_tenant ON public.restaurant_floors;
CREATE TRIGGER trg_restaurant_floors_immutable_tenant
  BEFORE UPDATE ON public.restaurant_floors
  FOR EACH ROW EXECUTE FUNCTION public.day8_prevent_restaurant_id_change();

-- 7. Restaurant Sections (bound strictly to same restaurant & floor via composite FK)
CREATE TABLE IF NOT EXISTS public.restaurant_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  floor_id UUID NOT NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  description TEXT,
  color_hex TEXT NOT NULL DEFAULT '#10B981' CHECK (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_restaurant_sections_tenant_id UNIQUE (restaurant_id, id),
  CONSTRAINT fk_restaurant_sections_floor_tenant
    FOREIGN KEY (restaurant_id, floor_id)
    REFERENCES public.restaurant_floors(restaurant_id, id)
    ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_restaurant_sections_active_name
  ON public.restaurant_sections (restaurant_id, floor_id, lower(trim(name)))
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_restaurant_sections_floor_sort
  ON public.restaurant_sections (restaurant_id, floor_id, display_order)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_restaurant_sections_updated_at ON public.restaurant_sections;
CREATE TRIGGER trg_restaurant_sections_updated_at
  BEFORE UPDATE ON public.restaurant_sections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_restaurant_sections_immutable_tenant ON public.restaurant_sections;
CREATE TRIGGER trg_restaurant_sections_immutable_tenant
  BEFORE UPDATE ON public.restaurant_sections
  FOR EACH ROW EXECUTE FUNCTION public.day8_prevent_restaurant_id_change();

-- 8. Extend existing public.restaurant_tables cleanly
ALTER TABLE public.restaurant_tables
  ADD COLUMN IF NOT EXISTS floor_name TEXT,
  ADD COLUMN IF NOT EXISTS floor_id UUID,
  ADD COLUMN IF NOT EXISTS section_id UUID,
  ADD COLUMN IF NOT EXISTS shape public.table_shape NOT NULL DEFAULT 'SQUARE',
  ADD COLUMN IF NOT EXISTS position_x NUMERIC(8,2) NOT NULL DEFAULT 80 CHECK (position_x >= 0 AND position_x <= 4000),
  ADD COLUMN IF NOT EXISTS position_y NUMERIC(8,2) NOT NULL DEFAULT 80 CHECK (position_y >= 0 AND position_y <= 4000),
  ADD COLUMN IF NOT EXISTS width NUMERIC(8,2) NOT NULL DEFAULT 96 CHECK (width >= 32 AND width <= 600),
  ADD COLUMN IF NOT EXISTS height NUMERIC(8,2) NOT NULL DEFAULT 96 CHECK (height >= 32 AND height <= 600),
  ADD COLUMN IF NOT EXISTS rotation_deg INTEGER NOT NULL DEFAULT 0 CHECK (rotation_deg BETWEEN -360 AND 360),
  ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Replace full-table table_code unique constraint with active-only index so archived codes can be reused safely
ALTER TABLE public.restaurant_tables
  DROP CONSTRAINT IF EXISTS restaurant_tables_restaurant_id_table_code_key;

CREATE UNIQUE INDEX IF NOT EXISTS uq_restaurant_tables_active_code
  ON public.restaurant_tables (restaurant_id, upper(trim(table_code)))
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_restaurant_tables_floor_section
  ON public.restaurant_tables (restaurant_id, floor_id, section_id, display_order)
  WHERE deleted_at IS NULL;

-- Backfill existing tables onto floors created per unique (restaurant_id, floor_name)
DO $$
DECLARE
  v_rec RECORD;
  v_floor_id UUID;
BEGIN
  FOR v_rec IN
    SELECT DISTINCT
      t.restaurant_id,
      COALESCE(NULLIF(trim(t.floor_name), ''), 'Ground Floor') AS target_floor_name
    FROM public.restaurant_tables t
    WHERE t.floor_id IS NULL
  LOOP
    SELECT f.id INTO v_floor_id
    FROM public.restaurant_floors f
    WHERE f.restaurant_id = v_rec.restaurant_id
      AND lower(trim(f.name)) = lower(trim(v_rec.target_floor_name))
      AND f.deleted_at IS NULL
    LIMIT 1;

    IF v_floor_id IS NULL THEN
      INSERT INTO public.restaurant_floors (restaurant_id, name, display_order)
      VALUES (v_rec.restaurant_id, v_rec.target_floor_name, 0)
      RETURNING id INTO v_floor_id;
    END IF;

    UPDATE public.restaurant_tables
    SET floor_id = v_floor_id
    WHERE restaurant_id = v_rec.restaurant_id
      AND floor_id IS NULL
      AND COALESCE(NULLIF(trim(floor_name), ''), 'Ground Floor') = v_rec.target_floor_name;
  END LOOP;
END $$;

DO $$ BEGIN
  ALTER TABLE public.restaurant_tables
    ADD CONSTRAINT fk_restaurant_tables_floor_tenant
    FOREIGN KEY (restaurant_id, floor_id)
    REFERENCES public.restaurant_floors(restaurant_id, id)
    ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.restaurant_tables
    ADD CONSTRAINT fk_restaurant_tables_section_tenant
    FOREIGN KEY (restaurant_id, section_id)
    REFERENCES public.restaurant_sections(restaurant_id, id)
    ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Ensure active floor/section consistency and immutable tenant ownership on restaurant_tables
CREATE OR REPLACE FUNCTION public.day8_validate_table_hierarchy()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_floor_name TEXT;
  v_floor_deleted TIMESTAMPTZ;
  v_section_floor_id UUID;
  v_section_deleted TIMESTAMPTZ;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.restaurant_id IS DISTINCT FROM OLD.restaurant_id THEN
    RAISE EXCEPTION 'Changing restaurant_id on restaurant_tables is forbidden' USING ERRCODE = '42501';
  END IF;

  IF NEW.section_id IS NOT NULL THEN
    SELECT s.floor_id, s.deleted_at
      INTO v_section_floor_id, v_section_deleted
    FROM public.restaurant_sections s
    WHERE s.id = NEW.section_id
      AND s.restaurant_id = NEW.restaurant_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Section does not belong to this restaurant' USING ERRCODE = '23503';
    END IF;

    IF NEW.deleted_at IS NULL AND v_section_deleted IS NOT NULL THEN
      RAISE EXCEPTION 'Cannot attach active table to an archived section' USING ERRCODE = '22023';
    END IF;

    IF NEW.floor_id IS NULL THEN
      NEW.floor_id := v_section_floor_id;
    ELSIF NEW.floor_id IS DISTINCT FROM v_section_floor_id THEN
      RAISE EXCEPTION 'Selected section does not belong to the selected floor' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF NEW.floor_id IS NOT NULL THEN
    SELECT f.name, f.deleted_at
      INTO v_floor_name, v_floor_deleted
    FROM public.restaurant_floors f
    WHERE f.id = NEW.floor_id
      AND f.restaurant_id = NEW.restaurant_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Floor does not belong to this restaurant' USING ERRCODE = '23503';
    END IF;

    IF NEW.deleted_at IS NULL AND v_floor_deleted IS NOT NULL THEN
      RAISE EXCEPTION 'Cannot assign active table to an archived floor' USING ERRCODE = '22023';
    END IF;

    NEW.floor_name := v_floor_name;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restaurant_tables_validate_hierarchy ON public.restaurant_tables;
CREATE TRIGGER trg_restaurant_tables_validate_hierarchy
  BEFORE INSERT OR UPDATE ON public.restaurant_tables
  FOR EACH ROW EXECUTE FUNCTION public.day8_validate_table_hierarchy();

-- Guard against archiving a floor while active tables remain on it
CREATE OR REPLACE FUNCTION public.day8_guard_floor_archive()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
    IF EXISTS (
      SELECT 1
      FROM public.restaurant_tables t
      WHERE t.restaurant_id = NEW.restaurant_id
        AND t.floor_id = NEW.id
        AND t.deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION 'FLOOR_HAS_ACTIVE_TABLES: Reassign or archive active tables before archiving this floor'
        USING ERRCODE = '23503';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restaurant_floors_guard_archive ON public.restaurant_floors;
CREATE TRIGGER trg_restaurant_floors_guard_archive
  BEFORE UPDATE ON public.restaurant_floors
  FOR EACH ROW EXECUTE FUNCTION public.day8_guard_floor_archive();

-- 9. Non-table floor layout elements (Entrances, Exits, Kitchen, Counters, Reception, Walls)
CREATE TABLE IF NOT EXISTS public.table_layouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  floor_id UUID NOT NULL,
  element_type public.floor_layout_element_type NOT NULL,
  label TEXT NOT NULL CHECK (char_length(trim(label)) BETWEEN 1 AND 80),
  position_x NUMERIC(8,2) NOT NULL DEFAULT 40 CHECK (position_x >= 0 AND position_x <= 4000),
  position_y NUMERIC(8,2) NOT NULL DEFAULT 40 CHECK (position_y >= 0 AND position_y <= 4000),
  width NUMERIC(8,2) NOT NULL DEFAULT 120 CHECK (width >= 16 AND width <= 1600),
  height NUMERIC(8,2) NOT NULL DEFAULT 48 CHECK (height >= 12 AND height <= 1600),
  rotation_deg INTEGER NOT NULL DEFAULT 0 CHECK (rotation_deg BETWEEN -360 AND 360),
  color_hex TEXT CHECK (color_hex IS NULL OR color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  z_index INTEGER NOT NULL DEFAULT 1 CHECK (z_index BETWEEN 0 AND 100),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT fk_table_layouts_floor_tenant
    FOREIGN KEY (restaurant_id, floor_id)
    REFERENCES public.restaurant_floors(restaurant_id, id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_table_layouts_floor_active
  ON public.table_layouts (restaurant_id, floor_id, z_index)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_table_layouts_updated_at ON public.table_layouts;
CREATE TRIGGER trg_table_layouts_updated_at
  BEFORE UPDATE ON public.table_layouts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_table_layouts_immutable_tenant ON public.table_layouts;
CREATE TRIGGER trg_table_layouts_immutable_tenant
  BEFORE UPDATE ON public.table_layouts
  FOR EACH ROW EXECUTE FUNCTION public.day8_prevent_restaurant_id_change();

-- 10. Table QR Codes (opaque high-entropy tokens decoupled from UPI payment QRs)
CREATE TABLE IF NOT EXISTS public.table_qr_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id UUID NOT NULL,
  token TEXT NOT NULL UNIQUE CHECK (char_length(token) >= 32 AND token ~ '^[A-Za-z0-9_-]+$'),
  token_version INTEGER NOT NULL DEFAULT 1 CHECK (token_version >= 1),
  is_active BOOLEAN NOT NULL DEFAULT true,
  label TEXT,
  generated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  deactivated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  deactivated_at TIMESTAMPTZ,
  deactivation_reason TEXT,
  last_scanned_at TIMESTAMPTZ,
  scan_count BIGINT NOT NULL DEFAULT 0 CHECK (scan_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT fk_table_qr_codes_table_tenant
    FOREIGN KEY (restaurant_id, table_id)
    REFERENCES public.restaurant_tables(restaurant_id, id)
    ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_table_qr_codes_one_active_per_table
  ON public.table_qr_codes (table_id)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_table_qr_codes_active_token
  ON public.table_qr_codes (token)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_table_qr_codes_restaurant_table
  ON public.table_qr_codes (restaurant_id, table_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_table_qr_codes_updated_at ON public.table_qr_codes;
CREATE TRIGGER trg_table_qr_codes_updated_at
  BEFORE UPDATE ON public.table_qr_codes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_table_qr_codes_immutable_tenant ON public.table_qr_codes;
CREATE TRIGGER trg_table_qr_codes_immutable_tenant
  BEFORE UPDATE ON public.table_qr_codes
  FOR EACH ROW EXECUTE FUNCTION public.day8_prevent_restaurant_id_change();

-- Backfill existing tables so every active table starts with an opaque CSPRNG QR token
DO $$
DECLARE
  v_tbl RECORD;
  v_tok TEXT;
BEGIN
  FOR v_tbl IN
    SELECT t.id, t.restaurant_id, t.qr_token, t.deleted_at, t.is_active
    FROM public.restaurant_tables t
    WHERE NOT EXISTS (
      SELECT 1 FROM public.table_qr_codes q WHERE q.table_id = t.id
    )
  LOOP
    IF v_tbl.qr_token ~ '^[A-Za-z0-9_-]{32,}$' THEN
      v_tok := v_tbl.qr_token;
    ELSE
      v_tok := public.generate_opaque_qr_token();
      UPDATE public.restaurant_tables SET qr_token = v_tok WHERE id = v_tbl.id;
    END IF;

    INSERT INTO public.table_qr_codes (
      restaurant_id,
      table_id,
      token,
      token_version,
      is_active
    )
    VALUES (
      v_tbl.restaurant_id,
      v_tbl.id,
      v_tok,
      1,
      (v_tbl.deleted_at IS NULL AND v_tbl.is_active)
    );
  END LOOP;
END $$;

-- 11. Table Status History (append-only operational status transitions)
CREATE TABLE IF NOT EXISTS public.table_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id UUID NOT NULL,
  previous_status public.table_status NOT NULL,
  new_status public.table_status NOT NULL,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT fk_table_status_history_table_tenant
    FOREIGN KEY (restaurant_id, table_id)
    REFERENCES public.restaurant_tables(restaurant_id, id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_table_status_history_tenant_changed
  ON public.table_status_history (restaurant_id, table_id, changed_at DESC);

CREATE OR REPLACE FUNCTION public.day8_prevent_status_history_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'table_status_history is append-only and cannot be modified or deleted' USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_table_status_history_immutable ON public.table_status_history;
CREATE TRIGGER trg_table_status_history_immutable
  BEFORE UPDATE OR DELETE ON public.table_status_history
  FOR EACH ROW EXECUTE FUNCTION public.day8_prevent_status_history_mutation();

-- 12. Internal Rate Limiting table for public QR token resolution
CREATE TABLE IF NOT EXISTS public.qr_resolution_rate_limits (
  id BIGSERIAL PRIMARY KEY,
  scope TEXT NOT NULL CHECK (scope IN ('ip', 'token')),
  identifier_hash TEXT NOT NULL CHECK (char_length(identifier_hash) BETWEEN 8 AND 128),
  window_start TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 1 CHECK (request_count >= 1),
  UNIQUE (scope, identifier_hash, window_start)
);

CREATE INDEX IF NOT EXISTS idx_qr_resolution_rate_limits_window
  ON public.qr_resolution_rate_limits (window_start);

-- 13. Branded QR card template defaults in restaurant_settings
ALTER TABLE public.restaurant_settings
  ADD COLUMN IF NOT EXISTS qr_card_settings JSONB NOT NULL DEFAULT jsonb_build_object(
    'preset', 'MODERN_EMERALD',
    'language', 'en',
    'heading', 'SCAN TO VIEW MENU',
    'instruction', 'Scan the QR code using your phone camera to explore our menu.',
    'primaryColor', '#065F46',
    'accentColor', '#D97706',
    'backgroundColor', '#FFFFFF',
    'textColor', '#111827',
    'borderStyle', 'rounded',
    'cardSize', '4x4',
    'customWidthIn', 4,
    'customHeightIn', 4,
    'showLogo', true,
    'showTableName', true,
    'showTableCode', true
  );

-- 14. Enable strict RLS (deny-by-default; policies & RPCs added in Part 2)
ALTER TABLE public.restaurant_floors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_layouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_qr_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_resolution_rate_limits ENABLE ROW LEVEL SECURITY;
