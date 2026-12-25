# RestroPilot — Database Design

**Status:** Day 2 Schema & Migrations Created (29 Tables, RLS Enabled Deny-by-Default)

See [DATABASE_ERD.md](DATABASE_ERD.md) for the Mermaid ER diagram and [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) for local application and type regeneration commands.

## 1. Engineering Standards

- UUID primary keys with `gen_random_uuid()`
- Explicit tenant-scoped `restaurant_id` columns and composite tenant foreign keys `(restaurant_id, id)` to prevent cross-tenant linking
- `TIMESTAMPTZ` stored in UTC, default restaurant timezone `Asia/Kolkata`
- `BIGINT` integer paise for all monetary amounts; `NUMERIC(12, 3)` for exact inventory quantities
- `updated_at` triggers via `public.set_updated_at()` with `SET search_path = public, pg_temp`

## 2. Key Business Constraints Enforced

- **One active dining session per table:** `idx_one_active_session_per_table` partial unique index on `table_sessions(table_id)`
- **Maximum one final invoice per dining session:** `idx_one_final_invoice_per_session` partial unique index on `invoices(session_id) WHERE status <> 'VOID'`
- **Unique invoice numbers per restaurant:** `UNIQUE (restaurant_id, invoice_number)`
- **Idempotency:** Restaurant-scoped partial unique indexes on `orders`, `invoices`, and `payments`
- **Immutable snapshots:** `order_items` price/name snapshots; `invoices` historical `merchant_upi_id_snapshot`, `merchant_payee_name_snapshot`, and `upi_uri_snapshot`
- **Non-negative inventory:** `CHECK (current_quantity >= 0)` and `CHECK (balance_after >= 0)`

## 6. Day 5 Onboarding, Invitations & Subscriptions

- `20261217000100_day5_onboarding_subscriptions.sql` adds `subscription_plans`, `subscription_history`, `restaurant_invitations`, and extends `restaurants` & `subscriptions` with lifecycle statuses (`PENDING | ACTIVE | SUSPENDED | ARCHIVED`), snapshots, and idempotency keys.
- `20261217000200_day5_transactional_rpcs_rls.sql` enforces `SUSPENDED` / `ARCHIVED` tenant blocking in DB authorization helpers and provides transactional RPCs (`register_restaurant_atomic`, `accept_restaurant_invitation`, `manage_restaurant_status_atomic`, `manage_subscription_atomic`, `get_platform_dashboard_metrics`, `update_restaurant_details_atomic`, `upsert_subscription_plan_atomic`).


## Day 6: Settings & Schedule Extensions

- `restaurants`: Added `legal_name`, `description`, `tagline`, `fssai_number`, `website_url`, `social_links`, and `version` (optimistic locking).
- `restaurant_settings`: Added branding (`logo_path`, `cover_path`, `primary_color`, `accent_color`, `menu_theme`), regional (`default_language`, `date_format`, `time_format`), GST/tax (`gst_enabled`, `gstin`, `legal_business_name`, `registered_address`, `default_tax_rate_bps`, `tax_inclusive_pricing`, `tax_categories`), invoice (`invoice_prefix`, `receipt_header`, `receipt_footer`, `show_logo`, `show_contact_info`, `show_tax_details`, `thank_you_message`, `paper_size`), order & notification preferences, `onboarding_step`, `onboarding_completed_at`, and `version`.
- `restaurant_operating_hours`: Weekly Mon–Sun schedule (`day_of_week` 0–6, `is_closed`, `intervals` JSONB).
- `restaurant_special_hours`: Date-specific holiday/temporary closure overrides (`special_date`, `is_closed`, `intervals`, `reason`).

## Day 7: Menu & Category Extensions

- `menu_categories`: Added `parent_category_id` (self-FK `(restaurant_id, parent_category_id)` with cycle & depth guard trigger + non-empty archive guard), `slug` (restaurant-unique active slug), `image_path`, `icon_name`, `version`.
- `menu_items`: Added `subcategory_id`, `slug`, `promo_price_paise` (`< base_price_paise`), `dietary_tags`, `allergens`, `allergen_notes`, `prep_time_minutes`, `spice_level`, `is_bestseller`, `is_chef_recommended`, `is_featured`, `availability_status`, `sort_order`, `tax_category_name`, `tax_rate_bps_override`, `version`.
- `menu_item_variants`: Added `sort_order`, `is_default`, `sku_code` with single-default and unique active-name indexes.
- Added `menu_addon_groups`, `menu_addons`, `menu_item_addon_groups`, `menu_item_images`, `menu_schedules`, and `menu_item_schedules` with composite tenant foreign keys `(restaurant_id, id)`, RLS enabled, and updated_at triggers.

