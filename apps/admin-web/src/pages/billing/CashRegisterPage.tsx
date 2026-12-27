import * as React from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  Lock,
  Unlock,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { CashRegisterSessionRecord } from '@restropilot/types';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  BentoCard,
  BentoGrid,
  Button,
  DataTable,
  ErrorState,
  RegisterSessionBadge,
  ResponsiveModal,
  SelectControl,
  SkeletonLoader,
  StatCard,
  Toast,
} from '@restropilot/ui';
import {
  BillingField,
  BillingStudioHeader,
} from '../../components/billing/BillingStudioHeader';
import { useBillingCommandBundle, useBillingMutations } from '../../hooks/useBillingData';

export function CashRegisterPage() {
  const permissions = usePermissions();
  const bundleQuery = useBillingCommandBundle();
  const mutations = useBillingMutations();

  const canManage = hasPermission(permissions, 'billing.register.manage');
  const canManagerReview = hasPermission(permissions, 'billing.refund.approve');

  const [selectedRegisterId, setSelectedRegisterId] = React.useState('');
  const [openingFloatRupees, setOpeningFloatRupees] = React.useState('2000');
  const [openNotes, setOpenNotes] = React.useState('');

  const [moveKind, setMoveKind] = React.useState<'CASH_IN' | 'CASH_OUT'>('CASH_OUT');
  const [moveAmountRupees, setMoveAmountRupees] = React.useState('');
  const [moveReason, setMoveReason] = React.useState('');

  const [closeModalOpen, setCloseModalOpen] = React.useState(false);
  const [closingSessionId, setClosingSessionId] = React.useState<string | null>(null);
  const [countedRupees, setCountedRupees] = React.useState('');
  const [closingNotes, setClosingNotes] = React.useState('');
  const [markReviewed, setMarkReviewed] = React.useState(false);

  const [toast, setToast] = React.useState<{
    title: string;
    desc?: string;
    tone: 'success' | 'error' | 'warning' | 'info';
  } | null>(null);

  const bundle = bundleQuery.data;

  React.useEffect(() => {
    if (!selectedRegisterId && bundle?.cashRegisters.length) {
      const def = bundle.cashRegisters.find((r) => r.isDefault) ?? bundle.cashRegisters[0]!;
      setSelectedRegisterId(def.id);
    }
  }, [bundle?.cashRegisters, selectedRegisterId]);

  if (bundleQuery.isLoading) return <SkeletonLoader lines={8} />;
  if (bundleQuery.error || !bundle) {
    return (
      <ErrorState
        title="Unable to load Cash Registers"
        description="Failed to synchronize register shift state."
        onRetry={() => void bundleQuery.refetch()}
      />
    );
  }

  const currency = bundle.taxConfig.currency;
  const openSessions = bundle.registerSessions.filter((s) => s.status === 'OPEN');
  const activeOpenSession = openSessions[0] ?? null;
  const registerMap = new Map(bundle.cashRegisters.map((r) => [r.id, r]));

  const handleOpenShift = async () => {
    if (!selectedRegisterId) return;
    const floatPaise = Math.max(0, Math.round((Number(openingFloatRupees || 0) || 0) * 100));
    try {
      await mutations.openRegisterSession.mutateAsync({
        registerId: selectedRegisterId,
        openingFloatPaise: floatPaise,
        notes: openNotes.trim() || null,
      });
      setOpenNotes('');
      setToast({
        title: 'Cash drawer opened',
        desc: `Opening float: ${formatCurrencyFromPaise(floatPaise, currency)}`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Failed to open drawer',
        desc: err instanceof Error ? err.message : 'Register may already be open.',
        tone: 'error',
      });
    }
  };

  const handleRecordMovement = async () => {
    if (!activeOpenSession) return;
    const amtPaise = Math.max(0, Math.round((Number(moveAmountRupees || 0) || 0) * 100));
    if (amtPaise <= 0 || moveReason.trim().length < 3) {
      setToast({
        title: 'Amount and audit reason required',
        desc: 'Provide a positive amount and descriptive reason.',
        tone: 'warning',
      });
      return;
    }
    try {
      await mutations.recordCashMovement.mutateAsync({
        registerSessionId: activeOpenSession.id,
        movementKind: moveKind,
        amountPaise: amtPaise,
        reason: moveReason.trim(),
      });
      setMoveAmountRupees('');
      setMoveReason('');
      setToast({
        title: `${moveKind.replace('_', ' ')} recorded`,
        desc: formatCurrencyFromPaise(amtPaise, currency),
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Movement failed',
        desc: err instanceof Error ? err.message : 'Insufficient drawer balance or permission.',
        tone: 'error',
      });
    }
  };

  const targetCloseSession = bundle.registerSessions.find((s) => s.id === closingSessionId) ?? activeOpenSession;
  const countedPaise = Math.max(0, Math.round((Number(countedRupees || 0) || 0) * 100));
  const previewDiscrepancy = targetCloseSession
    ? countedPaise - targetCloseSession.expectedClosingPaise
    : 0;

  const handleCloseShift = async () => {
    if (!targetCloseSession) return;
    try {
      await mutations.closeRegisterSession.mutateAsync({
        registerSessionId: targetCloseSession.id,
        countedClosingPaise: countedPaise,
        closingNotes: closingNotes.trim() || null,
        markManagerReviewed: canManagerReview && markReviewed,
      });
      setCloseModalOpen(false);
      setClosingNotes('');
      setCountedRupees('');
      setToast({
        title: 'Cash drawer shift closed',
        desc: `Recorded variance: ${formatCurrencyFromPaise(previewDiscrepancy, currency)}`,
        tone: previewDiscrepancy === 0 ? 'success' : 'warning',
      });
    } catch (err) {
      setToast({
        title: 'Close failed',
        desc: err instanceof Error ? err.message : 'Unable to close drawer session.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <BillingStudioHeader
        restaurantName={bundle.taxConfig.restaurantName}
        title="Cash Register & Shift Reconciliation"
        description="Track opening float, append-only cash in/out, cash sales, refunds, and closing discrepancies"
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

      {activeOpenSession ? (
        <>
          <BentoGrid columns={4}>
            <StatCard
              title="Opening Float"
              value={formatCurrencyFromPaise(activeOpenSession.openingFloatPaise, currency)}
              delta={registerMap.get(activeOpenSession.registerId)?.name ?? 'POS Drawer'}
            />
            <StatCard
              title="Cash Sales (+)"
              value={formatCurrencyFromPaise(activeOpenSession.cashSalesPaise, currency)}
              delta={`Manual In: ${formatCurrencyFromPaise(activeOpenSession.cashInPaise, currency)}`}
              deltaTone="positive"
            />
            <StatCard
              title="Cash Out & Refunds (-)"
              value={formatCurrencyFromPaise(
                activeOpenSession.cashOutPaise + activeOpenSession.cashRefundsPaise,
                currency
              )}
              delta={`Refunds: ${formatCurrencyFromPaise(activeOpenSession.cashRefundsPaise, currency)}`}
              deltaTone="warning"
            />
            <StatCard
              title="Expected Drawer Balance"
              value={formatCurrencyFromPaise(activeOpenSession.expectedClosingPaise, currency)}
              delta="Live ledger expectation"
              deltaTone="positive"
            />
          </BentoGrid>

          <div className="grid gap-5 lg:grid-cols-2">
            <BentoCard
              title="Record Petty Cash IN / OUT"
              description="Append-only ledger — all movements preserve previous balance & audit trail"
              action={
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    setClosingSessionId(activeOpenSession.id);
                    setCountedRupees((activeOpenSession.expectedClosingPaise / 100).toFixed(2));
                    setCloseModalOpen(true);
                  }}
                >
                  <Lock className="mr-1.5 h-3.5 w-3.5" />
                  Close & Reconcile Shift
                </Button>
              }
            >
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMoveKind('CASH_IN')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                      moveKind === 'CASH_IN'
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-border'
                    }`}
                  >
                    <ArrowUpCircle className="h-4 w-4" />
                    Cash IN (Float Add)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMoveKind('CASH_OUT')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                      moveKind === 'CASH_OUT'
                        ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        : 'border-border'
                    }`}
                  >
                    <ArrowDownCircle className="h-4 w-4" />
                    Cash OUT (Payout / Drop)
                  </button>
                </div>
                <BillingField
                  label="Amount (₹)"
                  type="number"
                  min="1"
                  step="0.01"
                  value={moveAmountRupees}
                  onChange={(e) => setMoveAmountRupees(e.target.value)}
                />
                <BillingField
                  label="Audit Reason"
                  value={moveReason}
                  onChange={(e) => setMoveReason(e.target.value)}
                  placeholder="Ice delivery, safe drop, change replenishment..."
                />
                <Button
                  disabled={!canManage || mutations.recordCashMovement.isPending}
                  onClick={() => void handleRecordMovement()}
                >
                  {mutations.recordCashMovement.isPending ? 'Recording…' : 'Record Cash Movement'}
                </Button>
              </div>
            </BentoCard>

            <BentoCard
              title="Drawer Movement Ledger"
              description="Recent immutable drawer entries"
            >
              <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
                {bundle.cashMovements
                  .filter((m) => m.registerSessionId === activeOpenSession.id)
                  .map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-foreground">
                          {m.movementKind.replace('_', ' ')} — {m.reason}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {new Date(m.createdAt).toLocaleString()} · Balance After:{' '}
                          {formatCurrencyFromPaise(m.balanceAfterPaise, currency)}
                        </p>
                      </div>
                      <span
                        className={`font-mono font-bold ${
                          m.signedAmountPaise >= 0 ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {m.signedAmountPaise >= 0 ? '+' : ''}
                        {formatCurrencyFromPaise(m.signedAmountPaise, currency)}
                      </span>
                    </div>
                  ))}
              </div>
            </BentoCard>
          </div>
        </>
      ) : (
        <BentoCard
          title="Open Cash Register Drawer"
          description="Start a cashier shift with counted opening float"
        >
          <div className="grid gap-3 md:grid-cols-4 md:items-end">
            <SelectControl
              label="Cash Register"
              value={selectedRegisterId}
              onChange={(e) => setSelectedRegisterId(e.target.value)}
              options={bundle.cashRegisters.map((r) => ({
                value: r.id,
                label: `${r.name} (${r.code})`,
              }))}
            />
            <BillingField
              label="Opening Float (₹)"
              type="number"
              min="0"
              step="0.01"
              value={openingFloatRupees}
              onChange={(e) => setOpeningFloatRupees(e.target.value)}
            />
            <BillingField
              label="Opening Notes"
              value={openNotes}
              onChange={(e) => setOpenNotes(e.target.value)}
              placeholder="Shift handoff note"
            />
            <Button
              disabled={!canManage || !selectedRegisterId || mutations.openRegisterSession.isPending}
              onClick={() => void handleOpenShift()}
            >
              <Unlock className="mr-1.5 h-4 w-4" />
              {mutations.openRegisterSession.isPending ? 'Opening…' : 'Open Register Shift'}
            </Button>
          </div>
        </BentoCard>
      )}

      <BentoCard
        title="Register Shift History"
        description="Expected vs physical cash count & discrepancy reconciliation"
      >
        <DataTable<CashRegisterSessionRecord>
          rowKey={(r) => r.id}
          rows={bundle.registerSessions}
          emptyMessage="No cash register shifts recorded yet."
          columns={[
            {
              key: 'reg',
              header: 'Register',
              render: (r) => (
                <div>
                  <span className="font-semibold">
                    {registerMap.get(r.registerId)?.name ?? 'POS Drawer'}
                  </span>
                  <div className="text-[11px] text-muted-foreground">
                    Opened {new Date(r.openedAt).toLocaleString()}
                  </div>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (r) => (
                <div className="flex flex-wrap gap-1.5">
                  <RegisterSessionBadge status={r.status} />
                  {r.managerReviewedAt ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Reviewed
                    </span>
                  ) : null}
                </div>
              ),
            },
            {
              key: 'expected',
              header: 'Expected',
              align: 'right',
              render: (r) => (
                <span className="font-mono">
                  {formatCurrencyFromPaise(r.expectedClosingPaise, currency)}
                </span>
              ),
            },
            {
              key: 'counted',
              header: 'Counted',
              align: 'right',
              render: (r) => (
                <span className="font-mono">
                  {r.countedClosingPaise !== null
                    ? formatCurrencyFromPaise(r.countedClosingPaise, currency)
                    : '—'}
                </span>
              ),
            },
            {
              key: 'variance',
              header: 'Variance',
              align: 'right',
              render: (r) => (
                <span
                  className={`font-mono font-bold ${
                    r.discrepancyPaise === null || r.discrepancyPaise === 0
                      ? 'text-emerald-600'
                      : 'text-amber-600'
                  }`}
                >
                  {r.discrepancyPaise !== null
                    ? formatCurrencyFromPaise(r.discrepancyPaise, currency)
                    : '—'}
                </span>
              ),
            },
          ]}
        />
      </BentoCard>

      <ResponsiveModal
        open={closeModalOpen}
        onClose={() => setCloseModalOpen(false)}
        title="Close Cash Register & Reconcile Count"
        description={`Expected Balance: ${formatCurrencyFromPaise(targetCloseSession?.expectedClosingPaise ?? 0, currency)}`}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setCloseModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={mutations.closeRegisterSession.isPending}
              onClick={() => void handleCloseShift()}
            >
              {mutations.closeRegisterSession.isPending ? 'Closing…' : 'Confirm Shift Closure'}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <BillingField
            label="Physical Counted Cash in Drawer (₹)"
            type="number"
            min="0"
            step="0.01"
            value={countedRupees}
            onChange={(e) => setCountedRupees(e.target.value)}
          />
          <div className="rounded-xl border bg-muted/25 p-3 text-xs">
            <span>Calculated Discrepancy: </span>
            <strong
              className={`font-mono ${
                previewDiscrepancy === 0 ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              {previewDiscrepancy > 0 ? '+' : ''}
              {formatCurrencyFromPaise(previewDiscrepancy, currency)} (
              {previewDiscrepancy === 0
                ? 'Balanced'
                : previewDiscrepancy > 0
                  ? 'Overage'
                  : 'Shortage'}
              )
            </strong>
          </div>
          <BillingField
            label="Closing Shift Notes"
            value={closingNotes}
            onChange={(e) => setClosingNotes(e.target.value)}
            placeholder="Explain any variance if applicable"
          />
          {canManagerReview ? (
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={markReviewed}
                onChange={(e) => setMarkReviewed(e.target.checked)}
              />
              Mark Manager Reconciled & Reviewed immediately
            </label>
          ) : null}
        </div>
      </ResponsiveModal>
    </div>
  );
}
