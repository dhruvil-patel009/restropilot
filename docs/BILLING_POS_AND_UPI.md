# RestroPilot — Day 14: Advanced Billing, GST Engine, Smart POS & Direct UPI QR Payment Studio

## Overview

Day 14 completes the end-to-end restaurant financial & checkout workflow atop Days 1–13 (`Orbit OS`, Menu Studio, Table & QR Studio, Customer Digital Menu & Ordering, KDS auto-routing, Staff Command Center, and Inventory automatic recipe deduction).

Key design guarantees:
1. **Integer Minor-Unit Accounting (`BIGINT` `_paise`)**: Zero floating-point monetary arithmetic on persisted totals, discounts, GST CGST/SGST/IGST slabs, round-off, splits, cash drawers, refunds, and credit notes.
2. **Zero Third-Party Payment Gateways**: No Razorpay, Stripe, Paytm, or Cashfree fees. Restaurants configure their own merchant UPI VPA directly under `RESTAURANT_ADMIN` control (`payment.settings.manage`) with explicit syntax check + ownership confirmation checkbox.
3. **Non-Auto-Settling QR Security**: Generating or scanning a dynamic UPI QR creates a `payment_attempts` row in `AWAITING_VERIFICATION`. It **never** automatically marks an invoice `PAID`; staff must manually confirm verified receipt with a unique UTR reference (`uq_payments_verified_ref` prevents duplicate UTR reuse).
4. **Unified POS Order Reuse**: Smart POS supports `DINE_IN`, `COUNTER`, and `TAKEAWAY` through `submit_pos_order` reusing Day 10's atomic `table_sessions` + `orders` engine (linked cleanly via a dedicated `POS-COUNTER` virtual table row so KDS KOT routing and Day 13 ingredient deduction fire consistently).

## Database Architecture

Migrations:
- [20261225000100_day14_billing_pos_schema.sql](../supabase/migrations/20261225000100_day14_billing_pos_schema.sql)
- [20261225000200_day14_billing_pos_rls_rpcs.sql](../supabase/migrations/20261225000200_day14_billing_pos_rls_rpcs.sql)

Entities extended/added:
- `invoices`, `invoice_items`, `invoice_tax_details`, `invoice_discounts`, `invoice_splits`, `invoice_counters`
- `payments`, `payment_attempts`, `restaurant_payment_settings`, `billing_settings`, `receipt_templates`
- `cash_registers`, `cash_register_sessions`, `cash_movements` (append-only)
- `refunds`, `credit_notes`, `credit_note_items`, `billing_audit_logs` (append-only)
- Extended `customers`, `restaurants` (`state_code`), `restaurant_settings` (`financial_year_code`, `invoice_rounding_mode`, `default_hsn_sac`), `table_sessions` (`session_kind`), and `orders` (`order_channel`).

## Configurable GST Engine & Invoice Lifecycle

- **Supply Resolution**:
  - `!gst_enabled` → `UNREGISTERED` (0% GST)
  - `place_of_supply_state_code != supplier_state_code` → `INTER_STATE` (`IGST`)
  - Same state → `INTRA_STATE` (`CGST` + `SGST` split cleanly with exact odd-paise invariant `cgst + sgst == total_tax`)
- **Inclusive vs Exclusive**: Supports per-restaurant `tax_inclusive` computation (`round((effectiveGross * 10000) / (10000 + rateBps))`) and pro-rata invoice discount allocation across lines before GST slab calculation.
- **Sequential Concurrency-Safe Numbering**:
  - Draft proformas allocate `DRF/<FY>/<SEQ>`.
  - Finalized tax invoices allocate `PREFIX/<FY>/<SEQ>` (e.g. `RP/2026-27/000001`) under `invoice_counters` row lock; finalized invoice rows and children are protected by `day14_protect_finalized_invoice` immutability triggers.
- **Duplicate Billing Prevention**:
  - Partial session invoices sum `invoice_items.quantity` per `order_item_id` excluding `VOID`/`CREDITED` documents (`FOR UPDATE OF oi`) to block over-billing.

## Routes & Workspaces (`apps/admin-web` & `apps/customer-web`)

- `/billing` — Billing Command Center (Sales vs Collections vs Outstanding vs Cash Drawers, Payment Mix Donut, Bill Requests Queue)
- `/billing/pos` — Smart Touchscreen POS (Dine-In, Counter, Takeaway, Category/Search `F4`, Item/Invoice Discounts, GST Preview, `F8` Finalize)
- `/billing/tables` — Table & Dining Session Billing + Settlement Closure Guard
- `/billing/invoices` & `/billing/invoices/:invoiceId` — Invoice settlement desk (Dynamic UPI QR, UTR verification, Cash tender/change + Drawer link, Card, Mixed/Partial payment, Equal/Custom Splits, `58mm`/`80mm`/`A4` receipt view, `jsPDF` download, Expiring digital receipt sharing, Void modal)
- `/billing/registers` — Cash Drawer Open, Append-Only Petty Cash IN/OUT, Physical Count Discrepancy Reconciliation
- `/billing/refunds` — Refund Requests, Manager/Admin Confirmation, Sequential Credit Notes (`CN/...`), Audit History
- `/billing/customers` — Restaurant-scoped Customer Directory & B2B GSTIN history
- `/billing/reports` — Daily Sales, GST Register & Formula-Safe CSV Export
- `/settings/payments` & `/settings/billing` — `RESTAURANT_ADMIN`-gated UPI VPA setup (explicit ownership confirmation) & Billing Policies
- `apps/customer-web`: Authorized Table Bill Preview in Order Tracking Sheet & Public Expiring Digital Receipt viewer (`/receipt/:token` backed by `supabase/functions/public-receipt`)
- **Desktop Print Readiness (`apps/desktop`)**: `dispatchReceiptPrint` delegates cleanly to `window.restropilotDesktop?.printReceipt` when running inside the planned Day 17 Electron runtime and falls back seamlessly to `window.print()`.
