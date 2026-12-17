# RestroPilot — Edge Functions Guide

## Implemented Functions (`supabase/functions/`)

- `register-restaurant` — Platform admin onboarding + post-commit invite email
- `resend-invitation` — Platform admin rate-limited invitation resend
- `accept-invitation` — Public metadata lookup (`GET`) + authenticated recipient acceptance (`POST`)
- `manage-restaurant-status` — Platform admin `PENDING | ACTIVE | SUSPENDED | ARCHIVED` transitions
- `manage-subscription` — Platform admin plan change, trial extension, and status updates
- `platform-dashboard` — Platform admin metrics endpoint

## Required Secrets & Deployment

Set Edge Function secrets (never expose `SUPABASE_SERVICE_ROLE_KEY` to frontend apps):

```powershell
pnpm exec supabase secrets set ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3004 ADMIN_WEB_URL=http://localhost:3000
```

Deploy functions when explicitly approved:

```powershell
pnpm exec supabase functions deploy register-restaurant
pnpm exec supabase functions deploy resend-invitation
pnpm exec supabase functions deploy accept-invitation
pnpm exec supabase functions deploy manage-restaurant-status
pnpm exec supabase functions deploy manage-subscription
pnpm exec supabase functions deploy platform-dashboard
```
