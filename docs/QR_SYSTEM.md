# Day 8: Secure Table QR Token & Card Printing Architecture

## Security Design

1. **Opaque High-Entropy Tokens**:
   - Generated exclusively in PostgreSQL via `public.generate_opaque_qr_token()` using 24 CSPRNG bytes (`gen_random_bytes(24)`) encoded as 32-character URL-safe base64url strings (192 bits of entropy).
   - Tokens never contain sequential IDs, restaurant IDs, table IDs, or private credentials.
   - Table identification QRs (`table_qr_codes`) remain strictly isolated from future dynamic UPI payment QRs (`@restropilot/payment-qr`).

2. **Domain & Routing Configuration**:
   - Public QR links use `<VITE_CUSTOMER_APP_URL>/q/<opaque-token>`.
   - `resolveCustomerAppBaseUrl` and `buildPublicTableQrUrl` in `@restropilot/config` refuse `localhost` / `127.0.0.1` or insecure `http://` origins when `VITE_APP_ENV=production`.

3. **Token Lifecycle & Invalidation**:
   - At most one active QR exists per table (`uq_table_qr_codes_one_active_per_table`).
   - `regenerate_table_qr` marks the prior token `is_active = false` with `deactivation_reason = 'REGENERATED'` before generating a new `token_version`. Superseded regenerated tokens cannot be reactivated.
   - Editing table display name, capacity, floor, or coordinates does not invalidate printed QR tokens.
   - All generation, pause, reactivation, and regeneration actions are recorded in `public.audit_logs`.

4. **Public Token Resolution & Abuse Protection**:
   - Anonymous (`anon`) direct `SELECT` access to `restaurant_tables`, `restaurant_floors`, `restaurant_sections`, `table_qr_codes`, and `qr_resolution_rate_limits` remains denied by RLS.
   - `supabase/functions/resolve-qr-token/index.ts` accepts `GET ?token=...`, computes a salted SHA-256 IP hash, calls `resolve_public_table_qr(p_token, p_client_ip_hash)`, enforces per-IP (`60/min`) and per-token (`120/min`) rate limits in `public.qr_resolution_rate_limits`, verifies token active status, active restaurant status (`ACTIVE` & `is_active = true`), and active table status, and signs `restaurant_settings.logo_path` (short-lived 1h URL) only when `status = 'VALID'`.
   - Operational table status (`OCCUPIED`/`RESERVED`), staff notes, internal UUIDs, and private settings are never returned to unauthenticated callers.

## QR Card Designer & Exports

- **4 Design Presets**: `LUXURY_BLACK_GOLD`, `MODERN_EMERALD`, `MINIMAL_IVORY`, `VIBRANT_BRANDING`.
- **Multilingual Copy**: Built-in English (`en`), Hindi (`hi`), and Gujarati (`gu`) headings and camera scan instructions, plus custom copy overrides.
- **High-Contrast Quiet Zones**: Cards keep logos cleanly above the QR frame and always render QR modules inside a crisp `#FFFFFF` quiet-zone container (`errorCorrectionLevel: 'H'`).
- **Export Formats**:
  - Single QR: PNG (300 DPI branded card), SVG (vector QR via `qrcode`), and exact-dimension PDF (`3×3`, `4×4`, `4×6`, or custom inches via `jsPDF`).
  - Bulk Exports: Multi-card printable A4 sheet PDF with crop guides, Bulk ZIP archive (`svg/`, `png-cards/`, `manifest.tsv` via `jszip`), and interactive Print Preview dialog.
