# Vercel Deployment Guide (Admin Web & Super Admin)

## 1. Monorepo Build Configuration
In Vercel Project Settings for `apps/admin-web` and `apps/super-admin`:
- **Root Directory**: `apps/admin-web` (or `apps/super-admin`)
- **Build Command**: `cd ../.. && pnpm turbo run build --filter=@restropilot/admin-web` (or `--filter=@restropilot/super-admin`)
- **Output Directory**: `dist`

## 2. Required Client Environment Variables (`VITE_*`)
Configure in Vercel (never place `SUPABASE_SERVICE_ROLE_KEY` or `RESEND_API_KEY` here):
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_APP_ENV` (`staging` or `production`)
- `VITE_ADMIN_APP_URL` (`https://restropilot-admin.vercel.app`)
- `VITE_CUSTOMER_APP_URL` (`https://restropilot-customer.vercel.app`)
- `VITE_PUBLIC_SITE_URL` (`https://restropilot-admin.vercel.app`)

## 3. Supabase CORS & Redirect URLs
Add your deployed Vercel URLs to:
- Supabase Authentication -> URL Configuration -> Redirect URLs
- Edge Function secret `DEMO_BOOKING_ALLOWED_ORIGINS` (comma-separated list of allowed origins).
