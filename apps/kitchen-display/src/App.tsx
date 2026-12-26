import * as React from 'react';
import { ChefHat, LogOut, Maximize2, Minimize2 } from 'lucide-react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import {
  AccessDeniedPage,
  AuthCallbackPage,
  AuthorizedRoute,
  ForgotPasswordPage,
  LoginPage,
  NoWorkspacePage,
  PublicOnlyRoute,
  ResetPasswordPage,
  WorkspaceSelectorPage,
  useAuth,
  usePermissions,
  useTenant,
  type AuthPortalConfig,
} from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { UserRole } from '@restropilot/types';
import {
  BrandLogo,
  Button,
  EmptyState,
  ErrorState,
  KitchenLiveWorkspace,
  SkeletonLoader,
  StatusBadge,
  ThemeToggle,
  Toast,
} from '@restropilot/ui';
import {
  useKitchenDisplayBundle,
  useKitchenDisplayMutations,
} from './hooks/useKitchenDisplayData';

const KITCHEN_APP_ROLES: readonly UserRole[] = [
  'KITCHEN_STAFF',
  'MANAGER',
  'RESTAURANT_ADMIN',
];

const KITCHEN_PORTAL: AuthPortalConfig = {
  variant: 'kitchen',
  portalLabel: 'Kitchen Display System',
  welcomeHeading: 'Sign in to Kitchen KDS',
  welcomeDescription:
    'Access live station Kitchen Order Tickets, timers, priority escalation, and thermal KOT printing.',
  adminContactHint:
    'Kitchen staff and managers are invited by their restaurant administrator.',
};

