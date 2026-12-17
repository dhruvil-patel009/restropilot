# RestroPilot — Multi-Tenant Architecture (Day 4)

## 1. Tenant Isolation Model

- **Shared Database, Tenant-Scoped Rows:** All restaurant-owned tables include `restaurant_id UUID NOT NULL REFERENCES public.restaurants(id)`.
- **Composite Foreign Keys:** Cross-table relationships (`menu_items` -> `menu_categories`, `orders` -> `table_sessions` & `restaurant_tables`, `order_items` -> `orders` & `menu_items`, `invoices` -> `table_sessions`, etc.) use composite `(restaurant_id, id)` foreign keys to prevent cross-tenant linking at the database constraint level.
- **Multi-Restaurant Users:** `restaurant_members` enforces `UNIQUE (restaurant_id, user_id)`, allowing one user to belong to multiple restaurants with different roles and independent `is_active` flags.
- **Suspended Tenants:** `is_restaurant_member`, `has_restaurant_role`, `has_permission`, and `get_my_permissions` verify `restaurants.is_active = true AND restaurants.deleted_at IS NULL`.

## 2. Frontend Tenant Context (`TenantProvider`)

After authentication:
1. Calls `is_platform_admin()` and `get_my_memberships()`.
2. Filters memberships by portal eligibility (`RESTAURANT_ADMIN | MANAGER | CASHIER` for Admin Web, `WAITER` for Waiter PWA, `KITCHEN_STAFF` for Kitchen Display).
3. Restores `restropilot:workspace:<userId>` from `localStorage` **only** if still valid and active in `eligibleMemberships`.
4. Auto-selects when 1 eligible active membership exists; routes to `/select-workspace` when multiple exist; routes to `/no-workspace` or `/access-denied` when none or inactive.
5. Cancels and clears TanStack Query caches (`queryClient.cancelQueries()` + `queryClient.clear()`) on every workspace switch and prevents stale async responses using a monotonic sequence counter.
