# RestroPilot — API & RPC Contracts

**Status:** Planned for Day 3+ (No live Edge Functions or RPCs deployed on Day 2)

## Planned RPCs & Endpoints

| Layer | Name / Route | Purpose | Target Phase |
| --- | --- | --- | --- |
| Auth | Supabase Auth (`/auth/v1/*`) | Staff & admin authentication | Day 3 |
| RPC | `open_table_session` | Enforce 1 active session per table | Day 8+ |
| RPC | `submit_order` | Idempotent QR/Waiter order + price snapshot | Day 8+ |
| RPC | `transition_order_status` | Authorized KOT state transition + history | Day 16+ |
| RPC | `complete_session_invoice` | Atomic final invoice + UPI URI snapshot | Day 16+ |
| RPC | `verify_payment_manual` | Authorized CASH/UPI/CARD settlement | Day 16+ |
| RPC | `record_stock_movement` | Atomic inventory balance update | Day 24+ |
