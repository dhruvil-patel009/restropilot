# RestroPilot — Day 9: Customer Digital Menu Architecture

**Last updated:** Day 9 (`feat/customer-digital-menu`)

## 1. Overview

Day 9 delivers a mobile-first, zero-login customer digital menu in `apps/customer-web` accessed directly through Day 8 opaque table QR URLs (`/q/:token`). Customers scan the QR code on their table and immediately see the restaurant's localized menu, live schedule availability, dietary indicators, variant & add-on customization, and a table-scoped local cart — without creating accounts, installing an app, or exposing private tenant identifiers or staff settings.

## 2. Public Routing & Resolution Pipeline

1. **QR Entry Route (`/q/:token/*`)** in `apps/customer-web/src/pages/CustomerQrLandingPage.tsx` extracts the opaque table QR token from the URL.
2. **Primary Resolution (`GET /functions/v1/public-menu?token=...`)** in `supabase/functions/public-menu/index.ts`:
   - Extracts client IP, hashes it with a service salt (`public_menu_v1`), and calls `public.get_public_customer_menu_by_token(p_token, p_client_ip_hash)`.
   - Validates restaurant status (`ACTIVE`), public menu toggle (`customer_menu_settings.isPublicMenuEnabled`), table active status, and QR token active/regeneration reason (`VALID`, `INVALID`, `INACTIVE_QR`, `REGENERATED`, `INACTIVE_TABLE`, `INACTIVE_RESTAURANT`, `MENU_DISABLED`, `RATE_LIMITED`).
   - Signs all active private `restaurant-assets` paths (`logoPath`, `coverPath`, category `imagePath`, item `images[].storagePath`) in one batch via `service_role` and strips internal `storagePath`/`logoPath`/`coverPath` fields before returning JSON.
3. **Scoped Fallback & Stale Offline Cache**: When the Edge Function is unreachable locally or the client is offline, `fetchPublicCustomerMenu` falls back to direct RPC (`get_public_customer_menu_by_token`) or reads a token-indexed offline cache (`restropilot_pub_menu_cache_v1:*`), surfacing a clear stale-data banner and blocking checkout preparation.

## 3. Scoped Public Realtime Synchronization

Opening private `menu_*` or `restaurant_settings` tables directly to `anon` RLS would leak hidden dishes, inactive tenants, or internal fields over Realtime. Day 9 introduces a strict two-table sync bridge in `20261220000100_day9_customer_digital_menu.sql`:

- **`public.public_menu_sync_keys`**: Internal `(restaurant_id, channel_key)` mapping table with RLS enabled and zero `anon`/`authenticated` policies.
- **`public.public_menu_sync_signals`**: Public projection holding only `(channel_key, menu_revision, updated_at)` in the `supabase_realtime` publication. Database triggers on `menu_categories`, `menu_items`, `menu_item_variants`, `menu_addon_groups`, `menu_addons`, `menu_schedules`, `menu_item_images`, `restaurant_settings`, `restaurant_operating_hours`, `restaurant_special_hours`, and `restaurants` increment `menu_revision`.
- `usePublicCustomerMenu` subscribes exclusively to `channel_key=eq.<syncChannelKey>` and invalidates the TanStack Query payload on change.

## 4. Customer Screens & UX Modules

All 14 Day 9 customer states live in `apps/customer-web/src/components/menu/`:

1. **QR Validation & Skeleton Loader** (`QrLoadingScreen`)
2. **Invalid / Paused / Regenerated / Unavailable / Offline Error Screens** (`PublicMenuStatusScreen`)
3. **Restaurant Welcome Experience** (`WelcomeExperienceView` — cover, logo, hours badge, language switcher, configurable enable/disable flag)
4. **Customer Digital Menu Home** (`CustomerMenuHome` — sticky branded header, table badge, promotional banner, featured/bestsellers/chef recommendations)
5. **Category & Subcategory Listing** (sticky horizontal category tabs + subcategory pills)
6. **Debounced Food Search & Highlighting** (search across base & translated names/descriptions with `<mark>` match highlights and empty search reset)
7. **Dietary Filter Panel** (`DietaryFilterSheet` — Vegetarian, Non-vegetarian, Vegan, Jain-friendly, Contains egg, Available-now toggle, price sorting)
8. **Food Details & Customization Bottom Sheet** (`DishDetailBottomSheet` — image gallery, allergen/prep metadata, variants, required & min/max add-on validation, kitchen notes, live integer-paise subtotal)
9. **Cart Review Drawer** (`CartReviewSheet` — quantity updates, edit customization, remove/clear, revalidation banners, subtotal & tax estimate when GST configured)
10. **Edit Cart Item Customization** (re-opens `DishDetailBottomSheet` pre-populated for an existing cart key)
11. **Restaurant Information Sheet** (`RestaurantInfoSheet` — public hours, today's special closure status, public contact links, policies, and configured Customer Assistance buttons visibly marked as activating in Day 10)
12. **Language Selector** (`LanguageSelectorSheet` — English, Hindi, Gujarati persisted per restaurant)

## 5. Cart Architecture & Day 10 Handoff Boundary

- Managed in `apps/customer-web/src/stores/useCustomerCartStore.ts` + `@restropilot/utils/src/customerMenu.ts`.
- **Tenant & Table Isolation**: Persisted in `localStorage` under `restropilot_cart_v2:${restaurantPublicKey}:${tablePublicKey}` so scanning another restaurant or table never mixes cart lines.
- **Deterministic Line Merging**: Items with identical `menuItemId + variantId + sorted addonIds + trimmed customerInstructions` merge quantities; distinct customizations become separate cart lines.
- **Silent-Substitution Prevention**: On every reload or Realtime menu revision update, `revalidateCustomerCart` detects `PRICE_CHANGED` (updates display unit price + notifies user) and `UNAVAILABLE` / `INVALID_CUSTOMIZATION` (keeps flagged item for explicit removal rather than silently deleting or ordering).
- **Day 10 Boundary**: Day 9 does not submit orders, deduct inventory, or process payments. `prepareDay10OrderPayload()` produces the structured handoff object while UI clearly labels checkout & waiter requests as activating in Day 10.

## 6. Multilingual & Admin Studio Integration

- **Customer UI Dictionary**: `apps/customer-web/src/i18n/messages.ts` provides complete EN, HI, and GU UI chrome strings.
- **Menu Entity Translations**: `translations` JSONB columns on `menu_categories`, `menu_items`, `menu_item_variants`, `menu_addon_groups`, and `menu_addons` fall back automatically to restaurant base text via `resolveLocalizedMenuText` when translations are omitted.
- **Admin Studio Controls** (`apps/admin-web`):
  - **Settings Studio -> Customer Menu** (`/settings/customer-menu`): Configures welcome screen, default & supported languages, grid/list/compact display mode, showcase sections, promo banner, public contact/address visibility, and Day 10 customer assistance visibility (`update_customer_menu_settings`).
  - **Menu Item Editor & Category Modal**: Optional Hindi & Gujarati translations saved via `update_menu_item_translations` and `update_menu_category_translations`.
  - **Customer Menu Preview** (`/menu/preview`): Reflects live `customerMenuConfig` settings inside the authenticated Business Studio.
