import * as React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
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
  Building2,
  CreditCard,
  Headphones,
  LayoutDashboard,
  Plus,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type { SubscriptionStatus } from '@restropilot/types';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  AppShell,
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CommandPalette,
  DataTable,
  EmptyState,
  PageHeader,
  ResponsiveModal,
  StatCard,
  StatusBadge,
  UserMenu,
  type NavItem,
} from '@restropilot/ui';

interface TenantRow {
  id: string;
  name: string;
  slug: string;
  plan: string;
  status: SubscriptionStatus;
  mrrPaise: number;
}

const TENANT_FIXTURES: TenantRow[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Emerald Spice Kitchen (Preview)',
    slug: 'emerald-spice-dev',
    plan: 'Pro Monthly',
    status: 'ACTIVE',
    mrrPaise: 299900,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Saffron Courtyard Bistro (Preview)',
    slug: 'saffron-courtyard-dev',
    plan: '14-Day Trial',
    status: 'TRIALING',
    mrrPaise: 0,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Coastal Curry House (Preview)',
    slug: 'coastal-curry-preview',
    plan: 'Growth Annual',
    status: 'ACTIVE',
    mrrPaise: 499900,
  },
];

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Platform Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'directory', label: 'Restaurant Directory', icon: <Building2 className="h-4 w-4" /> },
  { id: 'subscriptions', label: 'Subscriptions', icon: <CreditCard className="h-4 w-4" /> },
  { id: 'health', label: 'System Health', icon: <Activity className="h-4 w-4" /> },
  { id: 'support', label: 'Support Center', icon: <Headphones className="h-4 w-4" /> },
];

