# RestroPilot — Day 10: Customer Ordering & Live Order Management System

## 1. Architecture Overview

Day 10 connects **Customer QR Ordering**, **Waiter/Manager Manual POS Ordering**, **Table Dining Sessions**, **Live Order Operations**, **Customer Order Tracking**, **Service Requests**, and **Scoped Realtime** through a single PostgreSQL transactional pricing and lifecycle engine.

## 2. Database Schema (`20261221000100` & `20261221000200`)

- **Migrations**
  - `supabase/migrations/20261221000100_day10_ordering_sessions_schema.sql`: safely extends enums (`order_status` with `PENDING`, `ACCEPTED`, `REJECTED`; `order_source` with `WAITER`, `MANAGER`, `ADMIN`; adds `dining_auth_policy`, `service_request_type`, `service_request_status`), adds columns to `table_sessions`, `orders`, `order_items`, `order_status_history`, `restaurant_settings.ordering_settings`, and creates `dining_session_credentials`, `order_counters`, `order_item_addons`, `order_events`, `service_requests`, `public_order_tracking_signals`, and `order_rate_limits`.
  - `supabase/migrations/20261221000200_day10_ordering_rls_rpcs.sql`: applies tenant-scoped RLS, attaches `supabase_realtime` cleanly (`orders`, `table_sessions`, `service_requests`, `notifications`, `public_order_tracking_signals`), sets up timezone-aware schedule evaluation (`day10_is_schedule_active`), single atomic order engine (`day10_create_order_atomic`), staff/admin RPCs, and restricted customer ordering RPCs.

## 3. Dining Session & Privacy Architecture

- **One Active Session Per Table**: Enforced by partial unique index `uq_table_sessions_one_active_per_table`. Opening a session automatically allocates `SES-XXXXXX` and marks the table `OCCUPIED`. Serving one order never releases the table; closing an active session transitions it to `CLOSED` and sets the table to `CLEANING` or `AVAILABLE`.
- **Two Configurable Dining Authorization Policies** (`DISABLED` secure default):
  1. `STAFF_ACTIVATED_SESSION`: Waiter/Manager must first open an active dining session for the table; optional 4–6 digit table PIN (`pin_hash` + display token) guards session join.
  2. `SHORT_LIVED_QR_TOKEN`: Scanning an active physical QR issues a short-lived dining credential (`sessionCredentialTtlMinutes`, default `120m`) and auto-opens or joins the table session.
- **Per-Credential Order Privacy**: Each customer credential receives a CSPRNG `session_token` (`dining_session_credentials`) plus an opaque 64-char `tracking_channel_key`. Guests sharing a table with separate credentials can submit orders into the same table `table_session_id` (supporting multi-round ordering and future consolidated Day 14 billing), while `get_customer_session_orders` and `cancel_customer_qr_order` filter strictly by `placed_credential_id` so one guest cannot view or cancel another guest's private orders.

## 4. Single Pricing Engine & Idempotent Order Creation

Both `submit_customer_qr_order` and `submit_manual_order` invoke `day10_create_order_atomic`:
- Rejects disabled restaurants, archived tables, missing/expired credentials, and disabled schedules (`day10_is_schedule_active` matching `0=Monday .. 6=Sunday` + overnight intervals).
- Recalculates every dish, active promo price, variant price, and required/min/max add-on rule exclusively on PostgreSQL in integer `paise` (client-supplied prices are ignored or used strictly to detect `PRICE_CHANGED:` staleness and require explicit guest reconfirmation).
- Allocates `ORD-XXXXXX` using row-locked atomic `order_counters`.
- Enforces scoped idempotency via `(restaurant_id, idempotency_scope, idempotency_key)` + SHA-256 `payload_hash` check (returning `idempotentReplay: true` for identical retries; rejecting reuse with a modified payload).
- Persists immutable snapshots (`item_name_snapshot`, `variant_name_snapshot`, `unit_base_price_paise`, `addons_unit_total_paise`, `line_total_paise`, `tax_rate_bps_snapshot`, `order_item_addons`), `order_status_history`, `order_events`, and `notifications` atomically.

## 5. Order Lifecycle & Concurrency

```text
PENDING (NEW) ──► ACCEPTED (CONFIRMED) ──► PREPARING ──► READY ──► SERVED
   │                 │                        │            │
   ├─► REJECTED      └─► CANCELLED            └─► CANCELLED └─► CANCELLED
   └─► CANCELLED
```

- Optimistic concurrency (`expected_version`) inside `transition_order_status` prevents conflicting simultaneous staff updates (`VERSION_CONFLICT`).
- Customer self-cancellation via `cancel_customer_qr_order` is restricted to `PENDING`/`NEW` orders (unless `customerCanCancelAccepted` is explicitly enabled) within `customerCancelWindowMinutes` and scoped to the placing `placed_credential_id`.

## 6. Routes & Edge Function

- **Edge Function**: `supabase/functions/customer-ordering/index.ts` (POST actions: `state`, `session`, `submit-order`, `track`, `cancel-order`, `service-request`). Rate-limited via `order_rate_limits` and strictly server-authenticated via `service_role` calling customer RPCs.
- **Admin Studio (`apps/admin-web`)**: `/orders`, `/orders/sessions`, `/orders/sessions/:sessionId`, `/orders/manual`, `/orders/requests`, `/orders/history`, `/orders/:orderId`, plus `/settings/orders`.
- **Waiter PWA (`apps/waiter-pwa`)**: Live `tables` (open/close session + table PIN), `orders` (accept/reject/serve), `alerts` (service requests & ready queue pickups), and `quick-order` (manual waiter POS).
- **Customer Web (`apps/customer-web`)**: Dining session gate (`DiningSessionModal`), idempotent cart submission & price-change confirmation (`CartReviewSheet`), live order confirmation & tracking timeline + order history (`CustomerOrderTrackingSheet`), and live table service requests (`CALL_WAITER`, `REQUEST_WATER`, `REQUEST_ASSISTANCE`, `REQUEST_BILL` — bill request creates a staff alert without generating a premature Day 14 invoice).

## 7. Future Readiness (Day 11–16)

- Fulfillment statuses remain decoupled from payment status (`orders` has zero premature paid transitions).
- `table_sessions` accumulates eligible non-cancelled/non-rejected order totals cleanly via `calculateSessionOrderTotals` for Day 14 GST billing & direct UPI QR settlement.
- `order_items` snapshots carry immutable `menu_item_id`, `variant_id`, and `quantity` for Day 11 KDS routing and Day 13 inventory deduction hooks.
