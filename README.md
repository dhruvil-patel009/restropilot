# RestroPilot

**Scan. Order. Serve. Pay.**

![RestroPilot product overview](docs/images/overview.png)

![Version](https://img.shields.io/badge/Version-1.0%20planned-15803d) ![React](https://img.shields.io/badge/React-TypeScript-087ea4) ![Supabase](https://img.shields.io/badge/Backend-Supabase-3ecf8e) ![Electron](https://img.shields.io/badge/Desktop-Electron-47848f) ![PWA](https://img.shields.io/badge/Mobile-PWA-166534)

RestroPilot is a modern multi-tenant restaurant management system featuring QR-based digital menus, customer self-ordering, waiter applications, real-time kitchen management, automated invoicing, direct UPI QR payments, inventory tracking, business analytics, and Windows desktop support.

Designed for restaurants, cafés, fast-food shops and dining halls, RestroPilot connects the entire dining experience through a single restaurant-scoped backend.

> **Project status:** **Day 14 Advanced Billing, GST, Smart POS & Direct UPI QR Studio Active** atop Day 1–13 foundations (`Orbit Dark`, `Ivory Luxe`, `Midnight Ocean`, `Royal Graphite` multi-theme engine, Bento Command Center, `Ctrl+K` Command Palette, Smart Touchscreen POS for Dine-In / Counter / Takeaway, Configurable GST Engine & Tax Slabs, Direct Merchant UPI QR Payment Desk with Manual UTR Verification, Split Billing, Cash Drawer Shift Reconciliation, Refunds & Sequential Credit Notes, Expiring Public Digital Receipts (`/receipt/:token`), Multi-Station KDS, Staff & Waiter PWA, and Inventory & Recipe Cost Studio). Day 15+ will add expense tracking and advanced desktop packaging. See [docs/BILLING_POS_AND_UPI.md](docs/BILLING_POS_AND_UPI.md), [docs/INVENTORY_AND_RECIPE_MANAGEMENT.md](docs/INVENTORY_AND_RECIPE_MANAGEMENT.md), [docs/STAFF_AND_WAITER_MANAGEMENT.md](docs/STAFF_AND_WAITER_MANAGEMENT.md), [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), [docs/KITCHEN_DISPLAY_SYSTEM.md](docs/KITCHEN_DISPLAY_SYSTEM.md), [docs/DEVELOPMENT_PROGRESS.md](docs/DEVELOPMENT_PROGRESS.md), [docs/CUSTOMER_ORDER_MANAGEMENT.md](docs/CUSTOMER_ORDER_MANAGEMENT.md), [docs/CUSTOMER_DIGITAL_MENU.md](docs/CUSTOMER_DIGITAL_MENU.md), [docs/MENU_MANAGEMENT.md](docs/MENU_MANAGEMENT.md), [docs/TABLE_AND_FLOOR_STUDIO.md](docs/TABLE_AND_FLOOR_STUDIO.md), and [docs/QR_SYSTEM.md](docs/QR_SYSTEM.md).

## Contents

- [Features](#features)
- [Product previews](#product-previews)
- [Architecture](#architecture)
- [Restaurant service flow](#restaurant-service-flow)
- [Roles and permissions](#roles-and-permissions)
- [Direct UPI payments](#direct-upi-payments)
- [Database design](#database-design)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [API contracts](#api-contracts)
- [Security and reliability](#security-and-reliability)
- [Testing and deployment](#testing-and-deployment)
- [Roadmap](#roadmap)

## Features

| Module | Planned V1.0 capabilities |
| --- | --- |
| Super Admin | Restaurant registration, invitations, trials, subscriptions and support |
| Restaurant administration | Onboarding, branding, tax, billing, staff and payment settings |
| Digital menu | Categories, photos, variants, prices, availability and translations |
| Table management | Permanent table QR codes, printable cards and active dining sessions |
| Customer ordering | Mobile QR menu, cart, order tracking, call waiter and request bill; no mandatory account |
| Waiter PWA | Assigned tables, manual orders, customer order approval and serving |
| Kitchen display | Confirmed KOT tickets, preparation timers, ready alerts and status updates |
| Billing | Unique final invoice, immutable item snapshots, tax, discounts and PDF |
| Payments | Direct merchant UPI QR, cash/card recording and manual receipt verification |
| Receipt sharing | PDF download, thermal printing and manual WhatsApp sharing with consent |
| Inventory | Ingredients, unit conversions, storage locations, FEFO batches, expiry, wastage, cycle audits, versioned recipes & auto deduction |
| Suppliers and expenses | Verified vendor directory, Purchase Orders (`DRAFT -> ORDERED -> PARTIALLY_RECEIVED -> RECEIVED`), GRNs & expense categories |
| Analytics | Sales, collected payments, table turnover, menu performance and CSV/PDF exports |
| Windows desktop | Electron-based admin/cashier interface and printing bridge |

## Product previews

### Restaurant dashboard

Monitor billed sales, actual collections, orders, occupied tables and pending payments separately.

![Restaurant dashboard](docs/images/admin-dashboard.png)

### Table management and QR cards

Permanent QR identifiers open the digital menu; ordering requires an authorized active session or staff approval.

![Table management](docs/images/table-management.png)

### Customer menu and waiter PWA

Customer self-ordering and waiter-entered orders join the same dining session.

![Customer menu and waiter workspace](docs/images/customer-waiter.png)

### Kitchen display system (KDS)

Confirmed orders move through preparation and ready states, with realtime updates and waiter alerts.

![Kitchen display](docs/images/kitchen-display.png)

### Invoice and payment settings

Generate a unique bill with an amount-prefilled merchant UPI QR. Demo QR codes are illustrative and not intended for payment.

![Direct UPI billing](docs/images/upi-billing.png)

### Inventory intelligence, procurement and recipe costing

Track raw ingredients and non-food supplies, storage transfers, supplier POs, physical GRNs with FEFO batch expiry, cycle audits, versioned recipes, food cost percentages, and automatic kitchen deductions.

![Inventory dashboard](docs/images/inventory.png)

## Architecture

![System architecture](docs/images/architecture.png)

All clients use Supabase PostgreSQL, Auth, Row Level Security (RLS), Realtime, Storage and protected Edge Functions. Transactional PostgreSQL functions enforce critical billing and payment operations. Shared packages keep validation, types and business rules consistent across web, PWA and desktop.

## Restaurant service flow

![Restaurant service flow](docs/images/service-flow.png)

1. Waiter opens a table session.
2. Customer scans the QR or waiter enters an order manually.
3. Staff confirms the order; confirmed tickets reach the kitchen.
4. Kitchen prepares food and marks it ready.
5. Waiter serves food; additional orders may be placed in the same session.
6. Complete dining and lock the session.
7. Generate one final invoice and merchant UPI QR.
8. Authorized cashier or manager verifies actual receipt.
9. Close the session, clean the table and make it available again.

**Order lifecycle:** `NEW → CONFIRMED → PREPARING → READY → SERVED` (authorized cancellation with reason is supported).

**Table lifecycle:** `AVAILABLE → OCCUPIED → BILL_REQUESTED → BILLING_LOCKED → PAYMENT_PENDING → CLOSED → CLEANING → AVAILABLE`.

## Roles and permissions

| Role | Responsibilities |
| --- | --- |
| `SUPER_ADMIN` | Tenant onboarding, subscriptions and system support |
| `RESTAURANT_ADMIN` | Restaurant settings, staff, menu, inventory and reports |
| `MANAGER` | Live operations, table actions, authorized discounts and cancellations |
| `CASHIER` | Invoices, payment verification and reconciliation |
| `WAITER` | Table sessions, order entry/approval and serving |
| `KITCHEN_STAFF` | Confirmed tickets, preparation and ready status |
| `CUSTOMER` | Browse, authorized ordering, tracking and service requests |

## Direct UPI payments

RestroPilot generates a standard UPI payment URI using the restaurant's existing merchant UPI ID, invoice amount and reference.

```text
upi://pay?pa=restaurant%40bank&pn=Royal%20Restaurant&am=1200.00&cu=INR&tr=INV-000125
```

This is an illustrative payment address. Funds go directly to the merchant account. No payment gateway API is required in V1.0. Supported UPI apps may prefill the amount; the URI does not guarantee amount locking or payment confirmation. Staff must verify actual receipt and the full amount before marking an invoice paid. Never collect UPI PINs or trust screenshots as proof of payment. Merchant terms and charges may apply.

## Database design

![Core data relationships](docs/images/data-relationships.png)

| Domain | Core tables |
| --- | --- |
| Tenant and auth | `restaurants`, `restaurant_settings`, `restaurant_payment_settings`, `profiles`, `restaurant_members`, `subscriptions` |
| Menu and tables | `restaurant_floors`, `restaurant_sections`, `restaurant_tables`, `table_layouts`, `table_qr_codes`, `table_status_history`, `table_sessions`, `menu_categories`, `menu_items`, `menu_item_variants`, `menu_addon_groups`, `menu_addons`, `menu_schedules` |
| Orders and billing | `orders`, `order_items`, `order_status_history`, `invoices`, `invoice_items`, `payments` |
| Customers and inventory | `customers`, `feedback`, `inventory_categories`, `inventory_units`, `inventory_locations`, `inventory_items`, `inventory_stock_balances`, `inventory_batches`, `stock_movements`, `suppliers`, `purchase_orders`, `goods_receipts`, `recipes`, `recipe_ingredients`, `inventory_consumptions`, `inventory_wastage`, `inventory_stock_counts`, `inventory_alerts`, `inventory_settings`, `expenses` |
| Events and security | `notifications`, `push_subscriptions`, `audit_logs` |

Use UUID keys, restaurant-scoped foreign keys, UTC timestamps, integer paise for money and exact decimal stock quantities. Enforce one active session per table, one final invoice per session and unique invoice numbers per restaurant. Use row locks and idempotency for concurrent writes.

## Technology stack

| Layer | Planned technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui |
| Desktop | Electron, electron-builder |
| Backend | Supabase PostgreSQL, Auth, RLS, Realtime, Storage, Edge Functions |
| State and validation | TanStack Query, Zustand, React Hook Form, Zod |
| Billing and charts | qrcode, jsPDF/PDFKit, Recharts |
| Notifications | Supabase Realtime, optional browser push / FCM |
| Workspace | pnpm, Turborepo |
| Testing | Vitest, Playwright, Postman |
| Hosting and CI | Cloudflare Pages (proposed), GitHub Actions |

## Repository structure

Planned monorepo layout:

```text
restropilot/
├── apps/
│   ├── admin-web/
│   ├── customer-web/
│   ├── waiter-pwa/
│   ├── kitchen-display/
│   ├── super-admin/
│   └── desktop/
├── packages/
│   ├── ui/
│   ├── types/
│   ├── validation/
│   ├── api-client/
│   ├── auth/
│   ├── billing/
│   ├── payment-qr/
│   ├── notifications/
│   ├── utils/
│   └── config/
├── supabase/
│   ├── migrations/
│   ├── functions/
│   ├── seed.sql
│   └── config.toml
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docs/
│   ├── images/
│   ├── SRS.md
│   ├── DATABASE.md
│   ├── API.md
│   ├── SECURITY.md
│   ├── DEPLOYMENT.md
│   └── USER_GUIDE.md
├── .github/workflows/
├── .env.example
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
└── README.md
```

## Getting started

### Prerequisites

- Node.js >= 20 LTS
- pnpm >= 9
- Git

### Install & verify

```bash
cd restropilot
pnpm install
pnpm build
pnpm lint
pnpm typecheck
pnpm test
```

### Development servers & ports

| Application | Port | Start Command |
| --- | --- | --- |
| Admin Web (`apps/admin-web`) | `3000` | `pnpm dev:admin` |
| Customer Web (`apps/customer-web`) | `3001` | `pnpm dev:customer` |
| Waiter PWA (`apps/waiter-pwa`) | `3002` | `pnpm dev:waiter` |
| Kitchen Display (`apps/kitchen-display`) | `3003` | `pnpm dev:kitchen` |
| Super Admin (`apps/super-admin`) | `3004` | `pnpm dev:super-admin` |

Run all apps together with `pnpm dev`.

### Environment variables

Day 1 starter screens run without live Supabase credentials. For Day 2+ backend connectivity, copy `.env.example` to `.env.local` in your app and set:

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Never expose `SUPABASE_SERVICE_ROLE_KEY` in browser or Electron renderer bundles. Keep separate development, test and production projects and credentials.

## API contracts

These are logical interfaces from the project plan, not verified deployed endpoints. Actual Edge Function URLs and RPC names may differ.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/auth/login` | Staff authentication |
| POST | `/restaurants` | Create restaurant |
| GET | `/dashboard` | Scoped dashboard |
| GET | `/menu` | Read menu |
| POST / PATCH | `/menu/items` / `/menu/items/:id` | Manage items |
| GET | `/tables` | List tables |
| POST | `/sessions` | Open session |
| GET | `/public/menu/:token` | Public menu |
| POST | `/public/orders`, `/orders` | Customer/staff order |
| PATCH | `/orders/:id/status` | Authorized transition |
| POST | `/sessions/:id/complete` | Atomic final invoice |
| GET | `/invoices/:id/pdf`, `/invoices/:id/qr` | Receipt and QR |
| POST | `/payments/confirm` | Manual settlement |
| POST | `/inventory/movements` | Atomic stock movement |
| GET / PATCH | `/notifications` / `/notifications/:id/read` | Notifications |
| GET | `/reports/sales` | Scoped sales report |
| PATCH | `/settings/payment` | Admin-only UPI settings |

## Security and reliability

- Enforce tenant membership, RBAC and RLS on database rows, storage and RPCs.
- Validate session credentials, availability, prices and permissions server-side; rate-limit public ordering.
- Use transactional billing, immutable snapshots, idempotent settlement and audit logs.
- Protect receipt links with expiry; collect optional customer details only with consent.
- Harden Electron with context isolation, sandbox, CSP and minimal validated IPC.
- Use HTTPS, private storage, monitored logs, tested backups and reconnect/refetch behavior.
- V1 requires internet access; provide offline warnings and manual fallback.

## Testing and deployment

Release gates include cross-tenant isolation, role permissions, expired QR sessions, duplicate orders, concurrent invoice generation, tax rounding, receipt verification, stock reconciliation, mobile layouts, thermal printing, Windows installation and backup restoration.

Deploy reviewed migrations to a separate production Supabase project, host browser apps over HTTPS, configure secure environment variables and build/test the Windows installer. Run CI checks and a real restaurant pilot before commercial rollout.

## Roadmap

| Target | Scope |
| --- | --- |
| Days 1–7 | Workspace, database, auth, RLS, onboarding and dashboard |
| Days 8–15 | Menu, table sessions, QR, cart, public ordering and waiter PWA |
| Days 16–23 | Order transitions, kitchen, notifications, invoicing, UPI and receipts |
| Days 24–30 | Inventory, expenses, reporting, subscriptions, desktop, QA and deployment |
| Pilot | Restaurant feedback, printer/UPI compatibility and production hardening |

The 30-day MVP and 30–45-day pilot are planning targets, not guarantees.

### Future versions

| Version | Proposed upgrades |
| --- | --- |
| V1.1 | Automated WhatsApp delivery, takeaway/parcel |
| V1.2 | Offline/local network support, recipe-based stock deduction |
| V1.3 | Attendance and advanced expenses |
| V2.0–2.1 | Multi-branch, reservations, loyalty, native apps |
| V3.0 | Business predictions and delivery platform integration |

Payment gateway integration remains excluded unless explicitly approved.

## Project ownership

**Project owner:** Dhruvil Patel  
**Reference:** RestroPilot Master Project Plan V1.0  
**License:** Not specified in the project plan.

---

**RestroPilot — Scan. Order. Serve. Pay.**
