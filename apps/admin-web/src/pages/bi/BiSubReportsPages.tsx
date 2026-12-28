import { Link } from 'react-router-dom';
import {
  Breadcrumb,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChartCard,
  DataTable,
  DonutBreakdownChart,
  EmptyState,
  ErrorState,
  PageHeader,
  PeakHourHeatmap,
  SkeletonLoader,
  StatCard,
  StatusBadge,
  TrendAreaChart,
} from '@restropilot/ui';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import { useAnalyticsSnapshot } from '../../hooks/useAnalyticsData';
import { BiGlobalFilterBar } from './BiGlobalFilterBar';

function ReportShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: (data: NonNullable<ReturnType<typeof useAnalyticsSnapshot>['data']>) => React.ReactNode;
}) {
  const { data, isLoading, isFetching, error, refetch } = useAnalyticsSnapshot();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb
        items={[
          { label: 'BI Studio', onClick: () => undefined },
          { label: title },
        ]}
      />
      <PageHeader
        title={title}
        description={description}
        actions={
          <Link
            to="/reports"
            className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted"
          >
            ← Executive Dashboard
          </Link>
        }
      />
      <BiGlobalFilterBar
        lastUpdatedIso={data?.generatedAtIso}
        timezone={data?.timezone}
        isFetching={isFetching}
        onRefresh={() => void refetch()}
      />
      {isLoading ? (
        <Card className="p-6"><SkeletonLoader lines={4} /></Card>
      ) : error || !data ? (
        <ErrorState
          title={`Unable to load ${title}`}
          description={error instanceof Error ? error.message : 'Check permissions and Supabase connection.'}
          onRetry={() => void refetch()}
        />
      ) : (
        children(data)
      )}
    </div>
  );
}

