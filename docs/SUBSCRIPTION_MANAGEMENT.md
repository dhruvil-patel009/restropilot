# RestroPilot — Subscription Management

## 1. Configurable Development Plans

- **Starter (`STARTER`):** 10 tables, 5 staff accounts
- **Professional (`PROFESSIONAL`):** 30 tables, 20 staff accounts
- **Enterprise (`ENTERPRISE`):** Custom (`NULL`) limits

Prices are stored in integer paise (`BIGINT`). Existing subscriptions retain `plan_name_snapshot`, `price_paise_snapshot`, `max_tables_snapshot`, and `max_staff_snapshot` so future plan catalog edits do not retroactively alter existing agreements.

## 2. Lifecycle & History

- Statuses: `TRIAL`, `TRIALING`, `ACTIVE`, `EXPIRED`, `CANCELLED`, `PAST_DUE`, `SUSPENDED`.
- Expiry UI checks `current_period_end` timestamp directly rather than relying solely on a stale `status` field.
- Mutations run through `manage_subscription_atomic(...)`, recording `subscription_history` and `audit_logs`.
- Recurring payment collection and full limit enforcement are deferred to Day 27.
