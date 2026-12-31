import * as React from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  AccessDeniedPage,
  AuthCallbackPage,
  ForgotPasswordPage,
  LoginPage,
  PublicOnlyRoute,
  RequirePlatformAdmin,
  ResetPasswordPage,
  useAuth,
  type AuthPortalConfig,
} from '@restropilot/auth';
import {
  Activity,
  BellRing,
  Building2,
  Calendar,
  CalendarCheck2,
  CreditCard,
  FileText,
  Headphones,
  Kanban,
  Layers,
  LayoutDashboard,
  Mail,
  Moon,
  PhoneCall,
  Plus,
  Rocket,
  ShieldCheck,
  Sliders,
  Sun,
  TrendingUp,
} from 'lucide-react';
import {
  AppShell,
  CommandPalette,
  EmptyState,
  PageHeader,
  StatusBadge,
  UserMenu,
  useTheme,
  type CommandItem,
  type NavItem,
} from '@restropilot/ui';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { EditRestaurantPage } from './pages/EditRestaurantPage';
import { InvitationsPage } from './pages/InvitationsPage';
import { PlatformDashboardPage } from './pages/PlatformDashboardPage';
import { RegisterRestaurantWizardPage } from './pages/RegisterRestaurantWizardPage';
import { RestaurantDetailsPage } from './pages/RestaurantDetailsPage';
import { usePendingDemoBookingsCount } from './hooks/useDemoBookings';
import { DemoBookingDetailsPage } from './pages/sales/DemoBookingDetailsPage';
import { DemoBookingsListPage } from './pages/sales/DemoBookingsListPage';
import {
  DemoCalendarPage,
  DemoSettingsPage,
} from './pages/sales/DemoCalendarAndSettingsPage';
import { LeadPipelinePage } from './pages/sales/LeadPipelinePage';
import { SalesOverviewPage } from './pages/sales/SalesOverviewPage';
import { RestaurantDirectoryPage } from './pages/RestaurantDirectoryPage';
import { SubscriptionPlansPage } from './pages/SubscriptionPlansPage';
import { SubscriptionsPage } from './pages/SubscriptionsPage';
import { SuperAdminNotificationsPage } from './pages/SuperAdminNotificationsPage';

const NAV_ITEMS: NavItem[] = [
  { id: '/dashboard', label: 'Platform Overview', icon: <LayoutDashboard className="h-4 w-4" />, group: 'Platform Core' },
  { id: '/restaurants', label: 'Restaurants', icon: <Building2 className="h-4 w-4" />, group: 'Platform Core' },
  { id: '/restaurants/new', label: 'Register Restaurant', icon: <Plus className="h-4 w-4" />, group: 'Platform Core' },
  { id: '/sales', label: 'Sales Overview', icon: <TrendingUp className="h-4 w-4" />, group: 'Sales & Growth' },
  { id: '/demo-bookings', label: 'Demo Bookings', icon: <CalendarCheck2 className="h-4 w-4" />, group: 'Sales & Growth' },
  { id: '/trial-requests', label: 'Trial Requests', icon: <Rocket className="h-4 w-4" />, group: 'Sales & Growth' },
  { id: '/lead-pipeline', label: 'Lead Pipeline', icon: <Kanban className="h-4 w-4" />, group: 'Sales & Growth' },
  { id: '/demo-calendar', label: 'Demo Calendar', icon: <Calendar className="h-4 w-4" />, group: 'Sales & Growth' },
  { id: '/follow-ups', label: 'Follow-Ups', icon: <PhoneCall className="h-4 w-4" />, group: 'Sales & Growth' },
  { id: '/demo-settings', label: 'Demo Settings', icon: <Sliders className="h-4 w-4" />, group: 'Sales & Growth' },
  { id: '/invitations', label: 'Invitations', icon: <Mail className="h-4 w-4" />, group: 'Billing & Access' },
  { id: '/subscription-plans', label: 'Subscription Plans', icon: <Layers className="h-4 w-4" />, group: 'Billing & Access' },
  { id: '/subscriptions', label: 'Subscriptions', icon: <CreditCard className="h-4 w-4" />, group: 'Billing & Access' },
  { id: '/notifications', label: 'Platform Alerts', icon: <BellRing className="h-4 w-4" />, group: 'Billing & Access' },
  { id: '/audit-logs', label: 'Audit Logs', icon: <FileText className="h-4 w-4" />, group: 'Billing & Access' },
  { id: '/health', label: 'System Health', icon: <Activity className="h-4 w-4" />, badge: 'Soon', group: 'Telemetry (Planned)' },
  { id: '/support', label: 'Support Center', icon: <Headphones className="h-4 w-4" />, badge: 'Soon', group: 'Telemetry (Planned)' },
];

