# RestroPilot — Super Admin (`Platform Command Center`)

**App:** `apps/super-admin` (Port `3004`)  
**Access:** Restricted to verified `platform_admins` via `RequirePlatformAdmin` and server-side `is_platform_admin()`.

## Routes

- `/dashboard` — Real DB metrics (`get_platform_dashboard_metrics`), onboarding trend, plan distribution, recent restaurants, recent audit logs
- `/restaurants` — Searchable, filterable, sortable, paginated directory with Activate / Suspend / Archive / Resend actions
- `/restaurants/new` — 4-step Restaurant Registration Wizard
- `/restaurants/:restaurantId` — 6-tab detail view (Overview, Business details, Administrator, Subscription, Invitations, Activity logs)
- `/restaurants/:restaurantId/edit` — Edit business details (`update_restaurant_details_atomic`)
- `/invitations` — Invitation delivery & resend management
- `/subscription-plans` — Configurable plan catalog (`Starter`, `Professional`, `Enterprise`)
- `/subscriptions` — Subscription directory, plan changes, trial extensions, and cancellations
- `/audit-logs` — Platform audit trail viewer
- `/health`, `/support` — Clearly labeled future modules