export function SalesRevenueAnalyticsPage() {
  return (
    <ReportShell
      title="Sales & Revenue Analytics"
      description="Gross item sales, discounts, net sales excluding tax, category breakdown, and period-over-period trends."
    >
      {(data) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Gross Item Sales" value={formatCurrencyFromPaise(data.financial.grossItemSalesPaise, data.currency)} />
            <StatCard title="Discounts Given" value={formatCurrencyFromPaise(data.financial.discountsPaise, data.currency)} />
            <StatCard title="Net Sales (Excl. Tax)" value={formatCurrencyFromPaise(data.financial.netSalesExclTaxPaise, data.currency)} deltaTone="positive" />
            <StatCard title="Tax Charged (GST)" value={formatCurrencyFromPaise(data.financial.taxCollectedPaise, data.currency)} hint="Excluded from revenue" />
          </div>
          <div className="grid gap-6 lg:grid-cols-12">
            <ChartCard title="Daily Net Sales Trend" description={data.dateLabel} className="lg:col-span-8">
              <TrendAreaChart
                data={data.trendSeries.map((p) => ({
                  label: p.label,
                  value: p.netSalesPaise,
                  previousValue: p.prevNetSalesPaise,
                  formattedValue: formatCurrencyFromPaise(p.netSalesPaise, data.currency),
                }))}
                valueFormatter={(v) => formatCurrencyFromPaise(v, data.currency)}
              />
            </ChartCard>
            <Card className="lg:col-span-4">
              <CardHeader><CardTitle className="text-base">Sales by Category</CardTitle></CardHeader>
              <CardContent className="space-y-2.5">
                {data.categorySales.length === 0 ? (
                  <EmptyState title="No category sales" description="Record orders to see category breakdown." />
                ) : (
                  data.categorySales.map((c) => (
                    <div key={c.categoryId} className="flex items-center justify-between text-xs">
                      <span className="font-medium">{c.categoryName} ({c.quantitySold})</span>
                      <span className="font-mono font-semibold">{formatCurrencyFromPaise(c.revenuePaise, data.currency)}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </ReportShell>
  );
}

export function OrderAnalyticsPage() {
  return (
    <ReportShell
      title="Order Analytics"
      description="Order lifecycle counts, QR vs waiter-created channels, average items per order, and status distribution."
    >
      {(data) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Total Orders" value={String(data.orders.total)} />
            <StatCard title="Completed (Served)" value={String(data.orders.completed)} deltaTone="positive" />
            <StatCard title="Cancelled" value={String(data.orders.cancelled)} deltaTone={data.orders.cancelled > 0 ? 'warning' : 'neutral'} />
            <StatCard title="Avg Items / Order" value={String(data.orders.avgItemsPerOrder)} hint={`AOV ${formatCurrencyFromPaise(data.orders.avgOrderValuePaise, data.currency)}`} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <ChartCard title="Order Channel Mix" description="QR self-orders vs Waiter manual orders">
              <DonutBreakdownChart
                centerLabel="Orders"
                centerValue={String(data.orders.total)}
                slices={[
                  { label: 'QR Customer', value: data.orders.qrOrders, formattedValue: String(data.orders.qrOrders) },
                  { label: 'Waiter / Counter', value: data.orders.waiterOrders, formattedValue: String(data.orders.waiterOrders) },
                ]}
              />
            </ChartCard>
            <Card>
              <CardHeader><CardTitle className="text-base">Order Status Distribution</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {data.orders.byStatus.length === 0 ? (
                  <EmptyState title="No orders in period" description="Orders will appear here as tables open." />
                ) : (
                  data.orders.byStatus.map((s) => (
                    <div key={s.status} className="flex items-center justify-between rounded-md border px-3 py-2 text-xs">
                      <StatusBadge label={s.status} tone={s.status === 'SERVED' ? 'success' : s.status === 'CANCELLED' ? 'error' : 'info'} />
                      <span className="font-mono font-semibold">{s.count}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </ReportShell>
  );
}

export function PaymentAnalyticsPage() {
  return (
    <ReportShell
      title="Payment & Reconciliation Analytics"
      description="Confirmed Cash, Direct UPI, and External Card collections. Unverified/initiated UPI payments are strictly excluded."
    >
      {(data) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard title="Confirmed Cash" value={formatCurrencyFromPaise(data.payments.cashPaise, data.currency)} />
            <StatCard title="Confirmed UPI" value={formatCurrencyFromPaise(data.payments.upiPaise, data.currency)} />
            <StatCard title="Confirmed Card" value={formatCurrencyFromPaise(data.payments.cardPaise, data.currency)} />
            <StatCard title="Unverified Backlog" value={formatCurrencyFromPaise(data.payments.unverifiedPaise, data.currency)} delta={`${data.payments.pendingCount} pending`} deltaTone="warning" />
            <StatCard title="Refunds Recorded" value={formatCurrencyFromPaise(data.payments.refundsPaise, data.currency)} />
          </div>
          <ChartCard title="Confirmed Payment Method Distribution" description="Only VERIFIED payments are counted as collected">
            <DonutBreakdownChart
              centerLabel="Collected"
              centerValue={formatCurrencyFromPaise(data.financial.confirmedCollectionsPaise, data.currency)}
              slices={[
                { label: 'Cash', value: data.payments.cashPaise, formattedValue: formatCurrencyFromPaise(data.payments.cashPaise, data.currency) },
                { label: 'Direct UPI', value: data.payments.upiPaise, formattedValue: formatCurrencyFromPaise(data.payments.upiPaise, data.currency) },
                { label: 'Card', value: data.payments.cardPaise, formattedValue: formatCurrencyFromPaise(data.payments.cardPaise, data.currency) },
              ]}
            />
          </ChartCard>
        </>
      )}
    </ReportShell>
  );
}

export function ProfitabilityStudioPage() {
  return (
    <ReportShell
      title="Profitability Studio (Estimated)"
      description="Estimated operating profit using net sales excluding tax, historical ingredient consumption, and approved operating expenses."
    >
      {(data) => (
        <>
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-foreground">
            <strong>Calculation Disclosure:</strong> Estimated Operating Profit = Net Sales (excl. tax) − Historical Ingredient Cost − Approved Operating Expenses. This is an operational estimate, not audited accounting net profit. {data.missingRecipeItemCount} menu item(s) currently lack recipe cost mappings.
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Net Sales (Excl. Tax)" value={formatCurrencyFromPaise(data.financial.netSalesExclTaxPaise, data.currency)} />
            <StatCard title="Ingredient Cost" value={formatCurrencyFromPaise(data.financial.historicalIngredientCostPaise, data.currency)} hint={data.financial.foodCostPct !== null ? `${data.financial.foodCostPct}% food cost` : 'Awaiting recipe logs'} />
            <StatCard title="Operating Expenses" value={formatCurrencyFromPaise(data.financial.approvedOperatingExpensesPaise, data.currency)} />
            <StatCard
              title="Est. Operating Profit"
              value={formatCurrencyFromPaise(data.financial.estimatedOperatingProfitPaise, data.currency)}
              delta={data.financial.estimatedOperatingMarginPct !== null ? `${data.financial.estimatedOperatingMarginPct}%` : '—'}
              deltaTone={data.financial.estimatedOperatingProfitPaise >= 0 ? 'positive' : 'warning'}
            />
          </div>
        </>
      )}
    </ReportShell>
  );
}

export function MenuIntelligencePage() {
  return (
    <ReportShell
      title="Menu Intelligence & Engineering Matrix"
      description="Menu Engineering quadrants (Stars, Plowhorses, Puzzles, Dogs) with Unclassified protection for missing recipe costs."
    >
      {(data) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {(['STAR', 'PLOWHORSE', 'PUZZLE', 'DOG', 'UNCLASSIFIED'] as const).map((quad) => (
              <StatCard
                key={quad}
                title={quad}
                value={String(data.topMenuItems.filter((i) => i.engineeringCategory === quad).length)}
                hint={quad === 'UNCLASSIFIED' ? 'Missing recipe cost' : 'Classified items'}
              />
            ))}
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Menu Item Performance & Margin Matrix</CardTitle>
              <CardDescription>Items without complete recipe costs remain UNCLASSIFIED rather than mislabeled low-margin.</CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                rows={data.topMenuItems}
                rowKey={(r) => r.id}
                emptyMessage="No menu item sales recorded in selected period."
                columns={[
                  { key: 'name', header: 'Menu Item', render: (r) => <span className="font-semibold">{r.name}</span> },
                  { key: 'cat', header: 'Category', render: (r) => r.categoryName },
                  { key: 'qty', header: 'Qty Sold', render: (r) => r.quantitySold },
                  { key: 'rev', header: 'Revenue', render: (r) => formatCurrencyFromPaise(r.revenuePaise, data.currency) },
                  { key: 'margin', header: 'Margin %', render: (r) => (r.marginPct !== null ? `${r.marginPct}%` : 'Missing Cost') },
                  {
                    key: 'quad',
                    header: 'Quadrant',
                    render: (r) => (
                      <StatusBadge
                        label={r.engineeringCategory}
                        tone={r.engineeringCategory === 'STAR' ? 'success' : r.engineeringCategory === 'DOG' ? 'error' : r.engineeringCategory === 'UNCLASSIFIED' ? 'neutral' : 'info'}
                      />
                    ),
                  },
                ]}
              />
            </CardContent>
          </Card>
        </>
      )}
    </ReportShell>
  );
}

export function InventorySuppliersWastagePage({ mode }: { mode: 'inventory' | 'suppliers' | 'wastage' | 'food-cost' }) {
  const titles = {
    inventory: 'Inventory Analytics',
    suppliers: 'Supplier Analytics',
    wastage: 'Wastage Analytics',
    'food-cost': 'Food Cost Analytics',
  };
  return (
    <ReportShell title={titles[mode]} description="Stock balances, low-stock alerts, supplier purchase totals, and recorded wastage movements.">
      {(data) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Active SKUs" value={String(data.inventory.totalItems)} />
            <StatCard title="Low Stock Items" value={String(data.inventory.lowStockCount)} deltaTone={data.inventory.lowStockCount > 0 ? 'warning' : 'positive'} />
            <StatCard title="Out of Stock" value={String(data.inventory.outOfStockCount)} deltaTone={data.inventory.outOfStockCount > 0 ? 'warning' : 'neutral'} />
            <StatCard title="Wastage Qty" value={String(data.inventory.wastageQty)} hint={`${data.inventory.movementsCount} total movements`} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">Low Stock Alerts</CardTitle></CardHeader>
              <CardContent>
                <DataTable
                  rows={data.inventory.lowStockItems}
                  rowKey={(r) => r.id}
                  emptyMessage="All active inventory items are above threshold."
                  columns={[
                    { key: 'name', header: 'Ingredient', render: (r) => <span className="font-semibold">{r.name}</span> },
                    { key: 'sku', header: 'SKU', render: (r) => r.sku },
                    { key: 'qty', header: 'Balance', render: (r) => `${r.currentQty} ${r.unit}` },
                    { key: 'min', header: 'Threshold', render: (r) => `${r.threshold} ${r.unit}` },
                  ]}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Supplier Purchase Summary</CardTitle></CardHeader>
              <CardContent>
                <DataTable
                  rows={data.suppliers}
                  rowKey={(r) => r.id}
                  emptyMessage="No supplier purchases recorded in period."
                  columns={[
                    { key: 'name', header: 'Supplier', render: (r) => <span className="font-semibold">{r.name}</span> },
                    { key: 'cnt', header: 'Orders', render: (r) => r.purchaseCount },
                    { key: 'spend', header: 'Total Spend', render: (r) => formatCurrencyFromPaise(r.totalSpendPaise, data.currency) },
                  ]}
                />
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </ReportShell>
  );
}

export function OperationsTablesKitchenStaffPage({ mode }: { mode: 'customers' | 'tables' | 'peak-hours' | 'kitchen' | 'staff' }) {
  const titles = {
    customers: 'Customer Analytics (Privacy-Safe)',
    tables: 'Table Occupancy & Section Performance',
    'peak-hours': 'Peak Hour Intelligence & Heatmap',
    kitchen: 'Kitchen Performance Analytics (KDS)',
    staff: 'Staff Operational Analytics',
  };
  return (
    <ReportShell title={titles[mode]} description="Operational metrics computed from trusted timestamps without invasive tracking.">
      {(data) => (
        <>
          {mode === 'peak-hours' ? (
            <ChartCard title="Weekly Traffic Heatmap (Day × Hour)" description={`Timezone: ${data.timezone}. Historical patterns inform staffing schedules.`}>
              <PeakHourHeatmap cells={data.heatmapCells} />
            </ChartCard>
          ) : mode === 'customers' ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard title="Identified Customers" value={String(data.customers.identifiedCount)} />
              <StatCard title="New Customers" value={String(data.customers.newCustomersCount)} />
              <StatCard title="Repeat Customers" value={String(data.customers.repeatCustomersCount)} />
              <StatCard title="Anonymous QR Orders" value={String(data.customers.anonymousOrderCount)} hint="No device fingerprinting" />
            </div>
          ) : mode === 'tables' ? (
            <Card>
              <CardHeader><CardTitle className="text-base">Table Session & Order Breakdown</CardTitle></CardHeader>
              <CardContent>
                <DataTable
                  rows={data.tables.byTable}
                  rowKey={(r) => r.tableId}
                  emptyMessage="No active tables configured."
                  columns={[
                    { key: 'name', header: 'Table', render: (r) => <span className="font-semibold">{r.displayName}</span> },
                    { key: 'sess', header: 'Sessions', render: (r) => r.sessions },
                    { key: 'ord', header: 'Orders', render: (r) => r.orders },
                  ]}
                />
              </CardContent>
            </Card>
          ) : mode === 'kitchen' ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard title="Total Kitchen Tickets" value={String(data.kitchen.totalTickets)} />
              <StatCard title="Delay Threshold" value={`${data.kitchen.delayThresholdMinutes} min`} />
              <StatCard title="Delayed Tickets" value={String(data.kitchen.delayedTickets)} />
            </div>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Staff Workload Distribution</CardTitle>
                <CardDescription>Factual operational counts only (no automated rankings or surveillance).</CardDescription>
              </CardHeader>
              <CardContent>
                <DataTable
                  rows={data.staff}
                  rowKey={(r) => r.userId}
                  emptyMessage="No active staff members found."
                  columns={[
                    { key: 'name', header: 'Staff Member', render: (r) => <span className="font-semibold">{r.name}</span> },
                    { key: 'role', header: 'Role', render: (r) => <StatusBadge label={r.role} tone="info" /> },
                    { key: 'orders', header: 'Orders Handled', render: (r) => r.ordersHandled },
                    { key: 'tables', header: 'Tables Opened', render: (r) => r.tablesOpened },
                  ]}
                />
              </CardContent>
            </Card>
          )}
        </>
      )}
    </ReportShell>
  );
}

export function GstAndCashRegisterPage({ mode }: { mode: 'gst' | 'invoices' | 'cash-register' }) {
  const titles = {
    gst: 'GST & Tax Summary',
    invoices: 'Invoice Register',
    'cash-register': 'Cash Register Reports',
  };
  return (
    <ReportShell title={titles[mode]} description="Accountant-friendly summaries from finalized invoice snapshots and cash register sessions.">
      {(data) => (
        <>
          {mode === 'cash-register' ? (
            <Card>
              <CardHeader><CardTitle className="text-base">Cash Register Session History</CardTitle></CardHeader>
              <CardContent>
                <DataTable
                  rows={data.cashRegisters}
                  rowKey={(r) => r.id}
                  emptyMessage="No cash register sessions recorded yet."
                  columns={[
                    { key: 'reg', header: 'Register', render: (r) => <span className="font-semibold">{r.registerName}</span> },
                    { key: 'status', header: 'Status', render: (r) => <StatusBadge label={r.status} tone={r.status === 'OPEN' ? 'info' : 'success'} /> },
                    { key: 'open', header: 'Opening', render: (r) => formatCurrencyFromPaise(r.openingCashPaise, data.currency) },
                    { key: 'exp', header: 'Expected Close', render: (r) => formatCurrencyFromPaise(r.expectedClosingCashPaise, data.currency) },
                    { key: 'act', header: 'Actual Close', render: (r) => (r.actualClosingCashPaise !== null ? formatCurrencyFromPaise(r.actualClosingCashPaise, data.currency) : 'Open') },
                    { key: 'disc', header: 'Discrepancy', render: (r) => (r.discrepancyPaise !== null ? formatCurrencyFromPaise(r.discrepancyPaise, data.currency) : '—') },
                  ]}
                />
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard title="Taxable Sales" value={formatCurrencyFromPaise(data.gst.taxableSalesPaise, data.currency)} />
                <StatCard title="CGST" value={formatCurrencyFromPaise(data.gst.cgstPaise, data.currency)} />
                <StatCard title="SGST" value={formatCurrencyFromPaise(data.gst.sgstPaise, data.currency)} />
                <StatCard title="Credit Notes" value={formatCurrencyFromPaise(data.gst.creditNotesPaise, data.currency)} />
              </div>
              <Card>
                <CardHeader><CardTitle className="text-base">Invoice Register</CardTitle></CardHeader>
                <CardContent>
                  <DataTable
                    rows={data.gst.invoices}
                    rowKey={(r) => r.id}
                    emptyMessage="No finalized invoices in selected period."
                    columns={[
                      { key: 'num', header: 'Invoice #', render: (r) => <span className="font-mono font-semibold">{r.invoiceNumber}</span> },
                      { key: 'status', header: 'Status', render: (r) => <StatusBadge label={r.status} tone={r.status === 'PAID' ? 'success' : 'warning'} /> },
                      { key: 'sub', header: 'Subtotal', render: (r) => formatCurrencyFromPaise(r.subtotalPaise, data.currency) },
                      { key: 'tax', header: 'Tax', render: (r) => formatCurrencyFromPaise(r.taxPaise, data.currency) },
                      { key: 'tot', header: 'Total', render: (r) => formatCurrencyFromPaise(r.totalPaise, data.currency) },
                    ]}
                  />
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}
    </ReportShell>
  );
}
