import * as React from 'react';
import { Check, RotateCcw, ShieldAlert, XCircle } from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { CreditNoteRecord, RefundRecord } from '@restropilot/types';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  BentoCard,
  Button,
  DataTable,
  ErrorState,
  PaymentMethodBadge,
  RefundStatusBadge,
  SelectControl,
  SkeletonLoader,
  Toast,
} from '@restropilot/ui';
import {
  BillingField,
  BillingStudioHeader,
} from '../../components/billing/BillingStudioHeader';
import { useBillingCommandBundle, useBillingMutations } from '../../hooks/useBillingData';

export function RefundsCreditNotesPage() {
  const permissions = usePermissions();
  const bundleQuery = useBillingCommandBundle();
  const mutations = useBillingMutations();

  const canCreateRefund = hasPermission(permissions, 'billing.refund.create');
  const canApproveRefund = hasPermission(permissions, 'billing.refund.approve');

  const [selectedInvoiceId, setSelectedInvoiceId] = React.useState('');
  const [selectedPaymentId, setSelectedPaymentId] = React.useState('');
  const [refundAmountRupees, setRefundAmountRupees] = React.useState('');
  const [refundReason, setRefundReason] = React.useState('');
  const [externalRefundRef, setExternalRefundRef] = React.useState('');

  const [toast, setToast] = React.useState<{
    title: string;
    desc?: string;
    tone: 'success' | 'error' | 'warning' | 'info';
  } | null>(null);

  const bundle = bundleQuery.data;

  const eligibleInvoices = React.useMemo(
    () =>
      (bundle?.invoices ?? []).filter(
        (i) => i.paidPaise > i.refundedPaise && i.status !== 'DRAFT'
      ),
    [bundle?.invoices]
  );

  const eligiblePayments = React.useMemo(
    () =>
      (bundle?.payments ?? []).filter(
        (p) =>
          p.invoiceId === selectedInvoiceId &&
          (p.status === 'CONFIRMED' || p.status === 'VERIFIED' || p.status === 'PARTIALLY_REFUNDED') &&
          p.amountPaise > p.refundedPaise
      ),
    [bundle?.payments, selectedInvoiceId]
  );

  React.useEffect(() => {
    if (!selectedInvoiceId && eligibleInvoices.length > 0) {
      setSelectedInvoiceId(eligibleInvoices[0]!.id);
    }
  }, [eligibleInvoices, selectedInvoiceId]);

  React.useEffect(() => {
    if (eligiblePayments.length > 0) {
      const p = eligiblePayments.find((x) => x.id === selectedPaymentId) ?? eligiblePayments[0]!;
      setSelectedPaymentId(p.id);
      setRefundAmountRupees(((p.amountPaise - p.refundedPaise) / 100).toFixed(2));
    } else {
      setSelectedPaymentId('');
      setRefundAmountRupees('');
    }
  }, [eligiblePayments, selectedPaymentId]);

  if (bundleQuery.isLoading) return <SkeletonLoader lines={8} />;
  if (bundleQuery.error || !bundle) {
    return (
      <ErrorState
        title="Unable to load Refunds & Audit"
        description="Failed to synchronize refunds, credit notes, and billing audit logs."
        onRetry={() => void bundleQuery.refetch()}
      />
    );
  }

  const currency = bundle.taxConfig.currency;
  const openDrawer = bundle.registerSessions.find((rs) => rs.status === 'OPEN') ?? null;

  const handleSubmitRefund = async (action: 'REQUEST' | 'CONFIRM') => {
    if (!selectedInvoiceId || !selectedPaymentId) return;
    const amtPaise = Math.max(0, Math.round((Number(refundAmountRupees || 0) || 0) * 100));
    if (amtPaise <= 0 || refundReason.trim().length < 4) {
      setToast({
        title: 'Valid amount & reason required',
        desc: 'Enter positive refund amount and at least 4 characters explaining the refund.',
        tone: 'warning',
      });
      return;
    }

    try {
      await mutations.recordRefund.mutateAsync({
        action,
        invoiceId: selectedInvoiceId,
        paymentId: selectedPaymentId,
        registerSessionId: openDrawer?.id ?? null,
        amountPaise: amtPaise,
        reason: refundReason.trim(),
        externalRefundRef: externalRefundRef.trim() || null,
        idempotencyKey: `ref_${selectedPaymentId}_${Date.now()}`,
      });
      setRefundReason('');
      setExternalRefundRef('');
      setToast({
        title: action === 'CONFIRM' ? 'Refund confirmed & Credit Note issued' : 'Refund request submitted for approval',
        desc: 'Original finalized invoice totals remain preserved; no automatic inventory stock returned.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Refund action failed',
        desc: err instanceof Error ? err.message : 'Check refundable balance or authorization.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <BillingStudioHeader
        restaurantName={bundle.taxConfig.restaurantName}
        title="Refunds, Credit Notes & Financial Audit"
        description="Authorized manual refund recording, sequential CN numbering, and immutable audit trail"
        realtimeState={bundleQuery.realtimeState}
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

      <BentoCard
        title="Issue Refund & Credit Note"
        description="Refunds never exceed net confirmed payment amounts and never modify inventory stock silently"
      >
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-blue-400/40 bg-blue-50 p-3 text-xs text-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            All confirmed refunds issue an immutable <strong>Credit Note</strong> (`CN/...`).
            Cash refunds deduct from the open Cash Register drawer automatically.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <SelectControl
            label="Paid Invoice"
            value={selectedInvoiceId}
            onChange={(e) => setSelectedInvoiceId(e.target.value)}
            options={
              eligibleInvoices.length === 0
                ? [{ value: '', label: 'No refundable invoices' }]
                : eligibleInvoices.map((i) => ({
                    value: i.id,
                    label: `${i.invoiceNumber} (Net Paid: ${formatCurrencyFromPaise(i.paidPaise - i.refundedPaise, currency)})`,
                  }))
            }
          />
          <SelectControl
            label="Confirmed Payment"
            value={selectedPaymentId}
            onChange={(e) => setSelectedPaymentId(e.target.value)}
            options={
              eligiblePayments.length === 0
                ? [{ value: '', label: 'Select invoice with payment' }]
                : eligiblePayments.map((p) => ({
                    value: p.id,
                    label: `${p.method} · Rem ${formatCurrencyFromPaise(p.amountPaise - p.refundedPaise, currency)}`,
                  }))
            }
          />
          <BillingField
            label="Refund Amount (₹)"
            type="number"
            min="0.01"
            step="0.01"
            value={refundAmountRupees}
            onChange={(e) => setRefundAmountRupees(e.target.value)}
          />
          <BillingField
            label="Bank / UPI Reversal Ref (Optional)"
            value={externalRefundRef}
            onChange={(e) => setExternalRefundRef(e.target.value)}
            placeholder="Reversal UTR / slip"
          />
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <BillingField
            label="Refund Reason (Audit Logged)"
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="Duplicate charge, incorrect bill item, kitchen issue..."
          />
          <div className="flex flex-wrap gap-2">
            {canCreateRefund && !canApproveRefund ? (
              <Button
                disabled={!selectedPaymentId || mutations.recordRefund.isPending}
                onClick={() => void handleSubmitRefund('REQUEST')}
              >
                <RotateCcw className="mr-1.5 h-4 w-4" />
                Request Manager Refund
              </Button>
            ) : null}
            {canApproveRefund ? (
              <Button
                disabled={!selectedPaymentId || mutations.recordRefund.isPending}
                onClick={() => void handleSubmitRefund('CONFIRM')}
              >
                <Check className="mr-1.5 h-4 w-4" />
                {mutations.recordRefund.isPending ? 'Issuing…' : 'Confirm Refund & Issue Credit Note'}
              </Button>
            ) : null}
          </div>
        </div>
      </BentoCard>

      <div className="grid gap-5 lg:grid-cols-2">
        <BentoCard title="Refund Ledger" description="Pending requests & confirmed reversals">
          <DataTable<RefundRecord>
            rowKey={(r) => r.id}
            rows={bundle.refunds}
            emptyMessage="No refunds recorded."
            columns={[
              {
                key: 'num',
                header: 'Refund #',
                render: (r) => (
                  <div>
                    <span className="font-mono font-bold">{r.refundNumber}</span>
                    <div className="text-[11px] text-muted-foreground">{r.reason}</div>
                  </div>
                ),
              },
              {
                key: 'method',
                header: 'Method / Status',
                render: (r) => (
                  <div className="flex flex-wrap gap-1">
                    <PaymentMethodBadge method={r.method} />
                    <RefundStatusBadge status={r.status} />
                  </div>
                ),
              },
              {
                key: 'amt',
                header: 'Amount',
                align: 'right',
                render: (r) => (
                  <span className="font-mono font-bold">
                    {formatCurrencyFromPaise(r.amountPaise, currency)}
                  </span>
                ),
              },
              {
                key: 'act',
                header: 'Approval',
                align: 'right',
                render: (r) =>
                  r.status === 'PENDING_APPROVAL' && canApproveRefund ? (
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        onClick={() =>
                          void mutations.recordRefund.mutateAsync({
                            action: 'APPROVE',
                            refundId: r.id,
                          })
                        }
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() =>
                          void mutations.recordRefund.mutateAsync({
                            action: 'REJECT',
                            refundId: r.id,
                          })
                        }
                      >
                        <XCircle className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  ),
              },
            ]}
          />
        </BentoCard>

        <BentoCard title="Credit Notes" description="Sequential financial credit documents">
          <DataTable<CreditNoteRecord>
            rowKey={(r) => r.id}
            rows={bundle.creditNotes}
            emptyMessage="No credit notes issued yet."
            columns={[
              {
                key: 'num',
                header: 'Credit Note #',
                render: (r) => (
                  <div>
                    <span className="font-mono font-bold">{r.creditNoteNumber}</span>
                    <div className="text-[11px] text-muted-foreground">{r.reason}</div>
                  </div>
                ),
              },
              {
                key: 'tax',
                header: 'Tax Component',
                align: 'right',
                render: (r) => (
                  <span className="font-mono text-xs">
                    {formatCurrencyFromPaise(r.taxTotalPaise, currency)}
                  </span>
                ),
              },
              {
                key: 'tot',
                header: 'Credit Total',
                align: 'right',
                render: (r) => (
                  <span className="font-mono font-bold text-ember-600">
                    {formatCurrencyFromPaise(r.totalPaise, currency)}
                  </span>
                ),
              },
            ]}
          />
        </BentoCard>
      </div>

      <BentoCard
        title="Financial Audit Trail"
        description="Append-only security log of finalized invoices, payments, voids, splits, and shifts"
      >
        <div className="max-h-[320px] space-y-2 overflow-y-auto pr-1">
          {bundle.auditLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 text-xs"
            >
              <div>
                <span className="font-mono font-bold text-primary">{log.eventType}</span>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {JSON.stringify(log.payload)}
                </p>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </BentoCard>
    </div>
  );
}