function SuperAdminConsole() {
  const { user, profile, signOut } = useAuth();
  const displayName =
    profile?.fullName || user?.email?.split('@')[0] || 'Authenticated User';
  const [activeNav, setActiveNav] = React.useState('overview');
  const [query, setQuery] = React.useState('');
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [onboardModalOpen, setOnboardModalOpen] = React.useState(false);

  const filteredTenants = TENANT_FIXTURES.filter(
    (t) =>
      t.name.toLowerCase().includes(query.trim().toLowerCase()) ||
      t.slug.toLowerCase().includes(query.trim().toLowerCase())
  );

  const activeCount = TENANT_FIXTURES.filter((t) => t.status === 'ACTIVE').length;
  const trialCount = TENANT_FIXTURES.filter((t) => t.status === 'TRIALING').length;
  const totalMrr = TENANT_FIXTURES.reduce((sum, t) => sum + t.mrrPaise, 0);

  return (
    <AppShell
      navItems={NAV_ITEMS}
      activeNavId={activeNav}
      onSelectNav={setActiveNav}
      sidebarSubtitle="Platform Control"
      onOpenCommandPalette={() => setCommandOpen(true)}
      topbarLeft={
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="font-heading text-sm font-bold">Super Admin Console</span>
          <StatusBadge label="Preview Fixtures" tone="warning" className="hidden sm:inline-flex" />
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
        <p className="text-[11px] text-emerald-200/80">
          Platform admins are isolated in <code>platform_admins</code>. No privileged mutations on Day 2.
        </p>
      }
    >
      <div className="mx-auto max-w-7xl space-y-6">
        <Breadcrumb items={[{ label: 'Platform' }, { label: NAV_ITEMS.find((i) => i.id === activeNav)?.label ?? 'Overview' }]} />

        <PageHeader
          title="Restaurant Platform Management"
          description="Enterprise tenant directory, subscription status, and platform health preview (Port 3004)."
          badge={<StatusBadge label="Day 2 Preview" tone="emerald" />}
          actions={
            <Button size="sm" onClick={() => setOnboardModalOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Onboard Restaurant</span>
            </Button>
          }
        />

        {activeNav === 'overview' || activeNav === 'directory' || activeNav === 'subscriptions' ? (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="Active Restaurants (Preview)"
                value={String(activeCount)}
                delta="Fixture"
                deltaTone="positive"
                icon={<Building2 className="h-5 w-5" />}
              />
              <StatCard
                title="Trial Restaurants (Preview)"
                value={String(trialCount)}
                delta="14-day window"
                deltaTone="warning"
                icon={<Activity className="h-5 w-5" />}
              />
              <StatCard
                title="MRR Preview"
                value={formatCurrencyFromPaise(totalMrr)}
                delta="Static fixture"
                deltaTone="neutral"
                icon={<TrendingUp className="h-5 w-5" />}
              />
              <StatCard
                title="Schema & RLS"
                value="29 Tables"
                delta="Deny-by-default"
                deltaTone="positive"
                icon={<ShieldCheck className="h-5 w-5" />}
              />
            </section>

            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="shadow-subtle lg:col-span-8">
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="font-heading text-base">Restaurant Directory (Preview)</CardTitle>
                    <CardDescription>Fictional tenants matching Day 2 development seed</CardDescription>
                  </div>
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter tenants..."
                    aria-label="Filter restaurant directory"
                    className="h-9 rounded-lg border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </CardHeader>
                <CardContent>
                  <DataTable<TenantRow>
                    rows={filteredTenants}
                    rowKey={(r) => r.id}
                    columns={[
                      {
                        key: 'name',
                        header: 'Restaurant',
                        render: (r) => (
                          <div>
                            <p className="font-semibold text-foreground">{r.name}</p>
                            <p className="text-xs text-muted-foreground">{r.slug}</p>
                          </div>
                        ),
                      },
                      { key: 'plan', header: 'Plan', render: (r) => r.plan },
                      {
                        key: 'status',
                        header: 'Subscription',
                        render: (r) => (
                          <StatusBadge
                            label={r.status}
                            tone={r.status === 'ACTIVE' ? 'success' : 'warning'}
                          />
                        ),
                      },
                      {
                        key: 'mrr',
                        header: 'MRR',
                        align: 'right',
                        render: (r) => formatCurrencyFromPaise(r.mrrPaise),
                      },
                    ]}
                  />
                </CardContent>
              </Card>

              <div className="space-y-6 lg:col-span-4">
                <Card className="shadow-subtle">
                  <CardHeader>
                    <CardTitle className="font-heading text-base">System Health (Preview)</CardTitle>
                    <CardDescription>Infrastructure readiness indicators</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="flex items-center justify-between rounded-md border p-2.5">
                      <span className="font-medium">PostgreSQL Migrations</span>
                      <StatusBadge label="10 Files Ready" tone="success" />
                    </div>
                    <div className="flex items-center justify-between rounded-md border p-2.5">
                      <span className="font-medium">RLS Foundation</span>
                      <StatusBadge label="Enabled (29/29)" tone="emerald" />
                    </div>
                    <div className="flex items-center justify-between rounded-md border p-2.5">
                      <span className="font-medium">Auth & RBAC</span>
                      <StatusBadge label="Scheduled Day 3–4" tone="warning" />
                    </div>
                  </CardContent>
                </Card>

                <Card className="shadow-subtle">
                  <CardHeader>
                    <CardTitle className="font-heading text-base">Support Center</CardTitle>
                    <CardDescription>Tenant assistance queue</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <EmptyState
                      title="No live support tickets"
                      description="Support ticketing and tenant impersonation audit logs will be added after Day 3 authentication."
                    />
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        ) : (
          <EmptyState
            title={`${NAV_ITEMS.find((i) => i.id === activeNav)?.label ?? 'Module'} Preview`}
            description="Privileged platform operations and telemetry will be connected in Day 3+ after platform_admins RLS policies are active."
          />
        )}
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        items={NAV_ITEMS.map((item) => ({
          id: item.id,
          label: item.label,
          group: 'Platform',
          onSelect: () => setActiveNav(item.id),
        }))}
      />

      <ResponsiveModal
        open={onboardModalOpen}
        onClose={() => setOnboardModalOpen(false)}
        title="Restaurant Onboarding (Disabled in Day 2)"
        description="Tenant provisioning requires Day 3 authentication and Day 4 RLS."
        footer={
          <Button variant="outline" onClick={() => setOnboardModalOpen(false)}>
            Close
          </Button>
        }
      >
        <p className="text-sm text-muted-foreground">
          This entry point previews the Super Admin onboarding flow. Creating restaurants, inviting admins, and activating subscriptions are intentionally disabled until Day 3–4 backend security is implemented.
        </p>
      </ResponsiveModal>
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
      <Route
        path="/dashboard"
        element={
          <RequirePlatformAdmin>
            <SuperAdminConsole />
          </RequirePlatformAdmin>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
