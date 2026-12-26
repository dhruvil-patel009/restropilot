import * as React from 'react';
import { Minimize2, ChefHat } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth, usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  Button,
  ErrorState,
  KitchenLiveWorkspace,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { KitchenStudioHeader } from '../../components/kitchen/KitchenStudioHeader';
import { useKitchenMutations, useKitchenStudioBundle } from '../../hooks/useKitchenData';

export interface KitchenCommandCenterPageProps {
  fullscreenMode?: boolean;
}

export function KitchenCommandCenterPage({
  fullscreenMode = false,
}: KitchenCommandCenterPageProps) {
  const { stationId, ticketId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const permissions = usePermissions();
  const { data, isLoading, error, refetch, realtimeState, lastSyncedAt } =
    useKitchenStudioBundle();
  const m = useKitchenMutations();

  const [busyItemId, setBusyItemId] = React.useState<string | null>(null);
  const [busyTicketId, setBusyTicketId] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  const canUpdatePrep = hasPermission(permissions, 'kitchen.update');
  const canAssignChef = hasPermission(permissions, 'kitchen.assign');
  const canChangePriority = hasPermission(permissions, 'kitchen.priority.update');
  const canPrint = hasPermission(permissions, 'kitchen.print');

  const activeStationObj = stationId
    ? data?.stations.find((s) => s.id === stationId)
    : undefined;

  const toggleBrowserFullscreen = async () => {
    try {
      if (fullscreenMode) {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
        navigate('/kitchen');
        return;
      }
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      navigate('/kitchen/fullscreen');
    } catch {
      navigate(fullscreenMode ? '/kitchen' : '/kitchen/fullscreen');
    }
  };

  if (isLoading) return <SkeletonLoader lines={8} />;

  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Kitchen Command Center"
        description={error instanceof Error ? error.message : 'Check kitchen permissions or connection.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const activeCount = data.tickets.filter(
    (t) => t.status === 'QUEUED' || t.status === 'PREPARING' || t.status === 'READY'
  ).length;

  return (
    <div className={fullscreenMode ? 'min-h-screen space-y-4 bg-background p-4 sm:p-6' : 'space-y-6'}>
      {fullscreenMode ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-sidebar px-5 py-3 text-sidebar-foreground shadow-elevated">
          <div className="flex items-center gap-3">
            <ChefHat className="h-5 w-5 text-orbit-ember" aria-hidden="true" />
            <div>
              <h1 className="font-heading text-lg font-extrabold text-white">
                {data.restaurant.name} · Fullscreen KDS
              </h1>
              <p className="text-xs text-slate-300">
                Authenticated Station Display · {activeCount} active tickets
              </p>
            </div>
            <StatusBadge
              label={realtimeState === 'CONNECTED' ? 'Realtime Live' : realtimeState}
              tone={realtimeState === 'CONNECTED' ? 'emerald' : 'warning'}
              pulse={realtimeState === 'CONNECTED'}
            />
          </div>

          <Button
            type="button"
            variant="ember"
            size="sm"
            onClick={() => void toggleBrowserFullscreen()}
          >
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
            <span>Exit Fullscreen</span>
          </Button>
        </div>
      ) : (
        <KitchenStudioHeader
          restaurantName={data.restaurant.name}
          title={
            activeStationObj
              ? `${activeStationObj.name} Station Board`
              : 'Kitchen Command Center'
          }
          description="Live station-routed KOT queue, partial preparation, timers, priority escalation, and thermal printing."
          realtimeState={realtimeState}
          activeCount={activeCount}
        />
      )}

      <KitchenLiveWorkspace
        restaurantName={data.restaurant.name}
        currentUserId={user?.id ?? null}
        settings={data.settings}
        stations={data.stations}
        staffMembers={data.staffMembers}
        tickets={data.tickets}
        history={data.history}
        printJobs={data.printJobs}
        realtimeState={realtimeState}
        lastSyncedAt={lastSyncedAt}
        initialStationId={stationId ?? null}
        initialSelectedTicketId={ticketId ?? null}
        isFullscreen={fullscreenMode}
        canUpdatePrep={canUpdatePrep}
        canAssignChef={canAssignChef}
        canChangePriority={canChangePriority}
        canPrint={canPrint}
        busyItemId={busyItemId}
        busyTicketId={busyTicketId}
        onRefresh={() => void refetch()}
        onToggleFullscreen={() => void toggleBrowserFullscreen()}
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
              title: 'Prep update failed',
              desc: err instanceof Error ? err.message : 'Concurrent update detected.',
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
            setToast({
              title: `${ticket.ticketNumber} → ${targetStatus}`,
              desc:
                targetStatus === 'READY'
                  ? 'Station items marked ready; waiter alerted automatically.'
                  : `Ticket updated to ${targetStatus}.`,
              tone: 'success',
            });
          } catch (err) {
            setToast({
              title: 'Ticket update failed',
              desc: err instanceof Error ? err.message : 'Unable to transition ticket.',
              tone: 'error',
            });
          } finally {
            setBusyTicketId(null);
          }
        }}
        onAssignChef={async (ticket, chefUserId) => {
          try {
            await m.assignChef.mutateAsync({
              ticketId: ticket.id,
              chefUserId,
              expectedVersion: ticket.version,
            });
            setToast({
              title: 'Chef assignment updated',
              desc: chefUserId ? 'Ticket assigned to team member.' : 'Returned ticket to station pool.',
              tone: 'success',
            });
          } catch (err) {
            setToast({
              title: 'Assignment failed',
              desc: err instanceof Error ? err.message : 'Unable to assign chef.',
              tone: 'error',
            });
          }
        }}
        onUpdatePriority={async (ticket, priority, reason) => {
          try {
            await m.updatePriority.mutateAsync({
              ticketId: ticket.id,
              priority,
              reason,
              expectedVersion: ticket.version,
            });
            setToast({
              title: `${ticket.ticketNumber} Priority: ${priority}`,
              desc: reason || 'Priority updated.',
              tone: 'info',
            });
          } catch (err) {
            setToast({
              title: 'Priority update failed',
              desc: err instanceof Error ? err.message : 'Unable to update priority.',
              tone: 'error',
            });
          }
        }}
        onPrintTicket={async (ticket, paperSize) => {
          await m.printTicket.mutateAsync({
            restaurantName: data.restaurant.name,
            ticket,
            paperSize,
          });
        }}
      />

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
