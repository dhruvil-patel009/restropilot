import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CreditCard,
  Monitor,
  Receipt,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { InvoiceRecord } from '@restropilot/types';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  BentoCard,
  BentoGrid,
  Button,
  DataTable,
  DateRangeFilter,
  ErrorState,
  InvoiceStatusBadge,
  OrbitDonutChart,
  SearchInput,
  SelectControl,
  SettlementStatusBadge,
  SkeletonLoader,
  StatCard,
  StatusBadge,
  type DateRangePreset,
} from '@restropilot/ui';
import { BillingStudioHeader } from '../../components/billing/BillingStudioHeader';
import { useBillingCommandBundle } from '../../hooks/useBillingData';

function isWithinDatePreset(iso: string, preset: DateRangePreset): boolean {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return false;
  const now = new Date();
  if (preset === 'today') {
    return (
      dt.getFullYear() === now.getFullYear() &&
      dt.getMonth() === now.getMonth() &&
      dt.getDate() === now.getDate()
    );
  }
  if (preset === '7d') {
    return dt.getTime() >= now.getTime() - 7 * 24 * 60 * 60 * 1000;
  }
  if (preset === '30d') {
    return dt.getTime() >= now.getTime() - 30 * 24 * 60 * 60 * 1000;
  }
  return dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth();
}

