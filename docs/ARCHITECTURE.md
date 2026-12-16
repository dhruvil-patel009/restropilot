# RestroPilot — System Architecture

**Status:** Day 1 Monorepo & Design System Initialized

## 1. Monorepo Structure

RestroPilot uses **pnpm workspaces** and **Turborepo**:

| Workspace | Package Name | Port | Status |
| --- | --- | --- | --- |
| `apps/admin-web` | `@restropilot/admin-web` | `3000` | Starter screen ready |
| `apps/customer-web` | `@restropilot/customer-web` | `3001` | Starter screen ready |
| `apps/waiter-pwa` | `@restropilot/waiter-pwa` | `3002` | Starter screen ready |
| `apps/kitchen-display` | `@restropilot/kitchen-display` | `3003` | Starter screen ready |
| `apps/super-admin` | `@restropilot/super-admin` | `3004` | Starter screen ready |
| `apps/desktop` | `@restropilot/desktop` | — | Documented placeholder |

## 2. Shared Packages

- `@restropilot/ui` — Shared shadcn/ui-inspired component library, Tailwind preset, and light/dark `ThemeProvider`
- `@restropilot/types` — Preliminary shared TypeScript domain contracts
- `@restropilot/validation` — Zod schemas aligned with shared types
- `@restropilot/config` — Brand tokens, port constants, and public Supabase env reader
- `@restropilot/utils` — Classname merging (`cn`), integer-paise currency formatting, and slug helpers
- `@restropilot/api-client` — Browser-safe `@supabase/supabase-js` client factory
- `@restropilot/auth` — Role labels and RBAC helper foundations *(Auth flow not yet implemented)*
- `@restropilot/billing` — Billing domain contracts *(Invoicing not yet implemented)*
- `@restropilot/payment-qr` — Direct merchant UPI URI builder *(QR rendering not yet implemented)*
- `@restropilot/notifications` — Notification channel contracts *(Realtime not yet implemented)*

## 3. Planned Backend Architecture (Day 2+)

All client apps will connect to **Supabase** (PostgreSQL, Auth, RLS, Realtime, Storage, and Edge Functions). Critical billing and payment operations will use transactional PostgreSQL RPCs.
