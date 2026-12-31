import * as React from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  AccessDeniedPage,
  AcceptInvitationPage,
  AuthCallbackPage,
  AuthorizedRoute,
  ForgotPasswordPage,
  LoginPage,
  NoWorkspacePage,
  ProtectedRoute,
  PublicOnlyRoute,
  ResetPasswordPage,
  ROLE_LABELS,
  WorkspaceSelectorPage,
  useAuth,
  usePermissions,
  useRole,
  useTenant,
  type AuthPortalConfig,
} from '@restropilot/auth';
import { hasPermission, type Permission } from '@restropilot/permissions';
import {
  Activity,
  BarChart3,
  BellRing,
  Boxes,
  ChefHat,
  Clock,
  Eye,
  LayoutDashboard,
  Moon,
  Palette,
  PlusCircle,
  QrCode,
  Receipt,
  Settings,
  ShoppingBag,
  Sparkles,
  Sun,
  Table2,
  Truck,
  UserCheck,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { getSupabaseEnv } from '@restropilot/config';
import {
  calculateSessionOrderTotals,
  formatCurrencyFromPaise,
  formatOrderAgeLabel,
} from '@restropilot/utils';
import {
  AppShell,
  BentoCard,
  BentoGrid,
  Breadcrumb,
  Button,
  CommandPalette,
  DataTable,
  DateRangeFilter,
  EmptyState,
  NotificationDrawer,
  OrbitAreaChart,
  OrbitBarChart,
  OrbitDonutChart,
  PageHeader,
  RestaurantSwitcher,
  StatCard,
  StatusBadge,
  TableFloorCard,
  Toast,
  UserMenu,
  useTheme,
  type CommandItem,
  type DateRangePreset,
  type NavItem,
} from '@restropilot/ui';
import {
  INITIAL_PREVIEW_NOTIFICATIONS,
  PREVIEW_KPI_BY_RANGE,
  PREVIEW_LOW_STOCK,
  PREVIEW_PAYMENT_BREAKDOWN,
  PREVIEW_RECENT_ORDERS,
  PREVIEW_TABLES,
  PREVIEW_WEEKLY_REVENUE,
  type PreviewOrderRow,
} from './previewFixtures';
import { OnboardingWizardPage } from './pages/OnboardingWizardPage';
import { SettingsStudioPage } from './pages/SettingsStudioPage';
import { MenuDashboardPage } from './pages/menu/MenuDashboardPage';
import { MenuCategoriesPage } from './pages/menu/MenuCategoriesPage';
import { MenuItemEditorPage } from './pages/menu/MenuItemEditorPage';
import { MenuAddonsPage } from './pages/menu/MenuAddonsPage';
import { MenuSchedulesPage } from './pages/menu/MenuSchedulesPage';
import { CustomerMenuPreviewPage } from './pages/menu/CustomerMenuPreviewPage';
import { TableOverviewPage } from './pages/tables/TableOverviewPage';
import { FloorStudioPage } from './pages/tables/FloorStudioPage';
import { FloorsSectionsPage } from './pages/tables/FloorsSectionsPage';
import { TableEditorPage } from './pages/tables/TableEditorPage';
import { QrManagementPage } from './pages/tables/QrManagementPage';
import { QrCardDesignerPage } from './pages/tables/QrCardDesignerPage';
import { OrderCommandCenterPage } from './pages/orders/OrderCommandCenterPage';
import { OrderDetailPage } from './pages/orders/OrderDetailPage';
import { ManualOrderStudioPage } from './pages/orders/ManualOrderStudioPage';
import { TableSessionsPage } from './pages/orders/TableSessionsPage';
import { ServiceRequestsPage } from './pages/orders/ServiceRequestsPage';
import { OrderHistoryPage } from './pages/orders/OrderHistoryPage';
import { KitchenCommandCenterPage } from './pages/kitchen/KitchenCommandCenterPage';
import { KitchenStationsPage } from './pages/kitchen/KitchenStationsPage';
import { MenuStationRoutingPage } from './pages/kitchen/MenuStationRoutingPage';
import { KitchenHistoryPage } from './pages/kitchen/KitchenHistoryPage';
import { KitchenPerformancePage } from './pages/kitchen/KitchenPerformancePage';
import { FoodReadyPreviewPage } from './pages/kitchen/FoodReadyPreviewPage';
import { StaffCommandCenterPage } from './pages/staff/StaffCommandCenterPage';
import { TableAssignmentStudioPage } from './pages/staff/TableAssignmentStudioPage';
import { ShiftPlannerPage } from './pages/staff/ShiftPlannerPage';
import { AttendanceDashboardPage } from './pages/staff/AttendanceDashboardPage';
import { ManagerOperationsPage } from './pages/staff/ManagerOperationsPage';
import {
  StaffActivityHistoryPage,
  StaffPerformanceOverviewPage,
} from './pages/staff/StaffActivityPerformancePage';
import { InventoryCommandCenterPage } from './pages/inventory/InventoryCommandCenterPage';
import { IngredientStudioPage } from './pages/inventory/IngredientStudioPage';
import { StockOperationsPage } from './pages/inventory/StockOperationsPage';
import { BatchesExpiryPage } from './pages/inventory/BatchesExpiryPage';
import { SuppliersPurchasingPage } from './pages/inventory/SuppliersPurchasingPage';
import { RecipeCostingStudioPage } from './pages/inventory/RecipeCostingStudioPage';
import { InventoryReportsPage } from './pages/inventory/InventoryReportsPage';
import { BillingCommandCenterPage } from './pages/billing/BillingCommandCenterPage';
import { SmartPosWorkspacePage } from './pages/billing/SmartPosWorkspacePage';
import { TableBillingPage } from './pages/billing/TableBillingPage';
import { InvoiceWorkspacePage } from './pages/billing/InvoiceWorkspacePage';
import { CashRegisterPage } from './pages/billing/CashRegisterPage';
import { RefundsCreditNotesPage } from './pages/billing/RefundsCreditNotesPage';
import {
  BillingReportsPage,
  CustomersBillingPage,
} from './pages/billing/BillingCustomersReportsPage';
import { BiFilterProvider } from './hooks/useAnalyticsData';
import { HomePage } from './pages/public/HomePage';
import {
  AboutPage,
  ChangelogPage,
  ContactPage,
  DemoPage,
  DownloadsPage,
  FeaturesPage,
  HowItWorksPage,
  PricingPage,
  PrivacyPage,
  RefundPolicyPage,
  TermsPage,
} from './pages/public/PublicSubpages';
import { ExecutiveDashboardPage } from './pages/bi/ExecutiveDashboardPage';
import {
  GstAndCashRegisterPage,
  InventorySuppliersWastagePage,
  MenuIntelligencePage,
  OperationsTablesKitchenStaffPage,
  OrderAnalyticsPage,
  PaymentAnalyticsPage,
  ProfitabilityStudioPage,
  SalesRevenueAnalyticsPage,
} from './pages/bi/BiSubReportsPages';
import { ExpenseManagementPage } from './pages/bi/ExpenseManagementPages';
import { CustomReportBuilderPage } from './pages/bi/CustomReportBuilderPage';
import {
  AnalyticsSettingsPage,
  DashboardCustomizationPage,
  ReportExportCenterPage,
  SmartBusinessInsightsPage,
} from './pages/bi/ExportCenterInsightsSettingsPages';
import { NotificationCommandCenterPage } from './pages/notifications/NotificationCommandCenterPage';
import {
  CommunicationAutomationStudioPage,
  NotificationTemplatesPage,
} from './pages/notifications/AutomationAndTemplatesPages';
import {
  CommunicationSettingsPage,
  DeliveryMonitoringPage,
  NotificationPreferencesPage,
  ScheduledReportsPage,
} from './pages/notifications/ScheduledDeliveryAndPrefsPages';
import { useDesktopIntegration } from './hooks/useDesktopBridge';
import { DesktopSettingsStudioPage } from './pages/desktop/DesktopSettingsStudioPage';
import { CustomerBillDisplayPage } from './pages/desktop/CustomerBillDisplayPage';
import { useOrderMutations, useOrderStudioBundle } from './hooks/useOrderData';
import { useSettingsBundle } from './hooks/useSettingsData';

interface AdminNavItem extends NavItem {
  requiredPermission?: Permission;
}

const NAV_ITEMS: AdminNavItem[] = [
  { id: 'overview', label: 'Command Center', icon: <LayoutDashboard className="h-4 w-4" />, requiredPermission: 'restaurant.read', group: 'Command & Live Ops' },
  { id: 'live-orders', label: 'Live Orders', icon: <ShoppingBag className="h-4 w-4" />, requiredPermission: 'order.read', group: 'Command & Live Ops' },
  { id: 'kitchen', label: 'Kitchen Display', icon: <ChefHat className="h-4 w-4" />, requiredPermission: 'kitchen.read', group: 'Command & Live Ops' },
  { id: 'table-floor', label: 'Table & Floor Studio', icon: <Table2 className="h-4 w-4" />, requiredPermission: 'table.read', group: 'Command & Live Ops' },
  { id: 'staff', label: 'Staff & Waiter Studio', icon: <UserCheck className="h-4 w-4" />, requiredPermission: 'staff.read', group: 'Command & Live Ops' },
  { id: 'inventory', label: 'Inventory Studio', icon: <Boxes className="h-4 w-4" />, requiredPermission: 'inventory.read', group: 'Command & Live Ops' },
  { id: 'billing', label: 'Billing & Smart POS', icon: <Receipt className="h-4 w-4" />, requiredPermission: 'invoice.read', group: 'Command & Live Ops' },
  { id: 'menu-studio', label: 'Menu Studio', icon: <UtensilsCrossed className="h-4 w-4" />, requiredPermission: 'menu.read', group: 'Catalog & Guest Experience' },
  { id: 'recipes', label: 'Recipe & Cost Studio', icon: <ChefHat className="h-4 w-4" />, requiredPermission: 'inventory.recipes.manage', group: 'Catalog & Guest Experience' },
  { id: 'suppliers', label: 'Suppliers & POs', icon: <Truck className="h-4 w-4" />, requiredPermission: 'inventory.purchases.manage', group: 'Catalog & Guest Experience' },
  { id: 'customers', label: 'Customers', icon: <Users className="h-4 w-4" />, requiredPermission: 'customer.read', group: 'Catalog & Guest Experience' },
  { id: 'reports', label: 'Billing Reports', icon: <BarChart3 className="h-4 w-4" />, requiredPermission: 'billing.reports.read', group: 'Catalog & Guest Experience' },
  { id: 'bi-studio', label: 'BI & Analytics Studio', icon: <BarChart3 className="h-4 w-4" />, requiredPermission: 'report.read', group: 'Command & Live Ops' },
  { id: 'notifications', label: 'Notifications & Alerts', icon: <BellRing className="h-4 w-4" />, requiredPermission: 'restaurant.read', group: 'Command & Live Ops' },
  { id: 'desktop', label: 'Desktop & Printers', icon: <QrCode className="h-4 w-4" />, requiredPermission: 'restaurant.read', group: 'Configuration' },
  { id: 'expenses', label: 'Expenses', icon: <Wallet className="h-4 w-4" />, requiredPermission: 'expense.manage', group: 'Command & Live Ops' },
  { id: 'settings', label: 'Business Studio', icon: <Settings className="h-4 w-4" />, requiredPermission: 'restaurant.update', group: 'Configuration' },
  { id: 'appearance', label: 'Orbit Appearance', icon: <Palette className="h-4 w-4" />, requiredPermission: 'restaurant.read', group: 'Configuration' },
];

function useOrbitCommands(
  visibleNavItems: AdminNavItem[],
  handleSelectNav: (id: string) => void
): CommandItem[] {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const { resolvedTheme, setTheme } = useTheme();

  return React.useMemo(() => {
    const navCommands: CommandItem[] = visibleNavItems.map((item) => ({
      id: item.id,
      label: item.label,
      group: item.group ?? 'Navigation',
      icon: item.icon,
      onSelect: () => handleSelectNav(item.id),
    }));

    const quickCommands: CommandItem[] = [
      ...(hasPermission(permissions, 'invoice.read')
        ? [
            {
              id: 'quick-billing-hub',
              label: 'Open Billing & UPI Command Center',
              group: 'Quick Actions',
              icon: <Receipt className="h-4 w-4" />,
              shortcut: 'BIL',
              onSelect: () => navigate('/billing'),
            },
          ]
        : []),
      ...(hasPermission(permissions, 'invoice.create')
        ? [
            {
              id: 'quick-smart-pos',
              label: 'Open Smart Touchscreen POS',
              group: 'Quick Actions',
              icon: <PlusCircle className="h-4 w-4" />,
              shortcut: 'POS',
              onSelect: () => navigate('/billing/pos'),
            },
            {
              id: 'quick-table-billing',
              label: 'Table & Session Billing Queue',
              group: 'Quick Actions',
              icon: <Receipt className="h-4 w-4" />,
              onSelect: () => navigate('/billing/tables'),
            },
          ]
        : []),
      ...(hasPermission(permissions, 'billing.register.manage')
        ? [
            {
              id: 'quick-cash-drawer',
              label: 'Open Cash Register & Shift Drawer',
              group: 'Quick Actions',
              icon: <Wallet className="h-4 w-4" />,
              onSelect: () => navigate('/billing/registers'),
            },
          ]
        : []),
      ...(hasPermission(permissions, 'order.create')
        ? [
            {
              id: 'quick-manual-pos',
              label: 'New Manual POS Order',
              group: 'Quick Actions',
              icon: <PlusCircle className="h-4 w-4" />,
              shortcut: 'POS',
              onSelect: () => navigate('/orders/manual'),
            },
          ]
        : []),
      ...(hasPermission(permissions, 'order.read')
        ? [
            {
              id: 'quick-sessions',
              label: 'Manage Active Table Sessions',
              group: 'Quick Actions',
              icon: <Users className="h-4 w-4" />,
              onSelect: () => navigate('/orders/sessions'),
            },
            {
              id: 'quick-service-req',
              label: 'Open Service Request Center',
              group: 'Quick Actions',
              icon: <BellRing className="h-4 w-4" />,
              onSelect: () => navigate('/orders/requests'),
            },
          ]
        : []),
      ...(hasPermission(permissions, 'kitchen.read')
        ? [
            {
              id: 'quick-kitchen-board',
              label: 'Open Kitchen Display (KDS)',
              group: 'Quick Actions',
              icon: <ChefHat className="h-4 w-4" />,
              shortcut: 'KDS',
              onSelect: () => navigate('/kitchen'),
            },
            {
              id: 'quick-kitchen-stations',
              label: 'Kitchen Stations & Menu Routing',
              group: 'Quick Actions',
              icon: <ChefHat className="h-4 w-4" />,
              onSelect: () => navigate('/kitchen/stations'),
            },
          ]
        : []),
      ...(hasPermission(permissions, 'table.read')
        ? [
            {
              id: 'quick-floor',
              label: 'Open Interactive Floor Studio',
              group: 'Quick Actions',
              icon: <Table2 className="h-4 w-4" />,
              onSelect: () => navigate('/tables/floor-studio'),
            },
            {
              id: 'quick-qr',
              label: 'Print & Export Table QRs',
              group: 'Quick Actions',
              icon: <QrCode className="h-4 w-4" />,
              onSelect: () => navigate('/tables/qr'),
            },
          ]
        : []),
      ...(hasPermission(permissions, 'staff.read')
        ? [
            {
              id: 'quick-staff-command',
              label: 'Open Staff Command Center',
              group: 'Quick Actions',
              icon: <UserCheck className="h-4 w-4" />,
              shortcut: 'STF',
              onSelect: () => navigate('/staff'),
            },
            {
              id: 'quick-staff-assign',
              label: 'Waiter Table Assignment Studio',
              group: 'Quick Actions',
              icon: <Table2 className="h-4 w-4" />,
              onSelect: () => navigate('/staff/assignments'),
            },
            {
              id: 'quick-staff-ops',
              label: 'Manager Live Staff Operations',
              group: 'Quick Actions',
              icon: <BellRing className="h-4 w-4" />,
              onSelect: () => navigate('/staff/operations'),
            },
          ]
        : []),
      ...(hasPermission(permissions, 'menu.read')
        ? [
            {
              id: 'quick-menu-preview',
              label: 'Preview Customer Digital Menu',
              group: 'Quick Actions',
              icon: <Eye className="h-4 w-4" />,
              onSelect: () => navigate('/menu/preview'),
            },
          ]
        : []),
      ...(hasPermission(permissions, 'inventory.read')
        ? [
            {
              id: 'quick-inventory-center',
              label: 'Open Inventory Command Center',
              group: 'Quick Actions',
              icon: <Boxes className="h-4 w-4" />,
              onSelect: () => navigate('/inventory'),
            },
            {
              id: 'quick-inventory-ops',
              label: 'Stock IN / OUT, Audits & Wastage',
              group: 'Quick Actions',
              icon: <Activity className="h-4 w-4" />,
              onSelect: () => navigate('/inventory/operations'),
            },
          ]
        : []),
      ...(hasPermission(permissions, 'inventory.recipes.manage')
        ? [
            {
              id: 'quick-recipe-studio',
              label: 'Recipe & Food Cost Studio',
              group: 'Quick Actions',
              icon: <ChefHat className="h-4 w-4" />,
              onSelect: () => navigate('/inventory/recipes'),
            },
          ]
        : []),
      ...(hasPermission(permissions, 'inventory.purchases.manage')
        ? [
            {
              id: 'quick-purchasing',
              label: 'Suppliers & Goods Receiving (GRN)',
              group: 'Quick Actions',
              icon: <Truck className="h-4 w-4" />,
              onSelect: () => navigate('/inventory/purchasing'),
            },
          ]
        : []),
      {
        id: 'quick-theme',
        label: resolvedTheme === 'dark' ? 'Switch to Ivory Luxe (Light)' : 'Switch to Orbit Dark',
        group: 'Appearance',
        icon: resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
        onSelect: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'),
      },
      {
        id: 'quick-appearance-studio',
        label: 'Open Appearance & Theme Studio',
        group: 'Appearance',
        icon: <Palette className="h-4 w-4" />,
        onSelect: () => navigate('/settings/appearance'),
      },
    ];

    return [...quickCommands, ...navCommands];
  }, [visibleNavItems, handleSelectNav, permissions, navigate, resolvedTheme, setTheme]);
}

function AdminDashboard() {
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const { eligibleMemberships, activeRestaurantId, activeMembership, selectWorkspace } = useTenant();
  const permissions = usePermissions();
  const role = useRole();
  const displayName =
    profile?.fullName || user?.email?.split('@')[0] || 'Authenticated User';
  const verifiedRoleLabel = role ? ROLE_LABELS[role] : 'Authenticated';
  const [activeNav, setActiveNav] = React.useState('overview');
  const [dateRange, setDateRange] = React.useState<DateRangePreset>('today');
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState(INITIAL_PREVIEW_NOTIFICATIONS);
  const [noticeToast, setNoticeToast] = React.useState<string | null>(null);

  const visibleNavItems = React.useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => !item.requiredPermission || hasPermission(permissions, item.requiredPermission)
      ),
    [permissions]
  );

  React.useEffect(() => {
    if (!visibleNavItems.some((item) => item.id === activeNav)) {
      setActiveNav(visibleNavItems[0]?.id ?? 'overview');
    }
  }, [visibleNavItems, activeNav]);

  const supabaseEnv = getSupabaseEnv(import.meta.env);
  const { data: liveOrderData } = useOrderStudioBundle();
  const orderMutations = useOrderMutations();
  const kpi = PREVIEW_KPI_BY_RANGE[dateRange as keyof typeof PREVIEW_KPI_BY_RANGE] ?? PREVIEW_KPI_BY_RANGE.today;
  const activeNavItem =
    visibleNavItems.find((n) => n.id === activeNav) ?? visibleNavItems[0] ?? NAV_ITEMS[0]!;

  const hasLiveData = Boolean(supabaseEnv.isConfigured && liveOrderData);
  const currency = liveOrderData?.restaurant.currency ?? 'INR';

  // Aggregate real Day 7-10 operational telemetry when authenticated with live DB
  const liveTelemetry = React.useMemo(() => {
    if (!liveOrderData) return null;
    const nowMs = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const cutoffMs =
      dateRange === 'today'
        ? startOfToday.getTime()
        : dateRange === '7d'
          ? nowMs - 7 * 86_400_000
          : nowMs - 30 * 86_400_000;

    const rangeOrders = liveOrderData.orders.filter(
      (o) => new Date(o.createdAt).getTime() >= cutoffMs
    );
    const eligibleTotals = calculateSessionOrderTotals(rangeOrders);
    const pendingCount = liveOrderData.orders.filter(
      (o) => o.status === 'PENDING' || o.status === 'NEW'
    ).length;
    const preparingCount = liveOrderData.orders.filter(
      (o) => o.status === 'ACCEPTED' || o.status === 'CONFIRMED' || o.status === 'PREPARING'
    ).length;
    const readyCount = liveOrderData.orders.filter((o) => o.status === 'READY').length;
    const activeSessions = liveOrderData.sessions.filter(
      (s) => s.status === 'ACTIVE' || s.status === 'BILL_REQUESTED'
    );
    const openRequests = liveOrderData.serviceRequests.filter(
      (r) => r.status === 'PENDING' || r.status === 'ACKNOWLEDGED'
    );

    const occupiedTables = liveOrderData.tables.filter((t) => t.status === 'OCCUPIED').length;
    const reservedTables = liveOrderData.tables.filter((t) => t.status === 'RESERVED').length;
    const cleaningTables = liveOrderData.tables.filter((t) => t.status === 'CLEANING').length;
    const availableTables = liveOrderData.tables.filter((t) => t.status === 'AVAILABLE').length;

    // Popular menu items ranked cleanly from real order_items snapshots
    const itemTallies = new Map<string, { name: string; qty: number; revenuePaise: number }>();
    for (const ord of rangeOrders) {
      if (ord.status === 'REJECTED' || ord.status === 'CANCELLED') continue;
      for (const item of ord.items) {
        const cur = itemTallies.get(item.itemNameSnapshot) ?? {
          name: item.itemNameSnapshot,
          qty: 0,
          revenuePaise: 0,
        };
        cur.qty += item.quantity;
        cur.revenuePaise += item.lineTotalPaise;
        itemTallies.set(item.itemNameSnapshot, cur);
      }
    }
    const popularItems = Array.from(itemTallies.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    // Order volume grouped cleanly into 6 time buckets (today: 4h slots, multi-day: day labels)
    const buckets = new Map<string, { label: string; orders: number; amountPaise: number }>();
    for (const ord of rangeOrders) {
      if (ord.status === 'REJECTED' || ord.status === 'CANCELLED') continue;
      const dt = new Date(ord.createdAt);
      const label =
        dateRange === 'today'
          ? `${String(Math.floor(dt.getHours() / 4) * 4).padStart(2, '0')}:00`
          : dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const b = buckets.get(label) ?? { label, orders: 0, amountPaise: 0 };
      b.orders += 1;
      b.amountPaise += ord.totalPaise;
      buckets.set(label, b);
    }
    const trendPoints = Array.from(buckets.values()).slice(-7);

    return {
      rangeOrders,
      eligibleTotals,
      pendingCount,
      preparingCount,
      readyCount,
      activeSessions,
      openRequests,
      occupiedTables,
      reservedTables,
      cleaningTables,
      availableTables,
      totalTables: liveOrderData.tables.length,
      popularItems,
      trendPoints,
    };
  }, [liveOrderData, dateRange]);

  const resolvedNotifications =
    hasLiveData && liveOrderData
      ? liveOrderData.notifications.map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          timeLabel: formatOrderAgeLabel(n.createdAt),
          isRead: n.isRead,
        }))
      : notifications;
  const unreadCount = resolvedNotifications.filter((n) => !n.isRead).length;

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectNav = React.useCallback(
    (id: string) => {
      if (id === 'settings') {
        navigate('/settings');
        return;
      }
      if (id === 'appearance') {
        navigate('/settings/appearance');
        return;
      }
      if (id === 'menu-studio') {
        navigate('/menu');
        return;
      }
      if (id === 'table-floor') {
        navigate('/tables');
        return;
      }
      if (id === 'live-orders') {
        navigate('/orders');
        return;
      }
      if (id === 'kitchen') {
        navigate('/kitchen');
        return;
      }
      if (id === 'staff') {
        navigate('/staff');
        return;
      }
      if (id === 'inventory') {
        navigate('/inventory');
        return;
      }
      if (id === 'recipes') {
        navigate('/inventory/recipes');
        return;
      }
      if (id === 'suppliers') {
        navigate('/inventory/purchasing');
        return;
      }
      if (id === 'billing') {
        navigate('/billing');
        return;
      }
      if (id === 'customers') {
        navigate('/billing/customers');
        return;
      }
      if (id === 'reports') {
        navigate('/billing/reports');
        return;
      }
      if (id === 'bi-studio') {
        navigate('/reports');
        return;
      }
      if (id === 'notifications') {
        navigate('/notifications');
        return;
      }
      if (id === 'desktop') {
        navigate('/desktop');
        return;
      }
      if (id === 'expenses') {
        navigate('/reports/expenses');
        return;
      }
      setActiveNav(id);
    },
    [navigate]
  );

  const commandItems = useOrbitCommands(visibleNavItems, handleSelectNav);

  return (
    <AppShell
      navItems={visibleNavItems}
      activeNavId={activeNav}
      onSelectNav={handleSelectNav}
      sidebarSubtitle="Restaurant Orbit OS"
      onOpenCommandPalette={() => setCommandOpen(true)}
      onOpenNotifications={() => setNotificationsOpen(true)}
      unreadNotifications={unreadCount}
      quickActionsSlot={
        <>
          {hasPermission(permissions, 'invoice.create') ? (
            <Button size="sm" variant="glow" onClick={() => navigate('/billing/pos')}>
              <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Smart POS</span>
            </Button>
          ) : hasPermission(permissions, 'order.create') ? (
            <Button size="sm" variant="glow" onClick={() => navigate('/orders/manual')}>
              <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Manual POS</span>
            </Button>
          ) : null}
          {hasPermission(permissions, 'order.read') ? (
            <Button size="sm" variant="outline" onClick={() => navigate('/orders')}>
              <ShoppingBag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Orders</span>
            </Button>
          ) : null}
        </>
      }
      topbarLeft={
        <RestaurantSwitcher
          restaurants={eligibleMemberships.map((m) => ({
            id: m.restaurantId,
            name: m.restaurantName,
          }))}
          selectedId={activeRestaurantId ?? ''}
          onChange={(nextId) => void selectWorkspace(nextId)}
        />
      }
      topbarRight={
        <UserMenu
          name={displayName}
          email={user?.email}
          roleLabel={verifiedRoleLabel}
          onOpenSettings={() => navigate('/settings/appearance')}
          onSignOut={() => void signOut()}
        />
      }
      sidebarFooter={
        <div className="space-y-1.5 text-xs text-slate-300/85">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-semibold text-white">
              {activeMembership?.restaurantName ?? 'Orbit Workspace'}
            </span>
            <StatusBadge
              label={supabaseEnv.isConfigured ? verifiedRoleLabel : 'Preview'}
              tone={supabaseEnv.isConfigured ? 'success' : 'warning'}
              className="px-2 py-0 text-[10px]"
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Tenant-scoped RBAC · Orbit OS active
          </p>
        </div>
      }
    >
      <div className="mx-auto max-w-[1440px] space-y-6">
        <Breadcrumb
          items={[
            { label: 'Orbit OS', onClick: () => setActiveNav('overview') },
            { label: activeNavItem.label },
          ]}
        />

        {activeNav === 'overview' ? (
          <>
            {/* Editorial Command Center Header */}
            <div className="relative overflow-hidden rounded-2xl border border-primary/25 bg-sidebar p-5 text-white shadow-elevated sm:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-30 blur-3xl"
                style={{ background: 'radial-gradient(circle, hsl(var(--primary)), transparent 70%)' }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-20 left-1/3 h-52 w-52 rounded-full opacity-20 blur-3xl"
                style={{ background: 'radial-gradient(circle, hsl(var(--orbit-ember)), transparent 70%)' }}
              />

              <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      label={hasLiveData ? 'Live DB Synced' : 'Offline Preview Fixtures'}
                      tone={hasLiveData ? 'success' : 'warning'}
                      pulse={hasLiveData}
                    />
                    <span className="font-mono text-[11px] text-slate-300/80">
                      {activeMembership?.restaurantName ?? 'RestroPilot Workspace'}
                    </span>
                  </div>
                  <h1 className="font-heading text-2xl font-extrabold tracking-tight sm:text-3xl">
                    {activeMembership?.restaurantName ?? 'Restaurant'} Command Center
                  </h1>
                  <p className="max-w-2xl text-xs leading-relaxed text-slate-300/85 sm:text-sm">
                    {hasLiveData
                      ? 'Live orders, active dining sessions, table occupancy, and guest service requests synchronized in real time.'
                      : 'Running in offline preview mode without live Supabase credentials. Connect your workspace to view live orders and sessions.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
                  <DateRangeFilter value={dateRange} onChange={setDateRange} />
                  {hasPermission(permissions, 'order.create') ? (
                    <Button variant="ember" size="sm" onClick={() => navigate('/orders/manual')}>
                      <PlusCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Manual POS</span>
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>

            {/* 5 Orbit KPI Metrics */}
            <section aria-label="Operational metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <StatCard
                title={hasLiveData ? `Order Value (${dateRange.toUpperCase()})` : 'Billed Sales (Preview)'}
                value={formatCurrencyFromPaise(
                  liveTelemetry ? liveTelemetry.eligibleTotals.totalPaise : kpi.billedSalesPaise,
                  currency
                )}
                delta={hasLiveData ? `${liveTelemetry?.eligibleTotals.activeOrderCount ?? 0} orders` : 'Preview'}
                deltaTone="positive"
                hint={hasLiveData ? 'Incl. est. tax' : 'Static fixture'}
                accent="primary"
                onClick={() => navigate('/orders')}
                icon={<Receipt className="h-5 w-5" />}
              />
              <StatCard
                title="Pending / Preparing"
                value={
                  liveTelemetry
                    ? `${liveTelemetry.pendingCount} / ${liveTelemetry.preparingCount}`
                    : `${kpi.activeOrders}`
                }
                delta={
                  liveTelemetry && liveTelemetry.pendingCount > 0
                    ? `${liveTelemetry.pendingCount} awaiting accept`
                    : 'Queue clear'
                }
                deltaTone={liveTelemetry && liveTelemetry.pendingCount > 0 ? 'warning' : 'positive'}
                hint={liveTelemetry ? `${liveTelemetry.readyCount} ready to serve` : 'Sample queue'}
                accent="ember"
                onClick={() => navigate('/orders')}
                icon={<Clock className="h-5 w-5" />}
              />
              <StatCard
                title="Active Sessions"
                value={liveTelemetry ? String(liveTelemetry.activeSessions.length) : '6'}
                delta="Multi-order ready"
                deltaTone="positive"
                hint="1 session per table"
                accent="available"
                onClick={() => navigate('/orders/sessions')}
                icon={<ShoppingBag className="h-5 w-5" />}
              />
              <StatCard
                title="Occupied Tables"
                value={
                  liveTelemetry
                    ? `${liveTelemetry.occupiedTables} / ${Math.max(liveTelemetry.totalTables, 1)}`
                    : kpi.occupiedTables
                }
                delta={liveTelemetry ? `${liveTelemetry.availableTables} free` : 'Floor'}
                deltaTone="neutral"
                hint="Tap to open floor"
                accent="info"
                onClick={() => navigate('/tables/floor-studio')}
                icon={<Table2 className="h-5 w-5" />}
              />
              <StatCard
                title="Service Requests"
                value={liveTelemetry ? String(liveTelemetry.openRequests.length) : '—'}
                delta={
                  liveTelemetry && liveTelemetry.openRequests.length > 0
                    ? 'Needs attention'
                    : 'Day 14 UPI Soon'
                }
                deltaTone={liveTelemetry && liveTelemetry.openRequests.length > 0 ? 'warning' : 'neutral'}
                hint={hasLiveData ? 'Waiter / Water / Bill calls' : 'Preview fixture'}
                accent="ember"
                onClick={() => navigate('/orders/requests')}
                icon={<BellRing className="h-5 w-5" />}
              />
            </section>

            {/* Asymmetric Bento Grid */}
            <BentoGrid columns={12}>
              {/* Revenue & Order Velocity Chart */}
              <BentoCard
                title={hasLiveData ? 'Order Volume & Flow' : 'Weekly Order Trend (Preview)'}
                description={
                  hasLiveData
                    ? `Eligible non-cancelled orders in ${dateRange.toUpperCase()} (${currency})`
                    : 'Static preview trend when Supabase credentials are unset'
                }
                highlight="primary"
                action={
                  <Button variant="outline" size="sm" onClick={() => navigate('/orders/history')}>
                    Order History
                  </Button>
                }
                className="lg:col-span-7"
              >
                {hasLiveData && liveTelemetry ? (
                  liveTelemetry.trendPoints.length > 0 ? (
                    <OrbitAreaChart
                      data={liveTelemetry.trendPoints.map((pt) => ({
                        label: pt.label,
                        value: pt.amountPaise,
                        formattedValue: `${formatCurrencyFromPaise(pt.amountPaise, currency)} (${pt.orders})`,
                      }))}
                    />
                  ) : (
                    <EmptyState
                      title="No orders recorded in this range"
                      description="New customer QR or waiter POS orders appear here automatically."
                      action={
                        <Button size="sm" onClick={() => navigate('/orders/manual')}>
                          Place Manual Order
                        </Button>
                      }
                    />
                  )
                ) : (
                  <OrbitBarChart
                    data={PREVIEW_WEEKLY_REVENUE.map((d) => ({
                      label: d.day,
                      value: d.amountPaise,
                      formattedValue: formatCurrencyFromPaise(d.amountPaise, currency),
                    }))}
                  />
                )}
              </BentoCard>

              {/* Table Occupancy Donut & Live Service Queue */}
              <BentoCard
                title="Floor Occupancy & Queue Pulse"
                description="Real-time operational capacity distribution"
                highlight="available"
                action={
                  <Button variant="outline" size="sm" onClick={() => navigate('/tables/floor-studio')}>
                    Floor Studio
                  </Button>
                }
                className="lg:col-span-5"
              >
                {liveTelemetry ? (
                  <div className="space-y-4">
                    <OrbitDonutChart
                      segments={[
                        { label: 'Available', value: liveTelemetry.availableTables, color: '#24A874' },
                        { label: 'Occupied', value: liveTelemetry.occupiedTables, color: '#EF4444' },
                        { label: 'Reserved', value: liveTelemetry.reservedTables, color: '#F59E0B' },
                        { label: 'Cleaning', value: liveTelemetry.cleaningTables, color: '#3B82F6' },
                      ]}
                      centerValue={`${liveTelemetry.occupiedTables}/${liveTelemetry.totalTables}`}
                      centerLabel="Occupied"
                    />
                    <div className="grid grid-cols-3 gap-2 border-t border-border/60 pt-3 text-center text-xs">
                      <div className="rounded-xl bg-amber-500/10 p-2">
                        <p className="font-mono text-base font-extrabold text-amber-600 dark:text-amber-400">
                          {liveTelemetry.pendingCount}
                        </p>
                        <p className="text-[11px] font-semibold text-muted-foreground">Pending</p>
                      </div>
                      <div className="rounded-xl bg-primary/10 p-2">
                        <p className="font-mono text-base font-extrabold text-primary">
                          {liveTelemetry.preparingCount}
                        </p>
                        <p className="text-[11px] font-semibold text-muted-foreground">In Prep</p>
                      </div>
                      <div className="rounded-xl bg-emerald-500/10 p-2">
                        <p className="font-mono text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                          {liveTelemetry.readyCount}
                        </p>
                        <p className="text-[11px] font-semibold text-muted-foreground">Ready</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {PREVIEW_PAYMENT_BREAKDOWN.map((item) => (
                      <div key={item.method} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-foreground">{item.method} (Preview)</span>
                          <span className="font-mono text-muted-foreground">
                            {item.sharePct}% · {formatCurrencyFromPaise(item.amountPaise)}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${item.sharePct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </BentoCard>

              {/* Live Table Floor Snapshot */}
              <BentoCard
                title={hasLiveData ? 'Live Floor Snapshot' : 'Floor Snapshot (Preview)'}
                description="Tap any table card to open sessions or inspect floor studio"
                className="lg:col-span-7"
                action={
                  <Button variant="outline" size="sm" onClick={() => navigate('/tables')}>
                    All Tables
                  </Button>
                }
              >
                {liveOrderData ? (
                  liveOrderData.tables.length === 0 ? (
                    <EmptyState
                      title="No tables created yet"
                      description="Add floors and tables in Table Studio to start QR dining sessions."
                      action={
                        <Button size="sm" onClick={() => navigate('/tables')}>
                          Open Table Studio
                        </Button>
                      }
                    />
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                      {liveOrderData.tables.slice(0, 6).map((t) => {
                        const sess = liveOrderData.sessions.find(
                          (s) => s.tableId === t.id && (s.status === 'ACTIVE' || s.status === 'BILL_REQUESTED')
                        );
                        return (
                          <TableFloorCard
                            key={t.id}
                            tableCode={t.tableCode}
                            displayName={t.displayName}
                            capacity={t.capacity}
                            status={t.status as Parameters<typeof TableFloorCard>[0]['status']}
                            guestCount={sess?.guestCount}
                            onClick={() => navigate('/orders/sessions')}
                          />
                        );
                      })}
                    </div>
                  )
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                    {PREVIEW_TABLES.map((t) => (
                      <TableFloorCard
                        key={t.code}
                        tableCode={t.code}
                        displayName={t.name}
                        capacity={t.capacity}
                        status={t.status}
                        guestCount={t.guestCount}
                        activeAmount={t.amountPaise ? formatCurrencyFromPaise(t.amountPaise) : undefined}
                        onClick={() => navigate('/tables')}
                      />
                    ))}
                  </div>
                )}
              </BentoCard>

              {/* Popular Items, Quick Actions & Future Readiness */}
              <div className="space-y-5 lg:col-span-5">
                <BentoCard
                  title="Quick Studio Actions"
                  description="Jump directly into core live restaurant workflows"
                >
                  <div className="grid grid-cols-2 gap-2.5">
                    <Button variant="outline" size="sm" className="justify-start" onClick={() => navigate('/orders/sessions')}>
                      <Users className="h-3.5 w-3.5 text-primary" />
                      <span>Table Sessions</span>
                    </Button>
                    <Button variant="outline" size="sm" className="justify-start" onClick={() => navigate('/tables/qr')}>
                      <QrCode className="h-3.5 w-3.5 text-primary" />
                      <span>Export Table QRs</span>
                    </Button>
                    <Button variant="outline" size="sm" className="justify-start" onClick={() => navigate('/menu')}>
                      <UtensilsCrossed className="h-3.5 w-3.5 text-primary" />
                      <span>Menu Catalog</span>
                    </Button>
                    <Button variant="outline" size="sm" className="justify-start" onClick={() => navigate('/inventory')}>
                      <Boxes className="h-3.5 w-3.5 text-primary" />
                      <span>Inventory Studio</span>
                    </Button>
                    <Button variant="outline" size="sm" className="justify-start" onClick={() => navigate('/inventory/recipes')}>
                      <ChefHat className="h-3.5 w-3.5 text-orbit-ember" />
                      <span>Recipe Costing</span>
                    </Button>
                    <Button variant="outline" size="sm" className="justify-start" onClick={() => navigate('/menu/preview')}>
                      <Eye className="h-3.5 w-3.5 text-orbit-ember" />
                      <span>Guest Preview</span>
                    </Button>
                  </div>
                </BentoCard>

                <BentoCard
                  title={hasLiveData ? 'Popular Menu Items' : 'Future Analytics Preview'}
                  description={
                    hasLiveData
                      ? 'Top dishes by ordered quantity in selected date range'
                      : 'Billing, tax filing & P&L ledgers unlock in Day 14–15'
                  }
                  badge={
                    !hasLiveData ? (
                      <StatusBadge label="Day 14–15 Analytics" tone="info" dot={false} />
                    ) : undefined
                  }
                >
                  {liveTelemetry ? (
                    liveTelemetry.popularItems.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Top ordered dishes will appear automatically once orders are placed.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {liveTelemetry.popularItems.map((dish, idx) => (
                          <div
                            key={dish.name}
                            className="flex items-center justify-between rounded-xl border bg-background/60 px-3 py-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary/12 font-mono text-[11px] font-bold text-primary">
                                {idx + 1}
                              </span>
                              <span className="truncate font-semibold text-foreground">{dish.name}</span>
                            </div>
                            <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                              {dish.qty} sold · {formatCurrencyFromPaise(dish.revenuePaise, currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )
                  ) : (
                    <div className="space-y-2 text-xs">
                      {PREVIEW_LOW_STOCK.map((item) => (
                        <div key={item.sku} className="flex items-center justify-between rounded-xl border p-2.5">
                          <div>
                            <p className="font-semibold text-foreground">{item.name}</p>
                            <p className="font-mono text-[11px] text-muted-foreground">{item.sku}</p>
                          </div>
                          <StatusBadge label={`${item.remaining} / ${item.threshold}`} tone="warning" />
                        </div>
                      ))}
                    </div>
                  )}
                </BentoCard>
              </div>

              {/* Recent Orders Activity Stream */}
              <div className="lg:col-span-12">
                <BentoCard
                  title={hasLiveData ? 'Recent Restaurant Orders' : 'Recent Orders (Preview Fixtures)'}
                  description="Tap any order number in Live Command Center to accept, prepare, or inspect snapshots"
                  action={
                    <Button variant="outline" size="sm" onClick={() => navigate('/orders')}>
                      Live Order Command Center
                    </Button>
                  }
                >
                  {hasLiveData && liveTelemetry ? (
                    <DataTable
                      rows={liveTelemetry.rangeOrders.slice(0, 8)}
                      rowKey={(row) => row.id}
                      emptyMessage="No recent orders yet in this date range."
                      columns={[
                        {
                          key: 'order',
                          header: 'Order #',
                          render: (r) => (
                            <button
                              type="button"
                              onClick={() => navigate(`/orders/${r.id}`)}
                              className="font-mono text-xs font-bold text-primary hover:underline"
                            >
                              {r.orderNumber}
                            </button>
                          ),
                        },
                        { key: 'table', header: 'Table', render: (r) => r.tableDisplayName ?? r.tableCode ?? '—' },
                        { key: 'source', header: 'Source', render: (r) => <StatusBadge label={r.source} tone="info" dot={false} /> },
                        {
                          key: 'status',
                          header: 'Status',
                          render: (r) => (
                            <StatusBadge
                              label={r.status}
                              tone={
                                r.status === 'READY' || r.status === 'SERVED'
                                  ? 'success'
                                  : r.status === 'REJECTED' || r.status === 'CANCELLED'
                                    ? 'error'
                                    : 'warning'
                              }
                            />
                          ),
                        },
                        {
                          key: 'total',
                          header: 'Total',
                          align: 'right',
                          render: (r) => (
                            <span className="font-mono font-bold tabular-nums">
                              {formatCurrencyFromPaise(r.totalPaise, r.currency)}
                            </span>
                          ),
                        },
                      ]}
                    />
                  ) : (
                    <DataTable<PreviewOrderRow>
                      rows={PREVIEW_RECENT_ORDERS}
                      rowKey={(row) => row.id}
                      columns={[
                        { key: 'order', header: 'Order', render: (r) => <span className="font-mono font-bold">{r.orderNumber}</span> },
                        { key: 'table', header: 'Table', render: (r) => r.tableName },
                        { key: 'source', header: 'Source', render: (r) => <StatusBadge label={r.source} tone="info" dot={false} /> },
                        {
                          key: 'status',
                          header: 'Status',
                          render: (r) => (
                            <StatusBadge
                              label={r.status}
                              tone={r.status === 'READY' ? 'success' : r.status === 'PREPARING' ? 'warning' : 'emerald'}
                            />
                          ),
                        },
                        {
                          key: 'total',
                          header: 'Amount',
                          align: 'right',
                          render: (r) => (
                            <span className="font-mono font-semibold tabular-nums">
                              {formatCurrencyFromPaise(r.totalPaise)}
                            </span>
                          ),
                        },
                      ]}
                    />
                  )}
                </BentoCard>
              </div>
            </BentoGrid>
          </>
        ) : (
          <div className="space-y-6">
            <PageHeader
              title={activeNavItem.label}
              description="Planned future module UI shell ready for upcoming sprint milestones."
              badge={<StatusBadge label={activeNavItem.badge ?? 'Upcoming Module'} tone="info" />}
              actions={
                <Button variant="outline" size="sm" onClick={() => setActiveNav('overview')}>
                  Back to Command Center
                </Button>
              }
            />
            <EmptyState
              icon={<Sparkles className="h-6 w-6" />}
              title={`${activeNavItem.label} activates in a future phase`}
              description="No fake data or placeholder transactions are executed here. Orbit OS preserves clean architectural hooks in packages/types and supabase/migrations."
            />
          </div>
        )}
      </div>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} items={commandItems} />

      <NotificationDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        title={supabaseEnv.isConfigured ? 'Live Restaurant Alerts' : 'Notifications (Preview)'}
        items={resolvedNotifications}
        onMarkAllRead={() => {
          if (supabaseEnv.isConfigured && liveOrderData) {
            void orderMutations.markNotificationsRead.mutateAsync(undefined);
          } else {
            setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
          }
        }}
      />

      {noticeToast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title="Orbit OS"
            description={noticeToast}
            tone="info"
            onClose={() => setNoticeToast(null)}
          />
        </div>
      ) : null}
    </AppShell>
  );
}

const ADMIN_PORTAL: AuthPortalConfig = {
  variant: 'admin',
  portalLabel: 'Restaurant Orbit OS',
  welcomeHeading: 'Sign in to Restaurant Admin',
  welcomeDescription: 'Manage dining floors, live menus, orders, and restaurant operations.',
};

function AdminSubpageShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile, signOut } = useAuth();
  const { eligibleMemberships, activeRestaurantId, activeMembership, selectWorkspace } = useTenant();
  const permissions = usePermissions();
  const role = useRole();
  const displayName = profile?.fullName || user?.email?.split('@')[0] || 'Authenticated User';
  const verifiedRoleLabel = role ? ROLE_LABELS[role] : 'Authenticated';
  const supabaseEnv = getSupabaseEnv(import.meta.env);
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);
  const { data: liveOrderData } = useOrderStudioBundle();
  const orderMutations = useOrderMutations();

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const liveNotifications = React.useMemo(
    () =>
      (liveOrderData?.notifications ?? []).map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        timeLabel: formatOrderAgeLabel(n.createdAt),
        isRead: n.isRead,
      })),
    [liveOrderData?.notifications]
  );
  const unreadCount = liveNotifications.filter((n) => !n.isRead).length;

  const visibleNavItems = React.useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => !item.requiredPermission || hasPermission(permissions, item.requiredPermission)
      ),
    [permissions]
  );

  const activeNavId = location.pathname.startsWith('/menu')
    ? 'menu-studio'
    : location.pathname.startsWith('/tables')
      ? 'table-floor'
      : location.pathname.startsWith('/orders')
        ? 'live-orders'
        : location.pathname.startsWith('/kitchen')
          ? 'kitchen'
          : location.pathname.startsWith('/staff')
            ? 'staff'
            : location.pathname.startsWith('/billing/customers')
              ? 'customers'
              : location.pathname.startsWith('/billing/reports')
                ? 'reports'
                : location.pathname.startsWith('/billing')
                  ? 'billing'
                  : location.pathname.startsWith('/inventory/purchasing') ||
                      location.pathname.startsWith('/inventory/suppliers')
                    ? 'suppliers'
              : location.pathname.startsWith('/inventory/recipes')
                ? 'recipes'
                : location.pathname.startsWith('/inventory')
                  ? 'inventory'
                  : location.pathname === '/settings/appearance'
                    ? 'appearance'
                    : 'settings';

  const handleSelectNav = React.useCallback(
    (id: string) => {
      if (id === 'settings') {
        navigate('/settings');
      } else if (id === 'appearance') {
        navigate('/settings/appearance');
      } else if (id === 'menu-studio') {
        navigate('/menu');
      } else if (id === 'table-floor') {
        navigate('/tables');
      } else if (id === 'live-orders') {
        navigate('/orders');
      } else if (id === 'kitchen') {
        navigate('/kitchen');
      } else if (id === 'staff') {
        navigate('/staff');
      } else if (id === 'inventory') {
        navigate('/inventory');
      } else if (id === 'recipes') {
        navigate('/inventory/recipes');
      } else if (id === 'suppliers') {
        navigate('/inventory/purchasing');
      } else if (id === 'billing') {
        navigate('/billing');
      } else if (id === 'customers') {
        navigate('/billing/customers');
      } else if (id === 'reports') {
        navigate('/billing/reports');
      } else if (id === 'bi-studio') {
        navigate('/reports');
      } else if (id === 'notifications') {
        navigate('/notifications');
      } else if (id === 'desktop') {
        navigate('/desktop');
      } else if (id === 'expenses') {
        navigate('/reports/expenses');
      } else {
        navigate('/dashboard');
      }
    },
    [navigate]
  );

  const commandItems = useOrbitCommands(visibleNavItems, handleSelectNav);

  return (
    <AppShell
      navItems={visibleNavItems}
      activeNavId={activeNavId}
      onSelectNav={handleSelectNav}
      sidebarSubtitle="Restaurant Orbit OS"
      onOpenCommandPalette={() => setCommandOpen(true)}
      onOpenNotifications={() => setNotificationsOpen(true)}
      unreadNotifications={unreadCount}
      quickActionsSlot={
        <>
          {hasPermission(permissions, 'invoice.create') ? (
            <Button size="sm" variant="glow" onClick={() => navigate('/billing/pos')}>
              <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Smart POS</span>
            </Button>
          ) : hasPermission(permissions, 'order.create') ? (
            <Button size="sm" variant="glow" onClick={() => navigate('/orders/manual')}>
              <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Manual POS</span>
            </Button>
          ) : null}
          {hasPermission(permissions, 'order.read') ? (
            <Button size="sm" variant="outline" onClick={() => navigate('/orders')}>
              <Activity className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Live Orders</span>
            </Button>
          ) : null}
          {hasPermission(permissions, 'kitchen.read') ? (
            <Button size="sm" variant="outline" onClick={() => navigate('/kitchen')}>
              <ChefHat className="h-3.5 w-3.5 text-orbit-ember" aria-hidden="true" />
              <span>Kitchen</span>
            </Button>
          ) : null}
        </>
      }
      topbarLeft={
        <RestaurantSwitcher
          restaurants={eligibleMemberships.map((m) => ({
            id: m.restaurantId,
            name: m.restaurantName,
          }))}
          selectedId={activeRestaurantId ?? ''}
          onChange={(nextId) => void selectWorkspace(nextId)}
        />
      }
      topbarRight={
        <UserMenu
          name={displayName}
          email={user?.email}
          roleLabel={verifiedRoleLabel}
          onOpenSettings={() => navigate('/settings/appearance')}
          onSignOut={() => void signOut()}
        />
      }
      sidebarFooter={
        <div className="space-y-1.5 text-xs text-slate-300/85">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-semibold text-white">
              {activeMembership?.restaurantName ?? 'Workspace'}
            </span>
            <StatusBadge
              label={supabaseEnv.isConfigured ? verifiedRoleLabel : 'Preview'}
              tone={supabaseEnv.isConfigured ? 'success' : 'warning'}
              className="px-2 py-0 text-[10px]"
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Menu, Table, QR &amp; Live Order Studios active.
          </p>
        </div>
      }
    >
      <div className="mx-auto max-w-[1440px]">{children}</div>
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} items={commandItems} />
      <NotificationDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        title="Live Restaurant Alerts"
        items={liveNotifications}
        onMarkAllRead={() => void orderMutations.markNotificationsRead.mutateAsync(undefined)}
      />
    </AppShell>
  );
}

export default function App() {
  useDesktopIntegration();
  return (
    <BiFilterProvider>
      <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/features" element={<FeaturesPage />} />
      <Route path="/how-it-works" element={<HowItWorksPage />} />
      <Route path="/downloads" element={<DownloadsPage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/demo" element={<DemoPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/refund-policy" element={<RefundPolicyPage />} />
      <Route path="/changelog" element={<ChangelogPage />} />
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage portal={ADMIN_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage portal={ADMIN_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route path="/reset-password" element={<ResetPasswordPage portal={ADMIN_PORTAL} />} />
      <Route path="/auth/callback" element={<AuthCallbackPage portal={ADMIN_PORTAL} />} />
      <Route path="/accept-invitation" element={<AcceptInvitationPage portal={ADMIN_PORTAL} />} />
      <Route path="/access-denied" element={<AccessDeniedPage portal={ADMIN_PORTAL} />} />
      <Route
        path="/select-workspace"
        element={
          <ProtectedRoute>
            <WorkspaceSelectorPage portal={ADMIN_PORTAL} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/no-workspace"
        element={
          <ProtectedRoute>
            <NoWorkspacePage portal={ADMIN_PORTAL} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_MANAGER']}>
            <AdminDashboard />
          </AuthorizedRoute>
        }
      />
      <Route
        path="/onboarding"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <OnboardingWizardPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'INVENTORY_MANAGER']}>
            <AdminSubpageShell>
              <SettingsStudioPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/settings/:section"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'INVENTORY_MANAGER']}>
            <AdminSubpageShell>
              <SettingsStudioPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/menu"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="menu.read">
            <AdminSubpageShell>
              <MenuDashboardPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/menu/categories"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="menu.read">
            <AdminSubpageShell>
              <MenuCategoriesPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/menu/items/new"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="menu.manage">
            <AdminSubpageShell>
              <MenuItemEditorPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/menu/items/:itemId"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="menu.read">
            <AdminSubpageShell>
              <MenuItemEditorPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/menu/addons"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="menu.read">
            <AdminSubpageShell>
              <MenuAddonsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/menu/schedules"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="menu.read">
            <AdminSubpageShell>
              <MenuSchedulesPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/menu/preview"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="menu.read">
            <AdminSubpageShell>
              <CustomerMenuPreviewPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/tables"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="table.read">
            <AdminSubpageShell>
              <TableOverviewPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/tables/floor-studio"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="table.read">
            <AdminSubpageShell>
              <FloorStudioPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/tables/floors-sections"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="table.read">
            <AdminSubpageShell>
              <FloorsSectionsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/tables/new"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="table.layout.manage">
            <AdminSubpageShell>
              <TableEditorPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/tables/qr"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="table.read">
            <AdminSubpageShell>
              <QrManagementPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/tables/qr-designer"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="table.read">
            <AdminSubpageShell>
              <QrCardDesignerPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/tables/:tableId"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="table.read">
            <AdminSubpageShell>
              <TableEditorPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/orders"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="order.read">
            <AdminSubpageShell>
              <OrderCommandCenterPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/orders/sessions"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="order.read">
            <AdminSubpageShell>
              <TableSessionsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/orders/sessions/:sessionId"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="order.read">
            <AdminSubpageShell>
              <TableSessionsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/orders/manual"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="order.create">
            <AdminSubpageShell>
              <ManualOrderStudioPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/orders/requests"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="order.read">
            <AdminSubpageShell>
              <ServiceRequestsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/orders/history"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="order.read">
            <AdminSubpageShell>
              <OrderHistoryPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/orders/:orderId"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']} requiredPermission="order.read">
            <AdminSubpageShell>
              <OrderDetailPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/kitchen"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="kitchen.read">
            <AdminSubpageShell>
              <KitchenCommandCenterPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/kitchen/fullscreen"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="kitchen.read">
            <KitchenCommandCenterPage fullscreenMode />
          </AuthorizedRoute>
        }
      />
      <Route
        path="/kitchen/station/:stationId"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="kitchen.read">
            <AdminSubpageShell>
              <KitchenCommandCenterPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/kitchen/tickets/:ticketId"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="kitchen.read">
            <AdminSubpageShell>
              <KitchenCommandCenterPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/kitchen/stations"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="kitchen.read">
            <AdminSubpageShell>
              <KitchenStationsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/kitchen/chefs"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="kitchen.read">
            <AdminSubpageShell>
              <KitchenStationsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/kitchen/routing"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="kitchen.read">
            <AdminSubpageShell>
              <MenuStationRoutingPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/kitchen/history"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="kitchen.read">
            <AdminSubpageShell>
              <KitchenHistoryPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/kitchen/performance"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="kitchen.read">
            <AdminSubpageShell>
              <KitchenPerformancePage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/kitchen/food-ready"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="kitchen.read">
            <AdminSubpageShell>
              <FoodReadyPreviewPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/staff"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="staff.read">
            <AdminSubpageShell>
              <StaffCommandCenterPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/staff/assignments"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="staff.read">
            <AdminSubpageShell>
              <TableAssignmentStudioPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/staff/shifts"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="staff.read">
            <AdminSubpageShell>
              <ShiftPlannerPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/staff/attendance"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="staff.read">
            <AdminSubpageShell>
              <AttendanceDashboardPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/staff/operations"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="staff.read">
            <AdminSubpageShell>
              <ManagerOperationsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/staff/activity"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="staff.activity.read">
            <AdminSubpageShell>
              <StaffActivityHistoryPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/staff/performance"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']} requiredPermission="staff.read">
            <AdminSubpageShell>
              <StaffPerformanceOverviewPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route path="/staff/settings" element={<Navigate to="/settings/staff" replace />} />
      <Route
        path="/inventory"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'INVENTORY_MANAGER']}
            requiredPermission="inventory.read"
          >
            <AdminSubpageShell>
              <InventoryRouteContext>
                {({ restaurantName, currency }) => (
                  <InventoryCommandCenterPage
                    restaurantName={restaurantName}
                    currency={currency}
                  />
                )}
              </InventoryRouteContext>
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/inventory/items"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'INVENTORY_MANAGER']}
            requiredPermission="inventory.read"
          >
            <AdminSubpageShell>
              <InventoryRouteContext>
                {({ restaurantName, currency }) => (
                  <IngredientStudioPage
                    restaurantName={restaurantName}
                    currency={currency}
                  />
                )}
              </InventoryRouteContext>
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/inventory/operations"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'INVENTORY_MANAGER']}
            requiredPermission="inventory.read"
          >
            <AdminSubpageShell>
              <InventoryRouteContext>
                {({ restaurantName, currency }) => (
                  <StockOperationsPage
                    restaurantName={restaurantName}
                    currency={currency}
                  />
                )}
              </InventoryRouteContext>
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/inventory/batches"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'INVENTORY_MANAGER']}
            requiredPermission="inventory.read"
          >
            <AdminSubpageShell>
              <InventoryRouteContext>
                {({ restaurantName, currency }) => (
                  <BatchesExpiryPage
                    restaurantName={restaurantName}
                    currency={currency}
                  />
                )}
              </InventoryRouteContext>
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/inventory/purchasing"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'INVENTORY_MANAGER']}
            requiredPermission="inventory.purchases.manage"
          >
            <AdminSubpageShell>
              <InventoryRouteContext>
                {({ restaurantName, currency }) => (
                  <SuppliersPurchasingPage
                    restaurantName={restaurantName}
                    currency={currency}
                  />
                )}
              </InventoryRouteContext>
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route path="/inventory/suppliers" element={<Navigate to="/inventory/purchasing" replace />} />
      <Route
        path="/inventory/recipes"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'INVENTORY_MANAGER']}
            requiredPermission="inventory.recipes.manage"
          >
            <AdminSubpageShell>
              <InventoryRouteContext>
                {({ restaurantName, currency }) => (
                  <RecipeCostingStudioPage
                    restaurantName={restaurantName}
                    currency={currency}
                  />
                )}
              </InventoryRouteContext>
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/inventory/reports"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'INVENTORY_MANAGER']}
            requiredPermission="inventory.reports.read"
          >
            <AdminSubpageShell>
              <InventoryRouteContext>
                {({ restaurantName, currency }) => (
                  <InventoryReportsPage
                    restaurantName={restaurantName}
                    currency={currency}
                  />
                )}
              </InventoryRouteContext>
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route path="/inventory/settings" element={<Navigate to="/settings/inventory" replace />} />
      <Route
        path="/billing"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}
            requiredPermission="invoice.read"
          >
            <AdminSubpageShell>
              <BillingCommandCenterPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/billing/pos"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}
            requiredPermission="order.create"
          >
            <AdminSubpageShell>
              <SmartPosWorkspacePage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/billing/tables"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}
            requiredPermission="invoice.create"
          >
            <AdminSubpageShell>
              <TableBillingPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/billing/invoices"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}
            requiredPermission="invoice.read"
          >
            <AdminSubpageShell>
              <InvoiceWorkspacePage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/billing/invoices/:invoiceId"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}
            requiredPermission="invoice.read"
          >
            <AdminSubpageShell>
              <InvoiceWorkspacePage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/billing/registers"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}
            requiredPermission="billing.register.manage"
          >
            <AdminSubpageShell>
              <CashRegisterPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/billing/refunds"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}
            requiredPermission="billing.refund.create"
          >
            <AdminSubpageShell>
              <RefundsCreditNotesPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/billing/customers"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}
            requiredPermission="customer.read"
          >
            <AdminSubpageShell>
              <CustomersBillingPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/billing/reports"
        element={
          <AuthorizedRoute
            allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}
            requiredPermission="billing.reports.read"
          >
            <AdminSubpageShell>
              <BillingReportsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
            <AdminSubpageShell>
              <ExecutiveDashboardPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/sales"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
            <AdminSubpageShell>
              <SalesRevenueAnalyticsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/orders"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
            <AdminSubpageShell>
              <OrderAnalyticsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/payments"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
            <AdminSubpageShell>
              <PaymentAnalyticsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/profitability"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <ProfitabilityStudioPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/expenses"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <ExpenseManagementPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/menu-intelligence"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <MenuIntelligencePage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/menu-engineering"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <MenuIntelligencePage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/food-cost"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <InventorySuppliersWastagePage mode="food-cost" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/inventory"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <InventorySuppliersWastagePage mode="inventory" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/suppliers"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <InventorySuppliersWastagePage mode="suppliers" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/wastage"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <InventorySuppliersWastagePage mode="wastage" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/customers"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <OperationsTablesKitchenStaffPage mode="customers" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/tables"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
            <AdminSubpageShell>
              <OperationsTablesKitchenStaffPage mode="tables" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/peak-hours"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <OperationsTablesKitchenStaffPage mode="peak-hours" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/kitchen"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <OperationsTablesKitchenStaffPage mode="kitchen" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/staff"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <OperationsTablesKitchenStaffPage mode="staff" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/gst"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
            <AdminSubpageShell>
              <GstAndCashRegisterPage mode="gst" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/invoices"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
            <AdminSubpageShell>
              <GstAndCashRegisterPage mode="invoices" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/cash-register"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
            <AdminSubpageShell>
              <GstAndCashRegisterPage mode="cash-register" />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/builder"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <CustomReportBuilderPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/exports"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
            <AdminSubpageShell>
              <ReportExportCenterPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/insights"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <SmartBusinessInsightsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/customize"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
            <AdminSubpageShell>
              <DashboardCustomizationPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/reports/settings"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <AnalyticsSettingsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN_STAFF']}>
            <AdminSubpageShell>
              <NotificationCommandCenterPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/notifications/automation"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <CommunicationAutomationStudioPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/notifications/templates"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <NotificationTemplatesPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/notifications/schedules"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <ScheduledReportsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/notifications/delivery"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <DeliveryMonitoringPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/notifications/preferences"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN_STAFF']}>
            <AdminSubpageShell>
              <NotificationPreferencesPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/notifications/settings"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN']}>
            <AdminSubpageShell>
              <CommunicationSettingsPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/notifications/:category"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN_STAFF']}>
            <AdminSubpageShell>
              <NotificationCommandCenterPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/desktop"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN_STAFF']}>
            <AdminSubpageShell>
              <DesktopSettingsStudioPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/display/bill"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
            <CustomerBillDisplayPage />
          </AuthorizedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
    </BiFilterProvider>
  );
}

function InventoryRouteContext({
  children,
}: {
  children: (ctx: { restaurantName: string; currency: string }) => React.ReactNode;
}) {
  const { activeMembership } = useTenant();
  const { data: settingsData } = useSettingsBundle();
  const restaurantName =
    settingsData?.restaurant.name ?? activeMembership?.restaurantName ?? 'RestroPilot Kitchen';
  const currency = settingsData?.restaurant.currency ?? 'INR';
  return <>{children({ restaurantName, currency })}</>;
}
