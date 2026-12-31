# RestroPilot Email Notification Setup (Brevo or Resend)

## 1. How Email Delivery Works
When a customer submits a Live Demo booking, 7-Day Free Trial request, or Contact Enquiry:
1. `public-demo-booking` inserts notification records into `demo_notification_outbox`.
2. `supabase/functions/_shared/email.ts` sends:
   - An **Admin Notification** to `DEMO_ADMIN_NOTIFY_EMAIL` (defaults to `restropilot.official@gmail.com`).
   - A **Customer Confirmation Email** when the customer provided an email address.
3. If no email provider secret is configured yet, the booking still succeeds cleanly and the outbox row is recorded with status `SKIPPED`.

## 2. Option B (Recommended on `.vercel.app` without a Custom Domain): Brevo
Brevo's free tier (300 emails/day) lets you send to **both** `restropilot.official@gmail.com` **and** any customer's email address without buying a custom domain:
1. Sign up at [brevo.com](https://www.brevo.com) using `restropilot.official@gmail.com`.
2. Go to **SMTP & API → API Keys → Generate a new API key**.
3. Run:
```bash
pnpm supabase secrets set BREVO_API_KEY=xkeysib_your_key_here
pnpm supabase secrets set EMAIL_FROM=restropilot.official@gmail.com
pnpm supabase secrets set DEMO_ADMIN_NOTIFY_EMAIL=restropilot.official@gmail.com
```

## 3. Option A (With a Custom Domain): Resend
```bash
pnpm supabase secrets set RESEND_API_KEY=re_xxxxxxxxx
pnpm supabase secrets set RESEND_FROM_EMAIL="RestroPilot <noreply@yourdomain.com>"
pnpm supabase secrets set DEMO_ADMIN_NOTIFY_EMAIL=restropilot.official@gmail.com
```
