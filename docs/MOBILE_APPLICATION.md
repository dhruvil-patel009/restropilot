# RestroPilot Mobile (Android)

**Application Name:** RestroPilot  
**Package Identifier:** `com.restropilot.app`  
**Version:** `1.0.0` (`versionCode: 1`)  
**Creator:** Dhruvil Patel  
**Tagline:** The Future of Restaurant Management  
**Primary Platform:** Android (Future: iOS)  

---

## 1. Architecture Overview

RestroPilot Mobile (`apps/mobile`) is a native React Native + Expo Router (Expo SDK 58) application using the **Orbit OS** design system (`Orbit Dark` and `Ivory Luxe`) and connecting directly to the same trusted Supabase backend as the Web and Windows Desktop applications.

- **Shared Workspace Packages Reused:**
  - `@restropilot/types` (`Database`, `UserRole`)
  - `@restropilot/permissions`
  - `@restropilot/billing`
  - `@restropilot/payment-qr`
  - `@restropilot/notifications`
  - `@restropilot/config`, `@restropilot/utils`, `@restropilot/validation`
- **Role-Based Workspaces:**
  - `SUPER_ADMIN` / `RESTAURANT_ADMIN`: Owner Executive metrics, Manager Ops, Waiter Service, Kitchen KDS, POS & Billing, Inventory Alerts, Notifications, QR Scanner, Settings
  - `MANAGER`: Manager Ops, Waiter Service, Kitchen KDS, POS & Billing, Inventory Alerts
  - `WAITER`: Waiter Service, Tables, Quick Manual Order (`submit_manual_order` RPC), Service & Bill Requests, POS
  - `KITCHEN_STAFF`: Kitchen Display System (KDS) with Realtime ticket updates
  - `CASHIER`: Mobile POS, GST Billing, Cash/Card Recording, Direct UPI QR, PDF & WhatsApp Receipt Sharing
  - `INVENTORY_MANAGER`: Inventory Low-Stock Alerts & Stock Overview

---

## 2. Security & Permissions

- **Session Storage:** Chunked `expo-secure-store` adapter (`apps/mobile/src/services/secureStorage.ts`) backed by Android Keystore.
- **No Embedded Secrets:** Only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are used; `SUPABASE_SERVICE_ROLE_KEY` is never included.
- **Biometric App Lock:** Optional `expo-local-authentication` unlock (`apps/mobile/src/services/biometrics.ts`); does not bypass Supabase authentication or RLS.
- **QR Validation:** Strict client validation (`apps/mobile/src/services/qrValidator.ts`) allowing only valid `restropilot://` or verified table/receipt URLs and rejecting arbitrary external URLs.
- **Minimal Android Permissions:** `INTERNET`, `CAMERA` (requested only when opening QR scanner), `USE_BIOMETRIC`, `POST_NOTIFICATIONS`. Location, contacts, and microphone permissions are explicitly blocked in `app.config.ts`.

---

## 3. Environment Variables

Configure in root `.env` or shell environment before building production APKs:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `EXPO_PUBLIC_APP_ENV` (`development` | `staging` | `production`)

---

## 4. Development & Build Commands

### Development
```bash
pnpm dev:mobile     # Start Expo Metro bundler
pnpm android        # Build & run on connected Android device/emulator
pnpm typecheck:mobile
pnpm lint:mobile
pnpm test:mobile
```

### Android APK & App Bundle Builds (Local Gradle)
Requires JDK 21 (`JAVA_HOME`) and Android SDK (`ANDROID_HOME` / `%LOCALAPPDATA%\Android\Sdk` with SDK 35 & NDK 26.1.10909125):

```bash
pnpm build:apk      # Outputs apps/mobile/release/RestroPilot-Android-1.0.0.apk
pnpm build:aab      # Outputs apps/mobile/release/RestroPilot-Android-1.0.0.aab
```

---

## 5. Android Signing & Google Play Readiness

- **Current Build Signing:** Uses Gradle's default Android debug signing configuration for local installable `.apk` testing.
- **Production Release Signing (Required for Play Store):**
  - Generate an upload keystore (`keytool -genkeypair ...`) and store it **outside** the repository (never commit `.keystore`, `.jks`, or passwords).
  - Configure `MYAPP_UPLOAD_STORE_FILE`, `MYAPP_UPLOAD_KEY_ALIAS`, `MYAPP_UPLOAD_STORE_PASSWORD`, and `MYAPP_UPLOAD_KEY_PASSWORD` in CI/CD or local `~/.gradle/gradle.properties`.
- **Google Play Checklist:**
  - Google Play Developer account registration
  - Signed `.aab` (`pnpm build:aab`)
  - 512×512 app icon, 1024×500 feature graphic, phone/tablet screenshots
  - Privacy policy URL, Data Safety declarations, Content rating questionnaire, and required closed testing track
- **Push Notifications Note:** Expo Notifications + Android channels (`restropilot-orders`, `restropilot-kitchen`, `restropilot-alerts`) and `device_tokens` registration are implemented; remote FCM push delivery requires adding `google-services.json` and FCM server credentials in your Firebase/Supabase project.
