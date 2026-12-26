# RestroPilot Day 12 — Advanced Waiter & Staff Management System

## Overview

Day 12 delivers an end-to-end Staff Command Center (`apps/admin-web`) and Mobile-First Orbit Waiter Workspace (`apps/waiter-pwa`) built on top of RestroPilot's multi-tenant authentication, RBAC, Floor & Table coordinates, Day 10 Ordering, and Day 11 Kitchen Display System (KDS).

## Database Architecture

Two incremental, non-destructive migrations extend PostgreSQL:

1. `supabase/migrations/20261223000100_day12_staff_waiter_schema.sql`
   - Adds `INVENTORY_MANAGER` to `user_role` and relaxes/updates role constraints on `restaurant_members` and `restaurant_invitations`.
   - Extends `restaurant_invitations` (department, job title, draft employee code, contact phone, revoke reason), `service_requests` (`IN_PROGRESS`, timestamps), `kitchen_ticket_items` (`served_quantity <= ready_quantity`), and `notifications` (notification type, action URL, acknowledgment).
   - Creates tenant-scoped tables with deny-by-default RLS and immutable `restaurant_id` triggers:
     - `staff_profiles` (auto-backfilled for existing members)
     - `staff_shifts` (Morning, Afternoon, Evening, Split, Custom with overnight flag)
     - `staff_shift_assignments` (UTC start/end span derived from restaurant timezone)
     - `staff_attendance` (with partial unique index `uq_staff_attendance_one_active_session` preventing duplicate concurrent active sessions)
     - `staff_section_assignments` & `staff_table_assignments` (`uq_staff_table_primary_active`)
     - `staff_activity_logs` (append-only via update/delete trigger guard)
     - `staff_settings`

2. `supabase/migrations/20261223000200_day12_staff_waiter_rls_rpcs.sql`
   - Inserts `INVENTORY_MANAGER` permissions and 10 Day 12 granular permissions (`staff.invite`, `staff.roles.manage`, `staff.assign`, `staff.shifts.manage`, `staff.attendance.manage`, `staff.settings.manage`, `staff.activity.read`, `staff.self.availability`, `staff.self.attendance`, `kitchen.delivery.confirm`).
   - Restricts `staff_profiles` visibility strictly to self or `staff.read` holders so Waiters cannot read peers' private HR details.
   - Adds `accept_restaurant_invitation` auto-provisioning of `staff_profiles`.
   - Implements auto-routing of incoming `service_requests` to the active primary waiter (`trg_service_requests_day12_auto_route`) and automatic fallback alerting when tables are unassigned.
   - Implements `SECURITY DEFINER` RPCs including `create_staff_invitation_atomic`, `revoke_staff_invitation`, `get_operational_waiter_roster`, `upsert_staff_profile`, `update_staff_member_role` (explicitly rejecting `SUPER_ADMIN` / `CUSTOMER`), `update_staff_availability`, `assign_staff_tables`, `assign_staff_section`, `upsert_staff_shift`, `assign_staff_shift` (enforcing `SHIFT_CONFLICT` on overlapping UTC windows across overnight boundaries), `record_staff_attendance`, `correct_staff_attendance`, `transition_service_request`, `confirm_kitchen_food_delivery` (partial/full delivery + transitioning `orders.status -> SERVED` without marking PAID), `send_manager_announcement`, `acknowledge_notifications`, and `update_staff_settings`.

## Edge Function

- `supabase/functions/manage-staff-invitation/index.ts`
  - Authenticated `POST` endpoint (`action: 'invite' | 'resend' | 'revoke'`).
  - Verifies caller `staff.invite` membership inside target `restaurantId`.
  - Rejects `SUPER_ADMIN` and `CUSTOMER`.
  - Enforces 60-second resend cooldown and SHA-256 `token_hash` storage without exposing service credentials to clients.

## Application Modules

### Admin Web (`apps/admin-web`)

- `/staff` — Staff Command Center (KPI Bento grid, Search & Department/Role filters, Grid/Table switch, Employee Details Drawer, Invitations onboarding tab, Role & Permission Matrix, Broadcast Announcement modal)
- `/staff/assignments` — Interactive Table & Section Assignment Studio (floor/section filter, drag-and-drop waiter assignment onto table coordinates without altering table QR tokens, plus accessible multi-select checkboxes and assignment log drawer)
- `/staff/shifts` — Weekly & Daily Shift Planner (`ShiftCalendarGrid`, template builder with automatic overnight detection, overlap conflict warnings)
- `/staff/attendance` — Live Check-In / Break / Check-Out console & audited Manager Corrections
- `/staff/operations` — Manager Live Operations Console (waiter workload bar chart, unassigned table rescue queue, service request queue with operational bill alerts, Kitchen pass delivery confirmation)
- `/staff/activity` & `/staff/performance` — Append-only audit stream and real PostgreSQL throughput metrics (zero synthetic scoring)
- `/settings/staff` — Workspace policies (`StaffSettingsRecord`)

### Mobile-First Waiter PWA (`apps/waiter-pwa`)

- Persistent bottom one-handed navigation (`Home`, `My Tables`, `New Order`, `Requests`, `Kitchen Ready`) + top fast pills (`Active Orders`, `My Shift`, `Profile`).
- Live Waiter Home with current shift, self check-in/break/check-out, and availability status switcher.
- Assigned table prioritization and Day 10 Manual Order reuse with server-side validation.
- Service request lifecycle (`Acknowledge`, `On My Way` -> `IN_PROGRESS`, `Mark Resolved`) & Kitchen Ready partial/full delivery handoff.
- Multilingual EN / HI / GU UI localization persisted locally + Realtime sync + optional sound alerts.
