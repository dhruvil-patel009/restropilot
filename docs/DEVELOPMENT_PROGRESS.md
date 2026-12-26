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

## Day 8: Advanced Table Management, Interactive Floor Studio & Secure QR Code System (Completed)

- [x] `20261219000100_day8_table_floor_qr_schema.sql` & `20261219000200_day8_table_floor_qr_rls_rpcs.sql`: extended `table_status` (`RESERVED`, `OUT_OF_SERVICE`), created `restaurant_floors`, `restaurant_sections`, `table_layouts`, `table_qr_codes`, `table_status_history`, `qr_resolution_rate_limits`; extended `restaurant_tables` and `restaurant_settings.qr_card_settings`; added composite tenant FKs, floor archive guard, Realtime publication, granular permissions (`table.status.update`, `table.layout.manage`, `table.qr.manage`), and 19 audited `SECURITY DEFINER` RPCs including `save_floor_layout` and `resolve_public_table_qr`
- [x] `supabase/functions/resolve-qr-token/index.ts`: public rate-limited QR token resolution endpoint returning minimal public restaurant branding + table display name and short-lived signed `logoUrl`
- [x] `@restropilot/types`, `@restropilot/config`, `@restropilot/permissions`, `@restropilot/utils`, `@restropilot/validation`, and `@restropilot/ui`: added `TableStatusBadge`, `TableShapeVisual`, `QrCodeCardPreview`, `buildPublicTableQrUrl` (production HTTPS enforcement), bulk code generator, and Day 8 Zod schemas
- [x] `apps/admin-web`: Integrated `/tables` Studio (`/tables`, `/tables/floor-studio`, `/tables/floors-sections`, `/tables/new`, `/tables/:tableId`, `/tables/qr`, `/tables/qr-designer`) with Realtime synchronization, interactive drag/resize/rotate floor canvas with fixtures & undo/redo, 4 QR card presets in EN/HI/GU, and PNG/SVG/single-PDF/bulk-A4-PDF/bulk-ZIP/Print exports
- [x] `apps/customer-web`: Public `/q/:token` table check-in landing page handling valid, invalid, paused, regenerated, inactive, and rate-limited tokens without leaking private restaurant operational data
- [x] Documentation & Tests: `docs/TABLE_AND_FLOOR_STUDIO.md`, `docs/QR_SYSTEM.md`, unit/UI tests across packages and apps, and `tests/security/day8.integration.test.ts`

## Day 9: Premium Customer Digital Menu Experience (Completed)

- [x] `20261220000100_day9_customer_digital_menu.sql`: added `translations` JSONB columns (`menu_categories`, `menu_items`, `menu_item_variants`, `menu_addon_groups`, `menu_addons`), `restaurant_settings.customer_menu_settings`, isolated public Realtime projection (`public_menu_sync_keys` + `public_menu_sync_signals`), mutation triggers, audited admin RPCs (`update_customer_menu_settings`, `update_menu_category_translations`, `update_menu_item_translations`), and `get_public_customer_menu_by_token`
- [x] `supabase/functions/public-menu/index.ts`: rate-limited GET endpoint validating opaque QR tokens, calling `get_public_customer_menu_by_token`, batch-signing `restaurant-assets` images via `service_role`, and stripping private storage paths
- [x] `@restropilot/types`, `@restropilot/utils`, and `@restropilot/validation`: added `customerMenu` contracts (`PublicCustomerMenuPayload`, `CustomerMenuSettings`, `Day10OrderDraftPayload`), localization fallback, deterministic cart key generation, cart revalidation (`PRICE_CHANGED`, `UNAVAILABLE`, `INVALID_CUSTOMIZATION`), tax estimation helpers, and Zod schemas
- [x] `apps/customer-web`: zero-login `/q/:token` experience with Welcome Screen, sticky category & nested subcategory navigation, debounced search highlights, dietary filters, dish customization bottom sheet (variants, min/max/required add-ons, schedules), scoped persistent cart (`restropilot_cart_v2:${restaurantKey}:${tableKey}`), multilingual EN/HI/GU switcher, Restaurant Info & Day 10-gated Assistance UI, scoped Realtime refresh, offline stale cache guard, and PWA manifest (`VITE_CUSTOMER_APP_URL` aligned to port `3001`)
- [x] `apps/admin-web`: Business Studio `/settings/customer-menu` controls, Hindi/Gujarati category & item translation editors, and Customer Menu Preview integration
- [x] Documentation & Tests: `docs/CUSTOMER_DIGITAL_MENU.md`, unit/UI tests across `@restropilot/utils`, `@restropilot/validation`, `@restropilot/customer-web`, `@restropilot/admin-web`, and `tests/security/day9.integration.test.ts`

## Day 10: Customer Ordering & Live Order Management System (Completed)

