# RestroPilot — UI Design System (`Emerald Command Center`)

## 1. Brand Identity

- **Product Name:** RestroPilot
- **Tagline:** Scan. Order. Serve. Pay.
- **Original SVG Logo:** `BrandLogo` in `@restropilot/ui` combining a restaurant serving cloche with a digital navigation/control motif.

## 2. Design Tokens

| Token | Hex / Value | Usage |
| --- | --- | --- |
| Deep Emerald | `#082C24` | Sidebar & header shell |
| Primary Green | `#16A34A` | Primary CTAs, active nav, brand highlights |
| Bright Accent | `#4ADE80` | Dark-surface accents & logo highlights |
| Light Canvas | `#F3F6F4` | Application background |
| Surface | `#FFFFFF` | Cards, tables, modals |
| Text | `#0F172A` | Primary foreground typography |
| Warning | `#F59E0B` | Trial/pending states & priority tickets |
| Error | `#DC2626` | Destructive actions & error states |
| Info | `#2563EB` | Informational badges & notices |

## 3. Typography & Accessibility

- **Headings:** `Manrope`
- **Interface Text:** `Inter`
- **Regional Fallbacks:** `Noto Sans Gujarati`, `Noto Sans Devanagari`, `system-ui`
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` disables animations/transitions globally in `packages/ui/src/styles/tokens.css`.
- **Keyboard & Focus:** `focus-visible` ring tokens on all interactive controls, `Escape` closes modals/command palette.

## 4. Component Inventory (`@restropilot/ui`)

`AppShell`, `BrandLogo`, `Sidebar`, `MobileNavigation`, `Topbar`, `RestaurantSwitcher`, `CommandPalette`, `NotificationDrawer`, `ThemeToggle`, `UserMenu`, `StatCard`, `ChartCard`, `StatusBadge`, `DataTable`, `TableFloorCard`, `FoodMenuCard`, `OrderTicket`, `EmptyState`, `SkeletonLoader`, `ErrorState`, `ConfirmDialog`, `ResponsiveModal`, `PageHeader`, `Breadcrumb`, `DateRangeFilter`, `Toast`, plus `Button`, `Card`, `Input`, `Badge`, `Loader`.
