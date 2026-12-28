# RestroPilot — Day 16: Notifications, Realtime Alerts & Communication Automation Studio

## 1. Architecture Overview
- **Event Outbox (`notification_events`)**: Typed business events (`ORDER_CREATED`, `ORDER_READY`, `SERVICE_REQUEST_CREATED`, `PAYMENT_CONFIRMED`, `INVENTORY_LOW_STOCK`, `DAILY_REPORT_READY`, `SUBSCRIPTION_EXPIRING`, etc.) with idempotency keys.
- **Recipient Resolution (`packages/notifications/src/events.ts`)**: `resolveEligibleRecipients` enforces restaurant tenant scope, role allowlists, table assignments, and strictly blocks `PAYMENT_CONFIRMED` unless `paymentVerified === true`.
- **Realtime Inbox (`notifications`)**: Uses tenant-filtered Supabase Realtime (`restaurant_id=eq.${restaurantId}`), read/archive RPC `update_notification_read_state`, and `NotificationCommandCenterPage`.
- **Multilingual Templates (`notification_templates`)**: Supports `en`, `hi`, and `gu` with `ALLOWED_TEMPLATE_PLACEHOLDERS` validation and HTML-escaped email previews.
- **Communication Automation Studio (`notification_rules`)**: Allowlisted trigger → recipient strategy → channel rules with cooldown loop prevention (`shouldSuppressByCooldown`) and overnight quiet hours (`isWithinQuietHours`).
- **Durable Delivery Queue & Logs (`notification_delivery_jobs`, `notification_delivery_logs`)**: Exponential backoff (`computeNextRetryDelayMs`), dead-letter transitions, and `retry_notification_delivery_job` RPC.

## 2. Environment Variables (No Secret Values)
- `VITE_WEB_PUSH_VAPID_PUBLIC_KEY`: Optional Web Push public VAPID key for `PushManager.subscribe` (private VAPID key must remain on trusted backend/Edge Functions).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`: Backend-only SMTP/Email provider credentials (development uses `MockEmailProvider` when unconfigured).
- `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`: Reserved for Day 18 native mobile push (never exposed to frontend).

## 3. Desktop & Mobile Readiness
- **Day 17 Desktop**: `DesktopNotificationBridge` interface in `@restropilot/notifications` ready for Electron IPC integration without disabling context isolation.
- **Day 18 Mobile**: `device_tokens` table and `MobilePushProviderAdapter` ready for FCM Android/iOS integration.
