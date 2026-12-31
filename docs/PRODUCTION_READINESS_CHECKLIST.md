# RestroPilot Official Beta — Production Readiness Checklist

- [ ] Review and apply `supabase/migrations/20261231000100_demo_bookings_and_leads.sql` (`pnpm supabase db push`)
- [ ] Deploy Edge Functions: `public-demo-booking` and `super-admin-demo-bookings`
- [ ] Configure Supabase Secrets: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `DEMO_ADMIN_NOTIFY_EMAIL`, `DEMO_BOOKING_ALLOWED_ORIGINS`
- [ ] Verify Vercel environment variables for `admin-web` and `super-admin` (zero `SUPABASE_SERVICE_ROLE_KEY` in client env)
- [ ] Confirm official contact details across header, footer, modals, and legal pages (`+91 9428771385`, `restropilot.official@gmail.com`)
- [ ] Test live booking submission on `/?bookDemo=true` and verify booking appears in Super Admin `/demo-bookings`
- [ ] Test `Activate 7-Day Trial` in Super Admin `/demo-bookings/:id` and confirm restaurant + invitation creation
- [ ] Verify `robots.txt` and `sitemap.xml` point to `https://restropilot-admin.vercel.app/`
