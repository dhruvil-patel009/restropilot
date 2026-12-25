import * as React from 'react';
import {
  BellRing,
  Check,
  ChefHat,
  Clock,
  Columns3,
  Eye,
  LayoutGrid,
  List,
  RefreshCw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { OrderRecord, OrderStatus } from '@restropilot/types';
import { formatCurrencyFromPaise, formatOrderAgeLabel, formatOrderAgeMinutes } from '@restropilot/utils';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  ORDER_SOURCE_LABELS,
  OrderStatusBadge,
  ResponsiveModal,
  SearchInput,
  SideDrawer,
  SkeletonLoader,
  StatCard,
  Toast,
} from '@restropilot/ui';
import { OrdersStudioHeader } from '../../components/orders/OrdersStudioHeader';
import { useDebouncedValue } from '../../hooks/useMenuData';
import { useOrderMutations, useOrderStudioBundle } from '../../hooks/useOrderData';

type CommandViewMode = 'kanban' | 'list' | 'tables';
type DateFilterMode = 'TODAY' | '24H' | '7D' | 'ALL';

const KANBAN_COLUMNS: Array<{
  key: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED';
  title: string;
  accentClass: string;
}> = [
  { key: 'PENDING', title: 'Incoming / Pending', accentClass: 'border-t-amber-500' },
  { key: 'ACCEPTED', title: 'Accepted Queue', accentClass: 'border-t-emerald-600' },
  { key: 'PREPARING', title: 'Preparing', accentClass: 'border-t-indigo-600' },
  { key: 'READY', title: 'Ready to Serve', accentClass: 'border-t-teal-600' },
  { key: 'SERVED', title: 'Recently Served', accentClass: 'border-t-slate-400' },
];

function canonicalStatusBucket(status: OrderStatus): string {
  if (status === 'NEW') return 'PENDING';
  if (status === 'CONFIRMED') return 'ACCEPTED';
  return status;
}