function SuperAdminShell({ children }: { children: React.ReactNode }) {
  const { user, profile, signOut } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [commandOpen, setCommandOpen] = React.useState(false);

  const displayName = profile?.fullName || user?.email?.split('@')[0] || 'Platform Admin';
  const activeNav =
    NAV_ITEMS.find((item) => location.pathname === item.id)?.id ??
    (location.pathname.startsWith('/restaurants') ? '/restaurants' : '/dashboard');

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const commandItems: CommandItem[] = [
    ...NAV_ITEMS.map((item) => ({
      id: item.id,
      label: item.label,
      group: item.group ?? 'Platform',
      icon: item.icon,
      onSelect: () => navigate(item.id),
    })),
    {
      id: 'toggle-theme',
      label: resolvedTheme === 'dark' ? 'Switch to Ivory Luxe (Light)' : 'Switch to Orbit Dark',
      group: 'Quick Actions',
      icon: resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
      onSelect: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'),
    },
  ];

  const pendingBookingsCount = usePendingDemoBookingsCount();
  const navItemsWithBadges = React.useMemo(
    () =>
      NAV_ITEMS.map((item) =>
        item.id === '/demo-bookings' && pendingBookingsCount > 0
          ? { ...item, badge: String(pendingBookingsCount) }
          : item
      ),
    [pendingBookingsCount]
  );

  return (
    <AppShell
      navItems={navItemsWithBadges}
      activeNavId={activeNav}
      onSelectNav={(path) => navigate(path)}
      sidebarSubtitle="Platform Control OS"
      onOpenCommandPalette={() => setCommandOpen(true)}
      topbarLeft={
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="font-heading text-sm font-bold tracking-tight">
            Platform Command Center
          </span>
          <StatusBadge label="Platform Admin" tone="emerald" className="hidden sm:inline-flex" />
        </div>
      }
      topbarRight={
        <UserMenu
          name={displayName}
          email={user?.email}
          roleLabel="Platform Admin"
          onSignOut={() => void signOut()}
        />
      }
      sidebarFooter={
        <p className="text-[11px] leading-relaxed text-slate-300/80">
          Verified via <code>platform_admins</code>. Tenant PII stays isolated.
        </p>
      }
    >
      {children}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        items={commandItems}
      />
    </AppShell>
  );
}

const SUPER_ADMIN_PORTAL: AuthPortalConfig = {
  variant: 'super-admin',
  portalLabel: 'Platform Administration',
  welcomeHeading: 'Sign in to Platform Control',
  welcomeDescription:
    'Authorized platform personnel only. Tenant and subscription privileges are verified server-side.',
  adminContactHint:
    'Platform administrator access is strictly isolated and provisioned by system operators.',
};

