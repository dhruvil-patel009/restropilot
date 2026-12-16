# RestroPilot — API Contracts

**Status:** Planned (Not yet implemented on Day 1)

## Planned Logical Endpoints & RPCs

| Method | Logical Route | Purpose | Status |
| --- | --- | --- | --- |
| `POST` | `/auth/login` | Staff authentication | Not yet implemented |
| `POST` | `/restaurants` | Create restaurant tenant | Not yet implemented |
| `GET` | `/dashboard` | Restaurant-scoped operational summary | Not yet implemented |
| `GET` | `/menu` | Read menu categories and items | Not yet implemented |
| `POST / PATCH` | `/menu/items` | Manage menu items | Not yet implemented |
| `GET` | `/tables` | List restaurant tables and statuses | Not yet implemented |
| `POST` | `/sessions` | Open active table dining session | Not yet implemented |
| `GET` | `/public/menu/:token` | Public QR menu for table token | Not yet implemented |
| `POST` | `/public/orders`, `/orders` | Customer or waiter order submission | Not yet implemented |
| `PATCH` | `/orders/:id/status` | Authorized order state transition | Not yet implemented |
| `POST` | `/sessions/:id/complete` | Atomic final invoice generation | Not yet implemented |
| `POST` | `/payments/confirm` | Authorized manual payment verification | Not yet implemented |
