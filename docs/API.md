# RestroPilot — API & RPC Contracts

**Status:** Planned for Day 3+ (No live Edge Functions or RPCs deployed on Day 2)

## Planned RPCs & Endpoints

| Layer | Name / Route | Purpose | Target Phase |
| --- | --- | --- | --- |
| Edge Function | `/functions/v1/register-restaurant` | Platform admin atomic onboarding + invite | Day 5 |
| Edge Function | `/functions/v1/resend-invitation` | Rate-limited invitation resend | Day 5 |
| Edge Function | `/functions/v1/accept-invitation` | Invitation metadata & recipient acceptance | Day 5 |
| Edge Function | `/functions/v1/manage-restaurant-status` | Activate / Suspend / Archive lifecycle | Day 5 |
| Edge Function | `/functions/v1/manage-subscription` | Plan change, trial extension, cancellation | Day 5 |
| Edge Function | `/functions/v1/platform-dashboard` | Aggregated platform metrics | Day 5 |
| RPC | `open_table_session` | Enforce 1 active session per table | Day 8+ |
| RPC | `submit_order` | Idempotent QR/Waiter order + price snapshot | Day 8+ |
| RPC | `transition_order_status` | Authorized KOT state transition + history | Day 16+ |
| RPC | `complete_session_invoice` | Atomic final invoice + UPI URI snapshot | Day 16+ |
| RPC | `verify_payment_manual` | Authorized CASH/UPI/CARD settlement | Day 16+ |
| RPC | `record_stock_movement` | Atomic inventory balance update | Day 24+ |
