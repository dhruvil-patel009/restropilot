import * as React from 'react';
import { ArrowLeft, Check, ChefHat, Clock, Sparkles, UserCheck } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  ORDER_SOURCE_LABELS,
  OrderStatusBadge,
  SkeletonLoader,
  Toast,
} from '@restropilot/ui';
import { OrdersStudioHeader } from '../../components/orders/OrdersStudioHeader';
import { useOrderMutations, useOrderStudioBundle } from '../../hooks/useOrderData';

export function OrderDetailPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canApprove = hasPermission(permissions, 'order.approve');
  const canUpdateStatus = hasPermission(permissions, 'order.status.update');
  const canCancel = hasPermission(permissions, 'order.cancel');

  const { data, isLoading, error, refetch } = useOrderStudioBundle();
  const mutations = useOrderMutations();
  const [reason, setReason] = React.useState('');
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error';
  } | null>(null);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load order details"
        description={error instanceof Error ? error.message : 'Retry loading.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const order = data.orders.find((o) => o.id === orderId);
  if (!order) {
    return (
      <EmptyState
        title="Order not found"
        description="This order may belong to another restaurant or is outside the loaded window."
        action={<Button onClick={() => navigate('/orders')}>Back to Orders</Button>}
      />
    );
  }

  const act = async (
    toStatus: 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'REJECTED' | 'CANCELLED'
  ) => {
    try {
      await mutations.transitionOrder.mutateAsync({
        orderId: order.id,
        toStatus,
        expectedVersion: order.version,
        reason: reason.trim(),
      });
      setReason('');
      setToast({
        title: `Moved to ${toStatus}`,
        desc: `${order.orderNumber} updated cleanly.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Action failed',
        desc: err instanceof Error ? err.message : 'Unable to update order.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-5">
      <OrdersStudioHeader
        restaurantName={data.restaurant.name}
        title={`Order ${order.orderNumber}`}
        description="Immutable order item snapshots, pricing audit, and status history."
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate('/orders')}>
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b">
              <div>
                <CardTitle className="font-heading text-lg">
                  {order.orderNumber} · {order.tableDisplayName}
                </CardTitle>
                <CardDescription>
                  Source: {ORDER_SOURCE_LABELS[order.source] ?? order.source}
                  {order.sessionCode ? ` · Session ${order.sessionCode}` : ''}
                  {order.placedByName ? ` · Placed by ${order.placedByName}` : ''}
                </CardDescription>
              </div>
              <OrderStatusBadge status={order.status} />
            </CardHeader>

            <CardContent className="space-y-4 pt-4">
              <div className="divide-y rounded-xl border">
                {order.items.map((item) => (
                  <div key={item.id} className="space-y-1.5 p-3.5 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-heading font-bold text-foreground">
                          {item.quantity}x {item.itemNameSnapshot}
                          {item.variantNameSnapshot ? ` (${item.variantNameSnapshot})` : ''}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Base snapshot: {formatCurrencyFromPaise(item.unitBasePricePaise, order.currency)}
                          {item.addonsUnitTotalPaise > 0
                            ? ` · Add-ons: ${formatCurrencyFromPaise(item.addonsUnitTotalPaise, order.currency)}`
                            : ''}
                          {item.taxRateBpsSnapshot !== null
                            ? ` · Tax snapshot: ${(item.taxRateBpsSnapshot / 100).toFixed(2)}%`
                            : ''}
                        </p>
                      </div>
                      <span className="font-heading font-bold">
                        {formatCurrencyFromPaise(item.lineTotalPaise, order.currency)}
                      </span>
                    </div>

                    {item.addons.length > 0 ? (
                      <ul className="space-y-0.5 pl-4 text-xs text-muted-foreground">
                        {item.addons.map((a) => (
                          <li key={a.id} className="flex justify-between">
                            <span>
                              + {a.addonGroupNameSnapshot}: {a.addonNameSnapshot}
                            </span>
                            <span>{formatCurrencyFromPaise(a.pricePaiseSnapshot, order.currency)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    {item.specialInstructions ? (
                      <p className="rounded bg-amber-50/70 px-2.5 py-1 text-xs italic text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                        Instructions: “{item.specialInstructions}”
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>

              {(order.customerInstructions || order.staffNotes) ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {order.customerInstructions ? (
                    <div className="rounded-xl border bg-amber-50/60 p-3 text-xs dark:bg-amber-950/20">
                      <p className="font-bold">Customer Instructions</p>
                      <p className="mt-1 text-muted-foreground">{order.customerInstructions}</p>
                    </div>
                  ) : null}
                  {order.staffNotes ? (
                    <div className="rounded-xl border bg-muted/30 p-3 text-xs">
                      <p className="font-bold">Internal Staff Note</p>
                      <p className="mt-1 text-muted-foreground">{order.staffNotes}</p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-1.5 rounded-xl border bg-muted/20 p-4 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Immutable Subtotal</span>
                  <span className="font-semibold text-foreground">
                    {formatCurrencyFromPaise(order.subtotalPaise, order.currency)}
                  </span>
                </div>
                {order.estimatedTaxPaise > 0 ? (
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Estimated Tax (Pre-Invoice Snapshot)</span>
                    <span>{formatCurrencyFromPaise(order.estimatedTaxPaise, order.currency)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t pt-2 font-heading text-base font-extrabold">
                  <span>Order Total</span>
                  <span>{formatCurrencyFromPaise(order.totalPaise, order.currency)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-base">Workflow Actions</CardTitle>
              <CardDescription>Version v{order.version} · Transactional optimistic concurrency</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {(order.status === 'PENDING' || order.status === 'NEW') && canApprove ? (
                  <Button onClick={() => void act('ACCEPTED')} className="bg-emerald-700 text-white">
                    <Check className="mr-1.5 h-4 w-4" />
                    Accept Order
                  </Button>
                ) : null}
                {(order.status === 'ACCEPTED' || order.status === 'CONFIRMED') && (canUpdateStatus || canApprove) ? (
                  <Button onClick={() => void act('PREPARING')} className="bg-indigo-700 text-white">
                    <ChefHat className="mr-1.5 h-4 w-4" />
                    Start Preparing
                  </Button>
                ) : null}
                {order.status === 'PREPARING' && (canUpdateStatus || canApprove) ? (
                  <Button onClick={() => void act('READY')} className="bg-teal-700 text-white">
                    <Sparkles className="mr-1.5 h-4 w-4" />
                    Mark Ready
                  </Button>
                ) : null}
                {order.status === 'READY' && (canApprove || canUpdateStatus) ? (
                  <Button onClick={() => void act('SERVED')} className="bg-slate-800 text-white">
                    <Check className="mr-1.5 h-4 w-4" />
                    Mark Served
                  </Button>
                ) : null}
              </div>

              {!['SERVED', 'REJECTED', 'CANCELLED'].includes(order.status) &&
              (canCancel || ((order.status === 'PENDING' || order.status === 'NEW') && canApprove)) ? (
                <div className="space-y-2 border-t pt-3">
                  <label className="text-xs font-semibold">Reason (for Reject / Cancel)</label>
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Minimum 3 characters..."
                    className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                  <div className="flex gap-2">
                    {(order.status === 'PENDING' || order.status === 'NEW') && canApprove ? (
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={reason.trim().length < 3}
                        onClick={() => void act('REJECTED')}
                      >
                        Reject Order
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={reason.trim().length < 3}
                      onClick={() => void act('CANCELLED')}
                    >
                      Cancel Order
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-base">Status Audit Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {order.history.map((h) => (
                <div key={h.id} className="flex items-start gap-2.5 text-xs">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-foreground">
                      {h.fromStatus ? `${h.fromStatus} -> ` : ''}
                      {h.toStatus}
                    </p>
                    <p className="text-muted-foreground">
                      <UserCheck className="mr-1 inline h-3 w-3" />
                      {h.changedByName ?? h.actorType} ·{' '}
                      {new Date(h.createdAt).toLocaleString()}
                    </p>
                    {h.reason ? <p className="italic text-foreground/80">“{h.reason}”</p> : null}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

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
