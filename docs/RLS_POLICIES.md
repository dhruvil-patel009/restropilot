# RestroPilot — Row Level Security (RLS) Policy Inventory

All 30 tables (29 Day 2 tables + `role_permissions`) have `ENABLE ROW LEVEL SECURITY`.

## Helper Functions (`20261216001200_rbac_permissions_and_helpers.sql`)

All helpers are `SECURITY DEFINER`, `SET search_path = public, pg_temp`, use `auth.uid()` internally, and revoke `PUBLIC` execution:
- `public.is_platform_admin()`
- `public.is_restaurant_member(p_restaurant_id UUID)`
- `public.has_restaurant_role(p_restaurant_id UUID, p_allowed_roles public.user_role[])`
- `public.has_permission(p_restaurant_id UUID, p_permission TEXT)`
- `public.get_my_memberships()`
- `public.get_my_permissions(p_restaurant_id UUID)`
- `public.record_audit_log(...)` (granted to `service_role` only)

## Active Policies (`20261216001300_rls_policies_day4.sql` + `001100`)

| Table | Policy Name | Operation | Scope |
| --- | --- | --- | --- |
| `profiles` | `profiles_select_own` | `SELECT` | `auth.uid() = id` |
| `role_permissions` | `role_permissions_select_authenticated` | `SELECT` | `authenticated` |
| `platform_admins` | `platform_admins_select_own` | `SELECT` | `auth.uid() = user_id AND is_active` |
| `restaurants` | `restaurants_select_member_or_admin` | `SELECT` | Active member or platform admin |
| `restaurant_members` | `restaurant_members_select_scoped` | `SELECT` | Own rows or `staff.read` |
| `subscriptions` | `subscriptions_select_scoped` | `SELECT` | Platform admin or `RESTAURANT_ADMIN` |
| `restaurant_settings` | `restaurant_settings_select_member` | `SELECT` | Active member |
| `restaurant_payment_settings` | `restaurant_payment_settings_select_restricted` | `SELECT` | `payment.settings.manage` or `invoice.read` |
| `menu_categories`, `menu_items`, `menu_addon_groups`, `menu_addons`, `menu_schedules` | `*_select_scoped` | `SELECT` | `menu.manage` (includes archived/hidden) or active + `menu.read` |
| `menu_item_variants`, `menu_item_addon_groups`, `menu_item_images`, `menu_item_schedules` | `*_select_scoped` | `SELECT` | `menu.read` |
| `restaurant_tables`, `table_sessions` | `*_select_scoped` | `SELECT` | `table.read` |
| `orders`, `order_items`, `order_status_history` | `*_select_scoped` | `SELECT` | `order.read` or `kitchen.read` |
| `customers`, `feedback` | `*_select_scoped` | `SELECT` | `RESTAURANT_ADMIN`, `MANAGER`, `CASHIER` |
| `invoices`, `invoice_items`, `payments` | `*_select_scoped` | `SELECT` | `invoice.read` |
| `inventory_items`, `stock_movements`, `suppliers`, `purchases`, `purchase_items` | `*_select_scoped` | `SELECT` | `inventory.read` |
| `expenses` | `expenses_select_scoped` | `SELECT` | `report.read` |
| `notifications` | `notifications_select_own` | `SELECT` | Own `recipient_user_id` + active member |
| `push_subscriptions` | `push_subscriptions_select_own` | `SELECT` | Own `user_id` |
| `audit_logs` | `audit_logs_select_scoped` | `SELECT` | Platform admin or `audit.read` |
| `restaurant_floors`, `restaurant_sections`, `table_layouts`, `table_status_history` | `*_select_scoped` | `SELECT` | `table.read` |
| `table_qr_codes` | `table_qr_codes_select_scoped` | `SELECT` | `table.qr.manage` (all lifecycle rows) or `table.read` (`is_active = true` only) |
| `qr_resolution_rate_limits` | *(none)* | All | Denied to all clients (`service_role` & `SECURITY DEFINER` only) |
| `public_menu_sync_keys` | *(none)* | All | Denied to all clients (`service_role` & `SECURITY DEFINER` only) |
| `public_menu_sync_signals` | `public_menu_sync_signals_select_public` | `SELECT` | `anon`, `authenticated` (opaque `channel_key` + `menu_revision` only; zero tenant/item columns) |
| `dining_session_credentials` | *(none)* | All | Denied to all clients (`service_role` & `SECURITY DEFINER` only) |
| `order_counters`, `order_rate_limits` | *(none)* | All | Denied to all clients (`service_role` & `SECURITY DEFINER` only) |
| `order_item_addons`, `order_events` | `*_select_scoped` | `SELECT` | `order.read` or `kitchen.read` |
| `service_requests` | `service_requests_select_scoped` | `SELECT` | `table.read` or `order.read` or `service_request.manage` |
| `public_order_tracking_signals` | `public_order_tracking_signals_select` | `SELECT` | `anon`, `authenticated` (opaque `channel_key` + `order_revision` only; zero order/tenant columns) |

Direct table `INSERT`, `UPDATE`, and `DELETE` remain denied by RLS; Day 6–10 settings, menu, translation, table, QR, dining session, order, and service request mutations execute exclusively inside audited `SECURITY DEFINER` RPCs. Public QR scans, menus, and customer self-orders run through rate-limited Edge Functions (`resolve-qr-token`, `public-menu`, `customer-ordering`) without exposing private tenant tables or other guests' orders.
