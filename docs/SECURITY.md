# RestroPilot — Security & Compliance

**Status:** Day 5 Super Admin Edge Functions, Invitation Hashing & Suspension Enforcement Implemented

See [RLS_POLICIES.md](RLS_POLICIES.md), [RBAC.md](RBAC.md), [EDGE_FUNCTIONS.md](EDGE_FUNCTIONS.md), and [SECURITY_TESTING.md](SECURITY_TESTING.md).

## 1. Day 2 & Day 3 Security Controls

- **RLS Enabled Everywhere:** `ENABLE ROW LEVEL SECURITY` is active on all 29 application tables.
- **Day 3 Profile Policy:** `20261216001100_auth_profile_foundation.sql` adds only `profiles_select_own` (`TO authenticated USING (auth.uid() = id)`), plus a `SECURITY DEFINER` trigger `handle_new_user()` with `SET search_path = public, pg_temp` that never copies role metadata.
- **Safe Redirects:** `getSafeRedirectPath` rejects external URLs, `//host`, control characters, and auth-page loops.
- **No Token/Password Logging:** Credentials and tokens are never logged, never stored in Zustand/custom `localStorage`, and never displayed in UI.
- **Cache Isolation:** Query caches are cleared on logout and user identity changes.

## 2. Important Architectural Boundary

- **Route guards (`ProtectedRoute`) are UI controls, not database security boundaries.** All tenant isolation and role permissions must be enforced by PostgreSQL RLS and Edge/RPC functions (Day 4+).

## 3. Day 4 Roadmap

- Implement `is_platform_admin()` and `has_restaurant_role()` helpers and reviewed per-table RLS policies across operational tables.


## Day 6: Settings & Storage Security

- Every Day 6 RPC enforces `public.has_permission(p_restaurant_id, 'restaurant.update')`, rejects suspended/archived tenants, allowlists editable columns, checks optimistic `version` concurrency, and writes to `public.audit_logs`.
- `restaurant_settings` and `restaurants` lifecycle/entitlement columns (`status`, `slug`, `subscription_id`) cannot be modified by Restaurant Admins.
- `restaurant-assets` storage bucket is private (`public = false`); `storage.objects` RLS limits writes/deletes to active `RESTAURANT_ADMIN` members of the `<restaurant_id>` prefix and reads to `RESTAURANT_ADMIN`/`MANAGER`.

## Day 7: Menu & Storage Security

- Every Day 7 menu mutation RPC enforces `public.has_permission(p_restaurant_id, 'menu.manage')`, validates tenant ownership of parent categories, subcategories, variants, add-on groups, schedules, and storage paths, and writes an entry to `public.audit_logs`.
- Direct table `INSERT` / `UPDATE` / `DELETE` remains denied by default across all menu tables, preventing cross-restaurant FK tampering, price tampering, or hierarchy cycle bypasses.
- `storage.objects` menu policies restrict `<restaurant_id>/menu/(categories|items)/*` writes/deletes to `menu.manage` and reads to `menu.read`, rejecting path traversal (`..`).
- `validate_menu_item_selection` enforces variant availability and add-on `is_required`, `min_selections`, and `max_selections` rules server-side using integer minor units (`paise`).

## Day 8: Table Layout & Public QR Security

- Cryptographically random 32-char URL-safe QR tokens (`gen_random_bytes(24)`) replace sequential IDs and contain zero tenant or operational metadata; regenerated tokens are permanently invalidated (`deactivation_reason = 'REGENERATED'`).
- Production QR link generation (`buildPublicTableQrUrl`) rejects empty, `http://`, and `localhost` `VITE_CUSTOMER_APP_URL` configurations when `VITE_APP_ENV=production`.
- Granular permissions split live floor status operations (`table.status.update` including `WAITER`) from destructive spatial/QR controls (`table.layout.manage` and `table.qr.manage` restricted to `RESTAURANT_ADMIN` and `MANAGER`).
- `resolve_public_table_qr` + `resolve-qr-token` enforce IP and token rate limits (`qr_resolution_rate_limits`), confirm restaurant `ACTIVE`, table active, and QR active statuses, never expose table operational status/capacity/staff data publicly, and sign `logo_path` server-side only on valid scans.

## Day 9: Customer Digital Menu Public Data Security

- `get_public_customer_menu_by_token` and `GET /functions/v1/public-menu` resolve customer menus solely from an active opaque QR token while filtering out archived/hidden categories, unavailable hidden dishes, private internal notes, `gstin`, bank/UPI payment settings, inventory, staff memberships, and audit logs.
- Private `menu_*`, `restaurants`, and `restaurant_settings` tables remain strictly inaccessible to `anon`; live updates propagate via `public_menu_sync_signals` mapped internally by `public_menu_sync_keys` (no client RLS policies).
- Image URLs are batch-signed server-side inside the `public-menu` Edge Function using `service_role`, and internal storage bucket paths (`logoPath`, `coverPath`, `imagePath`, `storagePath`) are stripped before serializing the public JSON payload.
- Client-side carts are scoped per `(publicRestaurantKey, publicTableKey)` and revalidated against live server menu payloads on load and revision bumps without silently substituting altered items or prices; actual order submission stays disabled until Day 10 server validation.

## Day 10: Customer Ordering, Dining Sessions & Pricing Integrity

- **Dining Session Gate (`DISABLED` Secure Default)**: Customer self-ordering stays blocked until an admin explicitly selects `STAFF_ACTIVATED_SESSION` (with optional 4–6 digit table PIN) or `SHORT_LIVED_QR_TOKEN`. Permanent table QR URLs alone cannot authorize unlimited remote ordering.
- **Credential-Scoped Order Privacy**: Each customer device credential (`dining_session_credentials`) sees and cancels only orders carrying its `placed_credential_id`, preventing co-diners sharing a physical table from reading each other's order history.
- **Server-Calculated Integer Paise Totals & Idempotency**: Both `submit_customer_qr_order` and `submit_manual_order` ignore tampered client totals, validate schedules/variants/add-ons inside `day10_create_order_atomic`, detect `PRICE_CHANGED` drifts, lock `order_counters` per restaurant (`ORD-XXXXXX`), and bind `idempotency_key` + SHA-256 `payload_hash` cleanly.
- **Optimistic Concurrency & Scoped Realtime**: Staff status transitions require matching `version` checks to prevent conflicting simultaneous transitions; customer browsers subscribe only to opaque `public_order_tracking_signals` keys (`anon` cannot query `orders` or `table_sessions`).
