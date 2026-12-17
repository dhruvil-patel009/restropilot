# RestroPilot — Role-Based Access Control (RBAC)

## 1. Roles

- `SUPER_ADMIN` — Platform administration (`platform_admins` table, isolated from `restaurant_members`)
- `RESTAURANT_ADMIN` — Own restaurant administration, settings, staff, and merchant UPI settings
- `MANAGER` — Daily operations (menu, tables, orders, kitchen, inventory, reports; no UPI modification, no platform admin)
- `CASHIER` — Invoices, manual payment verification, limited reports (no staff/UPI management)
- `WAITER` — Assigned tables, sessions, manual order entry, customer order approval (no payment confirmation, no reports)
- `KITCHEN_STAFF` — Confirmed KOT tickets and preparation status updates (no customer PII, no financial records)
- `CUSTOMER` — Public menu browsing and future session-authorized ordering

## 2. Shared & Server-Side Contracts

- **Database Table:** `public.role_permissions` (`20261216001200_rbac_permissions_and_helpers.sql`)
- **TypeScript Package:** `@restropilot/permissions` (`ROLE_PERMISSION_MATRIX`, `hasPermission`, `hasAnyPermission`, `hasAllPermissions`)
- **UI Guards:** `PermissionGuard`, `RoleGuard`, `TenantGuard`, `RequirePlatformAdmin`, `AuthorizedRoute` in `@restropilot/auth`