## Day 8: Table, Floor Studio & Secure QR Extensions

- `table_status` enum extended with `RESERVED` and `OUT_OF_SERVICE`; added `table_shape` (`ROUND`, `SQUARE`, `RECTANGLE`, `BOOTH`, `COUNTER`) and `floor_layout_element_type` (`ENTRANCE`, `EXIT`, `KITCHEN`, `SERVICE_COUNTER`, `RECEPTION`, `DECORATIVE_WALL`).
- `restaurant_floors` & `restaurant_sections`: multi-floor hierarchy, canvas dimensions (`canvas_width`, `canvas_height`, `grid_size`, `version`), floor archive active-table guard trigger, and composite `(restaurant_id, id)` FK bounds.
- `restaurant_tables`: extended with `floor_id`, `section_id`, `shape`, `position_x`, `position_y`, `width`, `height`, `rotation_deg`, `display_order`, `notes`, `deleted_at`, active-only `table_code` unique index, and cross-tenant hierarchy validation trigger.
- `table_layouts`: stores non-table floor fixtures (entrances, exits, kitchen windows, service counters, reception, decorative walls).
- `table_qr_codes`: stores 32-char CSPRNG base64url opaque tokens, single-active-per-table partial unique index, version history, deactivation tracking (`REGENERATED`, `MANUAL_DEACTIVATION`, `TABLE_ARCHIVED`), and scan telemetry.
- `table_status_history`: append-only table operational status audit log protected against UPDATE/DELETE.
- `qr_resolution_rate_limits` & `restaurant_settings.qr_card_settings`: public QR resolution rate-limit buckets and JSONB card template config.

## Day 9: Customer Digital Menu, Translations & Public Sync Projection

- `menu_categories`, `menu_items`, `menu_item_variants`, `menu_addon_groups`, and `menu_addons`: extended with optional `translations` JSONB maps (`hi`, `gu` name and description overrides) defaulting to `{}`.
- `restaurant_settings`: extended with `customer_menu_settings` JSONB storing public menu enablement, welcome screen toggle/copy, supported languages, display layout (`GRID | LIST | COMPACT`), showcase section toggles, promo banner, public contact/address visibility, assistance visibility flags, and public policies.
- `public_menu_sync_keys` & `public_menu_sync_signals`: strict internal-to-opaque sync channel bridge (`channel_key` + `menu_revision` + `updated_at`) published to `supabase_realtime` and updated via triggers across menu, schedule, settings, operating hours, and restaurant status changes without exposing private tenant UUIDs or menu rows to `anon`.

## Day 10: Customer Ordering, Dining Sessions & Service Request Schema

- Enum extensions: `order_status` extended safely with `PENDING`, `ACCEPTED`, `REJECTED`; `order_source` extended with `WAITER`, `MANAGER`, `ADMIN`; added `dining_auth_policy` (`DISABLED`, `STAFF_ACTIVATED_SESSION`, `SHORT_LIVED_QR_TOKEN`), `service_request_type` (`CALL_WAITER`, `REQUEST_WATER`, `REQUEST_ASSISTANCE`, `REQUEST_BILL`), and `service_request_status`.
- Extended `table_sessions` (`session_code`, `assigned_staff_id`, `activation_policy`, `pin_hash`, `pin_display_token`, `version`, partial unique `uq_table_sessions_one_active_per_table`), `orders` (`placed_credential_id`, `table_id`, `customer_instructions`, `staff_notes`, `rejected_*`, `cancelled_by_actor`, `estimated_prep_minutes`, `idempotency_scope`, `payload_hash`, `version`), `order_items` (`variant_name_snapshot`, `unit_base_price_paise`, `addons_unit_total_paise`, `tax_rate_bps_snapshot`), `order_status_history` (`actor_type`, `source`), and `restaurant_settings.ordering_settings`.
- New tables: `dining_session_credentials`, `order_counters` (`ORD-XXXXXX` & `SES-XXXXXX` row locks), `order_item_addons`, `order_events`, `service_requests` (partial active dedup index), `public_order_tracking_signals`, and `order_rate_limits`.
