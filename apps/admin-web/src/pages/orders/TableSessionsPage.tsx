import * as React from 'react';
import { KeyRound, Lock, Plus, Users } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { calculateSessionOrderTotals, formatCurrencyFromPaise } from '@restropilot/utils';
import { openTableSessionSchema } from '@restropilot/validation';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  OrderStatusBadge,
  ResponsiveModal,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { OrdersStudioHeader } from '../../components/orders/OrdersStudioHeader';
import { useOrderMutations, useOrderStudioBundle } from '../../hooks/useOrderData';

export function TableSessionsPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canManageSession =
    hasPermission(permissions, 'table.status.update') ||
    hasPermission(permissions, 'table.manage') ||
    hasPermission(permissions, 'order.approve');

  const { data, isLoading, error, refetch } = useOrderStudioBundle();
  const mutations = useOrderMutations();

  const [openModal, setOpenModal] = React.useState(false);
  const [tableId, setTableId] = React.useState('');
  const [guestCount, setGuestCount] = React.useState(2);
  const [staffId, setStaffId] = React.useState('');
  const [pin, setPin] = React.useState('');
  const [notes, setNotes] = React.useState('');

  const [closeModalSessionId, setCloseModalSessionId] = React.useState<string | null>(null);
  const [releaseStatus, setReleaseStatus] = React.useState<'CLEANING' | 'AVAILABLE'>('CLEANING');

  const [pinTargetId, setPinTargetId] = React.useState<string | null>(null);
  const [nextPin, setNextPin] = React.useState('');

  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error';
  } | null>(null);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load dining sessions"
        description={error instanceof Error ? error.message : 'Retry loading.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const activeSessions = data.sessions.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'BILL_REQUESTED' || s.status === 'BILLING_LOCKED' || s.status === 'PAYMENT_PENDING'
  );
  const closedSessions = data.sessions.filter((s) => s.status === 'CLOSED' || s.status === 'CANCELLED');

  const focusedSession = sessionId
    ? data.sessions.find((s) => s.id === sessionId) ?? null
    : activeSessions[0] ?? null;

  const focusedOrders = focusedSession
    ? data.orders.filter((o) => o.sessionId === focusedSession.id)
    : [];
  const sessionAgg = calculateSessionOrderTotals(focusedOrders);

  const handleOpenSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = openTableSessionSchema.parse({
        tableId: tableId || data.tables[0]?.id,
        guestCount,
        assignedStaffId: staffId || null,
        pin,
        notes,
      });
      await mutations.openSession.mutateAsync(parsed);
      setOpenModal(false);
      setPin('');
      setNotes('');
      setToast({
        title: 'Dining session ready',
        desc: 'Table status synced to Occupied cleanly.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Unable to open session',
        desc: err instanceof Error ? err.message : 'Check inputs.',
        tone: 'error',
      });
    }
  };

  const handleCloseSession = async () => {
    if (!closeModalSessionId) return;
    try {
      await mutations.closeSession.mutateAsync({
        sessionId: closeModalSessionId,
        releaseStatus,
      });
      setCloseModalSessionId(null);
      setToast({
        title: 'Session closed',
        desc: `Table transitioned cleanly to ${releaseStatus}.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Cannot close session',
        desc: err instanceof Error ? err.message : 'Serve or cancel active orders first.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-5">
      <OrdersStudioHeader
        restaurantName={data.restaurant.name}
        title="Active Table Sessions"
        description="Manage single active dining sessions per table, guest PIN access, and multi-round order aggregation."
        actions={
          canManageSession ? (
            <Button
              size="sm"
              onClick={() => {
                setTableId(data.tables[0]?.id ?? '');
                setOpenModal(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Open Table Session</span>
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Active & Recent Sessions List */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-base">
                Open Sessions ({activeSessions.length})
              </CardTitle>
              <CardDescription>Enforced maximum 1 active session per dining table.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {activeSessions.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No open table sessions right now.
                </p>
              ) : (
                activeSessions.map((s) => {
                  const ordersForSess = data.orders.filter((o) => o.sessionId === s.id);
                  const agg = calculateSessionOrderTotals(ordersForSess);
                  const selected = focusedSession?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => navigate(`/orders/sessions/${s.id}`)}
                      className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                        selected
                          ? 'border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/40'
                          : 'bg-card hover:border-primary/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-heading text-sm font-bold">
                          {s.tableDisplayName ?? s.tableCode} · {s.sessionCode ?? 'Active'}
                        </p>
                        <StatusBadge label={s.status} tone="emerald" />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                          <Users className="mr-1 inline h-3.5 w-3.5" />
                          {s.guestCount} guests · {agg.activeOrderCount} order(s)
                        </span>
                        <span className="font-semibold text-foreground">
                          {formatCurrencyFromPaise(agg.totalPaise, data.restaurant.currency)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>

          {closedSessions.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="font-heading text-sm">Recent Closed Sessions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {closedSessions.slice(0, 8).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => navigate(`/orders/sessions/${s.id}`)}
                    className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs hover:bg-muted/40"
                  >
                    <span>
                      {s.tableDisplayName} · {s.sessionCode ?? 'Session'}
                    </span>
                    <StatusBadge label={s.status} tone="neutral" />
                  </button>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>

        {/* Right: Session Details */}
        <div className="lg:col-span-7">
          {!focusedSession ? (
            <EmptyState
              title="Select or open a dining session"
              description="Session details list all order rounds placed during the table visit and prepare the consolidated Day 14 billing total."
            />
          ) : (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 border-b">
                <div>
                  <CardTitle className="font-heading text-lg">
                    {focusedSession.tableDisplayName} · {focusedSession.sessionCode ?? 'Session'}
                  </CardTitle>
                  <CardDescription>
                    Guests: {focusedSession.guestCount}
                    {focusedSession.assignedStaffName
                      ? ` · Server: ${focusedSession.assignedStaffName}`
                      : ''}
                    {focusedSession.hasPin ? ' · PIN Protected' : ''}
                  </CardDescription>
                </div>

                {canManageSession && focusedSession.status === 'ACTIVE' ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setPinTargetId(focusedSession.id);
                        setNextPin('');
                      }}
                    >
                      <KeyRound className="mr-1 h-3.5 w-3.5" />
                      {focusedSession.hasPin ? 'Update PIN' : 'Set Table PIN'}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setCloseModalSessionId(focusedSession.id)}
                    >
                      <Lock className="mr-1 h-3.5 w-3.5" />
                      Close Session
                    </Button>
                  </div>
                ) : null}
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                <div className="grid gap-3 rounded-xl border bg-muted/20 p-3.5 sm:grid-cols-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Eligible Order Rounds</p>
                    <p className="font-heading text-base font-bold">{sessionAgg.activeOrderCount}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Pre-Billing Subtotal</p>
                    <p className="font-heading text-base font-bold">
                      {formatCurrencyFromPaise(sessionAgg.subtotalPaise, data.restaurant.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Estimated Session Total</p>
                    <p className="font-heading text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                      {formatCurrencyFromPaise(sessionAgg.totalPaise, data.restaurant.currency)}
                    </p>
                  </div>
                </div>

                {focusedOrders.length === 0 ? (
                  <p className="rounded-xl border border-dashed py-8 text-center text-xs text-muted-foreground">
                    No orders submitted in this session yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {focusedOrders.map((o) => (
                      <div key={o.id} className="rounded-xl border p-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/orders/${o.id}`)}
                            className="font-heading text-sm font-bold text-primary hover:underline"
                          >
                            {o.orderNumber}
                          </button>
                          <div className="flex items-center gap-2">
                            <OrderStatusBadge status={o.status} />
                            <span className="font-heading font-bold">
                              {formatCurrencyFromPaise(o.totalPaise, o.currency)}
                            </span>
                          </div>
                        </div>
                        <ul className="mt-2 space-y-1 text-muted-foreground">
                          {o.items.map((it) => (
                            <li key={it.id}>
                              {it.quantity}x {it.itemNameSnapshot}
                              {it.variantNameSnapshot ? ` (${it.variantNameSnapshot})` : ''}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Open Session Modal */}
      <ResponsiveModal
        open={openModal}
        onClose={() => setOpenModal(false)}
        title="Open Table Dining Session"
        description="Activates an active dining session and updates table occupancy cleanly."
      >
        <form onSubmit={handleOpenSession} className="space-y-3.5">
          <div>
            <label className="text-xs font-semibold">Table</label>
            <select
              value={tableId}
              onChange={(e) => setTableId(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {data.tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.displayName} ({t.tableCode}) · Capacity {t.capacity}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Guest Count</label>
              <input
                type="number"
                min={1}
                max={40}
                value={guestCount}
                onChange={(e) => setGuestCount(Number(e.target.value))}
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Table PIN (Optional 4-6 digits)</label>
              <input
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="e.g. 4829"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold">Assigned Waiter / Server</label>
            <select
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">Current Staff Member</option>
              {data.staffMembers.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.fullName} ({m.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold">Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Birthday table, window preference..."
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => setOpenModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.openSession.isPending}>
              {mutations.openSession.isPending ? 'Opening...' : 'Open Session'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Close Session Modal */}
      <ResponsiveModal
        open={Boolean(closeModalSessionId)}
        onClose={() => setCloseModalSessionId(null)}
        title="Close Dining Session"
        description="Revokes customer QR ordering credentials for this visit and releases the table."
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold">Release Table Status To</label>
            <select
              value={releaseStatus}
              onChange={(e) => setReleaseStatus(e.target.value as 'CLEANING' | 'AVAILABLE')}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="CLEANING">Cleaning (Recommended)</option>
              <option value="AVAILABLE">Available Immediately</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCloseModalSessionId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={mutations.closeSession.isPending}
              onClick={() => void handleCloseSession()}
            >
              Confirm Close Session
            </Button>
          </div>
        </div>
      </ResponsiveModal>

      {/* Update PIN Modal */}
      <ResponsiveModal
        open={Boolean(pinTargetId)}
        onClose={() => setPinTargetId(null)}
        title="Update Table Session PIN"
        description="Leave blank to remove PIN requirement, or set a 4-6 digit code for guests."
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!pinTargetId) return;
            void mutations.updateSessionPin
              .mutateAsync({ sessionId: pinTargetId, pin: nextPin.trim() || '' })
              .then(() => {
                setPinTargetId(null);
                setToast({
                  title: 'Table PIN updated',
                  desc: nextPin.trim() ? 'Guests will enter this PIN to place QR orders.' : 'PIN cleared.',
                  tone: 'success',
                });
              })
              .catch((err) => {
                setToast({
                  title: 'Update failed',
                  desc: err instanceof Error ? err.message : 'Check PIN format (4-6 digits).',
                  tone: 'error',
                });
              });
          }}
        >
          <input
            value={nextPin}
            onChange={(e) => setNextPin(e.target.value)}
            placeholder="4-6 digits or empty to clear"
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPinTargetId(null)}>
              Cancel
            </Button>
            <Button type="submit">Save PIN</Button>
          </div>
        </form>
      </ResponsiveModal>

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