- [x] `20261221000100_day10_ordering_sessions_schema.sql` & `20261221000200_day10_ordering_rls_rpcs.sql`: extended `table_sessions`, `orders`, `order_items`, `order_status_history`, `restaurant_settings.ordering_settings`, added `dining_session_credentials`, `order_counters`, `order_item_addons`, `order_events`, `service_requests`, `public_order_tracking_signals`, and `order_rate_limits`; implemented single atomic pricing & idempotency engine (`day10_create_order_atomic`), staff/admin RPCs, and restricted customer ordering RPCs
- [x] `supabase/functions/customer-ordering/index.ts`: rate-limited public POST gateway (`state`, `session`, `submit-order`, `track`, `cancel-order`, `service-request`) enforcing dining session credentials without exposing private order or tenant tables
- [x] `@restropilot/types`, `@restropilot/permissions`, `@restropilot/utils`, `@restropilot/validation`, and `@restropilot/ui`: added `ordering` domain contracts, transition validators, session aggregators, notification Web Audio chime helper, `OrderStatusBadge`, `ServiceRequestBadge`, `OrderTicket`, and `NotificationDrawer`
- [x] `apps/admin-web`: Live Order Command Center (`/orders`), Order Details (`/orders/:orderId`), Table Sessions (`/orders/sessions`, `/orders/sessions/:sessionId`), Manual Order Studio (`/orders/manual`), Service Request Center (`/orders/requests`), Order History (`/orders/history`), `/settings/orders` policy guard (`DISABLED` safe default), and live notification drawer
- [x] `apps/waiter-pwa` & `apps/customer-web`: live waiter table sessions/order approval/service-request tabs + quick POS, customer dining PIN/session modal, idempotent checkout & price-change reconfirmation, live order tracking sheet, self-cancel window, and scoped Realtime signal updates
- [x] Documentation & Tests: `docs/CUSTOMER_ORDER_MANAGEMENT.md`, unit/UI tests across `@restropilot/utils`, `@restropilot/validation`, `@restropilot/customer-web`, `@restropilot/admin-web`, and `tests/security/day10.integration.test.ts`

## RestroPilot Orbit OS — Complete UI/UX Transformation (Completed)

- [x] **Theme & Typography Architecture (`@restropilot/ui`, all 5 apps)**: Implemented **Orbit Dark** (`#090E1A` / `#151D30` / `#8B5CF6` / `#FF7849`), **Ivory Luxe** (`#F7F5EF` / `#FFFFFF` / `#4338CA` / `#EA580C`), **Midnight Ocean**, and **Royal Graphite** presets with Light/Dark/System persistence, optional restaurant brand accent overrides, consistent operational status colors, `Outfit` + `Plus Jakarta Sans` + `JetBrains Mono` typography (`tabular-nums`), and reduced-motion guards
- [x] **Orbit Design System Components (`@restropilot/ui`)**: Built and upgraded `BentoGrid`, `BentoCard`, `OrbitBarChart`, `OrbitAreaChart`, `OrbitDonutChart`, `SideDrawer`, `BottomSheet`, `SegmentedControl`, `SearchInput`, `SelectControl`, `OrbitTabs`, `ThemePresetSwitcher`, grouped `Sidebar` / `MobileNavigation`, `Topbar` (with POS Fullscreen toggle & global `Ctrl+K`), keyboard-navigable `CommandPalette`, and `UserMenu`
- [x] **Auth, Super Admin & Admin Command Center (`@restropilot/auth`, `super-admin`, `admin-web`)**: Upgraded split auth portals & workspace selector with atmospheric Orbit depth; rebuilt Platform Command Center and Business Command Center onto live Day 7–10 Bento telemetry; unified Menu, Table/Floor, and Order Studio headers (`OrbitTabs`); upgraded Manual Order Studio to a keyboard-assisted (`F2` / `Ctrl+Enter`) 3-zone POS terminal; added `SideDrawer` quick inspection on Order Command Center and `/settings/appearance` + `/settings/security` sections
- [x] **Customer Digital Menu, Waiter PWA & Kitchen Display**: Upgraded `DishDetailBottomSheet` to animated `BottomSheet`, polished customer hero, loading, cart, tracking stepper, Waiter PWA header, and Kitchen Display KDS columns with high-contrast rails and fullscreen toggle
- [x] **Documentation & Verification**: Added [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), UI & theme studio tests in `packages/ui/src/components.test.tsx` and `apps/admin-web/src/orbitSystem.test.tsx`, plus full monorepo `typecheck`, `lint`, `test`, and production `build`

## Day 11: Advanced Kitchen Display System & Kitchen Command Center (Completed)

