-- Migration 0018: Day 7 Advanced Menu & Category Management Schema
-- Extends existing menu_categories, menu_items, and menu_item_variants.
-- Adds menu_addon_groups, menu_addons, menu_item_addon_groups, menu_item_images,
-- menu_schedules, and menu_item_schedules.
-- All monetary columns use BIGINT minor units (paise/cents) to avoid floating-point errors.

-- 1. Menu domain enums
DO $$ BEGIN
  CREATE TYPE public.menu_item_availability AS ENUM (
    'AVAILABLE',
    'SOLD_OUT',
    'HIDDEN',
    'ARCHIVED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.menu_dietary_tag AS ENUM (
    'VEG',
    'NON_VEG',
    'VEGAN',
    'JAIN',
    'CONTAINS_EGG',
    'GLUTEN_FREE'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.menu_spice_level AS ENUM (
    'NONE',
    'MILD',
    'MEDIUM',
    'SPICY',
    'EXTRA_SPICY'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.menu_schedule_type AS ENUM (
    'BREAKFAST',
    'LUNCH',
    'DINNER',
    'WEEKEND_SPECIAL',
    'CUSTOM'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Extend public.menu_categories
ALTER TABLE public.menu_categories
  ADD COLUMN IF NOT EXISTS parent_category_id UUID,
  ADD COLUMN IF NOT EXISTS slug TEXT,
  ADD COLUMN IF NOT EXISTS image_path TEXT,
  ADD COLUMN IF NOT EXISTS icon_name TEXT,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

-- Backfill restaurant-unique slugs for existing categories
WITH base_slugs AS (
  SELECT
    id,
    restaurant_id,
    COALESCE(
      NULLIF(trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')), ''),
      'category'
    ) AS raw_slug,
    row_number() OVER (
      PARTITION BY restaurant_id,
      COALESCE(NULLIF(trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')), ''), 'category')
      ORDER BY created_at ASC, id ASC
    ) AS rn
  FROM public.menu_categories
  WHERE slug IS NULL
)
UPDATE public.menu_categories AS mc
SET slug = CASE WHEN b.rn = 1 THEN b.raw_slug ELSE b.raw_slug || '-' || b.rn::text END
FROM base_slugs AS b
WHERE mc.id = b.id;

ALTER TABLE public.menu_categories
  ALTER COLUMN slug SET NOT NULL;

DO $$ BEGIN
  ALTER TABLE public.menu_categories
    ADD CONSTRAINT chk_menu_categories_slug_format
    CHECK (slug ~ '^[a-z0-9-]+$');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.menu_categories
    ADD CONSTRAINT chk_menu_categories_no_self_parent
    CHECK (parent_category_id IS NULL OR parent_category_id <> id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.menu_categories
    ADD CONSTRAINT fk_menu_categories_parent_same_tenant
    FOREIGN KEY (restaurant_id, parent_category_id)
    REFERENCES public.menu_categories(restaurant_id, id)
    ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_menu_categories_restaurant_slug
  ON public.menu_categories (restaurant_id, slug)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_menu_categories_parent_sort
  ON public.menu_categories (restaurant_id, parent_category_id, sort_order)
  WHERE deleted_at IS NULL;

-- Prevent circular category hierarchies, max depth > 3, cross-tenant parent, and accidental archival with active children/items
CREATE OR REPLACE FUNCTION public.guard_menu_category_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cursor UUID;
  v_depth INTEGER := 0;
  v_parent_deleted TIMESTAMPTZ;
  v_has_active_children BOOLEAN;
  v_has_active_items BOOLEAN;
BEGIN
  IF NEW.parent_category_id IS NOT NULL AND NEW.deleted_at IS NULL THEN
    SELECT deleted_at INTO v_parent_deleted
    FROM public.menu_categories
    WHERE id = NEW.parent_category_id
      AND restaurant_id = NEW.restaurant_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Parent category does not belong to this restaurant' USING ERRCODE = '23503';
    END IF;

    IF v_parent_deleted IS NOT NULL THEN
      RAISE EXCEPTION 'Cannot assign an archived category as parent' USING ERRCODE = '22023';
    END IF;

    v_cursor := NEW.parent_category_id;
    WHILE v_cursor IS NOT NULL LOOP
      v_depth := v_depth + 1;
      IF v_cursor = NEW.id THEN
        RAISE EXCEPTION 'Circular category hierarchy is not allowed' USING ERRCODE = '22023';
      END IF;
      IF v_depth > 3 THEN
        RAISE EXCEPTION 'Category nesting cannot exceed 3 levels' USING ERRCODE = '22023';
      END IF;

      SELECT parent_category_id INTO v_cursor
      FROM public.menu_categories
      WHERE id = v_cursor AND restaurant_id = NEW.restaurant_id;
    END LOOP;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.menu_categories
      WHERE restaurant_id = NEW.restaurant_id
        AND parent_category_id = NEW.id
        AND deleted_at IS NULL
    ) INTO v_has_active_children;

    IF v_has_active_children THEN
      RAISE EXCEPTION 'Cannot archive category while active subcategories exist' USING ERRCODE = '22023';
    END IF;

    SELECT EXISTS (
      SELECT 1 FROM public.menu_items
      WHERE restaurant_id = NEW.restaurant_id
        AND (category_id = NEW.id OR subcategory_id = NEW.id)
        AND deleted_at IS NULL
    ) INTO v_has_active_items;

    IF v_has_active_items THEN
      RAISE EXCEPTION 'Cannot archive category containing active menu items' USING ERRCODE = '22023';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_menu_categories_integrity ON public.menu_categories;
CREATE TRIGGER trg_menu_categories_integrity
  BEFORE INSERT OR UPDATE ON public.menu_categories
  FOR EACH ROW EXECUTE FUNCTION public.guard_menu_category_integrity();

-- 3. Extend public.menu_items
ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS subcategory_id UUID,
  ADD COLUMN IF NOT EXISTS slug TEXT,
  ADD COLUMN IF NOT EXISTS promo_price_paise BIGINT,
  ADD COLUMN IF NOT EXISTS dietary_tags public.menu_dietary_tag[] NOT NULL DEFAULT ARRAY['VEG']::public.menu_dietary_tag[],
  ADD COLUMN IF NOT EXISTS allergens TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS allergen_notes TEXT,
  ADD COLUMN IF NOT EXISTS prep_time_minutes INTEGER NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS spice_level public.menu_spice_level NOT NULL DEFAULT 'NONE',
  ADD COLUMN IF NOT EXISTS is_bestseller BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_chef_recommended BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS availability_status public.menu_item_availability NOT NULL DEFAULT 'AVAILABLE',
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_category_name TEXT,
  ADD COLUMN IF NOT EXISTS tax_rate_bps_override INTEGER,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

-- Backfill slugs and semantic fields on existing menu_items rows
WITH base_item_slugs AS (
  SELECT
    id,
    restaurant_id,
    COALESCE(
      NULLIF(trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')), ''),
      'item'
    ) AS raw_slug,
    row_number() OVER (
      PARTITION BY restaurant_id,
      COALESCE(NULLIF(trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')), ''), 'item')
      ORDER BY created_at ASC, id ASC
    ) AS rn
  FROM public.menu_items
  WHERE slug IS NULL
)
UPDATE public.menu_items AS mi
SET
  slug = CASE WHEN b.rn = 1 THEN b.raw_slug ELSE b.raw_slug || '-' || b.rn::text END,
  dietary_tags = CASE
    WHEN mi.is_veg THEN ARRAY['VEG']::public.menu_dietary_tag[]
    ELSE ARRAY['NON_VEG']::public.menu_dietary_tag[]
  END,
  is_bestseller = mi.is_popular,
  availability_status = CASE
    WHEN mi.deleted_at IS NOT NULL THEN 'ARCHIVED'::public.menu_item_availability
    WHEN mi.is_available THEN 'AVAILABLE'::public.menu_item_availability
    ELSE 'SOLD_OUT'::public.menu_item_availability
  END
FROM base_item_slugs AS b
WHERE mi.id = b.id;

ALTER TABLE public.menu_items
  ALTER COLUMN slug SET NOT NULL;

DO $$ BEGIN
  ALTER TABLE public.menu_items
    ADD CONSTRAINT chk_menu_items_slug_format
    CHECK (slug ~ '^[a-z0-9-]+$');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.menu_items
    ADD CONSTRAINT chk_menu_items_promo_price
    CHECK (promo_price_paise IS NULL OR (promo_price_paise >= 0 AND promo_price_paise < base_price_paise));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.menu_items
    ADD CONSTRAINT chk_menu_items_prep_time
    CHECK (prep_time_minutes BETWEEN 1 AND 240);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.menu_items
    ADD CONSTRAINT chk_menu_items_tax_override
    CHECK (tax_rate_bps_override IS NULL OR tax_rate_bps_override BETWEEN 0 AND 10000);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.menu_items
    ADD CONSTRAINT chk_menu_items_dietary_nonempty
    CHECK (cardinality(dietary_tags) >= 1);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.menu_items
    ADD CONSTRAINT chk_menu_items_dietary_compatible
    CHECK (
      NOT (
        'NON_VEG'::public.menu_dietary_tag = ANY (dietary_tags)
        AND (
          'VEG'::public.menu_dietary_tag = ANY (dietary_tags)
          OR 'VEGAN'::public.menu_dietary_tag = ANY (dietary_tags)
          OR 'JAIN'::public.menu_dietary_tag = ANY (dietary_tags)
        )
      )
      AND NOT (
        'VEGAN'::public.menu_dietary_tag = ANY (dietary_tags)
        AND 'CONTAINS_EGG'::public.menu_dietary_tag = ANY (dietary_tags)
      )
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.menu_items
    ADD CONSTRAINT chk_menu_items_distinct_subcat
    CHECK (subcategory_id IS NULL OR subcategory_id <> category_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.menu_items
    ADD CONSTRAINT fk_menu_items_subcategory_same_tenant
    FOREIGN KEY (restaurant_id, subcategory_id)
    REFERENCES public.menu_categories(restaurant_id, id)
    ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_menu_items_restaurant_slug
  ON public.menu_items (restaurant_id, slug)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant_status_sort
  ON public.menu_items (restaurant_id, availability_status, sort_order)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant_subcat
  ON public.menu_items (restaurant_id, subcategory_id)
  WHERE deleted_at IS NULL AND subcategory_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.guard_menu_item_consistency()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cat_deleted TIMESTAMPTZ;
  v_sub_parent UUID;
  v_sub_deleted TIMESTAMPTZ;
BEGIN
  -- Keep archive / availability fields synchronized
  IF NEW.deleted_at IS NOT NULL THEN
    NEW.availability_status := 'ARCHIVED';
    NEW.is_available := false;
  ELSIF NEW.availability_status = 'ARCHIVED' THEN
    NEW.deleted_at := timezone('utc', now());
    NEW.is_available := false;
  ELSE
    NEW.is_available := (NEW.availability_status = 'AVAILABLE');
  END IF;

  NEW.is_popular := NEW.is_bestseller;
  NEW.is_veg := NOT ('NON_VEG'::public.menu_dietary_tag = ANY (NEW.dietary_tags))
    AND NOT ('CONTAINS_EGG'::public.menu_dietary_tag = ANY (NEW.dietary_tags));

  IF NEW.deleted_at IS NULL THEN
    SELECT deleted_at INTO v_cat_deleted
    FROM public.menu_categories
    WHERE id = NEW.category_id AND restaurant_id = NEW.restaurant_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Category does not belong to this restaurant' USING ERRCODE = '23503';
    END IF;
    IF v_cat_deleted IS NOT NULL THEN
      RAISE EXCEPTION 'Cannot assign menu item to an archived category' USING ERRCODE = '22023';
    END IF;

    IF NEW.subcategory_id IS NOT NULL THEN
      SELECT parent_category_id, deleted_at INTO v_sub_parent, v_sub_deleted
      FROM public.menu_categories
      WHERE id = NEW.subcategory_id AND restaurant_id = NEW.restaurant_id;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Subcategory does not belong to this restaurant' USING ERRCODE = '23503';
      END IF;
      IF v_sub_deleted IS NOT NULL THEN
        RAISE EXCEPTION 'Cannot assign menu item to an archived subcategory' USING ERRCODE = '22023';
      END IF;
      IF v_sub_parent IS DISTINCT FROM NEW.category_id THEN
        RAISE EXCEPTION 'Subcategory must belong to the selected parent category' USING ERRCODE = '22023';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_menu_items_consistency ON public.menu_items;
CREATE TRIGGER trg_menu_items_consistency
  BEFORE INSERT OR UPDATE ON public.menu_items
  FOR EACH ROW EXECUTE FUNCTION public.guard_menu_item_consistency();

-- 4. Extend public.menu_item_variants
ALTER TABLE public.menu_item_variants
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sku_code TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_menu_item_variants_default
  ON public.menu_item_variants (menu_item_id)
  WHERE is_default = true;

CREATE UNIQUE INDEX IF NOT EXISTS idx_menu_item_variants_item_name
  ON public.menu_item_variants (restaurant_id, menu_item_id, lower(trim(name)))
  WHERE is_available = true;

CREATE INDEX IF NOT EXISTS idx_menu_item_variants_sort
  ON public.menu_item_variants (restaurant_id, menu_item_id, sort_order);

-- 5. Reusable Add-on Groups
CREATE TABLE IF NOT EXISTS public.menu_addon_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  description TEXT,
  is_required BOOLEAN NOT NULL DEFAULT false,
  min_selections INTEGER NOT NULL DEFAULT 0 CHECK (min_selections >= 0),
  max_selections INTEGER NOT NULL DEFAULT 1 CHECK (max_selections >= 1),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  CHECK (max_selections >= min_selections),
  CHECK (NOT is_required OR min_selections >= 1)
);

ALTER TABLE public.menu_addon_groups ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_menu_addon_groups_restaurant_sort
  ON public.menu_addon_groups (restaurant_id, sort_order)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_menu_addon_groups_updated_at ON public.menu_addon_groups;
CREATE TRIGGER trg_menu_addon_groups_updated_at
  BEFORE UPDATE ON public.menu_addon_groups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Individual Add-ons
CREATE TABLE IF NOT EXISTS public.menu_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  addon_group_id UUID NOT NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  price_paise BIGINT NOT NULL DEFAULT 0 CHECK (price_paise >= 0),
  is_veg BOOLEAN NOT NULL DEFAULT true,
  is_available BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  FOREIGN KEY (restaurant_id, addon_group_id)
    REFERENCES public.menu_addon_groups(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.menu_addons ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_menu_addons_group_sort
  ON public.menu_addons (restaurant_id, addon_group_id, sort_order)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_menu_addons_updated_at ON public.menu_addons;
CREATE TRIGGER trg_menu_addons_updated_at
  BEFORE UPDATE ON public.menu_addons
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Menu Item <-> Add-on Group Association
CREATE TABLE IF NOT EXISTS public.menu_item_addon_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL,
  addon_group_id UUID NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_required_override BOOLEAN,
  min_selections_override INTEGER CHECK (min_selections_override IS NULL OR min_selections_override >= 0),
  max_selections_override INTEGER CHECK (max_selections_override IS NULL OR max_selections_override >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, menu_item_id, addon_group_id),
  FOREIGN KEY (restaurant_id, menu_item_id)
    REFERENCES public.menu_items(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, addon_group_id)
    REFERENCES public.menu_addon_groups(restaurant_id, id) ON DELETE CASCADE,
  CHECK (
    max_selections_override IS NULL
    OR min_selections_override IS NULL
    OR max_selections_override >= min_selections_override
  ),
  CHECK (
    is_required_override IS DISTINCT FROM true
    OR COALESCE(min_selections_override, 1) >= 1
  )
);

ALTER TABLE public.menu_item_addon_groups ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_menu_item_addon_groups_item
  ON public.menu_item_addon_groups (restaurant_id, menu_item_id, sort_order);

DROP TRIGGER IF EXISTS trg_menu_item_addon_groups_updated_at ON public.menu_item_addon_groups;
CREATE TRIGGER trg_menu_item_addon_groups_updated_at
  BEFORE UPDATE ON public.menu_item_addon_groups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Menu Item Images (Multi-image + Primary selection)
CREATE TABLE IF NOT EXISTS public.menu_item_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL,
  storage_path TEXT NOT NULL CHECK (char_length(trim(storage_path)) >= 5),
  is_primary BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  alt_text TEXT,
  mime_type TEXT CHECK (mime_type IS NULL OR mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes INTEGER CHECK (file_size_bytes IS NULL OR (file_size_bytes > 0 AND file_size_bytes <= 5242880)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  FOREIGN KEY (restaurant_id, menu_item_id)
    REFERENCES public.menu_items(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.menu_item_images ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS idx_menu_item_images_one_primary
  ON public.menu_item_images (menu_item_id)
  WHERE is_primary = true;

CREATE INDEX IF NOT EXISTS idx_menu_item_images_item_sort
  ON public.menu_item_images (restaurant_id, menu_item_id, sort_order);

DROP TRIGGER IF EXISTS trg_menu_item_images_updated_at ON public.menu_item_images;
CREATE TRIGGER trg_menu_item_images_updated_at
  BEFORE UPDATE ON public.menu_item_images
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Backfill existing single menu_items.image_path into menu_item_images cleanly
INSERT INTO public.menu_item_images (restaurant_id, menu_item_id, storage_path, is_primary, sort_order)
SELECT mi.restaurant_id, mi.id, mi.image_path, true, 0
FROM public.menu_items AS mi
WHERE mi.image_path IS NOT NULL
  AND char_length(trim(mi.image_path)) >= 5
  AND NOT EXISTS (
    SELECT 1 FROM public.menu_item_images AS img WHERE img.menu_item_id = mi.id
  );

-- 9. Menu Availability Schedules (Breakfast, Lunch, Dinner, Weekend Specials, Custom)
CREATE TABLE IF NOT EXISTS public.menu_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  schedule_type public.menu_schedule_type NOT NULL DEFAULT 'CUSTOM',
  description TEXT,
  days_of_week SMALLINT[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}'::smallint[],
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  priority INTEGER NOT NULL DEFAULT 0,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  CHECK (start_time <> end_time),
  CHECK (cardinality(days_of_week) >= 1),
  CHECK (days_of_week <@ ARRAY[0,1,2,3,4,5,6]::smallint[])
);

ALTER TABLE public.menu_schedules ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_menu_schedules_restaurant_enabled
  ON public.menu_schedules (restaurant_id, is_enabled, priority DESC)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_menu_schedules_updated_at ON public.menu_schedules;
CREATE TRIGGER trg_menu_schedules_updated_at
  BEFORE UPDATE ON public.menu_schedules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.menu_item_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL,
  schedule_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, menu_item_id, schedule_id),
  FOREIGN KEY (restaurant_id, menu_item_id)
    REFERENCES public.menu_items(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, schedule_id)
    REFERENCES public.menu_schedules(restaurant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.menu_item_schedules ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_menu_item_schedules_item
  ON public.menu_item_schedules (restaurant_id, menu_item_id);

CREATE INDEX IF NOT EXISTS idx_menu_item_schedules_schedule
  ON public.menu_item_schedules (restaurant_id, schedule_id);
