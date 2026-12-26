import * as React from 'react';
import {
  BellRing,
  Check,
  CheckCheck,
  ChefHat,
  Play,
  ShieldAlert,
  Table2,
  UserCheck,
} from 'lucide-react';
import { ROLE_LABELS, usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { formatOrderAgeLabel } from '@restropilot/utils';
import {
  BentoCard,
  BentoGrid,
  Button,
  ChartCard,
  EmptyState,
  ErrorState,
  FoodDeliveryQueueCard,
  OrbitBarChart,
  SelectControl,
  ServiceRequestBadge,
  SkeletonLoader,
  StaffAvailabilityBadge,
  StatCard,
  Toast,
} from '@restropilot/ui';
import type { KitchenReadyDeliveryItem } from '@restropilot/types';
import { StaffStudioHeader } from '../../components/staff/StaffStudioHeader';
import { useStaffCommandBundle, useStaffMutations } from '../../hooks/useStaffData';

export function ManagerOperationsPage() {
  const permissions = usePermissions();
  const canAssign = hasPermission(permissions, 'staff.assign');
  const canManageRequests = hasPermission(permissions, 'service_request.manage');
  const canConfirmDelivery = hasPermission(permissions, 'kitchen.delivery.confirm');

  const { data, isLoading, error, refetch, realtimeState } = useStaffCommandBundle();
  const mutations = useStaffMutations();

  const [quickAssignWaiterId, setQuickAssignWaiterId] = React.useState('');
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Manager Operations Console"
        description={error instanceof Error ? error.message : 'Check workspace permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const activeWaiters = data.profiles.filter(
    (p) =>
      p.isMembershipActive &&
      p.employmentStatus === 'ACTIVE' &&
      (p.role === 'WAITER' || p.role === 'MANAGER' || p.role === 'RESTAURANT_ADMIN')
  );

  const primaryAssignedByTable = new Map<string, { userId: string; name: string }>();
  const waiterTableCount = new Map<string, number>();
  for (const ta of data.tableAssignments) {
    if (!ta.isActive) continue;
    waiterTableCount.set(ta.userId, (waiterTableCount.get(ta.userId) ?? 0) + 1);
    if (ta.assignmentRole === 'PRIMARY') {
      primaryAssignedByTable.set(ta.tableId, {
        userId: ta.userId,
        name: ta.staffName ?? 'Waiter',
      });
    }
  }

  const unassignedTables = data.tables.filter((t) => !primaryAssignedByTable.has(t.id));

  const openRequests = data.serviceRequests.filter(
    (r) => r.status === 'PENDING' || r.status === 'ACKNOWLEDGED' || r.status === 'IN_PROGRESS'
  );

  const workloadChartData = activeWaiters.slice(0, 8).map((w) => ({
    label: w.displayName.split(' ')[0] ?? w.displayName,
    value: waiterTableCount.get(w.userId) ?? 0,
    formattedValue: `${waiterTableCount.get(w.userId) ?? 0} tbl`,
  }));

  const handleRequestTransition = async (
    requestId: string,
    toStatus: 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' | 'CANCELLED'
  ) => {
    try {
      await mutations.transitionServiceRequest.mutateAsync({ requestId, toStatus });
      setToast({
        title: `Request ${toStatus.replace('_', ' ').toLowerCase()}`,
        desc: 'Realtime service request updated and audited.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Transition failed',
        desc: err instanceof Error ? err.message : 'Check permissions.',
        tone: 'error',
      });
    }
  };

  const handleDeliver = async (item: KitchenReadyDeliveryItem, qty?: number) => {
    try {
      await mutations.confirmDelivery.mutateAsync({
        orderId: item.orderId,
        ticketItemId: item.ticketItemId,
        serveQuantity: qty ?? item.pendingDeliveryQuantity,
      });
      setToast({
        title: 'Food delivery confirmed',
        desc: `${qty ?? item.pendingDeliveryQuantity}x ${item.itemName} delivered to ${item.tableDisplayName}.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Delivery confirmation blocked',
        desc: err instanceof Error ? err.message : 'Could not record delivery.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <StaffStudioHeader
        restaurantName={data.restaurant.name}
        title="Manager Live Floor & Service Operations"
        description="Monitor live waiter duty distribution, unassigned table alerts, customer service queues, and Kitchen ready pass."
        realtimeState={realtimeState}
        unassignedTablesCount={unassignedTables.length}
        pendingRequestsCount={openRequests.length}
      />

      <BentoGrid columns={4}>
        <StatCard
          title="Active Service Staff"
          value={String(activeWaiters.length)}
          hint={`${activeWaiters.filter((w) => w.availabilityStatus === 'AVAILABLE').length} available`}
          icon={<UserCheck className="h-5 w-5" />}
          accent="available"
        />
        <StatCard
          title="Unassigned Tables"
          value={String(unassignedTables.length)}
          hint="Requests route here if unassigned"
          delta={unassignedTables.length > 0 ? 'Needs Attention' : 'Full Coverage'}
          deltaTone={unassignedTables.length > 0 ? 'warning' : 'positive'}
          icon={<Table2 className="h-5 w-5" />}
          accent="ember"
        />
        <StatCard
          title="Open Guest Requests"
          value={String(openRequests.length)}
          hint={`${openRequests.filter((r) => !r.assignedStaffId).length} unassigned fallback`}
          icon={<BellRing className="h-5 w-5" />}
          accent="info"
        />
        <StatCard
          title="Kitchen Pass Ready"
          value={String(data.readyDeliveryItems.length)}
          hint="Items awaiting table delivery"
          icon={<ChefHat className="h-5 w-5" />}
          accent="primary"
        />
      </BentoGrid>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Workload Chart */}
        <ChartCard
          className="lg:col-span-6"
          title="Waiter Table Workload Balance"
          description="Live active table count per service team member."
        >
          {workloadChartData.length === 0 ? (
            <EmptyState
              title="No active waiters"
              description="Waiter table assignments will plot cleanly here."
            />
          ) : (
            <OrbitBarChart data={workloadChartData} heightPx={180} accent="primary" />
          )}
        </ChartCard>

        {/* Unassigned Tables Quick Rescue */}
        <BentoCard
          className="lg:col-span-6"
          title="Unassigned Table Alert Queue"
          description="Tables without an active primary waiter. Assign immediately without altering QR tokens."
          highlight={unassignedTables.length > 0 ? 'ember' : 'available'}
          action={
            canAssign ? (
              <SelectControl
                aria-label="Quick assign target waiter"
                value={quickAssignWaiterId}
                onChange={(e) => setQuickAssignWaiterId(e.target.value)}
                options={[
                  { value: '', label: 'Pick Waiter…' },
                  ...activeWaiters.map((w) => ({
                    value: w.userId,
                    label: `${w.displayName} (${ROLE_LABELS[w.role]})`,
                  })),
                ]}
              />
            ) : undefined
          }
        >
          {unassignedTables.length === 0 ? (
            <EmptyState
              title="100% table coverage active"
              description="Every active floor table has an assigned primary waiter."
            />
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {unassignedTables.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-xl border bg-background/70 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-heading font-bold text-foreground">
                      {t.displayName}
                    </span>{' '}
                    <span className="font-mono text-muted-foreground">
                      ({t.tableCode} · {t.capacity} seats)
                    </span>
                  </div>
                  {canAssign ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!quickAssignWaiterId || mutations.assignTables.isPending}
                      onClick={() =>
                        void mutations.assignTables
                          .mutateAsync({
                            tableIds: [t.id],
                            waiterUserId: quickAssignWaiterId,
                            assignmentRole: 'PRIMARY',
                          })
                          .then(() =>
                            setToast({
                              title: 'Assigned cleanly',
                              desc: `${t.displayName} now has a primary captain.`,
                              tone: 'success',
                            })
                          )
                      }
                    >
                      Assign
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </BentoCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Service Request Queue */}
        <BentoCard
          className="lg:col-span-6"
          title="Live Customer Service Requests"
          description="Routed to assigned waiters; unassigned tables land in fallback queue. REQUEST_BILL alerts operational closure without fake invoices."
        >
          {openRequests.length === 0 ? (
            <EmptyState
              title="No pending guest requests"
              description="Incoming Call Waiter, Water, Assistance, and Bill calls appear here immediately."
            />
          ) : (
            <div className="space-y-3">
              {openRequests.map((req) => {
                const tbl = data.tables.find((t) => t.id === req.tableId);
                const owner =
                  req.assignedStaffId
                    ? data.profiles.find((p) => p.userId === req.assignedStaffId)?.displayName
                    : primaryAssignedByTable.get(req.tableId)?.name;

                return (
                  <div
                    key={req.id}
                    className="space-y-2 rounded-xl border bg-background/80 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-heading text-sm font-bold text-foreground">
                          {tbl?.displayName ?? 'Table'} ({tbl?.tableCode ?? '—'})
                        </p>
                        <p className="text-muted-foreground">
                          {owner ? (
                            <span>Assigned to {owner}</span>
                          ) : (
                            <span className="font-semibold text-amber-600 dark:text-amber-400">
                              Unassigned Fallback Queue
                            </span>
                          )}{' '}
                          · {formatOrderAgeLabel(req.createdAt)} ago
                        </p>
                      </div>
                      <ServiceRequestBadge
                        requestType={req.requestType as never}
                        status={req.status as never}
                      />
                    </div>

                    {req.requestType === 'REQUEST_BILL' ? (
                      <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Bill alert only — final invoice &amp; payment settlement arrives in Day 14.
                        </span>
                      </div>
                    ) : null}

                    {canManageRequests ? (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {req.status === 'PENDING' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleRequestTransition(req.id, 'ACKNOWLEDGED')}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Acknowledge</span>
                          </Button>
                        ) : null}
                        {req.status === 'PENDING' || req.status === 'ACKNOWLEDGED' ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleRequestTransition(req.id, 'IN_PROGRESS')}
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>In Progress</span>
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          onClick={() => void handleRequestTransition(req.id, 'RESOLVED')}
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          <span>Resolve</span>
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </BentoCard>

        {/* Kitchen Ready Pass Awaiting Runner/Waiter Delivery */}
        <BentoCard
          className="lg:col-span-6"
          title="Kitchen Pass — Ready For Table Delivery"
          description="Supports partial dish serving and transitions complete orders to SERVED without marking PAID."
        >
          {data.readyDeliveryItems.length === 0 ? (
            <EmptyState
              title="No pending dishes on the pass"
              description="Items marked READY in the Kitchen Display System appear here for waiter delivery confirmation."
            />
          ) : (
            <div className="space-y-3">
              {data.readyDeliveryItems.map((item) => (
                <FoodDeliveryQueueCard
                  key={item.ticketItemId}
                  item={item}
                  canConfirm={canConfirmDelivery}
                  busy={mutations.confirmDelivery.isPending}
                  onDeliverPartial={(it, qty) => void handleDeliver(it, qty)}
                  onDeliverAll={(it) => void handleDeliver(it, it.pendingDeliveryQuantity)}
                />
              ))}
            </div>
          )}
        </BentoCard>
      </div>

      {/* Live Roster Quick Strip */}
      <BentoCard
        title="Current Floor Availability Matrix"
        description="Real-time team availability status across service & kitchen staff."
      >
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {data.profiles
            .filter((p) => p.isMembershipActive)
            .map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-xl border bg-card p-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{p.displayName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {ROLE_LABELS[p.role]} · {waiterTableCount.get(p.userId) ?? 0} tbl
                  </p>
                </div>
                <StaffAvailabilityBadge status={p.availabilityStatus} />
              </div>
            ))}
        </div>
      </BentoCard>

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
