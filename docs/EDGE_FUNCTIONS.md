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
pnpm exec supabase secrets set ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3004,https://restropilot-admin.vercel.app,https://restropilot-customer.vercel.app,https://restropilot-waiter.vercel.app,https://restropilot-kitchen.vercel.app,https://restropilot-superadmin.vercel.app ADMIN_WEB_URL=https://restropilot-admin.vercel.app
```

Ensure Supabase Auth URL Configuration includes `https://restropilot-admin.vercel.app/accept-invitation` so restaurant owner invitation emails redirect to the deployed Admin portal.

Deploy functions when explicitly approved (`supabase/config.jsonc` sets `verify_jwt: false` because functions validate ES256 sessions or scoped tokens internally):

```powershell
pnpm exec supabase functions deploy register-restaurant --no-verify-jwt
pnpm exec supabase functions deploy resend-invitation --no-verify-jwt
pnpm exec supabase functions deploy accept-invitation --no-verify-jwt
pnpm exec supabase functions deploy manage-restaurant-status --no-verify-jwt
pnpm exec supabase functions deploy manage-subscription --no-verify-jwt
pnpm exec supabase functions deploy platform-dashboard --no-verify-jwt
```
