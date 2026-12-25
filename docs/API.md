# RestroPilot — API & RPC Contracts

**Status:** Planned for Day 3+ (No live Edge Functions or RPCs deployed on Day 2)

## Planned RPCs & Endpoints

| Layer | Name / Route | Purpose | Target Phase |
| --- | --- | --- | --- |
| Edge Function | `/functions/v1/register-restaurant` | Platform admin atomic onboarding + invite | Day 5 |
| Edge Function | `/functions/v1/resend-invitation` | Rate-limited invitation resend | Day 5 |
| Edge Function | `/functions/v1/accept-invitation` | Invitation metadata & recipient acceptance | Day 5 |
| Edge Function | `/functions/v1/manage-restaurant-status` | Activate / Suspend / Archive lifecycle | Day 5 |
| Edge Function | `/functions/v1/manage-subscription` | Plan change, trial extension, cancellation | Day 5 |
| Edge Function | `/functions/v1/platform-dashboard` | Aggregated platform metrics | Day 5 |
| RPC | `open_table_session` | Enforce 1 active session per table | Day 8+ |
| RPC | `submit_order` | Idempotent QR/Waiter order + price snapshot | Day 8+ |
| RPC | `transition_order_status` | Authorized KOT state transition + history | Day 16+ |
| RPC | `complete_session_invoice` | Atomic final invoice + UPI URI snapshot | Day 16+ |
| RPC | `verify_payment_manual` | Authorized CASH/UPI/CARD settlement | Day 16+ |
| RPC | `record_stock_movement` | Atomic inventory balance update | Day 24+ |


## Day 6: Settings & Onboarding RPCs

All Day 6 settings mutations run through audited PostgreSQL `SECURITY DEFINER` RPCs (`SET search_path = public, auth`):

- `update_restaurant_business_profile(p_restaurant_id, p_payload, p_expected_version)`
- `update_restaurant_branding(p_restaurant_id, p_payload, p_expected_version)`
- `update_restaurant_operating_hours(p_restaurant_id, p_schedule)`
- `upsert_restaurant_special_hours(p_restaurant_id, p_special_date, p_is_closed, p_intervals, p_reason)`
- `delete_restaurant_special_hours(p_restaurant_id, p_special_date)`
- `update_restaurant_regional_settings(p_restaurant_id, p_payload, p_expected_version)`
- `update_restaurant_tax_settings(p_restaurant_id, p_payload, p_expected_version)`
- `update_restaurant_invoice_settings(p_restaurant_id, p_payload, p_expected_version)`
- `update_restaurant_order_settings(p_restaurant_id, p_payload, p_expected_version)`
- `update_restaurant_notification_settings(p_restaurant_id, p_payload, p_expected_version)`
- `update_onboarding_progress(p_restaurant_id, p_step, p_completed)`

## Day 7: Menu & Category Management RPCs

All Day 7 menu mutations enforce `public.has_permission(p_restaurant_id, 'menu.manage')` inside `SECURITY DEFINER` RPCs (`SET search_path = public, pg_temp`) and log to `public.audit_logs`:

- `upsert_menu_category(...)`, `reorder_menu_categories(...)`, `archive_menu_category(...)`, `restore_menu_category(...)`
- `upsert_menu_item_full(...)`, `duplicate_menu_item(...)`, `bulk_update_menu_item_availability(...)`
- `upsert_menu_addon_group(...)`, `archive_menu_addon_group(...)`
- `upsert_menu_schedule(...)`, `toggle_menu_schedule(...)`, `archive_menu_schedule(...)`
- `validate_menu_item_selection(p_restaurant_id, p_menu_item_id, p_variant_id, p_addon_ids)` (enforces `menu.read` + server-side variant/add-on rules & integer paise pricing)

## Day 8 Table, Floor Studio & QR RPCs / Edge Function

- Floor & Section RPCs (`table.layout.manage`): `save_restaurant_floor`, `reorder_restaurant_floors`, `archive_restaurant_floor` (atomic optional reassignment), `restore_restaurant_floor`, `save_restaurant_section`, `archive_restaurant_section`, `restore_restaurant_section`
- Table & Layout RPCs: `save_restaurant_table`, `bulk_create_restaurant_tables`, `duplicate_restaurant_table`, `archive_restaurant_table`, `restore_restaurant_table`, `save_floor_layout` (optimistic locking on `restaurant_floors.version`), `update_table_status` & `bulk_update_table_status` (`table.status.update`)
- QR Lifecycle & Card Studio RPCs (`table.qr.manage`): `regenerate_table_qr`, `set_table_qr_active`, `bulk_generate_table_qrs`, `update_qr_card_settings`
- Public Scoped Token Resolution: `GET /functions/v1/resolve-qr-token?token=...` (calls `resolve_public_table_qr`, applies IP/token rate limiting, signs restaurant logo URL only for `VALID` responses)

## Day 9 Customer Digital Menu RPCs & Edge Function

- Admin Configuration & Translation RPCs (`restaurant.update` / `menu.manage`): `update_customer_menu_settings`, `update_menu_category_translations`, `update_menu_item_translations`
- Public Menu Resolution RPC & Edge Function: `GET /functions/v1/public-menu?token=...` invokes `get_public_customer_menu_by_token(p_token, p_client_ip_hash)`, checks active restaurant/table/QR/menu status, returns localized public menu JSON + opaque `syncChannelKey` + `menuRevision`, and batch-signs `restaurant-assets` URLs server-side while stripping raw storage paths.

## Day 10 Ordering, Dining Session & Service Request RPCs / Edge Function

- Admin / Staff Session & Order RPCs: `update_restaurant_ordering_policy` (`restaurant.update`), `open_table_session` / `update_table_session_pin` / `close_table_session`, `submit_manual_order` (`order.create`), `transition_order_status` (optimistic `version` lock + `order.approve` / `order.status.update` / `order.cancel`), `transition_service_request` (`service_request.manage`), and `mark_notifications_read`.
- Customer Ordering Edge Function & RPCs: `POST /functions/v1/customer-ordering` routes `state`, `session`, `submit-order`, `track`, `cancel-order`, and `service-request` via `service_role` to `get_public_ordering_state`, `establish_customer_dining_session`, `submit_customer_qr_order`, `get_customer_session_orders`, `cancel_customer_qr_order`, and `create_customer_service_request`. All pricing, availability, schedule checks, idempotency, and credential ownership checks execute in PostgreSQL.
