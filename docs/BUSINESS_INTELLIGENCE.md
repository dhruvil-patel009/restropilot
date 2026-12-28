# RestroPilot — Day 15: Business Intelligence, Reports & Analytics Studio

## 1. Analytics Architecture

The Day 15 Business Intelligence (BI) Studio uses existing operational PostgreSQL tables as the authoritative source of truth, combined with incremental migrations (`20261228000100_day15_business_intelligence_analytics.sql`) and a centralized pure-TypeScript metric engine in `packages/utils/src/analytics.ts`.

### Key Principles
- **Integer Minor Units**: All monetary totals (`paise`) use PostgreSQL `BIGINT` and integer arithmetic in TypeScript — never floating-point arithmetic for authoritative financial totals.
- **Tenant Isolation**: Every table enforces Row Level Security (RLS) via `public.has_permission(restaurant_id, ...)` or `public.is_restaurant_member(restaurant_id)`. Aggregate RPCs (`get_restaurant_analytics_summary`, `get_super_admin_platform_analytics`) validate permissions before returning data.
- **Timezone & Overnight Business Days**: `resolveAnalyticsDateRange` aligns all date boundaries to `restaurants.timezone` and `analytics_settings.business_day_cutoff_hour` (0–6 AM).

## 2. Centralized Metric Definitions & Financial Assumptions

| Metric | Formula / Source | Guardrails |
| --- | --- | --- |
| **Gross Item Sales** | Sum of `invoices.subtotal_paise` (`status IN ('ISSUED','PAYMENT_PENDING','PAID')`) | Excludes `VOID` invoices and cancelled orders |
| **Discounts** | Sum of `invoices.discount_paise` | Subtracted before tax/net calculation |
| **Net Sales (Excl. Tax)** | `max(0, grossItemSales - discounts - creditNotesSubtotal)` | Tax (`tax_paise`) is **never** counted as restaurant revenue |
| **Tax Collected / Charged** | Sum of `invoices.tax_paise - creditNotesTax` | Reported separately in GST Summary |
| **Confirmed Collections** | Sum of `payments.amount_paise` where `status = 'VERIFIED'` | Unverified/pending UPI or card payments are **strictly excluded** |
| **Outstanding Balances** | `max(0, invoiceTotal - netCollected + standaloneRefunds)` | Unpaid invoices are never treated as collected cash |
| **Estimated Operating Profit** | `netSalesExclTax - historicalIngredientCost - approvedOperatingExpenses` | Clearly labeled *Estimated*; excludes CapEx and avoids double-counting wastage already in consumption |

## 3. Menu Engineering Classification

Items are classified using configurable popularity (`menu_eng_popularity_threshold_pct`, default `70%`) and margin (`menu_eng_margin_threshold_pct`, default `50%`) thresholds:
- **STAR**: High popularity + High margin
- **PLOWHORSE**: High popularity + Low margin
- **PUZZLE**: Low popularity + High margin
- **DOG**: Low popularity + Low margin
- **UNCLASSIFIED**: Any item missing complete recipe cost data (`hasCompleteRecipeCost = false`). Missing cost items are **never** misclassified as low-margin products.

## 4. Deterministic Smart Business Insights

`generateSmartInsights` evaluates 12 deterministic rules (sales growth/decline, high food cost %, wastage %, low stock, Star/Puzzle menu items, peak dining window, KDS prep slowdown, service request ack delay, outstanding balance increase, expense spike) with `dedupeKey` deduplication. No paid AI APIs or fabricated predictions are used.

## 5. Custom Report Builder & Secure Export Center

- **Allowlisted Query Engine**: `validateReportDefinition` restricts categories, metrics, dimensions, and chart types to backend-mirrored allowlists; arbitrary SQL is rejected.
- **Formula Injection Defense**: `sanitizeSpreadsheetCell` neutralizes leading `=`, `+`, `-`, `@`, `\t`, `\r` characters across CSV and Excel SpreadsheetML exports.
