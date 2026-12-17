import * as React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import {
  AccessDeniedPage,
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
  useRole,
  useTenant,
  type AuthPortalConfig,
} from '@restropilot/auth';
import { BellRing, ClipboardList, PlusCircle, Table2 } from 'lucide-react';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  BrandLogo,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  OrderTicket,
  StatusBadge,
  TableFloorCard,
  ThemeToggle,
  Toast,
  UserMenu,
} from '@restropilot/ui';

type WaiterTab = 'tables' | 'orders' | 'alerts' | 'quick-order';

function WaiterWorkspace() {
  const { user, profile, signOut } = useAuth();
  const { activeMembership } = useTenant();
  const role = useRole();
  const displayName =
    profile?.fullName || user?.email?.split('@')[0] || 'Authenticated User';
  const [tab, setTab] = React.useState<WaiterTab>('tables');
  const [toastMsg, setToastMsg] = React.useState<string | null>(null);

  const notifyUnavailable = (action: string) => {
    setToastMsg(`${action} is disabled in Day 2 Preview. Live session APIs arrive in Day 8+.`);
  };

  return (
    <div className="min-h-screen bg-background pb-24 text-foreground">
      <header className="sticky top-0 z-20 bg-emeraldDeep px-4 py-3.5 text-white shadow-subtle">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
          <BrandLogo inverted subtitle={activeMembership?.restaurantName ?? 'Waiter Workspace (Port 3002)'} />
          <div className="flex items-center gap-2">
            <UserMenu
              name={displayName}
              email={user?.email}
              roleLabel={role ? ROLE_LABELS[role] : 'Authenticated'}
              onSignOut={() => void signOut()}
            />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 pt-5">
        {tab === 'tables' ? (
          <section className="space-y-4" aria-label="Assigned tables preview">
            <div className="flex items-center justify-between">
              <h1 className="font-heading text-xl font-bold">Assigned Tables (Preview)</h1>
              <StatusBadge label="4 Tables" tone="emerald" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TableFloorCard
                tableCode="T-01"
                displayName="Table 01"
                capacity={4}
                status="OCCUPIED"
                guestCount={3}
                activeAmount={formatCurrencyFromPaise(148000)}
                onClick={() => notifyUnavailable('Table T-01 session control')}
              />
              <TableFloorCard
                tableCode="T-02"
                displayName="Table 02"
                capacity={2}
                status="AVAILABLE"
                onClick={() => notifyUnavailable('Open Table T-02 session')}
              />
              <TableFloorCard
                tableCode="T-03"
                displayName="Table 03"
                capacity={4}
                status="BILL_REQUESTED"
                guestCount={4}
                activeAmount={formatCurrencyFromPaise(264000)}
                onClick={() => notifyUnavailable('Lock billing for T-03')}
              />
              <TableFloorCard
                tableCode="T-05"
                displayName="Table 05"
                capacity={4}
                status="CLEANING"
                onClick={() => notifyUnavailable('Mark T-05 available')}
              />
            </div>
          </section>
        ) : null}

        {tab === 'orders' ? (
          <section className="space-y-4" aria-label="Active order cards preview">
            <h1 className="font-heading text-xl font-bold">Active Orders (Preview)</h1>
            <div className="grid gap-4 sm:grid-cols-2">
              <OrderTicket
                orderNumber="#ORD-1042"
                tableLabel="Table 01 · QR Order"
                status="NEW"
                elapsedMinutes={2}
                items={[
                  { name: 'Paneer Tikka', quantity: 1, notes: 'Medium spice' },
                  { name: 'Mint Masala Chaas', quantity: 2 },
                ]}
                actionLabel="Approve Order (Day 8+)"
                actionDisabled
              />
              <OrderTicket
                orderNumber="#ORD-1041"
                tableLabel="Table 03 · Waiter"
                status="READY"
                elapsedMinutes={14}
                priority="HIGH"
                items={[{ name: 'Dal Makhani', quantity: 2 }]}
                actionLabel="Mark Served (Day 8+)"
                actionDisabled
              />
            </div>
          </section>
        ) : null}

        {tab === 'alerts' ? (
          <section className="space-y-4" aria-label="Customer requests and food-ready alerts">
            <h1 className="font-heading text-xl font-bold">Requests & Ready Alerts (Preview)</h1>
            <Card>
              <CardHeader>
                <CardTitle className="font-heading text-base">Pending Customer Requests</CardTitle>
                <CardDescription>Static preview items</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="font-semibold">Table 03 — Requested Bill</p>
                    <p className="text-xs text-muted-foreground">Preview alert · 1m ago</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => notifyUnavailable('Acknowledge bill request')}>
                    Acknowledge
                  </Button>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-secondary/30 p-3">
                  <div>
                    <p className="font-semibold">Kitchen Ready — #ORD-1041 (Table 03)</p>
                    <p className="text-xs text-muted-foreground">2x Dal Makhani ready at pass</p>
                  </div>
                  <StatusBadge label="Ready" tone="success" />
                </div>
              </CardContent>
            </Card>
          </section>
        ) : null}

        {tab === 'quick-order' ? (
          <section className="space-y-4" aria-label="Quick order entry preview">
            <h1 className="font-heading text-xl font-bold">Quick Order Entry (Preview)</h1>
            <Card>
              <CardHeader>
                <CardTitle className="font-heading text-base">Manual Waiter Order</CardTitle>
                <CardDescription>
                  Touch-optimized entry shell. Actual order persistence unlocks in Day 8+.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button size="lg" variant="outline" className="h-12 justify-start" onClick={() => notifyUnavailable('Select Table')}>
                    1. Select Table (Preview)
                  </Button>
                  <Button size="lg" variant="outline" className="h-12 justify-start" onClick={() => notifyUnavailable('Add Dish')}>
                    2. Add Menu Items (Preview)
                  </Button>
                </div>
                <Button size="lg" className="h-12 w-full" disabled>
                  Submit Manual Order (Available Day 8+)
                </Button>
              </CardContent>
            </Card>
          </section>
        ) : null}
      </main>

      {/* Large Touch-Friendly Bottom Navigation */}
      <nav
        aria-label="Waiter bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-2 py-2 backdrop-blur-sm"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-4 gap-1">
          {[
            { id: 'tables' as const, label: 'Tables', icon: Table2 },
            { id: 'orders' as const, label: 'Orders', icon: ClipboardList },
            { id: 'alerts' as const, label: 'Alerts', icon: BellRing },
            { id: 'quick-order' as const, label: 'Quick Order', icon: PlusCircle },
          ].map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                  active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {toastMsg ? (
        <div className="fixed bottom-20 right-4 z-50">
          <Toast title="Preview Mode" description={toastMsg} tone="info" onClose={() => setToastMsg(null)} />
        </div>
      ) : null}
    </div>
  );
}

const WAITER_PORTAL: AuthPortalConfig = {
  variant: 'waiter',
  portalLabel: 'Waiter Workspace',
  welcomeHeading: 'Waiter Sign In',
  welcomeDescription: 'Sign in to view assigned tables, active orders, and service alerts.',
};

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage portal={WAITER_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage portal={WAITER_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route path="/reset-password" element={<ResetPasswordPage portal={WAITER_PORTAL} />} />
      <Route path="/auth/callback" element={<AuthCallbackPage portal={WAITER_PORTAL} />} />
      <Route path="/access-denied" element={<AccessDeniedPage portal={WAITER_PORTAL} />} />
      <Route
        path="/select-workspace"
        element={
          <ProtectedRoute>
            <WorkspaceSelectorPage portal={WAITER_PORTAL} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/no-workspace"
        element={
          <ProtectedRoute>
            <NoWorkspacePage portal={WAITER_PORTAL} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <AuthorizedRoute allowedRoles={['WAITER']}>
            <WaiterWorkspace />
          </AuthorizedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