- [x] `20261222000100_day11_kitchen_kds_schema.sql` & `20261222000200_day11_kitchen_rls_rpcs.sql`: added `kitchen_stations`, `kitchen_station_members`, `menu_item_station_routes`, `kitchen_settings`, `kitchen_tickets`, `kitchen_ticket_items`, `kitchen_status_history`, `kitchen_print_jobs`, `public_food_ready_signals`, `order_counters.last_kot_seq`, `menu_categories.default_kitchen_station_id`, granular RBAC permissions (`kitchen.stations.manage`, `kitchen.assign`, `kitchen.priority.update`, `kitchen.print`, `kitchen.settings.manage`), automatic multi-station KOT routing trigger on `orders` acceptance, partial item preparation & priority escalation RPCs, archival ticket reassignment guard, and Realtime publications
- [x] `supabase/functions/food-ready-display/index.ts`: public waiting-area token gateway returning strictly `orderNumber` + `PREPARING`/`READY` state + signed logo URL without exposing table numbers or customer/staff PII
- [x] `@restropilot/types`, `@restropilot/permissions`, `@restropilot/validation`, `@restropilot/utils`, `@restropilot/api-client`, & `@restropilot/ui`: added Kitchen KDS domain contracts, timestamp-based elapsed/delay/KPI helpers (`computeElapsedMinutes`, `evaluateKitchenDelayState`, `computeKitchenPerformanceMetrics`), Zod schemas, `fetchKitchenStudioBundle`, `dispatchKotPrint` (browser + Day 17 Electron hook), and `KitchenLiveTimer`, `KitchenTicketCard`, `KotPrintModal`, `KitchenLiveWorkspace`, and `FoodReadyBoardView`
- [x] `apps/admin-web`: added `/kitchen`, `/kitchen/fullscreen`, `/kitchen/station/:stationId`, `/kitchen/tickets/:ticketId`, `/kitchen/stations`, `/kitchen/chefs`, `/kitchen/routing`, `/kitchen/history`, `/kitchen/performance`, `/kitchen/food-ready`, `/settings/kitchen`, and category/item station routing in Menu Studio
- [x] `apps/kitchen-display` & `apps/customer-web`: upgraded standalone Kitchen Display (`/kds`, `/kds/station/:stationId`) to live authenticated Realtime KOT terminal; added restricted public waiting board route `/food-ready/:token`
- [x] Documentation & Tests: `docs/KITCHEN_DISPLAY_SYSTEM.md`, tests across `@restropilot/permissions`, `@restropilot/validation`, `@restropilot/utils`, `@restropilot/ui`, `@restropilot/kitchen-display`, `@restropilot/customer-web`, `@restropilot/admin-web`, and `tests/security/day11.integration.test.ts`

## Day 12: Advanced Waiter & Staff Management System (Completed)

- [x] `20261223000100_day12_staff_waiter_schema.sql` & `20261223000200_day12_staff_waiter_rls_rpcs.sql`: added `INVENTORY_MANAGER` role, extended `restaurant_invitations`, `service_requests` (`IN_PROGRESS`), `kitchen_ticket_items` (`served_quantity <= ready_quantity`), and `notifications`; added `staff_profiles` (with backfill and `accept_restaurant_invitation` auto-profile provisioning), `staff_shifts`, `staff_shift_assignments` (UTC timezone & overnight `+1d` conflict enforcement), `staff_attendance` (server timestamp & duplicate active check-in lock), `staff_section_assignments`, `staff_table_assignments`, `staff_activity_logs` (append-only), `staff_settings`, auto-route service-request & notification triggers, and 18 `SECURITY DEFINER` RPCs
- [x] `supabase/functions/manage-staff-invitation/index.ts`: tenant-scoped `POST` handler (`invite`, `resend` 60s cooldown, `revoke`) verifying `staff.invite`, blocking `SUPER_ADMIN`/`CUSTOMER` escalation, and dispatching Supabase Auth invites without plaintext passwords
- [x] `@restropilot/types`, `@restropilot/permissions`, `@restropilot/auth`, `@restropilot/validation`, `@restropilot/utils`, `@restropilot/api-client`, & `@restropilot/ui`: added `INVENTORY_MANAGER`, 10 granular staff permissions, timezone-aware `computeShiftUtcWindow`, `doUtcIntervalsOverlap`, `computeStaffOperationalMetrics`, `fetchStaffCommandBundle`, `StaffProfileCard`, `FoodDeliveryQueueCard`, `ShiftCalendarGrid`, and status badges
- [x] `apps/admin-web`: added `/staff`, `/staff/assignments` (drag-and-drop & keyboard floor canvas), `/staff/shifts`, `/staff/attendance`, `/staff/operations`, `/staff/activity`, `/staff/performance`, and `/settings/staff`
- [x] `apps/waiter-pwa`: upgraded to mobile-first Orbit Waiter Workspace with Waiter Home (shift/attendance/availability), prioritized My Tables, Manual Order POS, Active Orders, Service Requests (`Acknowledge` / `On My Way` / `Resolve`), Kitchen Ready partial/full delivery confirmation, Shift & Attendance history, persisted EN/HI/GU switcher, and Realtime chime/notifications
- [x] Documentation & Tests: `docs/STAFF_AND_WAITER_MANAGEMENT.md`, tests across `@restropilot/types`, `@restropilot/permissions`, `@restropilot/utils`, `@restropilot/validation`, `@restropilot/ui`, `@restropilot/waiter-pwa`, `@restropilot/admin-web`, and `tests/security/day12.integration.test.ts`

## Scheduled Next (Day 13+)

- [ ] Automated inventory deduction, transactional GST invoicing, direct UPI QR verification, and sales reports
