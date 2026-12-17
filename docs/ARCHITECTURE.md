# RestroPilot — System Architecture

**Status:** Day 2 Database Foundation & Emerald Command Center UI Complete

## 1. Monorepo Structure

| Workspace | Package Name | Port | Day 2 Status |
| --- | --- | --- | --- |
| `apps/admin-web` | `@restropilot/admin-web` | `3000` | Emerald Command Center (Preview Fixtures) |
| `apps/customer-web` | `@restropilot/customer-web` | `3001` | Mobile-First Digital Menu (Preview Fixtures) |
| `apps/waiter-pwa` | `@restropilot/waiter-pwa` | `3002` | Touch-Friendly Waiter Workspace + Manifest |
| `apps/kitchen-display` | `@restropilot/kitchen-display` | `3003` | High-Contrast 3-Column KDS (Preview Fixtures) |
| `apps/super-admin` | `@restropilot/super-admin` | `3004` | Platform Command Center (Onboarding, Plans, Subscriptions, Audit) |
| `apps/desktop` | `@restropilot/desktop` | — | Documented Electron Placeholder |

## 2. Shared Packages

- `@restropilot/ui` — Emerald Command Center design system (26+ components, SVG `BrandLogo`, light/dark `ThemeProvider`)
- `@restropilot/types` — Domain contracts (`index.ts`) and 29-table Supabase `Database` types (`database.ts`)
- `@restropilot/validation` — Zod schemas matching PostgreSQL enums and inputs
- `@restropilot/config` — Brand tokens, port constants, and Zod-validated `getSupabaseEnv` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_APP_ENV`)
- `@restropilot/utils` — `cn`, integer-paise currency formatting, and slug helpers
- `@restropilot/api-client` — Typed `SupabaseClient<Database>` factory returning `null` gracefully in preview mode
- `@restropilot/permissions` — Centralized typed permission identifiers (`Permission`) and `ROLE_PERMISSION_MATRIX`
- `@restropilot/auth` — `AuthProvider`, `TenantProvider`, `AuthorizedRoute`, `PermissionGuard`, `RoleGuard`, `RequirePlatformAdmin`, workspace selector, access-denied pages, and login/recovery flows (`Service in Sync`)


## Day 6: Business Studio & Storage Architecture

- **Onboarding Wizard (`/onboarding`)**: 7-step resumable setup flow in `apps/admin-web` backed by `restaurant_settings.onboarding_step` and `onboarding_completed_at`.
- **Business Studio (`/settings/:section`)**: 10-section configuration workspace (`profile`, `branding`, `operating-hours`, `regional`, `tax`, `invoice`, `orders`, `notifications`, `payments`, `subscription`).
- **Private Branding Storage**: `restaurant-assets` bucket (`public = false`) with tenant-prefixed paths (`<restaurant_id>/branding/<asset>`) and signed URL previews. See `docs/BRANDING_AND_STORAGE.md`.