export function OrderCommandCenterPage() {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canApprove = hasPermission(permissions, 'order.approve');
  const canUpdateStatus = hasPermission(permissions, 'order.status.update');
  const canCancel = hasPermission(permissions, 'order.cancel');

  const { data, isLoading, error, refetch, isFetching } = useOrderStudioBundle();
  const mutations = useOrderMutations();

  const [viewMode, setViewMode] = React.useState<CommandViewMode>('kanban');
  const [searchInput, setSearchInput] = React.useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 200);
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL_ACTIVE');
  const [sourceFilter, setSourceFilter] = React.useState<string>('ALL');
  const [floorFilter, setFloorFilter] = React.useState<string>('ALL');
  const [sectionFilter, setSectionFilter] = React.useState<string>('ALL');
  const [dateFilter, setDateFilter] = React.useState<DateFilterMode>('TODAY');

  const [reasonModal, setReasonModal] = React.useState<{
    order: OrderRecord;
    targetStatus: 'REJECTED' | 'CANCELLED';
  } | null>(null);
  const [reasonText, setReasonText] = React.useState('');
  const [inspectedOrder, setInspectedOrder] = React.useState<OrderRecord | null>(null);
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  const orders = React.useMemo(() => data?.orders ?? [], [data?.orders]);
  const sessions = React.useMemo(() => data?.sessions ?? [], [data?.sessions]);
  const requests = React.useMemo(() => data?.serviceRequests ?? [], [data?.serviceRequests]);

  const activeSessions = React.useMemo(
    () => sessions.filter((s) => s.status === 'ACTIVE' || s.status === 'BILL_REQUESTED'),
    [sessions]
  );
  const openRequests = React.useMemo(
    () => requests.filter((r) => r.status === 'PENDING' || r.status === 'ACKNOWLEDGED'),
    [requests]
  );

  const counts = React.useMemo(() => {
    let pending = 0;
    let accepted = 0;
    let preparing = 0;
    let ready = 0;
    let served = 0;
    for (const o of orders) {
      const b = canonicalStatusBucket(o.status);
      if (b === 'PENDING') pending += 1;
      else if (b === 'ACCEPTED') accepted += 1;
      else if (b === 'PREPARING') preparing += 1;
      else if (b === 'READY') ready += 1;
      else if (b === 'SERVED') served += 1;
    }
    return { pending, accepted, preparing, ready, served };
  }, [orders]);

  const filteredOrders = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return orders.filter((o) => {
      const bucket = canonicalStatusBucket(o.status);
      if (statusFilter === 'ALL_ACTIVE') {
        if (bucket === 'REJECTED' || bucket === 'CANCELLED') return false;
      } else if (statusFilter === 'CLOSED_ONLY') {
        if (bucket !== 'REJECTED' && bucket !== 'CANCELLED') return false;
      } else if (statusFilter !== 'ALL' && bucket !== statusFilter) {
        return false;
      }

      if (sourceFilter !== 'ALL') {
        if (sourceFilter === 'WAITER') {
          if (o.source !== 'WAITER' && o.source !== 'WAITER_MANUAL') return false;
        } else if (o.source !== sourceFilter) {
          return false;
        }
      }

      if (floorFilter !== 'ALL' && o.floorId !== floorFilter) return false;
      if (sectionFilter !== 'ALL' && o.sectionId !== sectionFilter) return false;

      const createdMs = new Date(o.createdAt).getTime();
      if (dateFilter === 'TODAY' && createdMs < startOfToday.getTime()) return false;
      if (dateFilter === '24H' && now - createdMs > 86_400_000) return false;
      if (dateFilter === '7D' && now - createdMs > 7 * 86_400_000) return false;

      if (q) {
        const itemNames = o.items.map((i) => i.itemNameSnapshot).join(' ');
        const hay = `${o.orderNumber} ${o.tableDisplayName ?? ''} ${o.tableCode ?? ''} ${o.customerInstructions ?? ''} ${itemNames}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, debouncedSearch, statusFilter, sourceFilter, floorFilter, sectionFilter, dateFilter]);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Live Order Command Center"
        description={error instanceof Error ? error.message : 'Try refreshing again.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const runTransition = async (
    order: OrderRecord,
    toStatus: 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'REJECTED' | 'CANCELLED',
    reason = ''
  ) => {
    try {
      await mutations.transitionOrder.mutateAsync({
        orderId: order.id,
        toStatus,
        expectedVersion: order.version,
        reason,
      });
      setToast({
        title: `${order.orderNumber} -> ${toStatus}`,
        desc: 'Order lifecycle status updated cleanly.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Transition failed',
        desc: err instanceof Error ? err.message : 'Could not update order status.',
        tone: 'error',
      });
      void refetch();
    }
  };

  const renderOrderActions = (order: OrderRecord) => {
    const bucket = canonicalStatusBucket(order.status);
    return (
      <div className="flex flex-wrap items-center gap-1.5 pt-2">
        {bucket === 'PENDING' && canApprove ? (
          <>
            <Button
              size="sm"
              className="h-8 bg-emerald-700 text-xs text-white hover:bg-emerald-800"
              disabled={mutations.transitionOrder.isPending}
              onClick={() => void runTransition(order, 'ACCEPTED')}
            >
              <Check className="mr-1 h-3.5 w-3.5" />
              Accept
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 border-red-300 text-xs text-red-700 hover:bg-red-50"
              disabled={mutations.transitionOrder.isPending}
              onClick={() => {
                setReasonText('');
                setReasonModal({ order, targetStatus: 'REJECTED' });
              }}
            >
              <X className="mr-1 h-3.5 w-3.5" />
              Reject
            </Button>
          </>
        ) : null}

        {bucket === 'ACCEPTED' && (canUpdateStatus || canApprove) ? (
          <Button
            size="sm"
            className="h-8 bg-indigo-700 text-xs text-white hover:bg-indigo-800"
            disabled={mutations.transitionOrder.isPending}
            onClick={() => void runTransition(order, 'PREPARING')}
          >
            <ChefHat className="mr-1 h-3.5 w-3.5" />
            Start Preparing
          </Button>
        ) : null}

        {bucket === 'PREPARING' && (canUpdateStatus || canApprove) ? (
          <Button
            size="sm"
            className="h-8 bg-teal-700 text-xs text-white hover:bg-teal-800"
            disabled={mutations.transitionOrder.isPending}
            onClick={() => void runTransition(order, 'READY')}
          >
            <Sparkles className="mr-1 h-3.5 w-3.5" />
            Mark Ready
          </Button>
        ) : null}

        {bucket === 'READY' && (canApprove || canUpdateStatus) ? (
          <Button
            size="sm"
            className="h-8 bg-slate-800 text-xs text-white hover:bg-slate-900"
            disabled={mutations.transitionOrder.isPending}
            onClick={() => void runTransition(order, 'SERVED')}
          >
            <Check className="mr-1 h-3.5 w-3.5" />
            Mark Served
          </Button>
        ) : null}

        {bucket !== 'SERVED' &&
        bucket !== 'REJECTED' &&
        bucket !== 'CANCELLED' &&
        (canCancel || (bucket === 'PENDING' && canApprove)) ? (
          <Button
            size="sm"
            variant="ghost"
            className="h-8 text-xs text-muted-foreground hover:text-red-700"
            onClick={() => {
              setReasonText('');
              setReasonModal({ order, targetStatus: 'CANCELLED' });
            }}
          >
            Cancel
          </Button>
        ) : null}

        <Button
          size="sm"
          variant="ghost"
          className="ml-auto h-8 text-xs"
          onClick={() => navigate(`/orders/${order.id}`)}
        >
          <Eye className="mr-1 h-3.5 w-3.5" />
          Details
        </Button>
      </div>
    );
  };

  const renderOrderCard = (order: OrderRecord) => {
    const ageMins = formatOrderAgeMinutes(order.createdAt);
    const urgent =
      ageMins >= 15 &&
      !['SERVED', 'REJECTED', 'CANCELLED'].includes(canonicalStatusBucket(order.status));
    return (
      <article
        key={order.id}
        className={`orbit-card-interactive relative overflow-hidden rounded-2xl border bg-card p-3.5 shadow-subtle ${
          urgent ? 'border-orbit-ember/70 ring-1 ring-orbit-ember/30' : 'border-border/80'
        }`}
      >
        <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2.5">
          <div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setInspectedOrder(order)}
                className="font-mono text-sm font-bold text-foreground hover:text-primary hover:underline tabular-nums"
              >
                {order.orderNumber}
              </button>
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                {ORDER_SOURCE_LABELS[order.source] ?? order.source}
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">
              {order.tableDisplayName}
              {order.floorName ? ` · ${order.floorName}` : ''}
              {order.sessionCode ? ` · ${order.sessionCode}` : ''}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <OrderStatusBadge status={order.status} />
            <span
              className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold tabular-nums ${
                urgent ? 'text-orbit-ember' : 'text-muted-foreground'
              }`}
            >
              <Clock className="h-3 w-3" aria-hidden="true" />
              {formatOrderAgeLabel(order.createdAt)}
            </span>
          </div>
        </div>

        <ul className="mt-2.5 space-y-1.5 text-xs">
          {order.items.map((item) => (
            <li key={item.id} className="space-y-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-foreground">
                  {item.quantity}x {item.itemNameSnapshot}
                  {item.variantNameSnapshot ? ` (${item.variantNameSnapshot})` : ''}
                </span>
                <span className="text-muted-foreground">
                  {formatCurrencyFromPaise(item.lineTotalPaise, order.currency)}
                </span>
              </div>
              {item.addons.length > 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  + {item.addons.map((a) => a.addonNameSnapshot).join(', ')}
                </p>
              ) : null}
              {item.specialInstructions ? (
                <p className="italic text-[11px] text-amber-800 dark:text-amber-300">
                  Note: “{item.specialInstructions}”
                </p>
              ) : null}
            </li>
          ))}
        </ul>

        {order.customerInstructions ? (
          <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            Kitchen Note: {order.customerInstructions}
          </div>
        ) : null}

        <div className="mt-2.5 flex items-center justify-between border-t pt-2 text-xs">
          <span className="text-muted-foreground">Subtotal / Total</span>
          <span className="font-heading text-sm font-extrabold text-foreground">
            {formatCurrencyFromPaise(order.subtotalPaise, order.currency)}
            {order.estimatedTaxPaise > 0
              ? ` (+tax ${formatCurrencyFromPaise(order.totalPaise, order.currency)})`
              : ''}
          </span>
        </div>

        {renderOrderActions(order)}
      </article>
    );
  };

  return (
    <div className="space-y-5">
      <OrdersStudioHeader
        restaurantName={data.restaurant.name}
        title="Live Order Command Center"
        description="Real-time order intake, waiter approvals, table sessions, and kitchen preparation status."
        pendingCount={counts.pending}
        requestsCount={openRequests.length}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        }
      />

      {/* Live Operations KPIs */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <StatCard title="Pending" value={String(counts.pending)} delta={counts.pending > 0 ? 'Needs review' : 'Clear'} deltaTone={counts.pending > 0 ? 'warning' : 'positive'} accent="ember" icon={<Clock className="h-4 w-4" />} />
        <StatCard title="Accepted" value={String(counts.accepted)} delta="Kitchen queue" deltaTone="neutral" accent="primary" icon={<Check className="h-4 w-4" />} />
        <StatCard title="Preparing" value={String(counts.preparing)} delta="Active fire" deltaTone="neutral" accent="info" icon={<ChefHat className="h-4 w-4" />} />
        <StatCard title="Ready" value={String(counts.ready)} delta="Runner pass" deltaTone={counts.ready > 0 ? 'positive' : 'neutral'} accent="available" icon={<Sparkles className="h-4 w-4" />} />
        <StatCard title="Active Sessions" value={String(activeSessions.length)} delta="Dine-in" deltaTone="neutral" accent="primary" icon={<Users className="h-4 w-4" />} />
        <StatCard title="Service Requests" value={String(openRequests.length)} delta={openRequests.length > 0 ? 'Attention' : 'Caught up'} deltaTone={openRequests.length > 0 ? 'warning' : 'positive'} accent="ember" icon={<BellRing className="h-4 w-4" />} />
      </section>

      {/* Filter Bar & View Switcher */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid flex-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <SearchInput
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Order #, dish, table..."
                aria-label="Search orders"
              />

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter order status"
                className="h-9 rounded-md border bg-background px-2.5 text-sm"
              >
                <option value="ALL_ACTIVE">Active + Served</option>
                <option value="PENDING">Pending Only</option>
                <option value="ACCEPTED">Accepted Only</option>
                <option value="PREPARING">Preparing Only</option>
                <option value="READY">Ready Only</option>
                <option value="SERVED">Served Only</option>
                <option value="CLOSED_ONLY">Rejected / Cancelled</option>
                <option value="ALL">All Statuses</option>
              </select>

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                aria-label="Filter order source"
                className="h-9 rounded-md border bg-background px-2.5 text-sm"
              >
                <option value="ALL">All Sources</option>
                <option value="CUSTOMER_QR">Customer QR</option>
                <option value="WAITER">Waiter POS</option>
                <option value="MANAGER">Manager POS</option>
                <option value="ADMIN">Admin POS</option>
              </select>

              <select
                value={floorFilter}
                onChange={(e) => {
                  setFloorFilter(e.target.value);
                  setSectionFilter('ALL');
                }}
                aria-label="Filter floor"
                className="h-9 rounded-md border bg-background px-2.5 text-sm"
              >
                <option value="ALL">All Floors</option>
                {data.floors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>

              <div className="flex gap-2">
                <select
                  value={sectionFilter}
                  onChange={(e) => setSectionFilter(e.target.value)}
                  aria-label="Filter section"
                  className="h-9 flex-1 rounded-md border bg-background px-2.5 text-sm"
                >
                  <option value="ALL">All Sections</option>
                  {data.sections
                    .filter((s) => floorFilter === 'ALL' || s.floorId === floorFilter)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
                <select
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value as DateFilterMode)}
                  aria-label="Date window"
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                >
                  <option value="TODAY">Today</option>
                  <option value="24H">24h</option>
                  <option value="7D">7 Days</option>
                  <option value="ALL">All</option>
                </select>
              </div>
            </div>

            <div className="inline-flex shrink-0 rounded-xl border bg-muted/45 p-1 shadow-subtle">
              {[
                { id: 'kanban' as const, label: 'Kanban', Icon: Columns3 },
                { id: 'list' as const, label: 'List', Icon: List },
                { id: 'tables' as const, label: 'By Table', Icon: LayoutGrid },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    viewMode === id
                      ? 'bg-primary text-primary-foreground shadow-subtle'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Operations Board */}
      {filteredOrders.length === 0 ? (
        <EmptyState
          title="No matching orders"
          description="Incoming customer QR orders and manual POS orders will appear here live as they are submitted."
          action={
            <Button onClick={() => navigate('/orders/manual')}>Create Manual Order</Button>
          }
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {KANBAN_COLUMNS.map((col) => {
            const colOrders = filteredOrders.filter(
              (o) => canonicalStatusBucket(o.status) === col.key
            );
            return (
              <div
                key={col.key}
                className={`flex flex-col rounded-xl border border-t-4 bg-muted/20 p-3 ${col.accentClass}`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-heading text-sm font-bold text-foreground">{col.title}</h2>
                  <span className="rounded-full bg-background px-2 py-0.5 text-xs font-bold text-foreground shadow-sm">
                    {colOrders.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {colOrders.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">No orders</p>
                  ) : (
                    colOrders.map(renderOrderCard)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'list' ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredOrders.map(renderOrderCard)}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.tables.map((tbl) => {
            const tblOrders = filteredOrders.filter((o) => o.tableId === tbl.id);
            const activeSess = activeSessions.find((s) => s.tableId === tbl.id);
            if (tblOrders.length === 0 && !activeSess) return null;
            return (
              <Card key={tbl.id} className="overflow-hidden">
                <CardHeader className="border-b bg-muted/30 py-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="font-heading text-base">
                      {tbl.displayName} ({tbl.tableCode})
                    </CardTitle>
                    <span className="text-xs font-semibold text-muted-foreground">
                      {activeSess ? activeSess.sessionCode ?? 'Active Session' : 'Closed Sessions'}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-3">
                  {tblOrders.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Session open, waiting for orders.</p>
                  ) : (
                    tblOrders.map(renderOrderCard)
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Reject / Cancel Reason Modal */}
      <ResponsiveModal
        open={Boolean(reasonModal)}
        onClose={() => setReasonModal(null)}
        title={
          reasonModal?.targetStatus === 'REJECTED'
            ? `Reject ${reasonModal.order.orderNumber}`
            : `Cancel ${reasonModal?.order.orderNumber ?? ''}`
        }
        description="A reason is required and recorded permanently in the order audit trail and customer view."
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!reasonModal) return;
            if (reasonText.trim().length < 3) {
              setToast({
                title: 'Reason required',
                desc: 'Enter at least 3 characters explaining the reason.',
                tone: 'error',
              });
              return;
            }
            const target = reasonModal;
            setReasonModal(null);
            void runTransition(target.order, target.targetStatus, reasonText.trim());
          }}
        >
          <div>
            <label className="text-xs font-semibold">Reason</label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder={
                reasonModal?.targetStatus === 'REJECTED'
                  ? 'e.g. Ingredient sold out for evening service'
                  : 'e.g. Guest requested correction before cooking'
              }
              className="mt-1 w-full rounded-md border bg-background p-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReasonModal(null)}>
              Keep Order
            </Button>
            <Button type="submit" variant="destructive">
              {reasonModal?.targetStatus === 'REJECTED' ? 'Confirm Reject' : 'Confirm Cancel'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      <SideDrawer
        open={Boolean(inspectedOrder)}
        onClose={() => setInspectedOrder(null)}
        title={inspectedOrder ? `${inspectedOrder.orderNumber}` : 'Order Details'}
        description={
          inspectedOrder
            ? `${inspectedOrder.tableDisplayName ?? 'Table'} · ${ORDER_SOURCE_LABELS[inspectedOrder.source] ?? inspectedOrder.source}`
            : undefined
        }
        badge={inspectedOrder ? <OrderStatusBadge status={inspectedOrder.status} /> : undefined}
        footer={
          inspectedOrder ? (
            <Button
              size="sm"
              variant="glow"
              onClick={() => {
                const id = inspectedOrder.id;
                setInspectedOrder(null);
                navigate(`/orders/${id}`);
              }}
            >
              Open Full Audit Page
            </Button>
          ) : undefined
        }
      >
        {inspectedOrder ? (
          <div className="space-y-4">
            <ul className="divide-y rounded-xl border bg-background/60">
              {inspectedOrder.items.map((item) => (
                <li key={item.id} className="space-y-1 p-3 text-xs">
                  <div className="flex justify-between gap-2 font-semibold text-foreground">
                    <span>
                      {item.quantity}x {item.itemNameSnapshot}
                      {item.variantNameSnapshot ? ` (${item.variantNameSnapshot})` : ''}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCurrencyFromPaise(item.lineTotalPaise, inspectedOrder.currency)}
                    </span>
                  </div>
                  {item.addons.length > 0 ? (
                    <p className="text-muted-foreground">
                      + {item.addons.map((a) => a.addonNameSnapshot).join(', ')}
                    </p>
                  ) : null}
                  {item.specialInstructions ? (
                    <p className="italic text-muted-foreground">“{item.specialInstructions}”</p>
                  ) : null}
                </li>
              ))}
            </ul>

            <div className="rounded-xl border bg-muted/25 p-3 text-xs space-y-1">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="font-mono">{formatCurrencyFromPaise(inspectedOrder.subtotalPaise, inspectedOrder.currency)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Est. Tax</span>
                <span className="font-mono">{formatCurrencyFromPaise(inspectedOrder.estimatedTaxPaise, inspectedOrder.currency)}</span>
              </div>
              <div className="flex justify-between border-t pt-1 font-heading text-sm font-bold text-foreground">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatCurrencyFromPaise(inspectedOrder.totalPaise, inspectedOrder.currency)}</span>
              </div>
            </div>

            {renderOrderActions(inspectedOrder)}
          </div>
        ) : null}
      </SideDrawer>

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
