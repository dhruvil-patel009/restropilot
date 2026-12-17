# RestroPilot — GST, Tax & Invoice Preferences

## Scope & Disclaimer

Day 6 stores **tax and invoice configuration preferences** only. It does **not** perform live invoice generation, consume invoice sequence numbers, or claim legal tax compliance.

## Exact Numeric Representation

- Tax rates are stored as **integer basis points** (`bps`, where `500` = `5.00%`, `1800` = `18.00%`) in `restaurant_settings.default_tax_rate_bps` and `tax_categories` JSONB entries.
- Monetary values across the platform are stored as **integer paise** (`BIGINT` / `INTEGER`), avoiding floating-point arithmetic.

## GSTIN Validation

- Optional GSTIN values are normalized to uppercase and validated against the standard 15-character Indian GSTIN format (`^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$`).
- Storing a GSTIN does not imply external government verification unless a dedicated verification integration is added in a future phase.

## Historical Integrity & Future Billing

- Changing `default_tax_rate_bps`, `tax_inclusive_pricing`, or `invoice_prefix` affects **future** billing calculations only; historical invoices (implemented in the Day 13–14 billing module) will snapshot their own tax rates, amounts, and merchant details.
- Currency changes are restricted once financial transactions exist unless a controlled migration workflow is implemented.
- Live receipt previews in `/settings/invoice` are explicitly labeled as **SAMPLE PREVIEW — NOT A TAX INVOICE**.
