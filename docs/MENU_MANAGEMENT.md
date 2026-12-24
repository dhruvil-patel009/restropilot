# RestroPilot — Day 7 Menu & Category Management Studio

## Overview

The **Menu Management Studio** (`/menu` and sub-routes in `apps/admin-web`) provides tenant-scoped management of menu categories, subcategories, food items, pricing, portion variants, reusable add-on groups, private food photography, availability schedules, and an authenticated Customer Menu Preview.

## Routes & Roles

| Route | Screen | Required Permission | Allowed Roles |
| :--- | :--- | :--- | :--- |
| `/menu` | Menu Catalog Dashboard | `menu.read` | `RESTAURANT_ADMIN`, `MANAGER` |
| `/menu/categories` | Category Architecture | `menu.read` | `RESTAURANT_ADMIN`, `MANAGER` |
| `/menu/items/new` | Create Menu Dish | `menu.manage` | `RESTAURANT_ADMIN`, `MANAGER` |
| `/menu/items/:itemId` | Dish Editor (Read-only if lacking `menu.manage`) | `menu.read` | `RESTAURANT_ADMIN`, `MANAGER` |
| `/menu/addons` | Reusable Add-on Groups | `menu.read` | `RESTAURANT_ADMIN`, `MANAGER` |
| `/menu/schedules` | Menu Schedules (Breakfast/Lunch/Dinner/Overnight) | `menu.read` | `RESTAURANT_ADMIN`, `MANAGER` |
| `/menu/preview` | Authenticated Customer Menu Preview | `menu.read` | `RESTAURANT_ADMIN`, `MANAGER` |

## Database Architecture (`20261218000100` & `20261218000200`)

- **Extended Tables:** `menu_categories` (nested `parent_category_id`, unique per-restaurant `slug`, `image_path`, `icon_name`, `version`, cycle & non-empty archival guards), `menu_items` (`subcategory_id`, unique `slug`, integer minor-unit `base_price_paise` / `promo_price_paise`, `dietary_tags`, `allergens`, `prep_time_minutes`, `spice_level`, `is_bestseller`, `is_chef_recommended`, `is_featured`, `availability_status`, `sort_order`, `tax_category_name`, `tax_rate_bps_override`), `menu_item_variants` (`sort_order`, `is_default`, `sku_code`).
- **New Tables:** `menu_addon_groups`, `menu_addons`, `menu_item_addon_groups`, `menu_item_images`, `menu_schedules`, `menu_item_schedules`.
- **Money & Pricing:** Stored exclusively as integer minor units (`BIGINT` paise/cents). Promotional prices are checked strictly `< base_price_paise`.
- **Server-Side Selection Validation:** `validate_menu_item_selection(p_restaurant_id, p_menu_item_id, p_variant_id, p_addon_ids)` validates dish availability, variant ownership, and `is_required` / `min_selections` / `max_selections` rules on PostgreSQL.

## Storage Architecture

- **Bucket:** Private `restaurant-assets` (`public = false`, 5 MB max, `image/jpeg`, `image/png`, `image/webp` only).
- **Menu Paths:** `<restaurant_id>/menu/categories/<uuid>.<ext>` and `<restaurant_id>/menu/items/<uuid>.<ext>`.
- **Storage RLS:** `menu.read` required for `SELECT`; `menu.manage` required for `INSERT`/`UPDATE`/`DELETE` scoped to `<restaurant_id>/menu/(categories|items)/...`. Path traversal (`..`) is explicitly blocked.
