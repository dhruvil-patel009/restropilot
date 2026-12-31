# RestroPilot Live Demo Booking System — Setup Guide

## 1. Architecture Overview
The Live Demo Booking, 7-Day Free Trial, and Contact Enquiry system spans:
- **Shared Config & Validation**:
  - `packages/config/src/index.ts` (`BUSINESS_INFO`, `buildWhatsAppUrl`)
  - `packages/types/src/demoBookings.ts`
  - `packages/validation/src/demoBookings.ts` (Indian `+91` E.164 normalization, Zod schemas, CSV formula sanitization)
- **Database (`supabase/migrations/20261231000100_demo_bookings_and_leads.sql`)**:
  - Tables: `demo_bookings`, `demo_booking_activities`, `demo_booking_notes`, `demo_availability`, `demo_unavailable_dates`, `demo_notification_outbox`, `demo_submission_rate_limits`
  - RPCs: `get_public_demo_slot_availability`, `confirm_or_reschedule_demo_booking`
  - RLS: Public `anon`/`authenticated` clients cannot query or mutate `demo_bookings` directly; only `is_platform_admin()` users can manage leads.
- **Edge Functions**:
  - `supabase/functions/public-demo-booking/index.ts` (`GET` IST slot availability, `POST` validated, rate-limited, honeypot-protected, idempotent lead creation)
  - `supabase/functions/super-admin-demo-bookings/index.ts` (Super Admin `activate_trial` action calling `register_restaurant_atomic`)

## 2. Database Migration & Edge Function Deployment
Review the migration first, then push to your Supabase project:
```bash
pnpm supabase db push
pnpm supabase functions deploy public-demo-booking
pnpm supabase functions deploy super-admin-demo-bookings
```

## 3. Direct Shareable URLs
- `https://restropilot-admin.vercel.app/?bookDemo=true` — Opens the Live Demo Booking Modal automatically.
- `https://restropilot-admin.vercel.app/?freeTrial=true` — Opens the 7-Day Free Trial Request Modal automatically.
- `https://restropilot-admin.vercel.app/contact` — Contact & Support page with live `CONTACT_ENQUIRY` form.
