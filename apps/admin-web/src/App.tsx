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
  PermissionGuard,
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
  BarChart3,
  Boxes,
  ChefHat,
  CreditCard,
  LayoutDashboard,
  Plus,
  QrCode,
  Receipt,
  Settings,
  ShoppingBag,
  Table2,
  Truck,
  UserCheck,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { getSupabaseEnv } from '@restropilot/config';
import { formatCurrencyFromPaise, formatOrderAgeLabel } from '@restropilot/utils';
import {
  AppShell,
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChartCard,
  CommandPalette,
  DataTable,
  DateRangeFilter,
  EmptyState,
  NotificationDrawer,
  PageHeader,
  RestaurantSwitcher,
  StatCard,
  StatusBadge,
  TableFloorCard,
  Toast,
  UserMenu,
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
import { useOrderMutations, useOrderStudioBundle } from './hooks/useOrderData';

interface AdminNavItem extends NavItem {
  requiredPermission?: Permission;
}

const NAV_ITEMS: AdminNavItem[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, requiredPermission: 'restaurant.read' },
  { id: 'live-orders', label: 'Live Orders', icon: <ShoppingBag className="h-4 w-4" />, requiredPermission: 'order.read' },
  { id: 'table-floor', label: 'Table Floor', icon: <Table2 className="h-4 w-4" />, requiredPermission: 'table.read' },
  { id: 'menu-studio', label: 'Menu Studio', icon: <UtensilsCrossed className="h-4 w-4" />, requiredPermission: 'menu.read' },
  { id: 'kitchen', label: 'Kitchen', icon: <ChefHat className="h-4 w-4" />, requiredPermission: 'kitchen.read' },
  { id: 'billing', label: 'Billing and Invoices', icon: <Receipt className="h-4 w-4" />, requiredPermission: 'invoice.read' },
  { id: 'inventory', label: 'Inventory', icon: <Boxes className="h-4 w-4" />, requiredPermission: 'inventory.read' },
  { id: 'suppliers', label: 'Suppliers', icon: <Truck className="h-4 w-4" />, requiredPermission: 'inventory.read' },
  { id: 'expenses', label: 'Expenses', icon: <Wallet className="h-4 w-4" />, requiredPermission: 'expense.manage' },
  { id: 'customers', label: 'Customers', icon: <Users className="h-4 w-4" />, requiredPermission: 'invoice.read' },
  { id: 'staff', label: 'Staff', icon: <UserCheck className="h-4 w-4" />, requiredPermission: 'staff.read' },
  { id: 'reports', label: 'Reports', icon: <BarChart3 className="h-4 w-4" />, requiredPermission: 'report.read' },
  { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" />, requiredPermission: 'restaurant.update' },
];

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
  const kpi = PREVIEW_KPI_BY_RANGE[dateRange];
  const activeNavItem = visibleNavItems.find((n) => n.id === activeNav) ?? visibleNavItems[0] ?? NAV_ITEMS[0]!;
  const maxRevenue = Math.max(...PREVIEW_WEEKLY_REVENUE.map((d) => d.amountPaise));
  const resolvedNotifications =
    supabaseEnv.isConfigured && liveOrderData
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

  const handleSelectNav = (id: string) => {
    if (id === 'settings') {
      navigate('/settings');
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
    setActiveNav(id);
  };

  const commandItems: CommandItem[] = visibleNavItems.map((item) => ({
    id: item.id,
    label: item.label,
    group: 'Navigation',
    onSelect: () => handleSelectNav(item.id),
  }));

  const triggerModuleNotice = (actionName: string) => {
    setNoticeToast(`${actionName} is disabled in Day 4 Preview. Business RPCs arrive in Day 8+.`);
  };

  return (
    <AppShell
      navItems={visibleNavItems}
      activeNavId={activeNav}
      onSelectNav={handleSelectNav}
      sidebarSubtitle="Emerald Command"
      onOpenCommandPalette={() => setCommandOpen(true)}
      onOpenNotifications={() => setNotificationsOpen(true)}
      unreadNotifications={unreadCount}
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
          onSignOut={() => void signOut()}
        />
      }
      sidebarFooter={
        <div className="space-y-1.5 text-xs text-emerald-100/80">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">{activeMembership?.restaurantName ?? 'Workspace'}</span>
            <StatusBadge
              label={supabaseEnv.isConfigured ? verifiedRoleLabel : 'Preview'}
              tone={supabaseEnv.isConfigured ? 'success' : 'warning'}
              className="px-2 py-0 text-[10px]"
            />
          </div>
          <p className="text-[11px] text-emerald-200/70">
            Tenant-scoped RBAC & RLS active. Operational writes arrive Day 8+.
          </p>
        </div>
      }
    >
      <div className="mx-auto max-w-7xl space-y-6">
        <Breadcrumb
          items={[
            { label: 'RestroPilot', onClick: () => setActiveNav('overview') },
            { label: activeNavItem.label },
          ]}
        />

        {activeNav === 'overview' ? (
          <>
            {/* Welcome Banner */}
            <div className="rounded-xl border border-emerald-900/20 bg-gradient-to-r from-emeraldDeep to-emerald-900 p-5 text-white shadow-subtle">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-primary-accent/20 px-2.5 py-0.5 text-xs font-semibold text-primary-accent">
                      Development Preview Fixtures
                    </span>
                    <span className="text-xs text-emerald-200/80">Port 3000 · Day 2</span>
                  </div>
                  <h1 className="font-heading text-xl font-bold sm:text-2xl">
                    Emerald Command Center
                  </h1>
                  <p className="text-xs text-emerald-100/85 sm:text-sm">
                    Preview layout for multi-tenant restaurant operations. Figures shown below are static development fixtures, not live database metrics.
                  </p>
                </div>
                <DateRangeFilter value={dateRange} onChange={setDateRange} className="self-start md:self-auto" />
              </div>
            </div>

            {/* 5 KPI Cards */}
            <section aria-label="Key performance indicators (preview)" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <StatCard
                title="Billed Sales (Preview)"
                value={formatCurrencyFromPaise(kpi.billedSalesPaise)}
                delta="Fixture"
                deltaTone="positive"
                hint={`Range: ${dateRange.toUpperCase()}`}
                icon={<Receipt className="h-5 w-5" />}
              />
              <StatCard
                title="Collected Payments"
                value={formatCurrencyFromPaise(kpi.collectedPaymentsPaise)}
                delta="Verified"
                deltaTone="positive"
                hint="Direct UPI / Cash / Card"
                icon={<CreditCard className="h-5 w-5" />}
              />
              <StatCard
                title="Active Orders"
                value={String(kpi.activeOrders)}
                delta="Sample"
                deltaTone="neutral"
                hint="Across dine-in tables"
                icon={<ShoppingBag className="h-5 w-5" />}
              />
              <StatCard
                title="Occupied Tables"
                value={kpi.occupiedTables}
                delta="Floor"
                deltaTone="neutral"
                hint="1 active session/table"
                icon={<Table2 className="h-5 w-5" />}
              />
              <StatCard
                title="Pending Payments"
                value={formatCurrencyFromPaise(kpi.pendingPaymentsPaise)}
                delta="Awaiting verify"
                deltaTone="warning"
                hint="Manual verification"
                icon={<Wallet className="h-5 w-5" />}
              />
            </section>

            {/* Asymmetric Bento Grid */}
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Weekly Revenue Chart */}
              <ChartCard
                title="Weekly Revenue Trend (Preview)"
                description="Illustrative 7-day billed volume in INR"
                className="lg:col-span-8"
              >
                <div className="flex h-52 items-end justify-between gap-2 pt-4">
                  {PREVIEW_WEEKLY_REVENUE.map((point) => {
                    const heightPct = Math.max(12, Math.round((point.amountPaise / maxRevenue) * 100));
                    return (
                      <div key={point.day} className="flex flex-1 flex-col items-center gap-2">
                        <span className="hidden text-[11px] font-medium text-muted-foreground sm:block">
                          ₹{Math.round(point.amountPaise / 100000)}k
                        </span>
                        <div className="flex h-36 w-full items-end rounded-md bg-muted/40 p-1">
                          <div
                            className="w-full rounded bg-primary transition-all"
                            style={{ height: `${heightPct}%` }}
                            title={`${point.day}: ${formatCurrencyFromPaise(point.amountPaise)}`}
                          />
                        </div>
                        <span className="text-xs font-semibold text-foreground">{point.day}</span>
                      </div>
                    );
                  })}
                </div>
              </ChartCard>

              {/* Payment Method Breakdown */}
              <ChartCard
                title="Payment Breakdown (Preview)"
                description="Direct merchant settlement mix"
                className="lg:col-span-4"
              >
                <div className="space-y-4 pt-2">
                  {PREVIEW_PAYMENT_BREAKDOWN.map((item) => (
                    <div key={item.method} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">{item.method}</span>
                        <span className="text-muted-foreground">
                          {item.sharePct}% · {formatCurrencyFromPaise(item.amountPaise)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${item.sharePct}%` }} />
                      </div>
                    </div>
                  ))}
                  <p className="rounded-lg border bg-muted/40 p-2.5 text-[11px] text-muted-foreground">
                    Direct merchant UPI QR only. Staff must verify actual receipt before marking PAID.
                  </p>
                </div>
              </ChartCard>

              {/* Live Table Floor Preview */}
              <Card className="shadow-subtle lg:col-span-7">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div>
                    <CardTitle className="font-heading text-base">Live Table Floor (Preview)</CardTitle>
                    <CardDescription>One active dining session enforced per table</CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setActiveNav('table-floor')}>
                    View Floor
                  </Button>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {PREVIEW_TABLES.map((t) => (
                    <TableFloorCard
                      key={t.code}
                      tableCode={t.code}
                      displayName={t.name}
                      capacity={t.capacity}
                      status={t.status}
                      guestCount={t.guestCount}
                      activeAmount={t.amountPaise ? formatCurrencyFromPaise(t.amountPaise) : undefined}
                      onClick={() => triggerModuleNotice(`Table ${t.code} session action`)}
                    />
                  ))}
                </CardContent>
              </Card>

              {/* Kitchen & Low Stock + Quick Actions */}
              <div className="space-y-6 lg:col-span-5">
                <Card className="shadow-subtle">
                  <CardHeader className="pb-3">
                    <CardTitle className="font-heading text-base">Kitchen & Quick Actions</CardTitle>
                    <CardDescription>Module actions activate once Day 3+ APIs are wired</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <PermissionGuard permission="table.manage">
                        <Button variant="outline" size="sm" onClick={() => triggerModuleNotice('New Table Session')}>
                          <Plus className="h-3.5 w-3.5" />
                          <span>Open Session</span>
                        </Button>
                      </PermissionGuard>
                      <PermissionGuard permission="table.manage">
                        <Button variant="outline" size="sm" onClick={() => triggerModuleNotice('Generate Table QR')}>
                          <QrCode className="h-3.5 w-3.5" />
                          <span>Print Table QR</span>
                        </Button>
                      </PermissionGuard>
                    </div>
                    <div className="rounded-lg border p-3 text-xs">
                      <p className="font-semibold text-foreground">Kitchen Queue (Preview)</p>
                      <p className="mt-1 text-muted-foreground">
                        3 tickets in preparation · 2 tickets ready for waiter pickup.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="shadow-subtle">
                  <CardHeader className="pb-3">
                    <CardTitle className="font-heading text-base">Low Stock Alerts (Preview)</CardTitle>
                    <CardDescription>Threshold monitoring preview</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    {PREVIEW_LOW_STOCK.map((item) => (
                      <div key={item.sku} className="flex items-center justify-between rounded-md border p-2.5">
                        <div>
                          <p className="font-semibold text-foreground">{item.name}</p>
                          <p className="text-muted-foreground">{item.sku}</p>
                        </div>
                        <StatusBadge label={`${item.remaining} / ${item.threshold}`} tone="warning" />
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>

              {/* Recent Orders Table */}
              <div className="lg:col-span-12">
                <Card className="shadow-subtle">
                  <CardHeader className="pb-3">
                    <CardTitle className="font-heading text-base">Recent Orders (Preview)</CardTitle>
                    <CardDescription>Sample QR and Waiter manual orders</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <DataTable<PreviewOrderRow>
                      rows={PREVIEW_RECENT_ORDERS}
                      rowKey={(row) => row.id}
                      columns={[
                        { key: 'order', header: 'Order', render: (r) => <span className="font-semibold">{r.orderNumber}</span> },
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
                          render: (r) => <span className="font-semibold">{formatCurrencyFromPaise(r.totalPaise)}</span>,
                        },
                      ]}
                    />
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-6">
            <PageHeader
              title={activeNavItem.label}
              description="Module UI shell prepared. Database queries and mutations will be enabled in Day 3+."
              badge={<StatusBadge label="Not Yet Implemented" tone="warning" />}
              actions={
                <Button variant="outline" size="sm" onClick={() => setActiveNav('overview')}>
                  Back to Overview
                </Button>
              }
            />
            <EmptyState
              title={`${activeNavItem.label} module is in development`}
              description="The PostgreSQL schema and RLS security foundation are ready in supabase/migrations/. Authentication and module APIs are scheduled for Day 3+."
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
            title="Module In Development"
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
  portalLabel: 'Restaurant Management Workspace',
  welcomeHeading: 'Sign in to Restaurant Admin',
  welcomeDescription: 'Manage tables, menus, live orders, billing, and staff operations.',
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
  const { data: liveOrderData } = useOrderStudioBundle();
  const orderMutations = useOrderMutations();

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
        : 'settings';

  return (
    <AppShell
      navItems={visibleNavItems}
      activeNavId={activeNavId}
      onSelectNav={(id) => {
        if (id === 'settings') {
          navigate('/settings');
        } else if (id === 'menu-studio') {
          navigate('/menu');
        } else if (id === 'table-floor') {
          navigate('/tables');
        } else if (id === 'live-orders') {
          navigate('/orders');
        } else {
          navigate('/dashboard');
        }
      }}
      sidebarSubtitle="Emerald Command"
      onOpenNotifications={() => setNotificationsOpen(true)}
      unreadNotifications={unreadCount}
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
          onSignOut={() => void signOut()}
        />
      }
      sidebarFooter={
        <div className="space-y-1.5 text-xs text-emerald-100/80">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">{activeMembership?.restaurantName ?? 'Workspace'}</span>
            <StatusBadge
              label={supabaseEnv.isConfigured ? verifiedRoleLabel : 'Preview'}
              tone={supabaseEnv.isConfigured ? 'success' : 'warning'}
              className="px-2 py-0 text-[10px]"
            />
          </div>
          <p className="text-[11px] text-emerald-200/70">
            Business Studio &amp; Menu Management active.
          </p>
        </div>
      }
    >
      <div className="mx-auto max-w-7xl">{children}</div>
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
  return (
    <Routes>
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
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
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
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
            <AdminSubpageShell>
              <SettingsStudioPage />
            </AdminSubpageShell>
          </AuthorizedRoute>
        }
      />
      <Route
        path="/settings/:section"
        element={
          <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER']}>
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
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
