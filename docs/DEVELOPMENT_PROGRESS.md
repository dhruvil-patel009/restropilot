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

## Scheduled Next (Day 7–8+)

- [ ] Menu CRUD, Table QR management, and customer/waiter ordering RPCs
- [ ] KDS transitions, transactional invoicing, direct UPI QR, and manual payment verification
