import * as React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Lock,
  Plus,
  Receipt,
  ShieldAlert,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { INDIAN_GST_STATE_CODES, type DiscountValueType } from '@restropilot/types';
import {
  calculateInvoicePreview,
  formatCurrencyFromPaise,
  isDiscountApprovalRequired,
} from '@restropilot/utils';
import {
  BentoCard,
  Button,
  EmptyState,
  ErrorState,
  InvoiceStatusBadge,
  ResponsiveModal,
  SelectControl,
  SettlementStatusBadge,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import {
  BillingField,
  BillingStudioHeader,
} from '../../components/billing/BillingStudioHeader';
import { useBillingCommandBundle, useBillingMutations } from '../../hooks/useBillingData';

export function TableBillingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const permissions = usePermissions();
  const bundleQuery = useBillingCommandBundle();
  const mutations = useBillingMutations();

  const canCreate = hasPermission(permissions, 'invoice.create');
  const canApplyDiscount = hasPermission(permissions, 'billing.discount.apply');
  const canApproveDiscount = hasPermission(permissions, 'billing.discount.approve');
  const canManagerOverride = hasPermission(permissions, 'billing.invoice.void');

  const [selectedSessionId, setSelectedSessionId] = React.useState<string>('');
  const [billingModeChoice, setBillingModeChoice] = React.useState<'COMBINED' | 'PARTIAL'>('COMBINED');
  const [selectedQuantities, setSelectedQuantities] = React.useState<Record<string, number>>({});
  const [selectedCustomerId, setSelectedCustomerId] = React.useState<string>('');
  const [customerName, setCustomerName] = React.useState('');
  const [customerPhone, setCustomerPhone] = React.useState('');
  const [customerGstin, setCustomerGstin] = React.useState('');
  const [placeOfSupplyState, setPlaceOfSupplyState] = React.useState('');
  const [discType, setDiscType] = React.useState<DiscountValueType>('PERCENTAGE');
  const [discValueRaw, setDiscValueRaw] = React.useState('');
  const [discReason, setDiscReason] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [releaseModalOpen, setReleaseModalOpen] = React.useState(false);
  const [overrideUnpaid, setOverrideUnpaid] = React.useState(false);
  const [overrideReason, setOverrideReason] = React.useState('');
  const [toast, setToast] = React.useState<{
    title: string;
    desc?: string;
    tone: 'success' | 'error' | 'info' | 'warning';
  } | null>(null);

  const bundle = bundleQuery.data;
  const sessions = React.useMemo(
    () => bundle?.billableSessions ?? [],
    [bundle?.billableSessions]
  );

  React.useEffect(() => {
    const paramSession = searchParams.get('session');
    if (paramSession && sessions.some((s) => s.sessionId === paramSession)) {
      setSelectedSessionId(paramSession);
      return;
    }
    if (!selectedSessionId && sessions.length > 0) {
      const requested = sessions.find((s) => s.hasPendingBillRequest);
      setSelectedSessionId((requested ?? sessions[0])!.sessionId);
    }
  }, [searchParams, selectedSessionId, sessions]);

  const activeSession = React.useMemo(
    () => sessions.find((s) => s.sessionId === selectedSessionId) ?? null,
    [sessions, selectedSessionId]
  );

  React.useEffect(() => {
    if (!activeSession) {
      setSelectedQuantities({});
      return;
    }
    const next: Record<string, number> = {};
    for (const item of activeSession.unbilledItems) {
      next[item.id] = item.remainingQuantity;
    }
    setSelectedQuantities(next);
  }, [activeSession]);

  React.useEffect(() => {
    if (bundle?.taxConfig.supplierStateCode && !placeOfSupplyState) {
      setPlaceOfSupplyState(bundle.taxConfig.supplierStateCode);
    }
  }, [bundle?.taxConfig.supplierStateCode, placeOfSupplyState]);

  const sessionInvoices = React.useMemo(
    () =>
      (bundle?.invoices ?? []).filter(
        (i) => i.sessionId === activeSession?.sessionId && i.status !== 'VOID'
      ),
    [bundle?.invoices, activeSession?.sessionId]
  );

  const hasUnsettledInvoices = sessionInvoices.some(
    (i) => i.settlementStatus === 'UNPAID' || i.settlementStatus === 'PARTIALLY_PAID'
  );
  const canCloseSafely =
    Boolean(activeSession) &&
    activeSession!.unbilledItems.length === 0 &&
    !hasUnsettledInvoices;

  const billPreviewCalc = React.useMemo(() => {
    if (!activeSession || !bundle) return null;
    const chosenLines = activeSession.unbilledItems
      .map((item) => {
        const qty =
          billingModeChoice === 'COMBINED'
            ? item.remainingQuantity
            : Math.min(item.remainingQuantity, Math.max(0, selectedQuantities[item.id] ?? 0));
        return qty > 0
          ? {
              id: item.id,
              itemName: item.itemName,
              hsnSacCode: bundle.taxConfig.defaultHsnSac,
              unitPricePaise: item.unitPricePaise,
              quantity: qty,
              taxRateBps: item.taxRateBps,
            }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (chosenLines.length === 0) return null;
    const rawNum = Number(discValueRaw || 0);
    const parsedDiscValue =
      Number.isFinite(rawNum) && rawNum > 0
        ? discType === 'FIXED_PAISE'
          ? Math.round(rawNum * 100)
          : rawNum
        : 0;

    return calculateInvoicePreview({
      lines: chosenLines,
      gstEnabled: bundle.taxConfig.gstEnabled,
      taxInclusive: bundle.taxConfig.taxInclusive,
      supplierStateCode: bundle.taxConfig.supplierStateCode,
      placeOfSupplyStateCode: placeOfSupplyState || bundle.taxConfig.supplierStateCode,
      serviceChargeBps: bundle.taxConfig.serviceChargeBps,
      roundingMode: bundle.taxConfig.invoiceRoundingMode,
      defaultHsnSac: bundle.taxConfig.defaultHsnSac,
      invoiceDiscount:
        parsedDiscValue > 0 ? { valueType: discType, value: parsedDiscValue } : null,
    });
  }, [activeSession, billingModeChoice, bundle, discType, discValueRaw, placeOfSupplyState, selectedQuantities]);

  if (bundleQuery.isLoading) return <SkeletonLoader lines={8} />;
  if (bundleQuery.error || !bundle) {
    return (
      <ErrorState
        title="Unable to load Session Billing"
        description="Failed to synchronize active dining sessions."
        onRetry={() => void bundleQuery.refetch()}
      />
    );
  }

  const needsDiscountApproval = Boolean(
    billPreviewCalc &&
      isDiscountApprovalRequired({
        grossSubtotalPaise: billPreviewCalc.grossSubtotalPaise,
        totalDiscountPaise: billPreviewCalc.totalDiscountPaise,
        maxCashierDiscountPct: bundle.billingSettings?.maxCashierDiscountPct ?? 10,
        maxCashierDiscountPaise: bundle.billingSettings?.maxCashierDiscountPaise ?? 50000,
        requireManagerApprovalAboveLimit:
          bundle.billingSettings?.requireManagerApprovalAboveLimit ?? true,
      })
  );

  const handleGenerateInvoice = async (action: 'DRAFT' | 'FINALIZE') => {
    if (!activeSession) return;
    if (!canCreate) {
      setToast({ title: 'Permission denied', desc: 'Requires invoice.create permission', tone: 'error' });
      return;
    }

    const rawNum = Number(discValueRaw || 0);
    const invDiscountValue =
      Number.isFinite(rawNum) && rawNum > 0
        ? discType === 'FIXED_PAISE'
          ? Math.round(rawNum * 100)
          : rawNum
        : 0;

    if (invDiscountValue > 0 && discReason.trim().length < 2) {
      setToast({
        title: 'Discount reason required',
        desc: 'Please provide an audit reason before applying an invoice discount.',
        tone: 'warning',
      });
      return;
    }

    const selectedItems =
      billingModeChoice === 'PARTIAL'
        ? activeSession.unbilledItems
            .map((item) => ({
              orderItemId: item.id,
              quantity: Math.min(
                item.remainingQuantity,
                Math.max(0, selectedQuantities[item.id] ?? 0)
              ),
            }))
            .filter((x) => x.quantity > 0)
        : undefined;

    if (billingModeChoice === 'PARTIAL' && (!selectedItems || selectedItems.length === 0)) {
      setToast({
        title: 'Select at least one item',
        desc: 'Choose unbilled item quantities to include on this partial invoice.',
        tone: 'warning',
      });
      return;
    }

    try {
      const res = await mutations.prepareOrFinalizeInvoice.mutateAsync({
        action,
        sessionId: activeSession.sessionId,
        customerId: selectedCustomerId || null,
        customerName: customerName.trim() || null,
        customerPhone: customerPhone.trim() || null,
        customerGstin: customerGstin.trim().toUpperCase() || null,
        placeOfSupplyStateCode: placeOfSupplyState || null,
        invoiceDiscountType: discType,
        invoiceDiscountValue: invDiscountValue,
        invoiceDiscountReason: discReason.trim() || null,
        notes: notes.trim() || null,
        idempotencyKey: `bill_${activeSession.sessionId}_${Date.now()}`,
        ...(selectedItems ? { selectedItems } : {}),
      });
      const createdId = String((res.invoice as { id?: string })?.id ?? '');
      const createdNum = String((res.invoice as { invoice_number?: string })?.invoice_number ?? 'Invoice');
      setToast({
        title: action === 'FINALIZE' ? `Finalized ${createdNum}` : `Saved Draft ${createdNum}`,
        desc: 'Snapshot tax invoice and digital receipt link created safely.',
        tone: 'success',
      });
      setDiscValueRaw('');
      setDiscReason('');
      if (createdId && action === 'FINALIZE') {
        navigate(`/billing/invoices/${createdId}`);
      }
    } catch (err) {
      setToast({
        title: 'Failed to create invoice',
        desc: err instanceof Error ? err.message : 'Unable to generate session invoice.',
        tone: 'error',
      });
    }
  };

  const handleCloseSession = async () => {
    if (!activeSession) return;
    try {
      await mutations.closeSettledSession.mutateAsync({
        sessionId: activeSession.sessionId,
        releaseTableStatus: 'CLEANING',
        overrideUnpaid,
        overrideReason: overrideUnpaid ? overrideReason.trim() : null,
      });
      setReleaseModalOpen(false);
      setOverrideUnpaid(false);
      setOverrideReason('');
      setToast({
        title: `Session closed (${activeSession.tableLabel})`,
        desc: 'Table moved to Cleaning status.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Unable to close session',
        desc: err instanceof Error ? err.message : 'Settlement verification failed.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <BillingStudioHeader
        restaurantName={bundle.taxConfig.restaurantName}
        title="Table & Dining Session Billing"
        description="Prevent double-billing across rounds, combine orders into GST tax invoices, or split partial items"
        realtimeState={bundleQuery.realtimeState}
        unpaidCount={
          bundle.invoices.filter(
            (i) => i.status !== 'VOID' && i.status !== 'DRAFT' && i.settlementStatus !== 'PAID'
          ).length
        }
        billRequestCount={sessions.filter((s) => s.hasPendingBillRequest).length}
        actions={
          <Button size="sm" onClick={() => navigate('/billing/pos')}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Smart POS
          </Button>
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

      {sessions.length === 0 ? (
        <EmptyState
          title="No active dining or counter sessions awaiting billing"
          description="Create a dine-in or counter order in Smart POS or Table Sessions to prepare an invoice."
          action={<Button onClick={() => navigate('/billing/pos')}>Open Smart POS</Button>}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
          <BentoCard
            title="Active Sessions"
            description="Prioritizing pending guest bill requests"
            className="h-fit"
          >
            <div className="space-y-2.5">
              {sessions.map((s) => {
                const selected = s.sessionId === activeSession?.sessionId;
                return (
                  <button
                    key={s.sessionId}
                    type="button"
                    onClick={() => setSelectedSessionId(s.sessionId)}
                    className={`w-full rounded-xl border p-3 text-left transition-all ${
                      selected
                        ? 'border-primary bg-primary/10 shadow-subtle'
                        : 'border-border/80 bg-card hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{s.tableLabel}</span>
                      {s.hasPendingBillRequest ? (
                        <StatusBadge label="Bill Requested" tone="ember" pulse />
                      ) : (
                        <StatusBadge label={s.sessionKind} tone="info" dot={false} />
                      )}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        {s.unbilledItems.length} unbilled line(s) · {s.billableOrdersCount} order(s)
                      </span>
                      <span className="font-mono font-semibold text-foreground">
                        {formatCurrencyFromPaise(s.totalEstimatedPaise, bundle.taxConfig.currency)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </BentoCard>

          {activeSession ? (
            <div className="space-y-5">
              <BentoCard
                title={`${activeSession.tableLabel} (${activeSession.sessionCode || 'Active Session'})`}
                description={`${activeSession.guestCount} guest(s) · Mode: ${activeSession.sessionKind}`}
                action={
                  <div className="flex flex-wrap gap-2">
                    {bundle.billingSettings?.allowPartialSessionInvoices ? (
                      <div className="inline-flex rounded-xl border bg-muted/40 p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setBillingModeChoice('COMBINED')}
                          className={`rounded-lg px-2.5 py-1 font-semibold ${
                            billingModeChoice === 'COMBINED'
                              ? 'bg-card text-foreground shadow-xs'
                              : 'text-muted-foreground'
                          }`}
                        >
                          Combined Bill
                        </button>
                        <button
                          type="button"
                          onClick={() => setBillingModeChoice('PARTIAL')}
                          className={`rounded-lg px-2.5 py-1 font-semibold ${
                            billingModeChoice === 'PARTIAL'
                              ? 'bg-card text-foreground shadow-xs'
                              : 'text-muted-foreground'
                          }`}
                        >
                          Select Quantities
                        </button>
                      </div>
                    ) : null}
                    <Button
                      size="sm"
                      variant={canCloseSafely ? 'default' : 'secondary'}
                      onClick={() => setReleaseModalOpen(true)}
                    >
                      {canCloseSafely ? (
                        <>
                          <Unlock className="mr-1.5 h-3.5 w-3.5" />
                          Close Session & Release Table
                        </>
                      ) : (
                        <>
                          <Lock className="mr-1.5 h-3.5 w-3.5" />
                          Session Settlement Guard
                        </>
                      )}
                    </Button>
                  </div>
                }
              >
                {activeSession.unbilledItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                    <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
                    All ordered quantities in this session have already been included on active
                    invoices below. Duplicate billing is blocked.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="overflow-x-auto rounded-xl border">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b bg-muted/45 text-[11px] uppercase tracking-wider text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2.5">Item & Order</th>
                            <th className="px-3 py-2.5 text-center">Ordered / Billed</th>
                            <th className="px-3 py-2.5 text-center">Bill Qty</th>
                            <th className="px-3 py-2.5 text-right">Rate</th>
                            <th className="px-3 py-2.5 text-right">Tax</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {activeSession.unbilledItems.map((item) => {
                            const selectedQty =
                              billingModeChoice === 'COMBINED'
                                ? item.remainingQuantity
                                : selectedQuantities[item.id] ?? 0;
                            return (
                              <tr key={item.id}>
                                <td className="px-3 py-2.5">
                                  <div className="font-medium text-foreground">
                                    {item.itemName}
                                    {item.variantName ? ` (${item.variantName})` : ''}
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {item.orderNumber} · {item.orderStatus}
                                    {item.addonsSummary.length > 0
                                      ? ` · +${item.addonsSummary.map((a) => a.addonName).join(', ')}`
                                      : ''}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-center font-mono text-xs">
                                  {item.orderedQuantity} ordered / {item.alreadyBilledQuantity} billed
                                </td>
                                <td className="px-3 py-2.5 text-center">
                                  {billingModeChoice === 'COMBINED' ? (
                                    <span className="font-mono font-semibold">
                                      {item.remainingQuantity}
                                    </span>
                                  ) : (
                                    <input
                                      type="number"
                                      min={0}
                                      max={item.remainingQuantity}
                                      value={selectedQty}
                                      onChange={(e) =>
                                        setSelectedQuantities((prev) => ({
                                          ...prev,
                                          [item.id]: Math.max(
                                            0,
                                            Math.min(item.remainingQuantity, Number(e.target.value) || 0)
                                          ),
                                        }))
                                      }
                                      className="h-8 w-16 rounded-lg border bg-background px-2 text-center font-mono text-xs"
                                    />
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs">
                                  {formatCurrencyFromPaise(
                                    item.unitPricePaise,
                                    bundle.taxConfig.currency
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs">
                                  {(item.taxRateBps / 100).toFixed(1)}%
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                      <SelectControl
                        label="Saved Customer (Optional)"
                        value={selectedCustomerId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setSelectedCustomerId(id);
                          const c = bundle.customers.find((x) => x.id === id);
                          if (c) {
                            setCustomerName(c.fullName);
                            setCustomerPhone(c.phone ?? '');
                            setCustomerGstin(c.gstin ?? '');
                          }
                        }}
                        options={[
                          { value: '', label: 'Walk-in / Manual entry' },
                          ...bundle.customers.map((c) => ({
                            value: c.id,
                            label: `${c.fullName}${c.phone ? ` (${c.phone})` : ''}`,
                          })),
                        ]}
                      />
                      <BillingField
                        label="Customer Name"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Optional guest name"
                      />
                      <BillingField
                        label="Customer GSTIN (B2B)"
                        value={customerGstin}
                        onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                        placeholder="Optional 15-char GSTIN"
                      />
                      <SelectControl
                        label="Place of Supply State"
                        value={placeOfSupplyState}
                        onChange={(e) => setPlaceOfSupplyState(e.target.value)}
                        options={[
                          { value: '', label: 'Same as Restaurant (Intra-State)' },
                          ...INDIAN_GST_STATE_CODES.map((st) => ({
                            value: st.code,
                            label: `${st.code} — ${st.name}`,
                          })),
                        ]}
                      />
                    </div>

                    {canApplyDiscount ? (
                      <div className="grid gap-3 rounded-xl border bg-muted/20 p-3 md:grid-cols-4">
                        <SelectControl
                          label="Invoice Discount Type"
                          value={discType}
                          onChange={(e) => setDiscType(e.target.value as DiscountValueType)}
                          options={[
                            { value: 'PERCENTAGE', label: 'Percentage (%)' },
                            { value: 'FIXED_PAISE', label: 'Fixed Amount (₹)' },
                          ]}
                        />
                        <BillingField
                          label={discType === 'PERCENTAGE' ? 'Discount %' : 'Discount Amount (₹)'}
                          type="number"
                          min="0"
                          step="0.01"
                          value={discValueRaw}
                          onChange={(e) => setDiscValueRaw(e.target.value)}
                          placeholder="0"
                        />
                        <BillingField
                          label="Discount Reason"
                          value={discReason}
                          onChange={(e) => setDiscReason(e.target.value)}
                          placeholder="Comp / loyalty / manager discount"
                        />
                        <BillingField
                          label="Invoice Notes"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Optional footer note"
                        />
                      </div>
                    ) : null}

                    {needsDiscountApproval && !canApproveDiscount ? (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-400/50 bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                        <p>
                          Requested discount exceeds cashier threshold (
                          {bundle.billingSettings?.maxCashierDiscountPct ?? 10}% or{' '}
                          {formatCurrencyFromPaise(
                            bundle.billingSettings?.maxCashierDiscountPaise ?? 50000,
                            bundle.taxConfig.currency
                          )}
                          ). A Manager or Restaurant Admin must finalize this discount.
                        </p>
                      </div>
                    ) : null}

                    {billPreviewCalc ? (
                      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-4">
                        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
                          <div>
                            <span className="text-muted-foreground">Subtotal: </span>
                            <strong className="font-mono">
                              {formatCurrencyFromPaise(
                                billPreviewCalc.grossSubtotalPaise,
                                bundle.taxConfig.currency
                              )}
                            </strong>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Tax ({billPreviewCalc.supplyType}): </span>
                            <strong className="font-mono">
                              {formatCurrencyFromPaise(
                                billPreviewCalc.taxTotalPaise,
                                bundle.taxConfig.currency
                              )}
                            </strong>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Round Off: </span>
                            <strong className="font-mono">
                              {formatCurrencyFromPaise(
                                billPreviewCalc.roundOffPaise,
                                bundle.taxConfig.currency
                              )}
                            </strong>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Payable Preview: </span>
                            <strong className="font-mono text-sm text-primary">
                              {formatCurrencyFromPaise(
                                billPreviewCalc.totalPaise,
                                bundle.taxConfig.currency
                              )}
                            </strong>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={!canCreate || mutations.prepareOrFinalizeInvoice.isPending}
                            onClick={() => void handleGenerateInvoice('DRAFT')}
                          >
                            Save Draft Proforma
                          </Button>
                          <Button
                            size="sm"
                            disabled={
                              !canCreate ||
                              (needsDiscountApproval && !canApproveDiscount) ||
                              mutations.prepareOrFinalizeInvoice.isPending
                            }
                            onClick={() => void handleGenerateInvoice('FINALIZE')}
                          >
                            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                            {mutations.prepareOrFinalizeInvoice.isPending
                              ? 'Generating…'
                              : 'Finalize Tax Invoice & Collect'}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </BentoCard>

              <BentoCard
                title="Invoices Linked to This Session"
                description="Finalized bills stay immutable; settle via UPI, Cash, Card, or Split"
              >
                {sessionInvoices.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No invoices generated for this session yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {sessionInvoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-foreground">
                              {inv.invoiceNumber}
                            </span>
                            <InvoiceStatusBadge status={inv.status} />
                            <SettlementStatusBadge status={inv.settlementStatus} />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Total:{' '}
                            {formatCurrencyFromPaise(inv.totalPaise, bundle.taxConfig.currency)} ·
                            Paid:{' '}
                            {formatCurrencyFromPaise(inv.paidPaise, bundle.taxConfig.currency)} ·
                            Due:{' '}
                            {formatCurrencyFromPaise(
                              inv.outstandingPaise,
                              bundle.taxConfig.currency
                            )}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => navigate(`/billing/invoices/${inv.id}`)}
                        >
                          <Receipt className="mr-1.5 h-3.5 w-3.5" />
                          Open & Collect
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </BentoCard>
            </div>
          ) : null}
        </div>
      )}

      <ResponsiveModal
        open={releaseModalOpen}
        onClose={() => setReleaseModalOpen(false)}
        title="Close Dining Session & Release Table"
        description={
          canCloseSafely
            ? 'All items are billed and settled. Ready to move the table to Cleaning.'
            : 'Safety guard: unpaid invoices or unbilled items still exist on this session.'
        }
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setReleaseModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={
                (!canCloseSafely && (!overrideUnpaid || overrideReason.trim().length < 4)) ||
                mutations.closeSettledSession.isPending
              }
              onClick={() => void handleCloseSession()}
            >
              {mutations.closeSettledSession.isPending ? 'Closing…' : 'Confirm Session Closure'}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          {!canCloseSafely ? (
            <div className="space-y-3 rounded-xl border border-amber-400/50 bg-amber-50 p-3 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-200">
              <p>
                <strong>Active Guard:</strong>{' '}
                {activeSession?.unbilledItems.length
                  ? `${activeSession.unbilledItems.length} unbilled item line(s) remain.`
                  : ''}{' '}
                {hasUnsettledInvoices ? 'One or more invoices still have unpaid balance.' : ''}
              </p>
              {bundle.billingSettings?.allowSessionCloseWithUnpaidOverride && canManagerOverride ? (
                <label className="flex items-start gap-2 pt-1 font-medium">
                  <input
                    type="checkbox"
                    checked={overrideUnpaid}
                    onChange={(e) => setOverrideUnpaid(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Manager Override: Close session & record audited exception (requires reason below)
                  </span>
                </label>
              ) : (
                <p>Settle all invoices or enable manager override in Billing Settings first.</p>
              )}
              {overrideUnpaid ? (
                <BillingField
                  label="Override Reason (Audit Logged)"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Customer walked out / manager authorized write-off"
                />
              ) : null}
            </div>
          ) : (
            <p className="text-muted-foreground">
              Closing session <strong>{activeSession?.sessionCode}</strong> marks it{' '}
              <code>CLOSED</code> and transitions <strong>{activeSession?.tableLabel}</strong> to{' '}
              <code>CLEANING</code>.
            </p>
          )}
        </div>
      </ResponsiveModal>
    </div>
  );
}
