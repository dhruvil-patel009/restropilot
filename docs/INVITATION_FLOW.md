# RestroPilot — Administrator Invitation Flow

## 1. Security Design

- Only the SHA-256 `token_hash` is stored in `public.restaurant_invitations`.
- Duplicate active invitations for the same `(restaurant_id, lower(email), intended_role)` are blocked by `idx_unique_pending_invitation`.
- `resend-invitation` enforces a 60-second cooldown and rotates `token_hash`.

## 2. Acceptance Flow (`/accept-invitation?token=...`)

1. Recipient opens `/accept-invitation?token=...` in `apps/admin-web` (`:3000`).
2. `GET /functions/v1/accept-invitation?token=...` returns safe restaurant metadata and checks expiry.
3. Recipient signs in (or completes initial password setup from the invite email) and clicks **Accept Invitation & Activate**.
4. `POST /functions/v1/accept-invitation` verifies the authenticated user's email matches `restaurant_invitations.email`, activates `restaurant_members` idempotently, transitions `PENDING` restaurant to `ACTIVE`, marks the invitation `ACCEPTED`, and records `INVITATION_ACCEPTED` in `audit_logs`.

## 3. Supabase Redirect URLs & SMTP Notes

Add `http://localhost:3000/accept-invitation` to **Supabase Dashboard → Auth → URL Configuration → Redirect URLs**. Built-in Supabase SMTP is rate-limited; configure custom SMTP before production onboarding.
