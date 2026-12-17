# RestroPilot — Restaurant Settings Studio

## Overview

The **Business Studio** (`/settings` and `/settings/:section`) provides tenant-scoped configuration for active restaurants in `apps/admin-web` (`RESTAURANT_ADMIN` and `MANAGER` roles, with `RESTAURANT_ADMIN` required for branding asset uploads and payment/subscription administration).

## Implemented Sections

| Section | Route | Purpose | Status |
| :--- | :--- | :--- | :--- |
| Business Profile | `/settings/profile` | Legal/display name, contact, address, GSTIN/FSSAI identifiers, website & social links | Persisted via audited RPC |
| Branding Studio | `/settings/branding` | Logo & cover upload, primary/accent colors, tagline, live Customer Menu preview | Persisted via audited RPC + Storage |
| Operating Hours | `/settings/operating-hours` | Weekly Mon–Sun multi-interval schedules, overnight hours, copy-to-days, special holiday hours | Persisted via audited RPC |
| Regional | `/settings/regional` | Currency (`INR`), timezone (`Asia/Kolkata`), language (`en`, `gu`, `hi`), date/time formats | Persisted via audited RPC |
| Tax & GST | `/settings/tax` | GST toggle, GSTIN, legal name, registered address, default rate (basis points), tax categories | Persisted via audited RPC |
| Invoice & Receipt | `/settings/invoice` | Invoice prefix, header/footer, paper size (`58MM`/`80MM`/`A4`), live sample receipt preview | Persisted via audited RPC |
| Order Preferences | `/settings/orders` | Dine-in, takeaway, QR ordering, waiter approval, call waiter, bill request, prep time | Persisted via audited RPC |
| Notifications | `/settings/notifications` | New order, waiter call, food ready, bill request, low stock, expiry reminders, sound | Persisted via audited RPC |
| Payment Settings | `/settings/payments` | Read-only merchant UPI configuration status | Read-only overview (Day 14+ writes) |
| Subscription | `/settings/subscription` | Read-only current plan, status, trial/period dates, table & staff limits | Read-only overview |

## Concurrency & Security

- All mutations execute through `SECURITY DEFINER` PostgreSQL RPCs with `SET search_path = public, auth`.
- Each RPC checks `public.has_permission(p_restaurant_id, 'restaurant.update')` and rejects suspended/archived tenants.
- Optimistic concurrency (`version` column on `restaurants` and `restaurant_settings`) prevents silent overwrites across concurrent admin sessions.
- Every mutation records an entry in `public.audit_logs`.
