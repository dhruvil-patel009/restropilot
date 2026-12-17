# RestroPilot — Restaurant Onboarding Flow

## 1. Atomic Database Initialization

`register-restaurant` Edge Function calls `public.register_restaurant_atomic(...)`:
1. Checks `idempotency_key` to prevent duplicate registrations on retries.
2. Validates `plan_code` against active `subscription_plans`.
3. Inserts `restaurants` (`status = 'PENDING'`), `restaurant_settings`, `subscriptions` (`status = 'TRIAL'`, 14-day default), `subscription_history`, `restaurant_invitations` (`token_hash` SHA-256), and `audit_logs` in a single PostgreSQL transaction.
4. Rolls back completely if any DB step fails.

## 2. Post-Commit Email Delivery

After the database transaction commits, `register-restaurant` calls `supabaseAdmin.auth.admin.inviteUserByEmail` and records `SENT` or `DELIVERY_FAILED` on `restaurant_invitations`. If email delivery fails, the restaurant and pending invitation are preserved for authorized retry via `resend-invitation`.
