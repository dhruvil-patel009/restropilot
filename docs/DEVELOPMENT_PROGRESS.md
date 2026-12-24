# RestroPilot — Development Progress

## Day 1–4 (Completed)

- [x] Monorepo, 5 Vite apps (`3000`–`3004`), `apps/desktop` placeholder, 11 shared packages
- [x] 30-table PostgreSQL schema, `Emerald Command Center` UI, PKCE auth, RBAC & RLS policies

## Day 5: Super Admin, Restaurant Onboarding & Subscription Foundation (Completed)

- [x] `20261217000100_day5_onboarding_subscriptions.sql` & `20261217000200_day5_transactional_rpcs_rls.sql` (`subscription_plans`, `subscription_history`, `restaurant_invitations`, atomic RPCs, suspension enforcement)
- [x] 6 Supabase Edge Functions (`register-restaurant`, `resend-invitation`, `accept-invitation`, `manage-restaurant-status`, `manage-subscription`, `platform-dashboard`)
- [x] Super Admin Platform Command Center (`apps/super-admin`) with real DB dashboard, 4-step registration wizard, directory, 6-tab detail view, plans, subscriptions, invitations, and audit logs
- [x] Restaurant Admin invitation acceptance UI (`/accept-invitation`) in `apps/admin-web`
- [x] Documentation: `SUPER_ADMIN.md`, `RESTAURANT_ONBOARDING.md`, `INVITATION_FLOW.md`, `SUBSCRIPTION_MANAGEMENT.md`, `EDGE_FUNCTIONS.md`

## Day 6: Restaurant Onboarding, Business Studio & Settings Management (Completed)

- [x] `20261217000300_day6_restaurant_settings_studio.sql` & `20261217000400_day6_storage_and_settings_rpcs.sql` (extended `restaurants`/`restaurant_settings` with optimistic `version` locking, `restaurant_operating_hours`, `restaurant_special_hours`, private `restaurant-assets` bucket + tenant-scoped storage RLS, 11 audited `SECURITY DEFINER` RPCs)
- [x] `packages/ui/src/components/settings/*`: `SettingsLayout`, `SettingsNavigation`, `SettingsSection`, `SetupProgressCard`, `SetupWizard`, `ImageUpload`, `ColorPicker`, `BrandingPreview`, `PreferenceToggle`, `SaveChangesBar`, `UnsavedChangesDialog`, `TimeIntervalEditor`, `WeeklyHoursEditor`, `TaxSettingsForm`, `InvoicePreview`
- [x] `packages/utils` (`isRestaurantOpenAt` timezone-aware overnight & holiday check) and `packages/validation` (GSTIN, branding, overlapping-interval validation, tax/invoice/order/notification schemas)
- [x] `apps/admin-web`: 7-step resumable `/onboarding` wizard and 10-section `/settings` Business Studio with signed-URL asset uploads, live receipt/menu previews, and read-only payment & subscription overviews
- [x] Documentation: `RESTAURANT_SETTINGS.md`, `RESTAURANT_SETUP.md`, `BRANDING_AND_STORAGE.md`, `TAX_CONFIGURATION.md`

## Day 7: Advanced Menu & Category Management Studio (Completed)

- [x] `20261218000100_day7_menu_management_schema.sql` & `20261218000200_day7_menu_rls_storage_rpcs.sql` (extended `menu_categories`, `menu_items`, `menu_item_variants` with hierarchy/cycle guards, dietary tags, variants, promo pricing; added `menu_addon_groups`, `menu_addons`, `menu_item_addon_groups`, `menu_item_images`, `menu_schedules`, `menu_item_schedules`; tenant-scoped storage policies for `<restaurant_id>/menu/*`; 13 audited `SECURITY DEFINER` RPCs including `validate_menu_item_selection`)
- [x] `@restropilot/types`, `@restropilot/utils`, and `@restropilot/validation` extended with menu domain contracts, integer paise helpers, timezone-aware overnight/overlapping schedule evaluation, and strict Zod schemas
- [x] `@restropilot/ui`: `DietaryMark`, `DietaryBadgeGroup`, `SpiceLevelBadge`, `MenuHighlightBadges`, `MenuAvailabilityBadge`, `MenuImageGalleryUploader`, and `CustomerMenuPreviewSurface`
- [x] `apps/admin-web`: Menu Management Studio (`/menu`, `/menu/categories`, `/menu/items/new`, `/menu/items/:itemId`, `/menu/addons`, `/menu/schedules`, `/menu/preview`) with KPIs, grid/table views, bulk availability, drag-and-drop category ordering, multi-image gallery upload with progress, variants & add-on groups, schedule overlap detection, and authenticated Customer Menu Preview
- [x] Documentation & Tests: `docs/MENU_MANAGEMENT.md`, unit/UI tests across `@restropilot/utils`, `@restropilot/validation`, `@restropilot/ui`, `@restropilot/admin-web`, and `tests/security/day7.integration.test.ts`

## Scheduled Next (Day 8+)

- [ ] Table QR management, dining session lifecycle, and customer/waiter ordering RPCs
- [ ] KDS transitions, transactional invoicing, direct UPI QR, and manual payment verification
