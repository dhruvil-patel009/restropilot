# RestroPilot — Software Requirements Specification (SRS)

**Tagline:** Scan. Order. Serve. Pay.  
**Status:** Day 1 Foundation Complete (Modules below are planned unless marked Implemented)

## 1. Product Scope

RestroPilot is a multi-tenant restaurant management SaaS platform supporting:

- **Super Admin Console (`apps/super-admin`)**: Tenant onboarding, subscriptions, and platform support. *(Not yet implemented)*
- **Restaurant Admin Web (`apps/admin-web`)**: Restaurant settings, menu, tables, billing, inventory, and analytics. *(Not yet implemented)*
- **Customer Web (`apps/customer-web`)**: QR-based digital menu and dine-in self-ordering without mandatory account creation. *(Not yet implemented)*
- **Waiter PWA (`apps/waiter-pwa`)**: Table sessions, manual order entry, customer order approval, and serving. *(Not yet implemented)*
- **Kitchen Display (`apps/kitchen-display`)**: Confirmed KOT queue, preparation timers, and ready dispatch. *(Not yet implemented)*
- **Desktop (`apps/desktop`)**: Windows Electron wrapper and local thermal printing bridge. *(Placeholder)*

## 2. Core Business Rules

1. **Multi-tenancy:** Strict restaurant-level data isolation via `restaurant_id` and PostgreSQL Row Level Security (RLS).
2. **Dining Sessions:** One active dining session per table at any time.
3. **Combined Ordering:** Customer QR orders and waiter manual orders join the same active table session.
4. **Invoicing:** Multiple orders in a session combine into one unique, immutable final invoice.
5. **Direct Merchant UPI:** Payment QR codes are generated directly from restaurant payment settings (`upi://pay?...`). No third-party payment gateway is used.
6. **Manual Payment Verification:** No automatic payment success assumption; authorized staff (`CASHIER`, `MANAGER`, `RESTAURANT_ADMIN`) must manually verify receipt before marking an invoice `PAID`.
7. **No Paid AI APIs:** Core workflows do not depend on paid AI APIs.

## 3. Roles

- `SUPER_ADMIN`
- `RESTAURANT_ADMIN`
- `MANAGER`
- `CASHIER`
- `WAITER`
- `KITCHEN_STAFF`
- `CUSTOMER`
