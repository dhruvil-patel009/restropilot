# RestroPilot — Setup & Deployment Guide

## 1. Local Development Setup (Day 1)

### Prerequisites

- Node.js >= 20
- pnpm >= 9

### Commands

```bash
pnpm install
pnpm build
pnpm lint
pnpm typecheck
pnpm test
```

### Starting Applications Independently

| Application | Port | Command |
| --- | --- | --- |
| Admin Web | `3000` | `pnpm dev:admin` |
| Customer Web | `3001` | `pnpm dev:customer` |
| Waiter PWA | `3002` | `pnpm dev:waiter` |
| Kitchen Display | `3003` | `pnpm dev:kitchen` |
| Super Admin | `3004` | `pnpm dev:super-admin` |

Or start all applications together with:

```bash
pnpm dev
```

## 2. Production Deployment (Planned)

- Browser apps: Cloudflare Pages (or equivalent static HTTPS host)
- Backend: Separate production Supabase project with reviewed migrations
- Desktop: Windows installer via `electron-builder` (future phase)
