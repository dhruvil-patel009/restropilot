# RestroPilot — Restaurant Onboarding Wizard

## Route

`/onboarding` in `apps/admin-web` (guarded by `AuthorizedRoute` for `RESTAURANT_ADMIN` and `MANAGER`).

## 7-Step Flow

1. **Business Profile** — Prefilled from Super Admin registration (`name`, `businessType`, `contact*`, `addressLine`, `city`, `state`, `postalCode`, `country`, `gstin`).
2. **Branding** — Primary/accent colors, tagline, logo/cover asset references, and live Customer Menu preview.
3. **Operating Hours** — Weekly Mon–Sun schedule and special holiday overrides.
4. **Regional Configuration** — Currency (`INR`), timezone (`Asia/Kolkata`), default language, date/time formats.
5. **Tax & Invoice Preferences** — Optional GST configuration (in basis points) and receipt layout preferences.
6. **Order & Notification Preferences** — Operational flags for future ordering and alert modules.
7. **Review & Finish** — Persists `onboarding_completed_at` and redirects to `/settings` or `/dashboard`.

## Resumability & Progress

- Progress is persisted via `update_onboarding_progress(p_restaurant_id, p_step, p_completed)`.
- `SetupProgressCard` computes completion percentage from persisted configuration rather than marking unimplemented modules (menu, ordering, billing, inventory) as operational.
- Optional steps (such as GST configuration when not applicable) can be skipped safely.