export function LiveKitchenDisplayScreen() {
  const { stationId } = useParams();
  const { user, profile, signOut } = useAuth();
  const { role } = useTenant();
  const permissions = usePermissions();
  const { data, isLoading, error, refetch, realtimeState, lastSyncedAt, isConfigured } =
    useKitchenDisplayBundle();
  const m = useKitchenDisplayMutations();

  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [busyItemId, setBusyItemId] = React.useState<string | null>(null);
  const [busyTicketId, setBusyTicketId] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  React.useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (typeof document === 'undefined') {
      setIsFullscreen((v) => !v);
      return;
    }
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else {
        setIsFullscreen((v) => !v);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  if (!isConfigured) {
    return (
      <div className="orbit-surface min-h-screen bg-background p-6">
        <EmptyState
          title="Kitchen Display System requires Supabase configuration"
          description="Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local to connect live tenant KOT stations and realtime kitchen queues."
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="orbit-surface min-h-screen space-y-4 bg-background p-6">
        <SkeletonLoader lines={3} />
        <div className="grid gap-4 md:grid-cols-3">
          <SkeletonLoader lines={6} />
          <SkeletonLoader lines={6} />
          <SkeletonLoader lines={6} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="orbit-surface min-h-screen bg-background p-6">
        <ErrorState
          title="Unable to connect Kitchen Command Feed"
          description={
            error instanceof Error
              ? error.message
              : 'Verify kitchen permissions and workspace access.'
          }
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const canUpdatePrep = hasPermission(permissions, 'kitchen.update');
  const canAssignChef = hasPermission(permissions, 'kitchen.assign');
  const canChangePriority = hasPermission(permissions, 'kitchen.priority.update');
  const canPrint = hasPermission(permissions, 'kitchen.print');
  const displayName = profile?.fullName || user?.email?.split('@')[0] || 'Kitchen Staff';

  return (
    <div className="orbit-surface min-h-screen bg-background text-foreground">
      {!isFullscreen ? (
        <header className="sticky top-0 z-30 border-b border-border/80 bg-sidebar px-4 py-3 text-sidebar-foreground sm:px-6">
          <div className="mx-auto flex max-w-[1720px] flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BrandLogo compact inverted subtitle="Kitchen KDS" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-base font-extrabold text-white">
                    {data.restaurant.name}
                  </span>
                  <StatusBadge label="Live KDS Terminal" tone="info" dot={false} />
                </div>
                <p className="text-xs text-slate-300">
                  {displayName} · {role ? role.replace(/_/g, ' ') : 'Kitchen'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void toggleFullscreen()}
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
                <span>Fullscreen KDS</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void signOut()}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </Button>
            </div>
          </div>
        </header>
      ) : (
        <div className="flex items-center justify-between border-b border-border/80 bg-sidebar px-4 py-2 text-sidebar-foreground">
          <div className="flex items-center gap-2">
            <ChefHat className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="font-heading text-sm font-extrabold text-white">
              {data.restaurant.name} · Kitchen Fullscreen
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void toggleFullscreen()}
          >
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
            <span>Exit Fullscreen</span>
          </Button>
        </div>
      )}

      <main className="mx-auto max-w-[1720px] px-4 py-5 sm:px-6">
        <KitchenLiveWorkspace
          restaurantName={data.restaurant.name}
          currentUserId={user?.id}
          settings={data.settings}
          stations={data.stations}
          staffMembers={data.staffMembers}
          tickets={data.tickets}
          history={data.history}
          printJobs={data.printJobs}
          realtimeState={realtimeState}
          lastSyncedAt={lastSyncedAt}
          initialStationId={stationId ?? null}
          isFullscreen={isFullscreen}
          canUpdatePrep={canUpdatePrep}
          canAssignChef={canAssignChef}
          canChangePriority={canChangePriority}
          canPrint={canPrint}
          busyItemId={busyItemId}
          busyTicketId={busyTicketId}
          onRefresh={() => void refetch()}
          onToggleFullscreen={() => void toggleFullscreen()}
          onAdvanceItem={async (item, targetStatus, deltaQuantity) => {
            setBusyItemId(item.id);
            try {
              await m.advanceItem.mutateAsync({
                ticketItemId: item.id,
                targetStatus,
                deltaQuantity,
                expectedVersion: item.version,
              });
            } catch (err) {
              setToast({
                title: 'Item update failed',
                desc: err instanceof Error ? err.message : 'Please retry.',
                tone: 'error',
              });
            } finally {
              setBusyItemId(null);
            }
          }}
          onTransitionTicket={async (ticket, targetStatus) => {
            setBusyTicketId(ticket.id);
            try {
              await m.transitionTicket.mutateAsync({
                ticketId: ticket.id,
                targetStatus,
                expectedVersion: ticket.version,
              });
            } catch (err) {
              setToast({
                title: 'Ticket update failed',
                desc: err instanceof Error ? err.message : 'Check ticket status transition.',
                tone: 'error',
              });
            } finally {
              setBusyTicketId(null);
            }
          }}
          onAssignChef={async (ticket, chefUserId) => {
            await m.assignChef.mutateAsync({
              ticketId: ticket.id,
              chefUserId,
              expectedVersion: ticket.version,
            });
            setToast({
              title: 'Chef assignment updated',
              desc: `${ticket.ticketNumber} assignment saved.`,
              tone: 'success',
            });
          }}
          onUpdatePriority={async (ticket, priority, reason) => {
            await m.updatePriority.mutateAsync({
              ticketId: ticket.id,
              priority,
              reason,
              expectedVersion: ticket.version,
            });
            setToast({
              title: `Priority set to ${priority}`,
              desc: `${ticket.ticketNumber} updated in queue.`,
              tone: 'info',
            });
          }}
          onPrintTicket={async (ticket, paperSize) => {
            await m.printTicket.mutateAsync({
              restaurantName: data.restaurant.name,
              ticket,
              paperSize,
            });
          }}
        />
      </main>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title={toast.title}
            description={toast.desc}
            tone={toast.tone}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute authenticatedRedirect="/kds">
            <LoginPage portal={KITCHEN_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute authenticatedRedirect="/kds">
            <ForgotPasswordPage portal={KITCHEN_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route path="/reset-password" element={<ResetPasswordPage portal={KITCHEN_PORTAL} />} />
      <Route path="/auth/callback" element={<AuthCallbackPage portal={KITCHEN_PORTAL} />} />
      <Route
        path="/select-workspace"
        element={<WorkspaceSelectorPage portal={KITCHEN_PORTAL} dashboardPath="/kds" />}
      />
      <Route path="/no-workspace" element={<NoWorkspacePage portal={KITCHEN_PORTAL} />} />
      <Route path="/access-denied" element={<AccessDeniedPage portal={KITCHEN_PORTAL} />} />

      <Route
        path="/kds"
        element={
          <AuthorizedRoute
            allowedRoles={KITCHEN_APP_ROLES}
            requiredPermission="kitchen.read"
          >
            <LiveKitchenDisplayScreen />
          </AuthorizedRoute>
        }
      />
      <Route
        path="/kds/station/:stationId"
        element={
          <AuthorizedRoute
            allowedRoles={KITCHEN_APP_ROLES}
            requiredPermission="kitchen.read"
          >
            <LiveKitchenDisplayScreen />
          </AuthorizedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/kds" replace />} />
    </Routes>
  );
}
