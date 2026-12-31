# Super Admin Leads & Demo Management Guide

## 1. Navigation (`Sales & Growth` Section)
Inside **RestroPilot Super Admin** (`apps/super-admin`), use the **Sales & Growth** sidebar group:
- **Sales Overview (`/sales`)**: Live KPIs (Total Leads, Pending Action, Confirmed Demos, Trial Conversions), city/language/business-type breakdowns, and recent leads.
- **Demo Bookings (`/demo-bookings`)**: Searchable, filterable, paginated table of all Live Demo bookings, 7-Day Free Trial requests, and Contact Enquiries, plus formula-safe CSV export.
- **Trial Requests (`/trial-requests`)**: Filtered view of 7-Day Free Trial leads.
- **Lead Pipeline (`/lead-pipeline`)**: Kanban board across `New` -> `Contacted` -> `Demo Scheduled` -> `Demo Completed` -> `Follow-Up` -> `Converted (Trial)`.
- **Demo Calendar (`/demo-calendar`)**: Date-by-date IST schedule of active demos.
- **Follow-Ups (`/follow-ups`)**: Queue of leads requiring follow-up.
- **Demo Settings (`/demo-settings`)**: Toggle weekly IST slots (`Mon–Sat 10:00 AM – 06:00 PM`) and block holidays/offsite dates.

## 2. Managing a Lead (`/demo-bookings/:id`)
1. **Call / WhatsApp / Email**: One-click buttons pre-filled with the lead's booking reference and `+91` number.
2. **Confirm or Reschedule Slot**: Uses `confirm_or_reschedule_demo_booking` RPC to check slot capacity in IST and store meeting links.
3. **Internal Notes & Activity Timeline**: Record call summaries privately; every status change is logged automatically.
4. **Activate 7-Day Free Trial**: Select `Starter` or `Professional` and click **Activate 7-Day Trial**. This invokes `super-admin-demo-bookings`, calls `register_restaurant_atomic`, provisions the restaurant workspace with a 7-day trial, and generates the Restaurant Admin onboarding invitation.
