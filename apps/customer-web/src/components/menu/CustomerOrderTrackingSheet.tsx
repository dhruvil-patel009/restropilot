import * as React from 'react';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  PlusCircle,
  RefreshCw,
  Sparkles,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import type {
  CustomerMenuLanguage,
  CustomerTrackedOrder,
  PublicCustomerBillPreview,
} from '@restropilot/types';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  Button,
  ResponsiveModal,
  SettlementStatusBadge,
  StatusBadge,
  UpiQrPaymentCard,
} from '@restropilot/ui';
import { getCustomerUiMessages } from '../../i18n/messages';

const STATUS_STEP_INDEX: Record<string, number> = {
  PENDING: 0,
  NEW: 0,
  ACCEPTED: 1,
  CONFIRMED: 1,
  PREPARING: 2,
  READY: 3,
  SERVED: 4,
};

function getFriendlyStatusCopy(
  status: string,
  t: ReturnType<typeof getCustomerUiMessages>
): string {
  switch (status) {
    case 'PENDING':
    case 'NEW':
      return t.statusReceived;
    case 'ACCEPTED':
    case 'CONFIRMED':
      return t.statusAccepted;
    case 'PREPARING':
      return t.statusPreparing;
    case 'READY':
      return t.statusReady;
    case 'SERVED':
      return t.statusServed;
    case 'REJECTED':
      return t.statusRejected;
    case 'CANCELLED':
      return t.statusCancelled;
    default:
      return status;
  }
}