export function BillingCommandCenterPage() {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const bundleQuery = useBillingCommandBundle();

  const [dateRange, setDateRange] = React.useState<DateRangePreset>('today');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [methodFilter, setMethodFilter] = React.useState<string>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const [cashierFilter, setCashierFilter] = React.useState<string>('ALL');

  const bundle = bundleQuery.data;

  const cashiers = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const inv of bundle?.invoices ?? []) {
      if (inv.cashierUserId && inv.cashierNameSnapshot) {
        map.set(inv.cashierUserId, inv.cashierNameSnapshot);
      }
    }
    return Array.from(map.entries());
  }, [bundle?.invoices]);

  const metrics = React.useMemo(() => {
    if (!bundle) return null;
    const periodInvoices = bundle.invoices.filter((inv) => {
      if (inv.status === 'VOID' || inv.status === 'DRAFT') return false;
      const stamp = inv.finalizedAt ?? inv.issuedAt ?? inv.createdAt;
      return isWithinDatePreset(stamp, dateRange);
    });
    const periodPayments = bundle.payments.filter(
      (p) =>
        (p.status === 'CONFIRMED' || p.status === 'VERIFIED' || p.status === 'PARTIALLY_REFUNDED') &&
        isWithinDatePreset(p.verifiedAt ?? p.createdAt, dateRange)
    );
    const periodRefunds = bundle.refunds.filter(
      (r) =>
        r.status === 'CONFIRMED' &&
        isWithinDatePreset(r.confirmedAt ?? r.createdAt, dateRange)
    );

    const finalizedSalesPaise = periodInvoices.reduce((s, i) => s + i.totalPaise, 0);
    const confirmedPaymentsPaise = periodPayments.reduce((s, p) => s + p.amountPaise, 0);
    const outstandingPaise = bundle.invoices
      .filter((i) => i.status !== 'VOID' && i.status !== 'DRAFT')
      .reduce((s, i) => s + i.outstandingPaise, 0);
    const refundsPaise = periodRefunds.reduce((s, r) => s + r.amountPaise, 0);

    const methodMap = new Map<'UPI' | 'CASH' | 'CARD' | 'OTHER', number>([
      ['UPI', 0],
      ['CASH', 0],
      ['CARD', 0],
      ['OTHER', 0],
    ]);
    for (const p of periodPayments) {
      methodMap.set(p.method, (methodMap.get(p.method) ?? 0) + p.amountPaise);
    }

    const openRegisterSessions = bundle.registerSessions.filter((s) => s.status === 'OPEN');
    const unpaidInvoicesCount = bundle.invoices.filter(
      (i) =>
        i.status !== 'VOID' &&
        i.status !== 'DRAFT' &&
        (i.settlementStatus === 'UNPAID' || i.settlementStatus === 'PARTIALLY_PAID')
    ).length;

    return {
      finalizedSalesPaise,
      finalizedCount: periodInvoices.length,
      confirmedPaymentsPaise,
      confirmedPaymentsCount: periodPayments.length,
      outstandingPaise,
      unpaidInvoicesCount,
      refundsPaise,
      pendingRefundsCount: bundle.refunds.filter((r) => r.status === 'PENDING_APPROVAL').length,
      openRegisterCount: openRegisterSessions.length,
      openRegisterExpectedPaise: openRegisterSessions.reduce(
        (s, r) => s + r.expectedClosingPaise,
        0
      ),
      pendingBillRequests: bundle.billableSessions.filter((s) => s.hasPendingBillRequest),
      upiPaise: methodMap.get('UPI') ?? 0,
      cashPaise: methodMap.get('CASH') ?? 0,
      cardPaise: methodMap.get('CARD') ?? 0,
      otherPaise: methodMap.get('OTHER') ?? 0,
    };
  }, [bundle, dateRange]);

  const filteredInvoices = React.useMemo(() => {
    if (!bundle) return [];
    const q = searchQuery.trim().toLowerCase();
    const paymentsByInv = new Map<string, string[]>();
    for (const p of bundle.payments) {
      const list = paymentsByInv.get(p.invoiceId) ?? [];
      list.push(p.method);
      paymentsByInv.set(p.invoiceId, list);
    }

    return bundle.invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.settlementStatus !== statusFilter && inv.status !== statusFilter) {
        return false;
      }
      if (cashierFilter !== 'ALL' && inv.cashierUserId !== cashierFilter) {
        return false;
      }
      if (methodFilter !== 'ALL') {
        const methods = paymentsByInv.get(inv.id) ?? [];
        if (!methods.includes(methodFilter)) return false;
      }
      if (q) {
        const hay = `${inv.invoiceNumber} ${inv.tableLabelSnapshot ?? ''} ${inv.customerNameSnapshot ?? ''} ${inv.customerPhoneSnapshot ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bundle, searchQuery, statusFilter, cashierFilter, methodFilter]);

  if (bundleQuery.isLoading) return <SkeletonLoader lines={8} />;
  if (bundleQuery.error || !bundle || !metrics) {
    return (
      <ErrorState
        title="Unable to load Billing Command Center"
        description="Check your network connection or permissions and try again."
        onRetry={() => void bundleQuery.refetch()}
      />
    );
  }

  const currency = bundle.taxConfig.currency;

  return (
    <div className="space-y-6">
      <BillingStudioHeader
        restaurantName={bundle.taxConfig.restaurantName}
        title="Billing, GST & UPI Command Center"
        description="Real-time sales, GST tax invoices, direct UPI QR verification, split bills, and drawer shifts"
        realtimeState={bundleQuery.realtimeState}
        unpaidCount={metrics.unpaidInvoicesCount}
        billRequestCount={metrics.pendingBillRequests.length}
        actions={
          <div className="flex flex-wrap gap-2">
            {hasPermission(permissions, 'order.create') ? (
              <Button size="sm" onClick={() => navigate('/billing/pos')}>
                <Monitor className="mr-1.5 h-3.5 w-3.5" />
                Open Smart POS
              </Button>
            ) : null}
            {hasPermission(permissions, 'invoice.create') ? (
              <Button size="sm" variant="secondary" onClick={() => navigate('/billing/tables')}>
                <Receipt className="mr-1.5 h-3.5 w-3.5" />
                Bill Open Tables
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateRangeFilter value={dateRange} onChange={setDateRange} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => navigate('/billing/registers')}>
            <Wallet className="mr-1.5 h-3.5 w-3.5" />
            Cash Drawer ({metrics.openRegisterCount} Open)
          </Button>
          <Button size="sm" variant="outline" onClick={() => navigate('/billing/refunds')}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Refunds ({metrics.pendingRefundsCount} Pending)
          </Button>
        </div>
      </div>

      <BentoGrid columns={4}>
        <StatCard
          title="Finalized Sales"
          value={formatCurrencyFromPaise(metrics.finalizedSalesPaise, currency)}
          delta={`${metrics.finalizedCount} finalized invoice(s)`}
          deltaTone="positive"
        />
        <StatCard
          title="Confirmed Collections"
          value={formatCurrencyFromPaise(metrics.confirmedPaymentsPaise, currency)}
          delta={`${metrics.confirmedPaymentsCount} verified payment(s)`}
          deltaTone="positive"
        />
        <StatCard
          title="Outstanding Due"
          value={formatCurrencyFromPaise(metrics.outstandingPaise, currency)}
          delta={`${metrics.unpaidInvoicesCount} unpaid / partial invoice(s)`}
          deltaTone={metrics.outstandingPaise > 0 ? 'warning' : 'neutral'}
        />
        <StatCard
          title="Drawer & Refunds"
          value={formatCurrencyFromPaise(metrics.openRegisterExpectedPaise, currency)}
          delta={`Refunded: ${formatCurrencyFromPaise(metrics.refundsPaise, currency)}`}
          deltaTone="neutral"
        />
      </BentoGrid>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <BentoCard
          title="Pending Guest Bill Requests & Active Tables"
          description="Instant transition from table request to GST tax invoice & UPI QR"
          action={
            <Button size="sm" variant="ghost" onClick={() => navigate('/billing/tables')}>
              View All Sessions <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          }
        >
          {bundle.billableSessions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No active unbilled dining or counter sessions right now.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {bundle.billableSessions.slice(0, 6).map((s) => (
                <div
                  key={s.sessionId}
                  className="flex flex-col justify-between rounded-xl border p-3.5 transition-colors hover:border-primary/40"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{s.tableLabel}</span>
                      {s.hasPendingBillRequest ? (
                        <StatusBadge label="Guest Requested Bill" tone="ember" pulse />
                      ) : (
                        <StatusBadge label={s.sessionKind} tone="info" dot={false} />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {s.unbilledItems.length} unbilled item(s) · {s.billableOrdersCount} order(s)
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t pt-2.5">
                    <span className="font-mono text-sm font-bold text-foreground">
                      {formatCurrencyFromPaise(s.totalEstimatedPaise, currency)}
                    </span>
                    <Button
                      size="sm"
                      variant={s.hasPendingBillRequest ? 'default' : 'secondary'}
                      onClick={() => navigate(`/billing/tables?session=${s.sessionId}`)}
                    >
                      Prepare Bill
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </BentoCard>

        <BentoCard
          title="Confirmed Payment Mix"
          description="Verified collections in selected period (in rupees)"
        >
          {metrics.confirmedPaymentsPaise === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No confirmed payments recorded in this period yet.
            </p>
          ) : (
            <OrbitDonutChart
              centerValue={formatCurrencyFromPaise(metrics.confirmedPaymentsPaise, currency)}
              centerLabel="Collected"
              segments={[
                { label: 'Direct UPI (₹)', value: Math.round(metrics.upiPaise / 100), color: '#10B981' },
                { label: 'Cash (₹)', value: Math.round(metrics.cashPaise / 100), color: '#6366F1' },
                { label: 'Card (₹)', value: Math.round(metrics.cardPaise / 100), color: '#F59E0B' },
                { label: 'Other (₹)', value: Math.round(metrics.otherPaise / 100), color: '#64748B' },
              ]}
            />
          )}
        </BentoCard>
      </div>

      <BentoCard
        title="Recent Invoices & Settlements"
        description="Audit-protected tax invoices — finalized invoices cannot be edited directly"
      >
        <div className="mb-4 grid gap-3 md:grid-cols-4">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search invoice #, table, or customer..."
          />
          <SelectControl
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'All Settlement States' },
              { value: 'UNPAID', label: 'Unpaid' },
              { value: 'PARTIALLY_PAID', label: 'Partially Paid' },
              { value: 'PAID', label: 'Paid' },
              { value: 'VOID', label: 'Voided' },
              { value: 'DRAFT', label: 'Proforma Drafts' },
            ]}
          />
          <SelectControl
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'All Payment Methods' },
              { value: 'UPI', label: 'Direct UPI' },
              { value: 'CASH', label: 'Cash' },
              { value: 'CARD', label: 'External Card' },
              { value: 'OTHER', label: 'Other' },
            ]}
          />
          <SelectControl
            value={cashierFilter}
            onChange={(e) => setCashierFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'All Cashiers' },
              ...cashiers.map(([id, name]) => ({ value: id, label: name })),
            ]}
          />
        </div>

        <DataTable<InvoiceRecord>
          rowKey={(r) => r.id}
          rows={filteredInvoices.slice(0, 30)}
          emptyMessage="No invoices match the selected filters."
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
              key: 'customer',
              header: 'Customer / Cashier',
              render: (r) => (
                <div className="text-xs">
                  <div className="font-medium text-foreground">
                    {r.customerNameSnapshot || 'Walk-in Guest'}
                  </div>
                  <div className="text-muted-foreground">
                    {r.cashierNameSnapshot || 'Staff'}
                  </div>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (r) => (
                <div className="flex flex-wrap gap-1.5">
                  <InvoiceStatusBadge status={r.status} />
                  <SettlementStatusBadge status={r.settlementStatus} />
                </div>
              ),
            },
            {
              key: 'total',
              header: 'Grand Total',
              align: 'right',
              render: (r) => (
                <span className="font-mono font-semibold">
                  {formatCurrencyFromPaise(r.totalPaise, currency)}
                </span>
              ),
            },
            {
              key: 'due',
              header: 'Balance Due',
              align: 'right',
              render: (r) => (
                <span
                  className={`font-mono font-semibold ${
                    r.outstandingPaise > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'
                  }`}
                >
                  {formatCurrencyFromPaise(r.outstandingPaise, currency)}
                </span>
              ),
            },
            {
              key: 'action',
              header: 'Actions',
              align: 'right',
              render: (r) => (
                <Button
                  size="sm"
                  variant={r.outstandingPaise > 0 && r.status !== 'VOID' ? 'default' : 'secondary'}
                  onClick={() => navigate(`/billing/invoices/${r.id}`)}
                >
                  <CreditCard className="mr-1.5 h-3.5 w-3.5" />
                  {r.outstandingPaise > 0 && r.status !== 'VOID' ? 'Collect' : 'Inspect'}
                </Button>
              ),
            },
          ]}
        />
      </BentoCard>
    </div>
  );
}
