# RestroPilot Orbit OS — Design System & UI Architecture

## 1. Visual Philosophy

RestroPilot Orbit OS transforms the platform from standard flat admin boxes into a multi-theme **Restaurant Operating System**:
- **Editorial Typography**: `Outfit` (display/headings), `Plus Jakarta Sans` (body & forms), `JetBrains Mono` (`tabular-nums` order codes, table codes, timers, and monetary values), plus `Noto Sans Devanagari` and `Noto Sans Gujarati` for regional menus.
- **Asymmetric Bento Surfaces**: Semantic elevation layers (`--background`, `--card`, `--card-elevated`), hairline borders, controlled radial atmosphere (`.orbit-surface`), and focused primary glow shadows (`shadow-glow`).
- **Consistent Operational Status Palette**: Operational dining states retain consistent meaning across every light/dark theme (`Available`, `Occupied`, `Reserved`, `Cleaning`, `Preparing`, `Ember Alert`).
- **Honest Data Discipline**: Live Command Center KPIs, flow charts, popular items, and floor occupancy compute directly from tenant database bundles (`useOrderStudioBundle`) when configured, falling back to clearly marked preview fixtures only in offline unconfigured environments. Future modules (`Day 11–15`) carry explicit phase labels with zero fake transactions.

---

## 2. Theme Architecture (`packages/ui/src/styles/tokens.css` & `ThemeProvider.tsx`)

Themes persist automatically via `localStorage` (`restropilot-theme`, `restropilot-orbit-preset`) and honor `window.matchMedia('(prefers-color-scheme: dark)')` when mode is `system`.

| Preset ID | Mode Default | Background | Surface | Primary | Accent | Main Text | Secondary Text |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `orbit-dark` | Dark (Primary) | `#090E1A` | `#151D30` | `#8B5CF6` | `#FF7849` | `#F8FAFC` | `#94A3B8` |
| `ivory-luxe` | Light (Primary) | `#F7F5EF` | `#FFFFFF` | `#4338CA` | `#EA580C` | `#172033` | `#64748B` |
| `midnight-ocean` | Dark / Light | `#07111F` | `#0E1C30` | `#0EA5E9` | `#F59E0B` | `#F1F5F9` | `#94A3B8` |
| `royal-graphite` | Dark / Light | `#101014` | `#1B1B22` | `#A855F7` | `#10B981` | `#FAFAFA` | `#A1A1AA` |

Optional restaurant branding overrides (`setRestaurantAccentHex`) map safely onto `--orbit-ember` without altering readable foreground contrast.

---

## 3. Core Component Inventory (`@restropilot/ui`)

- **Shell & Navigation**: `AppShell` (persisted collapsible `Sidebar` with grouped sections & active ember rail, `MobileNavigation`, `Topbar` with global search, fullscreen POS toggle, `ThemePresetSwitcher`, `ThemeToggle`, `NotificationDrawer`, `UserMenu`, and `CommandPalette` supporting `Ctrl+K` + arrow/Enter keyboard navigation).
- **Layout & Data Display**: `BentoGrid`, `BentoCard` (`highlight`: `'none' | 'primary' | 'ember' | 'available'`), `Card`, `StatCard` (interactive click + accent ring + `tabular-nums`), `DataTable` (sticky header + hover states), `PageHeader`, `Breadcrumb`.
- **Interactive Controls & Overlays**: `Button` (`default`, `glow`, `ember`, `secondary`, `outline`, `ghost`, `destructive`), `SegmentedControl`, `OrbitTabs`, `SearchInput` (with clear button & keyboard shortcut badge), `SelectControl`, `ResponsiveModal` (responsive mobile-to-desktop non-clipping viewport), `SideDrawer` (slide-in inspector), `BottomSheet` (mobile handle-bar sheet), `ConfirmDialog`, `Toast`.
- **Charts & Operational Domain Cards**: `OrbitBarChart`, `OrbitAreaChart`, `OrbitDonutChart` (responsive interactive SVG telemetry with hover/focus tooltips and zero external runtime bundle weight), `FoodMenuCard`, `TableFloorCard` / `TableCard`, `OrderTicket` / `OrderCard`, `OrderStatusBadge`, `ServiceRequestBadge`, `TableStatusBadge`, `TableShapeVisual`, `QrCodeCardPreview`, `MenuImageGalleryUploader`, `CustomerMenuPreviewSurface`.
- **Feedback States**: `Loader`, `SkeletonLoader` (`motion-reduce:animate-none`), `EmptyState`, `ErrorState`.

---

## 4. Motion & Reduced-Motion Discipline

Micro-interactions (`animate-orbit-enter`, `animate-orbit-drawer`, `animate-orbit-sheet`, `orbit-card-interactive`, `active:scale-[0.98]`) keep transitions between `150ms–220ms` (`cubic-bezier(0.16, 1, 0.3, 1)`). Global `@media (prefers-reduced-motion: reduce)` reduces animation/transition durations to `0.01ms` across all portals.

---

## 5. Windows Desktop & Multi-Resolution POS Readiness

- **Target Viewports**: Tested layouts span `360px` / `390px` mobile browsers, tablets, `1280px` laptops, `1440px` command displays, and `1920px+` widescreen POS monitors with `max-w-[1440px]` / `max-w-[1600px]` fluid grids.
- **Fullscreen POS Mode**: Topbar (`Admin`, `Super Admin`) and `Kitchen Display` provide native `requestFullscreen()` toggles cleanly guarded for Electron/browser environments.
- **POS Keyboard Shortcuts**: `Ctrl+K` opens the global `CommandPalette` across every Admin and Super Admin view; `F2` focuses menu search and `Ctrl+Enter` submits valid orders in **Manual Order Studio (POS)**.
- **Electron Architecture Preservation**: `@restropilot/desktop` remains cleanly decoupled via secure Vite renderer output; renderer bundles never require Node.js primitives or unrestricted IPC bridges.

---

## 6. Future Module Design Tokens (Day 11–16 Ready)

- **Day 11 KDS**: Uses high-contrast `border-t-orbit-ember`, `border-t-primary`, `border-t-orbit-available` ticket lanes + `OrderTicket` timer emphasis.
- **Day 12 Waiter & Staff Studio**: Uses `44px+` touch targets, sticky safe-area bottom nav (`pb-safe`), and live pulse badges.
- **Day 13–15 Inventory, GST Billing & UPI QR**: Prepared `SettingsStudioPage` read-only foundations (`/settings/payments`, `/settings/subscription`, `/settings/security`) and `BentoCard` tabular report containers without introducing premature accounting writes.