export function CustomerOrderTrackingSheet({
  open,
  onClose,
  restaurantName,
  tableDisplayName,
  sessionCode,
  language,
  orders,
  billPreview,
  justConfirmedOrderNumber,
  isRefreshing,
  onRefresh,
  onOrderMore,
  onCancelOrder,
}: {
  open: boolean;
  onClose: () => void;
  restaurantName: string;
  tableDisplayName: string;
  sessionCode?: string | null;
  language: CustomerMenuLanguage;
  orders: readonly CustomerTrackedOrder[];
  billPreview?: PublicCustomerBillPreview | null;
  justConfirmedOrderNumber?: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOrderMore: () => void;
  onCancelOrder: (orderId: string, reason: string) => Promise<void>;
}) {
  const t = getCustomerUiMessages(language);
  const [cancellingId, setCancellingId] = React.useState<string | null>(null);
  const [cancelError, setCancelError] = React.useState<string | null>(null);

  const steps = [
    t.statusReceived,
    t.statusAccepted,
    t.statusPreparing,
    t.statusReady,
    t.statusServed,
  ];

  const handleCancel = async (order: CustomerTrackedOrder) => {
    setCancellingId(order.id);
    setCancelError(null);
    try {
      await onCancelOrder(order.id, 'Customer requested cancellation before prep');
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Unable to cancel order.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title={justConfirmedOrderNumber ? t.orderConfirmedTitle : t.myOrdersTitle}
      description={`${restaurantName} · ${tableDisplayName}${sessionCode ? ` · ${sessionCode}` : ''}`}
    >
      <div className="space-y-4">
        {justConfirmedOrderNumber ? (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50/80 p-4 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <div className="space-y-1">
                <p className="font-heading text-base font-extrabold">
                  {t.orderConfirmedTitle} ({justConfirmedOrderNumber})
                </p>
                <p className="text-xs leading-relaxed opacity-90">{t.orderConfirmedSubtitle}</p>
              </div>
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted-foreground">
            {orders.length} {t.ordersInVisit}
          </span>
          <Button size="sm" variant="ghost" onClick={onRefresh} disabled={isRefreshing}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            {t.refreshStatus}
          </Button>
        </div>

        {cancelError ? (
          <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {cancelError}
          </div>
        ) : null}

        {orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-muted/20 p-8 text-center space-y-3">
            <UtensilsCrossed className="mx-auto h-7 w-7 text-muted-foreground" />
            <p className="font-heading text-sm font-bold">{t.noOrdersYetTitle}</p>
            <p className="text-xs text-muted-foreground">{t.noOrdersYetBody}</p>
            <Button onClick={onOrderMore}>{t.continueBrowsing}</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const isRejectedOrCancelled =
                order.status === 'REJECTED' || order.status === 'CANCELLED';
              const stepIndex = STATUS_STEP_INDEX[order.status] ?? 0;

              return (
                <article key={order.id} className="space-y-3 rounded-2xl border bg-card p-4 shadow-subtle">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-2.5">
                    <div>
                      <p className="font-heading text-base font-extrabold">{order.orderNumber}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {new Date(order.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <StatusBadge
                        label={getFriendlyStatusCopy(order.status, t)}
                        tone={
                          order.status === 'SERVED'
                            ? 'neutral'
                            : isRejectedOrCancelled
                              ? 'error'
                              : order.status === 'READY'
                                ? 'success'
                                : 'warning'
                        }
                      />
                      {order.estimatedPrepMinutes !== null && !isRejectedOrCancelled && order.status !== 'SERVED' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          ~{order.estimatedPrepMinutes} {t.prepTimeMinutes}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Visual Live Progress Stepper */}
                  {isRejectedOrCancelled ? (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/70 p-3 text-xs text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="font-bold">{getFriendlyStatusCopy(order.status, t)}</p>
                        {(order.rejectionReason || order.cancellationReason) ? (
                          <p className="mt-0.5 opacity-90">
                            {order.rejectionReason ?? order.cancellationReason}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-xl bg-muted/30 p-3">
                      {steps.map((label, idx) => {
                        const completed = idx <= stepIndex;
                        const current = idx === stepIndex;
                        return (
                          <div key={label} className="flex items-center gap-2.5 text-xs">
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                completed
                                  ? 'bg-primary text-primary-foreground shadow-sm'
                                  : 'border bg-background text-muted-foreground'
                              }`}
                            >
                              {completed ? (
                                idx === 2 ? (
                                  <ChefHat className="h-3 w-3" />
                                ) : idx === 3 ? (
                                  <Sparkles className="h-3 w-3" />
                                ) : (
                                  idx + 1
                                )
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <span className={current ? 'font-bold text-foreground' : completed ? 'text-foreground/85' : 'text-muted-foreground'}>
                              {label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Immutable Ordered Item Snapshots */}
                  <ul className="divide-y rounded-xl border bg-background/50 text-xs">
                    {order.items.map((it) => (
                      <li key={it.id} className="space-y-0.5 p-2.5">
                        <div className="flex justify-between gap-2">
                          <span className="font-semibold">
                            {it.quantity}x {it.itemName}
                            {it.variantName ? ` (${it.variantName})` : ''}
                          </span>
                          <span className="font-bold">
                            {formatCurrencyFromPaise(it.lineTotalPaise, order.currency)}
                          </span>
                        </div>
                        {it.addons.length > 0 ? (
                          <p className="text-[11px] text-muted-foreground">
                            + {it.addons.map((a) => a.addonName).join(', ')}
                          </p>
                        ) : null}
                        {it.specialInstructions ? (
                          <p className="italic text-[11px] text-muted-foreground">
                            “{it.specialInstructions}”
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>

                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-muted-foreground">{t.subtotal}</span>
                    <span>
                      {formatCurrencyFromPaise(order.subtotalPaise, order.currency)}
                      {order.estimatedTaxPaise > 0
                        ? ` (${t.estimatedTotal}: ${formatCurrencyFromPaise(order.totalPaise, order.currency)})`
                        : ''}
                    </span>
                  </div>

                  {order.canCustomerCancel ? (
                    <div className="flex justify-end pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={cancellingId === order.id}
                        onClick={() => void handleCancel(order)}
                        className="border-red-300 text-xs text-red-700 hover:bg-red-50"
                      >
                        {cancellingId === order.id ? t.cancellingOrder : t.cancelOrderBtn}
                      </Button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-t pt-3">
          <Button type="button" variant="outline" onClick={onClose} className="flex-1">
            {t.continueBrowsing}
          </Button>
          <Button
            type="button"
            onClick={onOrderMore}
            className="flex-1 bg-emeraldDeep text-white hover:bg-emerald-900"
          >
            <PlusCircle className="mr-1.5 h-4 w-4" />
            {t.orderMoreFood}
          </Button>
        </div>

        {billPreview ? (
          <section className="space-y-3 rounded-2xl border bg-muted/25 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-heading text-sm font-bold text-foreground">
                  {billPreview.hasFinalizedInvoice
                    ? `Tax Invoice ${billPreview.invoiceNumber}`
                    : 'Running Table Estimate'}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {billPreview.hasFinalizedInvoice
                    ? 'Verified restaurant invoice for your table session'
                    : 'Final GST invoice & UPI QR will appear once staff prepares your bill'}
                </p>
              </div>
              {billPreview.settlementStatus ? (
                <SettlementStatusBadge status={billPreview.settlementStatus} />
              ) : null}
            </div>

            {billPreview.hasFinalizedInvoice ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-mono">
                    {formatCurrencyFromPaise(billPreview.subtotalPaise ?? 0)}
                  </span>
                </div>
                {(billPreview.discountPaise ?? 0) > 0 ? (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discounts</span>
                    <span className="font-mono">
                      -{formatCurrencyFromPaise(billPreview.discountPaise ?? 0)}
                    </span>
                  </div>
                ) : null}
                {(billPreview.taxPaise ?? 0) > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">GST / Tax</span>
                    <span className="font-mono">
                      {formatCurrencyFromPaise(billPreview.taxPaise ?? 0)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t pt-1.5 text-sm font-bold">
                  <span>Grand Total</span>
                  <span className="font-mono">
                    {formatCurrencyFromPaise(billPreview.totalPaise ?? 0)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-amber-700 dark:text-amber-300">
                  <span>Balance Due</span>
                  <span className="font-mono">
                    {formatCurrencyFromPaise(billPreview.outstandingPaise ?? 0)}
                  </span>
                </div>

                {(billPreview.outstandingPaise ?? 0) > 0 && billPreview.upiUri ? (
                  <UpiQrPaymentCard
                    payeeName={billPreview.merchantPayeeName || restaurantName}
                    upiId={
                      new URLSearchParams(billPreview.upiUri.split('?')[1] ?? '').get('pa') ?? ''
                    }
                    amountPaise={billPreview.outstandingPaise ?? 0}
                    transactionRef={
                      new URLSearchParams(billPreview.upiUri.split('?')[1] ?? '').get('tr') ??
                      billPreview.invoiceNumber ??
                      'INV'
                    }
                    upiUri={billPreview.upiUri}
                    invoiceNumber={billPreview.invoiceNumber ?? 'Invoice'}
                    instructions="Show your UPI confirmation screen to your server/cashier so they can verify and close your table."
                  />
                ) : null}
              </div>
            ) : (
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-muted-foreground">Estimated Running Total</span>
                <span className="font-mono">
                  {formatCurrencyFromPaise(billPreview.estimatedTotalPaise ?? 0)}
                </span>
              </div>
            )}
          </section>
        ) : null}
      </div>
    </ResponsiveModal>
  );
}
