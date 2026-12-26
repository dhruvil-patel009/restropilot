# RestroPilot — Day 11: Advanced Kitchen Display System & Kitchen Command Center

## 1. Architecture Overview

Day 11 integrates a real-time **Kitchen Display System (KDS)** into the RestroPilot Orbit OS platform across:
- **PostgreSQL & Triggers (`20261222000100` & `20261222000200`)** for automatic multi-station Kitchen Order Ticket (KOT) generation, item-level & partial-quantity prep tracking, priority escalation, chef assignment, printable ticket logs, and conflict-free order state synchronization.
- **Kitchen Command Center (`apps/admin-web`)** for station management, menu-to-station routing, live KOT board, fullscreen monitor mode, print preview (`58mm` / `80mm` / `A4`), ticket history & reprints, auditable preparation performance analytics, and `/settings/kitchen`.
- **Dedicated Kitchen KDS Terminal (`apps/kitchen-display`)** with role-restricted access (`KITCHEN_STAFF`, `MANAGER`, `RESTAURANT_ADMIN`), live Realtime queues, audio notifications, fullscreen touch display, and Day 17 Electron native print bridge hooks.
- **Restricted Public Food-Ready Waiting Board (`apps/customer-web` + Edge Function)** displaying strictly `orderNumber` + `PREPARING`/`READY` columns via opaque token (`food-ready-display`) without exposing customer PII, table numbers, or line items.

## 2. Database Schema & Migrations

1. `supabase/migrations/20261222000100_day11_kitchen_kds_schema.sql`:
   - Enums: `kitchen_ticket_status` (`QUEUED`, `PREPARING`, `READY`, `COMPLETED`, `CANCELLED`), `kitchen_item_status` (`QUEUED`, `PREPARING`, `READY`, `CANCELLED`), `kitchen_priority` (`NORMAL`, `HIGH`, `URGENT`), `kitchen_routing_mode` (`ITEM_THEN_CATEGORY_THEN_FALLBACK`, `CATEGORY_ONLY`, `ALL_TO_DEFAULT`).
   - Permissions: adds `kitchen.stations.manage`, `kitchen.assign`, `kitchen.priority.update`, `kitchen.print`, and `kitchen.settings.manage` to `role_permissions` cleanly atop Day 4 `kitchen.read` / `kitchen.update`.
   - Core Tables: `kitchen_stations`, `kitchen_station_members`, `menu_item_station_routes`, `kitchen_settings`, `kitchen_tickets`, `kitchen_ticket_items`, `kitchen_status_history` (append-only audit log), `kitchen_print_jobs`, `public_food_ready_signals`, plus `order_counters.last_kot_seq` and `menu_categories.default_kitchen_station_id` composite tenant FK.
   - Integrity Guards: tenant-immutability triggers, append-only history guard, strict `CHECK` preventing `ready_quantity + cancelled_quantity > ordered_quantity`, and composite idempotency keys (`UNIQUE (order_id, station_dedup_key)` & `UNIQUE (order_item_id, station_dedup_key)`).

2. `supabase/migrations/20261222000200_day11_kitchen_rls_rpcs.sql`:
   - Tenant-scoped `SELECT` RLS policies; mutations handled exclusively through audited `SECURITY DEFINER` RPCs.
   - Attaches `kitchen_tickets`, `kitchen_ticket_items`, `kitchen_stations`, `kitchen_station_members`, `kitchen_settings`, `menu_item_station_routes`, and `public_food_ready_signals` to `supabase_realtime`.
   - `day11_generate_kots_for_order`: fires via `trg_orders_day11_kot_sync` when an order enters `ACCEPTED`/`CONFIRMED`, splits items across active stations (or marks `is_fallback_unassigned = true` with staff notification if no station exists so zero items are lost), allocates atomic `KOT-XXXXXX` numbers, and respects `routing_mode`.
   - Circular Sync Protection: kitchen item/ticket progression synchronizes `orders` forward to `PREPARING` and `READY` only (`day11_sync_ticket_and_order_state`), while `trg_orders_day11_ready_guard` prevents marking an order `READY` while active KOT items remain unfinished, and leaves `SERVED` exclusively to waiter/manager fulfillment actions.

## 3. RPCs & Edge Function

- **Staff/Admin RPCs**:
  - `upsert_kitchen_station` & `archive_or_restore_kitchen_station` (blocks archiving stations with unresolved active tickets unless `reassignToStationId` is specified)
  - `set_kitchen_station_members`, `set_menu_category_kitchen_station`, `set_menu_item_station_routes`
  - `update_kitchen_settings` (includes rotating `foodReadyToken`)
  - `assign_kitchen_ticket_chef`, `update_kitchen_ticket_priority` (requires reason for `HIGH`/`URGENT`)
  - `advance_kitchen_item_status` (partial quantity ready support via `deltaQuantity`), `transition_kitchen_ticket_status`
  - `record_kitchen_print_job` (reprint counters & fail logging)
- **Public Edge Function & Projection**:
  - `supabase/functions/food-ready-display/index.ts` invokes `get_public_food_ready_display` via `service_role`, injects a short-lived signed restaurant logo URL, and projects solely `orderNumber` + `PREPARING`/`READY` entries.

## 4. Application Screens & Routes

- **Admin Studio (`apps/admin-web`)**:
  - `/kitchen` & `/kitchen/fullscreen` (`KitchenCommandCenterPage` powered by `@restropilot/ui` `KitchenLiveWorkspace`)
  - `/kitchen/station/:stationId` & `/kitchen/tickets/:ticketId`
  - `/kitchen/stations` & `/kitchen/chefs` (`KitchenStationsPage`)
  - `/kitchen/routing` (`MenuStationRoutingPage` + station fields in `MenuCategoriesPage` & `MenuItemEditorPage`)
  - `/kitchen/history` (`KitchenHistoryPage` & reprint modal)
  - `/kitchen/performance` (`KitchenPerformancePage` computed strictly from `acceptedAt`, `prepStartedAt`, `readyAt` timestamps)
  - `/kitchen/food-ready` (`FoodReadyPreviewPage`)
  - `/settings/kitchen` (`SettingsStudioPage` KDS tolerances, auto-print, routing mode, & public board visibility)
- **Dedicated Kitchen App (`apps/kitchen-display`)**:
  - `/kds` & `/kds/station/:stationId` (`LiveKitchenDisplayScreen`)
- **Customer Public Board (`apps/customer-web`)**:
  - `/food-ready/:token` (`PublicFoodReadyPage` + `public_food_ready_signals` Realtime)

## 5. Manual Remote Migration & Edge Function Deployment

```bash
pnpm exec supabase db push --remote
pnpm exec supabase functions deploy food-ready-display --remote=<project-ref>
pnpm exec supabase gen types typescript --remote > packages/types/src/database.ts
```
