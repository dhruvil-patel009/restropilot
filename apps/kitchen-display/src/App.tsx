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
import { ChefHat } from 'lucide-react';
import type { OrderStatus } from '@restropilot/types';
import {
  BrandLogo,
  OrderTicket,
  StatusBadge,
  ThemeToggle,
  Toast,
  UserMenu,
  type OrderTicketItem,
} from '@restropilot/ui';

interface KitchenTicketFixture {
  id: string;
  orderNumber: string;
  tableLabel: string;
  status: Extract<OrderStatus, 'CONFIRMED' | 'PREPARING' | 'READY'>;
  elapsedMinutes: number;
  priority: 'NORMAL' | 'HIGH';
  items: OrderTicketItem[];
}

const KITCHEN_FIXTURES: KitchenTicketFixture[] = [
  {
    id: 'k1',
    orderNumber: '#KOT-1044',
    tableLabel: 'Table 01 · QR',
    status: 'CONFIRMED',
    elapsedMinutes: 2,
    priority: 'NORMAL',
    items: [
      { name: 'Paneer Tikka (Full)', quantity: 1, notes: 'Less oil, extra mint chutney' },
      { name: 'Mint Masala Chaas', quantity: 2 },
    ],
  },
  {
    id: 'k2',
    orderNumber: '#KOT-1043',
    tableLabel: 'Table 06 · QR',
    status: 'CONFIRMED',
    elapsedMinutes: 4,
    priority: 'HIGH',
    items: [{ name: 'Herb Roasted Chicken', quantity: 2, notes: 'No garlic glaze' }],
  },
  {
    id: 'k3',
    orderNumber: '#KOT-1042',
    tableLabel: 'Table 04 · Waiter',
    status: 'PREPARING',
    elapsedMinutes: 11,
    priority: 'HIGH',
    items: [
      { name: 'Dal Makhani', quantity: 2 },
      { name: 'Butter Garlic Naan', quantity: 4, notes: 'Well done' },
    ],
  },
  {
    id: 'k4',
    orderNumber: '#KOT-1041',
    tableLabel: 'Table 03 · Waiter',
    status: 'READY',
    elapsedMinutes: 16,
    priority: 'NORMAL',
    items: [{ name: 'Dal Makhani', quantity: 1 }],
  },
];

function KitchenDisplayBoard() {
  const { user, profile, signOut } = useAuth();
  const { activeMembership } = useTenant();
  const role = useRole();
  const displayName =
    profile?.fullName || user?.email?.split('@')[0] || 'Authenticated User';
  const [toastMsg, setToastMsg] = React.useState<string | null>(null);

  const newOrders = KITCHEN_FIXTURES.filter((t) => t.status === 'CONFIRMED');
  const preparing = KITCHEN_FIXTURES.filter((t) => t.status === 'PREPARING');
  const ready = KITCHEN_FIXTURES.filter((t) => t.status === 'READY');

  const handlePreviewTransition = (orderNumber: string, action: string) => {
    setToastMsg(`${action} for ${orderNumber} is preview-only on Day 2. Live KOT transitions arrive in Day 16+.`);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-emeraldDeep px-4 py-3.5 text-white sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo inverted subtitle={activeMembership?.restaurantName ?? 'Kitchen Order Management (Port 3003)'} />
            <StatusBadge
              label="Preview Fixtures Only"
              tone="warning"
              className="border-amber-400/40 bg-amber-500/20 text-amber-200"
            />
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 text-xs text-emerald-200 sm:inline-flex">
              <ChefHat className="h-4 w-4 text-primary-accent" aria-hidden="true" />
              4 Active Preview Tickets
            </span>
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

      <main className="mx-auto max-w-[1600px] p-4 sm:p-6">
        <div className="grid gap-5 lg:grid-cols-3">
          {/* Column 1: New Orders */}
          <section aria-label="New Orders" className="space-y-3 rounded-xl border bg-card/50 p-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h1 className="font-heading text-lg font-bold">New Orders</h1>
              <StatusBadge label={`${newOrders.length} Tickets`} tone="info" />
            </div>
            <div className="space-y-3">
              {newOrders.map((ticket) => (
                <OrderTicket
                  key={ticket.id}
                  orderNumber={ticket.orderNumber}
                  tableLabel={ticket.tableLabel}
                  status={ticket.status}
                  elapsedMinutes={ticket.elapsedMinutes}
                  priority={ticket.priority}
                  items={ticket.items}
                  actionLabel="Start Preparing (Preview)"
                  onAction={() => handlePreviewTransition(ticket.orderNumber, 'Start Preparing')}
                />
              ))}
            </div>
          </section>

          {/* Column 2: Preparing */}
          <section aria-label="Preparing" className="space-y-3 rounded-xl border bg-card/50 p-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="font-heading text-lg font-bold">Preparing</h2>
              <StatusBadge label={`${preparing.length} Tickets`} tone="warning" />
            </div>
            <div className="space-y-3">
              {preparing.map((ticket) => (
                <OrderTicket
                  key={ticket.id}
                  orderNumber={ticket.orderNumber}
                  tableLabel={ticket.tableLabel}
                  status={ticket.status}
                  elapsedMinutes={ticket.elapsedMinutes}
                  priority={ticket.priority}
                  items={ticket.items}
                  actionLabel="Mark Ready to Serve (Preview)"
                  onAction={() => handlePreviewTransition(ticket.orderNumber, 'Mark Ready')}
                />
              ))}
            </div>
          </section>

          {/* Column 3: Ready to Serve */}
          <section aria-label="Ready to Serve" className="space-y-3 rounded-xl border bg-card/50 p-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="font-heading text-lg font-bold">Ready to Serve</h2>
              <StatusBadge label={`${ready.length} Tickets`} tone="success" />
            </div>
            <div className="space-y-3">
              {ready.map((ticket) => (
                <OrderTicket
                  key={ticket.id}
                  orderNumber={ticket.orderNumber}
                  tableLabel={ticket.tableLabel}
                  status={ticket.status}
                  elapsedMinutes={ticket.elapsedMinutes}
                  priority={ticket.priority}
                  items={ticket.items}
                  actionLabel="Awaiting Waiter Pickup"
                  actionDisabled
                />
              ))}
            </div>
          </section>
        </div>
      </main>

      {toastMsg ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title="Kitchen Preview"
            description={toastMsg}
            tone="info"
            onClose={() => setToastMsg(null)}
          />
        </div>
      ) : null}
    </div>
  );
}

const KITCHEN_PORTAL: AuthPortalConfig = {
  variant: 'kitchen',
  portalLabel: 'Kitchen Display System',
  welcomeHeading: 'Kitchen Display Sign In',
  welcomeDescription: 'High-contrast station login for confirmed KOT tickets and preparation timers.',
};

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage portal={KITCHEN_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage portal={KITCHEN_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route path="/reset-password" element={<ResetPasswordPage portal={KITCHEN_PORTAL} />} />
      <Route path="/auth/callback" element={<AuthCallbackPage portal={KITCHEN_PORTAL} />} />
      <Route path="/access-denied" element={<AccessDeniedPage portal={KITCHEN_PORTAL} />} />
      <Route
        path="/select-workspace"
        element={
          <ProtectedRoute>
            <WorkspaceSelectorPage portal={KITCHEN_PORTAL} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/no-workspace"
        element={
          <ProtectedRoute>
            <NoWorkspacePage portal={KITCHEN_PORTAL} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <AuthorizedRoute allowedRoles={['KITCHEN_STAFF']}>
            <KitchenDisplayBoard />
          </AuthorizedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