function ProtectedPlatformPage({ children }: { children: React.ReactNode }) {
  return (
    <RequirePlatformAdmin>
      <SuperAdminShell>{children}</SuperAdminShell>
    </RequirePlatformAdmin>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage portal={SUPER_ADMIN_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage portal={SUPER_ADMIN_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route path="/reset-password" element={<ResetPasswordPage portal={SUPER_ADMIN_PORTAL} />} />
      <Route path="/auth/callback" element={<AuthCallbackPage portal={SUPER_ADMIN_PORTAL} />} />
      <Route path="/access-denied" element={<AccessDeniedPage portal={SUPER_ADMIN_PORTAL} />} />

      <Route path="/dashboard" element={<ProtectedPlatformPage><PlatformDashboardPage /></ProtectedPlatformPage>} />
      <Route path="/restaurants" element={<ProtectedPlatformPage><RestaurantDirectoryPage /></ProtectedPlatformPage>} />
      <Route path="/restaurants/new" element={<ProtectedPlatformPage><RegisterRestaurantWizardPage /></ProtectedPlatformPage>} />
      <Route path="/restaurants/:restaurantId" element={<ProtectedPlatformPage><RestaurantDetailsPage /></ProtectedPlatformPage>} />
      <Route path="/restaurants/:restaurantId/edit" element={<ProtectedPlatformPage><EditRestaurantPage /></ProtectedPlatformPage>} />
      <Route path="/sales" element={<ProtectedPlatformPage><SalesOverviewPage /></ProtectedPlatformPage>} />
      <Route path="/demo-bookings" element={<ProtectedPlatformPage><DemoBookingsListPage /></ProtectedPlatformPage>} />
      <Route path="/demo-bookings/:id" element={<ProtectedPlatformPage><DemoBookingDetailsPage /></ProtectedPlatformPage>} />
      <Route
        path="/trial-requests"
        element={
          <ProtectedPlatformPage>
            <DemoBookingsListPage
              defaultRequestType="FREE_TRIAL"
              title="7-Day Free Trial Requests"
              description="Review trial requests and provision new restaurant workspaces."
            />
          </ProtectedPlatformPage>
        }
      />
      <Route path="/lead-pipeline" element={<ProtectedPlatformPage><LeadPipelinePage /></ProtectedPlatformPage>} />
      <Route path="/demo-calendar" element={<ProtectedPlatformPage><DemoCalendarPage /></ProtectedPlatformPage>} />
      <Route
        path="/follow-ups"
        element={
          <ProtectedPlatformPage>
            <DemoBookingsListPage
              defaultStatus="FOLLOW_UP"
              title="Follow-Ups Queue"
              description="Leads marked Follow-Up Required or awaiting post-demo conversion."
            />
          </ProtectedPlatformPage>
        }
      />
      <Route path="/demo-settings" element={<ProtectedPlatformPage><DemoSettingsPage /></ProtectedPlatformPage>} />
      <Route path="/invitations" element={<ProtectedPlatformPage><InvitationsPage /></ProtectedPlatformPage>} />
      <Route path="/subscription-plans" element={<ProtectedPlatformPage><SubscriptionPlansPage /></ProtectedPlatformPage>} />
      <Route path="/subscriptions" element={<ProtectedPlatformPage><SubscriptionsPage /></ProtectedPlatformPage>} />
      <Route path="/audit-logs" element={<ProtectedPlatformPage><AuditLogsPage /></ProtectedPlatformPage>} />
      <Route path="/notifications" element={<ProtectedPlatformPage><SuperAdminNotificationsPage /></ProtectedPlatformPage>} />
      <Route
        path="/health"
        element={
          <ProtectedPlatformPage>
            <div className="mx-auto max-w-4xl space-y-6">
              <PageHeader title="System Health" description="Planned future module." badge={<StatusBadge label="Future Module" tone="warning" />} />
              <EmptyState title="System Health Telemetry (Future)" description="Scheduled for later operational monitoring phase." />
            </div>
          </ProtectedPlatformPage>
        }
      />
      <Route
        path="/support"
        element={
          <ProtectedPlatformPage>
            <div className="mx-auto max-w-4xl space-y-6">
              <PageHeader title="Support Center" description="Planned future module." badge={<StatusBadge label="Future Module" tone="warning" />} />
              <EmptyState title="Support Center (Future)" description="Scheduled for later customer support phase." />
            </div>
          </ProtectedPlatformPage>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
