# Day 8: Advanced Table Management & Interactive Floor Studio

## Overview

Day 8 adds a complete multi-tenant Table Management Studio to `apps/admin-web`, built atop existing `public.restaurant_tables` without duplicating core tables.

## Admin Routes

| Route | Screen | Required Permission |
| --- | --- | --- |
| `/tables` | Table Overview Dashboard | `table.read` |
| `/tables/floor-studio` | Interactive Floor Studio | `table.read` (`table.layout.manage` for edits) |
| `/tables/floors-sections` | Floors & Sections Manager | `table.read` (`table.layout.manage` for edits) |
| `/tables/new` | Create Table Editor | `table.layout.manage` |
| `/tables/:tableId` | Table Editor & Live QR Preview | `table.read` |
| `/tables/qr` | QR Management Studio | `table.read` (`table.qr.manage` for token lifecycle) |
| `/tables/qr-designer` | Branded QR Card Designer | `table.read` (`table.qr.manage` or `restaurant.update` to save) |

## Core Capabilities

1. **Multi-Floor & Section Organization**:
   - Create, edit, reorder, archive, and restore floors (`Ground Floor`, `First Floor`, `Rooftop`, `Garden`, etc.).
   - Database trigger (`day8_guard_floor_archive`) and RPC (`archive_restaurant_floor`) prevent archiving any floor containing active tables until tables are reassigned to an active floor.
   - Customizable color-coded sections (`AC Dining`, `VIP Lounge`, `Family Dining`, `Outdoor Dining`, `Private Dining`, `Takeaway Counter`, or custom names) bound strictly to same-restaurant floors via composite foreign keys.

2. **Table Management & Bulk Creation**:
   - Shapes: `ROUND`, `SQUARE`, `RECTANGLE`, `BOOTH`, `COUNTER`.
   - Bulk creator generates sequences (`T01`–`T20`, up to 50 per batch) with zero-padding, seating capacity validation (`1..40`), unique identifier enforcement, grid coordinates, and automatic cryptographically secure QR generation.
   - Duplicate, archive (blocked if an open `table_sessions` row exists), restore, search, floor/section filtering, grid/list views, and bulk operational status updates.

3. **Interactive Floor Studio**:
   - Canonical world coordinate canvas (`canvas_width × canvas_height`, default `1200×800`) independent of screen viewport.
   - Drag-and-drop positioning, resize handles, rotation (`-360°..+360°`), snap-to-grid, pan/zoom controls, non-table fixtures (`ENTRANCE`, `EXIT`, `KITCHEN`, `SERVICE_COUNTER`, `RECEPTION`, `DECORATIVE_WALL`), undo/redo history, unsaved-change protection, and full accessible keyboard nudge controls.
   - Optimistic locking (`restaurant_floors.version`) prevents concurrent overwriting in `save_floor_layout`.
   - Separate **Edit Layout Mode** (`RESTAURANT_ADMIN`, `MANAGER`) and **Live Operational Mode** (`WAITER` / floor staff status changes via Supabase Realtime sync).

4. **Operational Table Statuses**:
   - Enum values: `AVAILABLE` (Emerald), `OCCUPIED` (Red), `RESERVED` (Amber), `CLEANING` (Blue), `OUT_OF_SERVICE` (Gray), plus billing lifecycle statuses (`BILL_REQUESTED`, `BILLING_LOCKED`, `PAYMENT_PENDING`, `CLOSED`).
   - All transitions append an immutable row to `public.table_status_history` and `public.audit_logs`.
