import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Ban,
  Banknote,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Link2,
  Printer,
  QrCode,
  Split,
  Wallet,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type {
  InvoiceRecord,
  PaymentMethod,
  ReceiptPrintFormat,
  SplitMode,
} from '@restropilot/types';
import {
  calculateCashChange,
  computeEqualSplits,
  formatCurrencyFromPaise,
} from '@restropilot/utils';
import {
  BentoCard,
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  Input,
  InvoiceStatusBadge,
  PaymentMethodBadge,
  PaymentRecordStatusBadge,
  ReceiptDocumentView,
  ResponsiveModal,
  SearchInput,
  SelectControl,
  SettlementStatusBadge,
  SkeletonLoader,
  Toast,
  UpiQrPaymentCard,
} from '@restropilot/ui';
import {
  BillingField,
  BillingStudioHeader,
} from '../../components/billing/BillingStudioHeader';
import { useBillingCommandBundle, useBillingMutations } from '../../hooks/useBillingData';
import { downloadInvoicePdf } from '../../services/receiptExportService';

export function InvoiceWorkspacePage() {
  const { invoiceId } = useParams<{ invoiceId?: string }>();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const bundleQuery = useBillingCommandBundle();
  const mutations = useBillingMutations();

  const canConfirmPay = hasPermission(permissions, 'payment.confirm');
  const canCreateInvoice = hasPermission(permissions, 'invoice.create');
  const canVoid = hasPermission(permissions, 'billing.invoice.void');

  const [listSearch, setListSearch] = React.useState('');
  const [selectedSplitId, setSelectedSplitId] = React.useState<string>('');
  const [payMethod, setPayMethod] = React.useState<PaymentMethod>('UPI');
  const [payAmountRupees, setPayAmountRupees] = React.useState('');
  const [tenderedRupees, setTenderedRupees] = React.useState('');
  const [selectedRegisterSessionId, setSelectedRegisterSessionId] = React.useState('');
  const [upiUtrInput, setUpiUtrInput] = React.useState('');
  const [cardRefInput, setCardRefInput] = React.useState('');
  const [payNotes, setPayNotes] = React.useState('');
  const [activeAttempt, setActiveAttempt] = React.useState<{
    id: string;
    transactionRef: string;
    upiUri: string;
    amountPaise: number;
    expiresAt: string;
  } | null>(null);

  // Split Modal
  const [splitModalOpen, setSplitModalOpen] = React.useState(false);
  const [splitMode, setSplitMode] = React.useState<SplitMode>('EQUAL');
  const [equalGuestCount, setEqualGuestCount] = React.useState(2);
  const [customSplitRows, setCustomSplitRows] = React.useState<
    Array<{ label: string; rupees: string }>
  >([
    { label: 'Share 1', rupees: '' },
    { label: 'Share 2', rupees: '' },
  ]);

  // Void Modal
  const [voidModalOpen, setVoidModalOpen] = React.useState(false);
  const [voidReason, setVoidReason] = React.useState('');

  // Print & Share state
  const [printFormat, setPrintFormat] = React.useState<ReceiptPrintFormat>('80mm');
  const [shareReceiptUrl, setShareReceiptUrl] = React.useState<string | null>(null);

  const [toast, setToast] = React.useState<{
    title: string;
    desc?: string;
    tone: 'success' | 'error' | 'warning' | 'info';
  } | null>(null);

  const bundle = bundleQuery.data;

  const activeInvoice: InvoiceRecord | null = React.useMemo(() => {
    if (!bundle) return null;
    if (invoiceId) {
      return bundle.invoices.find((i) => i.id === invoiceId) ?? null;
    }
    return null;
  }, [bundle, invoiceId]);

  const openRegisterSessions = React.useMemo(
    () => (bundle?.registerSessions ?? []).filter((rs) => rs.status === 'OPEN'),
    [bundle?.registerSessions]
  );

  React.useEffect(() => {
    if (bundle?.billingSettings?.defaultPrintFormat) {
      setPrintFormat(bundle.billingSettings.defaultPrintFormat);
    }
  }, [bundle?.billingSettings?.defaultPrintFormat]);

  React.useEffect(() => {
    if (bundle?.paymentSettings?.defaultPaymentMethod) {
      setPayMethod(bundle.paymentSettings.defaultPaymentMethod);
    }
  }, [bundle?.paymentSettings?.defaultPaymentMethod]);

  React.useEffect(() => {
    if (!selectedRegisterSessionId && openRegisterSessions.length > 0) {
      setSelectedRegisterSessionId(openRegisterSessions[0]!.id);
    }
  }, [openRegisterSessions, selectedRegisterSessionId]);

  React.useEffect(() => {
    if (!activeInvoice) return;
    const splitObj = activeInvoice.splits.find((s) => s.id === selectedSplitId) ?? null;
    const targetPaise = splitObj
      ? Math.max(0, splitObj.allocatedTotalPaise - splitObj.paidPaise)
      : activeInvoice.outstandingPaise;
    const major = (targetPaise / 100).toFixed(2);
    setPayAmountRupees(major);
    setTenderedRupees(major);
    setActiveAttempt(null);
  }, [activeInvoice, selectedSplitId]);

  if (bundleQuery.isLoading) return <SkeletonLoader lines={8} />;
  if (bundleQuery.error || !bundle) {
    return (
      <ErrorState
        title="Unable to load Invoices Workspace"
        description="Check connection and try again."
        onRetry={() => void bundleQuery.refetch()}
      />
    );
  }

  const currency = bundle.taxConfig.currency;

  // If no :invoiceId route param, render rich Invoice Directory + quick navigation
  if (!invoiceId) {
    const q = listSearch.trim().toLowerCase();
    const rows = bundle.invoices.filter((i) => {
      if (!q) return true;
      return `${i.invoiceNumber} ${i.tableLabelSnapshot ?? ''} ${i.customerNameSnapshot ?? ''}`
        .toLowerCase()
        .includes(q);
    });

    return (
      <div className="space-y-6">
        <BillingStudioHeader
          restaurantName={bundle.taxConfig.restaurantName}
          title="Invoices, UPI QR & Payment Verification"
          description="Select an invoice to collect UPI / Cash / Card payments, split bills, or print GST receipts"
          realtimeState={bundleQuery.realtimeState}
          unpaidCount={
            bundle.invoices.filter(
              (i) => i.status !== 'VOID' && i.status !== 'DRAFT' && i.settlementStatus !== 'PAID'
            ).length
          }
        />
        <BentoCard
          title="Invoice Ledger"
          description="Click any invoice to open settlement & print view"
        >
          <div className="mb-4 max-w-md">
            <SearchInput
              value={listSearch}
              onChange={setListSearch}
              placeholder="Search by invoice number, table, or customer..."
            />
          </div>
          <DataTable<InvoiceRecord>
            rowKey={(r) => r.id}
            rows={rows}
            emptyMessage="No invoices recorded yet."
            columns={[
              {
                key: 'num',
                header: 'Invoice #',
                render: (r) => (
                  <div>
                    <span className="font-mono font-bold text-foreground">{r.invoiceNumber}</span>
                    <div className="text-[11px] text-muted-foreground">
                      {r.tableLabelSnapshot || r.billingMode}
                    </div>
                  </div>
                ),
              },
              {
                key: 'status',
                header: 'Document / Settlement',
                render: (r) => (
                  <div className="flex flex-wrap gap-1">
                    <InvoiceStatusBadge status={r.status} />
                    <SettlementStatusBadge status={r.settlementStatus} />
                  </div>
                ),
              },
              {
                key: 'total',
                header: 'Total',
                align: 'right',
                render: (r) => (
                  <span className="font-mono font-semibold">
                    {formatCurrencyFromPaise(r.totalPaise, currency)}
                  </span>
                ),
              },
              {
                key: 'outstanding',
                header: 'Due',
                align: 'right',
                render: (r) => (
                  <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                    {formatCurrencyFromPaise(r.outstandingPaise, currency)}
                  </span>
                ),
              },
              {
                key: 'open',
                header: 'Open',
                align: 'right',
                render: (r) => (
                  <Button size="sm" onClick={() => navigate(`/billing/invoices/${r.id}`)}>
                    Manage & Pay
                  </Button>
                ),
              },
            ]}
          />
        </BentoCard>
      </div>
    );
  }

  if (!activeInvoice) {
    return (
      <EmptyState
        title="Invoice not found"
        description="This invoice may belong to another restaurant or could not be loaded."
        action={<Button onClick={() => navigate('/billing/invoices')}>All Invoices</Button>}
      />
    );
  }

  const invoicePayments = bundle.payments.filter((p) => p.invoiceId === activeInvoice.id);
  const invoiceAttempts = bundle.paymentAttempts.filter((a) => a.invoiceId === activeInvoice.id);
  const latestOpenAttempt =
    activeAttempt ??
    (() => {
      const a = invoiceAttempts.find((x) => x.status === 'AWAITING_VERIFICATION' || x.status === 'PENDING');
      return a && a.upiUri
        ? {
            id: a.id,
            transactionRef: a.transactionRef,
            upiUri: a.upiUri,
            amountPaise: a.amountPaise,
            expiresAt: a.expiresAt ?? '',
          }
        : null;
    })();

  const payAmountPaise = Math.max(0, Math.round((Number(payAmountRupees || 0) || 0) * 100));
  const tenderedPaise = Math.max(0, Math.round((Number(tenderedRupees || 0) || 0) * 100));
  const cashCalc = calculateCashChange(payAmountPaise, tenderedPaise);

  const tpl = bundle.receiptTemplates.find((t) => t.format === printFormat);
  const canAcceptUpi = bundle.paymentSettings?.acceptUpi ?? true;
  const canAcceptCash = bundle.paymentSettings?.acceptCash ?? true;
  const canAcceptCard = bundle.paymentSettings?.acceptCard ?? true;
  const canAcceptOther = bundle.paymentSettings?.acceptOther ?? false;

  const isCollectible =
    activeInvoice.status !== 'DRAFT' &&
    activeInvoice.status !== 'VOID' &&
    activeInvoice.settlementStatus !== 'REFUNDED' &&
    activeInvoice.outstandingPaise > 0;

  const handleGenerateUpiQr = async () => {
    try {
      const res = await mutations.initiateUpiAttempt.mutateAsync({
        invoiceId: activeInvoice.id,
        splitId: selectedSplitId || null,
        notes: 'Cashier initiated Dynamic UPI QR',
      });
      setActiveAttempt({
        id: res.id,
        transactionRef: res.transaction_ref,
        upiUri: res.upi_uri,
        amountPaise: res.amount_paise,
        expiresAt: res.expires_at,
      });
      setUpiUtrInput('');
      setToast({
        title: 'Dynamic UPI QR ready',
        desc: 'Ask guest to scan & pay. Confirm the payment below after checking UTR/credit.',
        tone: 'info',
      });
    } catch (err) {
      setToast({
        title: 'Unable to generate UPI QR',
        desc: err instanceof Error ? err.message : 'Check Merchant UPI ID configuration.',
        tone: 'error',
      });
    }
  };

  const handleConfirmPayment = async () => {
    if (!canConfirmPay) return;
    if (payAmountPaise <= 0) {
      setToast({ title: 'Enter valid payment amount', tone: 'warning' });
      return;
    }
    if (payMethod === 'UPI' && upiUtrInput.trim().length < 6) {
      setToast({
        title: 'UTR / Bank Reference Required',
        desc: 'Enter the verified 6+ character UPI UTR / transaction reference.',
        tone: 'warning',
      });
      return;
    }
    if (payMethod === 'CASH' && !cashCalc.isValid) {
      setToast({
        title: 'Insufficient cash tendered',
        desc: `Short by ${formatCurrencyFromPaise(cashCalc.shortfallPaise, currency)}.`,
        tone: 'warning',
      });
      return;
    }

    try {
      await mutations.confirmPayment.mutateAsync({
        invoiceId: activeInvoice.id,
        splitId: selectedSplitId || null,
        attemptId: payMethod === 'UPI' ? latestOpenAttempt?.id ?? null : null,
        method: payMethod,
        amountPaise: payAmountPaise,
        cashTenderedPaise: payMethod === 'CASH' ? tenderedPaise : null,
        cashRegisterSessionId: payMethod === 'CASH' ? selectedRegisterSessionId || null : null,
        referenceNumber:
          payMethod === 'UPI'
            ? upiUtrInput.trim()
            : payMethod === 'CARD' || payMethod === 'OTHER'
              ? cardRefInput.trim() || null
              : null,
        externalTerminalRef: payMethod === 'CARD' ? cardRefInput.trim() || null : null,
        notes: payNotes.trim() || null,
        idempotencyKey: `pay_${activeInvoice.id}_${payMethod}_${Date.now()}`,
      });
      setUpiUtrInput('');
      setCardRefInput('');
      setPayNotes('');
      setActiveAttempt(null);
      setToast({
        title: `${payMethod} payment confirmed`,
        desc: `${formatCurrencyFromPaise(payAmountPaise, currency)} recorded cleanly in ledger.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Payment recording failed',
        desc: err instanceof Error ? err.message : 'Unable to confirm payment.',
        tone: 'error',
      });
    }
  };

  const handleSaveSplits = async () => {
    try {
      if (splitMode === 'EQUAL') {
        const splits = computeEqualSplits(
          {
            subtotalPaise: activeInvoice.subtotalPaise,
            taxPaise: activeInvoice.taxPaise,
            discountPaise: activeInvoice.discountPaise,
            roundOffPaise: activeInvoice.roundOffPaise,
            totalPaise: activeInvoice.totalPaise,
          },
          equalGuestCount
        );
        await mutations.configureInvoiceSplits.mutateAsync({
          invoiceId: activeInvoice.id,
          splitMode: 'EQUAL',
          splits: splits.map((s) => ({ ...s })),
        });
      } else {
        const splits = customSplitRows.map((row, idx) => ({
          label: row.label.trim() || `Share ${idx + 1}`,
          allocatedTotalPaise: Math.max(0, Math.round((Number(row.rupees || 0) || 0) * 100)),
        }));
        await mutations.configureInvoiceSplits.mutateAsync({
          invoiceId: activeInvoice.id,
          splitMode: 'CUSTOM_AMOUNT',
          splits,
        });
      }
      setSplitModalOpen(false);
      setToast({ title: 'Split billing configured', desc: 'Collect each split share independently.', tone: 'success' });
    } catch (err) {
      setToast({
        title: 'Unable to configure split bill',
        desc: err instanceof Error ? err.message : 'Split sum must match invoice total.',
        tone: 'error',
      });
    }
  };

  const handleVoidInvoice = async () => {
    try {
      await mutations.voidInvoice.mutateAsync({
        invoiceId: activeInvoice.id,
        reason: voidReason.trim(),
      });
      setVoidModalOpen(false);
      setVoidReason('');
      setToast({ title: `${activeInvoice.invoiceNumber} voided`, tone: 'info' });
    } catch (err) {
      setToast({
        title: 'Cannot void invoice',
        desc: err instanceof Error ? err.message : 'Confirmed payments require refund + credit note instead.',
        tone: 'error',
      });
    }
  };

  const handleGenerateShareLink = async () => {
    try {
      const res = await mutations.regenerateReceiptLink.mutateAsync(activeInvoice.id);
      const origin =
        typeof window !== 'undefined'
          ? window.location.origin.replace(':3000', ':3001')
          : 'https://restropilot.example';
      const url = `${origin}/receipt/${res.receiptToken}`;
      setShareReceiptUrl(url);
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      }
      setToast({
        title: 'Expiring digital receipt link copied',
        desc: `Valid until ${new Date(res.expiresAt).toLocaleString()}`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Unable to generate receipt link',
        desc: err instanceof Error ? err.message : 'Try again.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <BillingStudioHeader
        restaurantName={bundle.taxConfig.restaurantName}
        title={`Invoice ${activeInvoice.invoiceNumber}`}
        description={`${activeInvoice.tableLabelSnapshot || activeInvoice.billingMode} · Finalized GST Tax Invoice & Payment Desk`}
        realtimeState={bundleQuery.realtimeState}
        actions={
          <div className="flex flex-wrap gap-2">
            {activeInvoice.status === 'DRAFT' && activeInvoice.sessionId && canCreateInvoice ? (
              <Button
                size="sm"
                onClick={async () => {
                  try {
                    await mutations.prepareOrFinalizeInvoice.mutateAsync({
                      action: 'FINALIZE',
                      invoiceId: activeInvoice.id,
                      sessionId: activeInvoice.sessionId,
                    });
                    setToast({ title: 'Draft promoted to Finalized Tax Invoice', tone: 'success' });
                  } catch (err) {
                    setToast({
                      title: 'Promotion failed',
                      desc: err instanceof Error ? err.message : 'Error finalizing draft.',
                      tone: 'error',
                    });
                  }
                }}
              >
                Promote Draft to Finalized
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void downloadInvoicePdf({ restaurantName: bundle.taxConfig.restaurantName, currency, invoice: activeInvoice, payments: invoicePayments })}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              A4 PDF
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={mutations.printReceipt.isPending}
              onClick={async () => {
                await mutations.printReceipt.mutateAsync({
                  invoiceId: activeInvoice.id,
                  restaurantName: bundle.taxConfig.restaurantName,
                  invoiceNumber: activeInvoice.invoiceNumber,
                  format: printFormat,
                  totalPaise: activeInvoice.totalPaise,
                  settlementStatus: activeInvoice.settlementStatus,
                });
              }}
            >
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              Print ({printFormat})
            </Button>
            {canVoid &&
            activeInvoice.status !== 'VOID' &&
            activeInvoice.paidPaise === 0 ? (
              <Button size="sm" variant="destructive" onClick={() => setVoidModalOpen(true)}>
                <Ban className="mr-1.5 h-3.5 w-3.5" />
                Void
              </Button>
            ) : null}
          </div>
        }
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

      <div className="grid gap-6 xl:grid-cols-[1fr_440px]">
        {/* Left: Settlement Controls, Dynamic UPI QR, Split Billing & Ledger */}
        <div className="space-y-5">
          <BentoCard
            title="Settlement & Split Summary"
            description="Tax totals, confirmed payments, and split share targets"
            action={
              isCollectible && activeInvoice.paidPaise === 0 ? (
                <Button size="sm" variant="outline" onClick={() => setSplitModalOpen(true)}>
                  <Split className="mr-1.5 h-3.5 w-3.5" />
                  Split Bill
                </Button>
              ) : null
            }
          >
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border p-3">
                <p className="text-[11px] text-muted-foreground">Status</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  <InvoiceStatusBadge status={activeInvoice.status} />
                  <SettlementStatusBadge status={activeInvoice.settlementStatus} />
                </div>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-[11px] text-muted-foreground">Grand Total</p>
                <p className="mt-1 font-mono text-lg font-bold">
                  {formatCurrencyFromPaise(activeInvoice.totalPaise, currency)}
                </p>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-[11px] text-muted-foreground">Confirmed Paid</p>
                <p className="mt-1 font-mono text-lg font-bold text-emerald-600">
                  {formatCurrencyFromPaise(activeInvoice.paidPaise, currency)}
                </p>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-[11px] text-muted-foreground">Balance Due</p>
                <p className="mt-1 font-mono text-lg font-bold text-amber-600">
                  {formatCurrencyFromPaise(activeInvoice.outstandingPaise, currency)}
                </p>
              </div>
            </div>

            {activeInvoice.splits.length > 0 ? (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-bold uppercase text-muted-foreground">
                  Configured Split Shares ({activeInvoice.splits[0]?.splitMode})
                </p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {activeInvoice.splits.map((s) => {
                    const remaining = Math.max(0, s.allocatedTotalPaise - s.paidPaise);
                    const isSelected = selectedSplitId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={s.status === 'PAID'}
                        onClick={() => setSelectedSplitId(isSelected ? '' : s.id)}
                        className={`rounded-xl border p-2.5 text-left text-xs transition-all ${
                          s.status === 'PAID'
                            ? 'border-emerald-500/40 bg-emerald-500/5 opacity-75'
                            : isSelected
                              ? 'border-primary bg-primary/10'
                              : 'border-border hover:border-primary/40'
                        }`}
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span>{s.label}</span>
                          <span>{s.status}</span>
                        </div>
                        <div className="mt-1 font-mono text-muted-foreground">
                          Share: {formatCurrencyFromPaise(s.allocatedTotalPaise, currency)} · Due:{' '}
                          <strong className="text-foreground">
                            {formatCurrencyFromPaise(remaining, currency)}
                          </strong>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </BentoCard>

          {isCollectible ? (
            <BentoCard
              title="Collect & Verify Payment"
              description="Accept single, partial, or mixed UPI / Cash / Card payments manually verified by staff"
            >
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { id: 'UPI' as const, label: 'Direct UPI QR', enabled: canAcceptUpi, Icon: QrCode },
                    { id: 'CASH' as const, label: 'Cash Drawer', enabled: canAcceptCash, Icon: Banknote },
                    { id: 'CARD' as const, label: 'Card POS', enabled: canAcceptCard, Icon: CreditCard },
                    {
                      id: 'OTHER' as const,
                      label: bundle.paymentSettings?.otherMethodLabel || 'Other',
                      enabled: canAcceptOther,
                      Icon: Wallet,
                    },
                  ]
                    .filter((m) => m.enabled)
                    .map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPayMethod(m.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all ${
                          payMethod === m.id
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card hover:border-primary/40'
                        }`}
                      >
                        <m.Icon className="h-3.5 w-3.5" />
                        {m.label}
                      </button>
                    ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <BillingField
                    label="Payment Amount (₹)"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={payAmountRupees}
                    onChange={(e) => setPayAmountRupees(e.target.value)}
                  />
                  <BillingField
                    label="Staff Note (Optional)"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Verified by front desk..."
                  />
                </div>

                {payMethod === 'UPI' ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">
                        Payee: <strong>{bundle.paymentSettings?.merchantPayeeName || 'Not set'}</strong> (
                        <span className="font-mono">{bundle.paymentSettings?.merchantUpiId || 'Configure in Settings'}</span>)
                      </p>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={mutations.initiateUpiAttempt.isPending}
                        onClick={() => void handleGenerateUpiQr()}
                      >
                        <QrCode className="mr-1.5 h-3.5 w-3.5" />
                        {mutations.initiateUpiAttempt.isPending
                          ? 'Generating…'
                          : latestOpenAttempt
                            ? 'Refresh Dynamic QR'
                            : 'Generate Dynamic UPI QR'}
                      </Button>
                    </div>

                    {latestOpenAttempt ? (
                      <UpiQrPaymentCard
                        payeeName={bundle.paymentSettings?.merchantPayeeName || bundle.taxConfig.restaurantName}
                        upiId={bundle.paymentSettings?.merchantUpiId || ''}
                        amountPaise={latestOpenAttempt.amountPaise}
                        currency={currency}
                        transactionRef={latestOpenAttempt.transactionRef}
                        upiUri={latestOpenAttempt.upiUri}
                        invoiceNumber={activeInvoice.invoiceNumber}
                        expiresAt={latestOpenAttempt.expiresAt}
                        instructions={bundle.paymentSettings?.paymentInstructions}
                      />
                    ) : null}

                    <BillingField
                      label="Verified UPI UTR / Transaction Reference (Required to Settle)"
                      value={upiUtrInput}
                      onChange={(e) => setUpiUtrInput(e.target.value)}
                      placeholder="Enter 12-digit UTR / UPI reference from merchant app"
                    />
                  </div>
                ) : null}

                {payMethod === 'CASH' ? (
                  <div className="grid gap-3 rounded-xl border bg-muted/20 p-3 sm:grid-cols-3">
                    <BillingField
                      label="Cash Tendered (₹)"
                      type="number"
                      min="0"
                      step="0.01"
                      value={tenderedRupees}
                      onChange={(e) => setTenderedRupees(e.target.value)}
                    />
                    <SelectControl
                      label="Cash Register Drawer"
                      value={selectedRegisterSessionId}
                      onChange={(e) => setSelectedRegisterSessionId(e.target.value)}
                      options={[
                        { value: '', label: 'No register linked (if allowed)' },
                        ...openRegisterSessions.map((rs) => ({
                          value: rs.id,
                          label: `Open Drawer (${formatCurrencyFromPaise(rs.expectedClosingPaise, currency)})`,
                        })),
                      ]}
                    />
                    <div className="flex flex-col justify-center rounded-xl border bg-card px-3 py-2">
                      <span className="text-[11px] text-muted-foreground">
                        {cashCalc.isValid ? 'Change Return' : 'Shortfall'}
                      </span>
                      <span
                        className={`font-mono text-base font-bold ${
                          cashCalc.isValid ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {formatCurrencyFromPaise(
                          cashCalc.isValid ? cashCalc.changePaise : cashCalc.shortfallPaise,
                          currency
                        )}
                      </span>
                    </div>
                  </div>
                ) : null}

                {(payMethod === 'CARD' || payMethod === 'OTHER') ? (
                  <BillingField
                    label={payMethod === 'CARD' ? 'Card Terminal RRN / Approval Code' : 'Payment Reference'}
                    value={cardRefInput}
                    onChange={(e) => setCardRefInput(e.target.value)}
                    placeholder="Terminal slip / bank reference"
                  />
                ) : null}

                <Button
                  className="w-full"
                  disabled={!canConfirmPay || mutations.confirmPayment.isPending}
                  onClick={() => void handleConfirmPayment()}
                >
                  <CheckCircle2 className="mr-1.5 h-4 w-4" />
                  {mutations.confirmPayment.isPending
                    ? 'Confirming…'
                    : `Confirm ${payMethod} Payment (${formatCurrencyFromPaise(payAmountPaise, currency)})`}
                </Button>
              </div>
            </BentoCard>
          ) : null}

          <BentoCard
            title="Confirmed Payment Ledger"
            description="All settled payments and receipts attached to this invoice"
          >
            {invoicePayments.length === 0 ? (
              <p className="text-xs text-muted-foreground">No confirmed payments yet.</p>
            ) : (
              <div className="space-y-2">
                {invoicePayments.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PaymentMethodBadge method={p.method} />
                        <PaymentRecordStatusBadge status={p.status} />
                        {p.referenceNumber ? (
                          <span className="font-mono text-muted-foreground">
                            Ref: {p.referenceNumber}
                          </span>
                        ) : null}
                      </div>
                      {p.changeGivenPaise ? (
                        <p className="text-muted-foreground">
                          Tendered {formatCurrencyFromPaise(p.cashTenderedPaise ?? 0, currency)} ·
                          Change {formatCurrencyFromPaise(p.changeGivenPaise, currency)}
                        </p>
                      ) : null}
                    </div>
                    <span className="font-mono text-sm font-bold">
                      {formatCurrencyFromPaise(p.amountPaise, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </BentoCard>

          <BentoCard
            title="Digital Receipt Link"
            description="Share an expiring, single-invoice receipt link with the guest (no internal data exposed)"
            action={
              <Button
                size="sm"
                variant="secondary"
                disabled={mutations.regenerateReceiptLink.isPending}
                onClick={() => void handleGenerateShareLink()}
              >
                <Link2 className="mr-1.5 h-3.5 w-3.5" />
                Generate & Copy Share Link
              </Button>
            }
          >
            {shareReceiptUrl ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/25 p-3 text-xs">
                <span className="min-w-0 flex-1 truncate font-mono">{shareReceiptUrl}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void navigator.clipboard?.writeText(shareReceiptUrl)}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Your receipt from ${bundle.taxConfig.restaurantName}: ${shareReceiptUrl}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold hover:bg-muted"
                >
                  WhatsApp <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Receipt links expire automatically after{' '}
                {bundle.billingSettings?.receiptLinkTtlHours ?? 72} hours and can be rotated anytime.
              </p>
            )}
          </BentoCard>
        </div>

        {/* Right: Print Format Switcher & Live Thermal / A4 Receipt Document */}
        <BentoCard
          title="Thermal & A4 Receipt Preview"
          description="Live document state matches server invoice & GST snapshot"
          className="h-fit"
          action={
            <div className="inline-flex rounded-xl border bg-muted/40 p-0.5 text-xs">
              {(['58mm', '80mm', 'A4'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setPrintFormat(fmt)}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    printFormat === fmt ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          }
        >
          <ReceiptDocumentView
            restaurantName={bundle.taxConfig.restaurantName}
            currency={currency}
            format={printFormat}
            invoice={activeInvoice}
            payments={invoicePayments}
            receiptHeader={tpl?.headerText}
            receiptFooter={tpl?.footerText}
            showLogo={tpl?.showLogo ?? true}
            showGstin={tpl?.showGstin ?? true}
            showHsnSac={tpl?.showHsnSac ?? true}
            showCashierName={tpl?.showCashierName ?? true}
            showTableLabel={tpl?.showTableLabel ?? true}
            showUpiQrWhenUnpaid={tpl?.showUpiQrWhenUnpaid ?? true}
          />
        </BentoCard>
      </div>

      {/* Split Modal */}
      <ResponsiveModal
        open={splitModalOpen}
        onClose={() => setSplitModalOpen(false)}
        title="Configure Invoice Split Shares"
        description={`Invoice ${activeInvoice.invoiceNumber} · Total ${formatCurrencyFromPaise(activeInvoice.totalPaise, currency)}`}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setSplitModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={mutations.configureInvoiceSplits.isPending}
              onClick={() => void handleSaveSplits()}
            >
              {mutations.configureInvoiceSplits.isPending ? 'Saving…' : 'Save Split Shares'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSplitMode('EQUAL')}
              className={`rounded-xl border py-2 text-xs font-bold ${
                splitMode === 'EQUAL' ? 'border-primary bg-primary/10 text-primary' : 'border-border'
              }`}
            >
              Equal Split
            </button>
            <button
              type="button"
              onClick={() => setSplitMode('CUSTOM_AMOUNT')}
              className={`rounded-xl border py-2 text-xs font-bold ${
                splitMode === 'CUSTOM_AMOUNT'
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border'
              }`}
            >
              Custom Amounts
            </button>
          </div>

          {splitMode === 'EQUAL' ? (
            <BillingField
              label="Number of Guests / Equal Shares"
              type="number"
              min={2}
              max={20}
              value={equalGuestCount}
              onChange={(e) => setEqualGuestCount(Math.max(2, Math.min(20, Number(e.target.value) || 2)))}
            />
          ) : (
            <div className="space-y-2">
              {customSplitRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2">
                  <Input
                    value={row.label}
                    onChange={(e) =>
                      setCustomSplitRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r))
                      )
                    }
                    placeholder={`Share ${idx + 1}`}
                  />
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.rupees}
                    onChange={(e) =>
                      setCustomSplitRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, rupees: e.target.value } : r))
                      )
                    }
                    placeholder="Amount ₹"
                  />
                </div>
              ))}
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setCustomSplitRows((prev) => [
                    ...prev,
                    { label: `Share ${prev.length + 1}`, rupees: '' },
                  ])
                }
              >
                + Add Share Row
              </Button>
            </div>
          )}
        </div>
      </ResponsiveModal>

      {/* Void Modal */}
      <ResponsiveModal
        open={voidModalOpen}
        onClose={() => setVoidModalOpen(false)}
        title={`Void ${activeInvoice.invoiceNumber}`}
        description="Only unpaid invoices can be voided. Finalized numbers are never reused."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setVoidModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={voidReason.trim().length < 4 || mutations.voidInvoice.isPending}
              onClick={() => void handleVoidInvoice()}
            >
              {mutations.voidInvoice.isPending ? 'Voiding…' : 'Confirm Void Invoice'}
            </Button>
          </>
        }
      >
        <BillingField
          label="Audit Reason for Voiding"
          value={voidReason}
          onChange={(e) => setVoidReason(e.target.value)}
          placeholder="Wrong table or guest cancelled before payment"
        />
      </ResponsiveModal>
    </div>
  );
}
