# RestroPilot — Security & Compliance

**Status:** Day 1 Baseline Guardrails Active; Auth & RLS Planned for Day 2+

## 1. Credential Hygiene

- Frontend Vite applications only read `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- `SUPABASE_SERVICE_ROLE_KEY` must **never** be exposed in browser bundles or Electron renderer code.
- `.env` and `.env.local` files are gitignored; `.env.example` contains empty placeholders.

## 2. Planned Application & Database Controls (Day 2+)

- **Tenant Isolation:** PostgreSQL Row Level Security (RLS) scoped by `restaurant_id` and membership.
- **Server-Side Validation:** All prices, availability, session tokens, and state transitions validated server-side.
- **Payment Integrity:** Direct merchant UPI QRs never collect UPI PINs and never assume automatic payment success; authorized staff manually verify receipt.
- **Desktop Hardening:** Future Electron integration will enforce `contextIsolation`, `sandbox`, strict CSP, and minimal validated IPC.
