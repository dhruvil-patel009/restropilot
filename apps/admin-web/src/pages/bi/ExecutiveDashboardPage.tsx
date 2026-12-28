import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Boxes,
  ChefHat,
  CreditCard,
  Flame,
  Lightbulb,
  Receipt,
  ShoppingBag,
  Sparkles,
  Table2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Breadcrumb,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChartCard,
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
import { computeGrowthComparison, formatCurrencyFromPaise } from '@restropilot/utils';
import { useAnalyticsSnapshot, useDashboardPreferencesData } from '../../hooks/useAnalyticsData';
import { BiGlobalFilterBar } from './BiGlobalFilterBar';

const QUICK_REPORT_LINKS = [
  { label: 'Sales & Revenue', to: '/reports/sales' },
  { label: 'Order Analytics', to: '/reports/orders' },
  { label: 'Payments & UPI', to: '/reports/payments' },
  { label: 'Profitability Studio', to: '/reports/profitability' },
  { label: 'Expense Manager', to: '/reports/expenses' },
  { label: 'Menu Intelligence', to: '/reports/menu-intelligence' },
  { label: 'Food Cost', to: '/reports/food-cost' },
  { label: 'Inventory & Wastage', to: '/reports/inventory' },
  { label: 'Suppliers', to: '/reports/suppliers' },
  { label: 'Customers', to: '/reports/customers' },
  { label: 'Table & Peak Hours', to: '/reports/tables' },
  { label: 'Kitchen & Staff', to: '/reports/kitchen' },
  { label: 'GST & Cash Register', to: '/reports/gst' },
  { label: 'Custom Builder', to: '/reports/builder' },
  { label: 'Export Center', to: '/reports/exports' },
  { label: 'Smart Insights', to: '/reports/insights' },
];

export function ExecutiveDashboardPage() {
  const { data, isLoading, isFetching, error, refetch } = useAnalyticsSnapshot();
  const { widgets } = useDashboardPreferencesData();

  const orderedVisibleWidgets = [...widgets]
    .filter((w) => w.visible)
    .sort((a, b) => a.order - b.order);

  const isVisible = (id: string) => orderedVisibleWidgets.some((w) => w.id === id);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'RestroPilot' }, { label: 'Business Intelligence Studio' }]} />

      <PageHeader
        title="Executive Business Intelligence"
        description="Live multi-tenant analytics, financial reconciliation, menu engineering, and deterministic business insights."
        badge={<StatusBadge label="Orbit OS BI" tone="info" />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/reports/builder"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Report Builder
            </Link>
            <Link
              to="/reports/exports"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Export Center
            </Link>
          </div>
        }
      />

      <BiGlobalFilterBar
        lastUpdatedIso={data?.generatedAtIso}
        timezone={data?.timezone}
        isFetching={isFetching}
        onRefresh={() => void refetch()}
      />

      <nav aria-label="BI Studio Modules" className="no-print flex flex-wrap gap-1.5">
        {QUICK_REPORT_LINKS.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Card key={i} className="p-5">
              <SkeletonLoader lines={2} />
            </Card>
          ))}
        </div>
      ) : error || !data ? (
        <ErrorState
          title="Unable to load Executive Analytics"
          description={error instanceof Error ? error.message : 'Verify Supabase connection and report.read permission.'}
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          {isVisible('kpis') ? (
            <section aria-label="Executive KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(() => {
                const salesDelta = computeGrowthComparison(
                  data.financial.netSalesExclTaxPaise,
                  data.previousFinancial.netSalesExclTaxPaise
                );
                const collDelta = computeGrowthComparison(
                  data.financial.confirmedCollectionsPaise,
                  data.previousFinancial.confirmedCollectionsPaise
                );
                return (
                  <>
                    <Link to="/reports/sales" className="block transition-transform hover:-translate-y-0.5">
                      <StatCard
                        title="Net Sales (Excl. Tax)"
                        value={formatCurrencyFromPaise(data.financial.netSalesExclTaxPaise, data.currency)}
                        delta={salesDelta.label}
                        deltaTone={salesDelta.direction === 'up' ? 'positive' : salesDelta.direction === 'down' ? 'warning' : 'neutral'}
                        hint={`Gross ${formatCurrencyFromPaise(data.financial.grossItemSalesPaise, data.currency)} · Tax ${formatCurrencyFromPaise(data.financial.taxCollectedPaise, data.currency)}`}
                        icon={<Receipt className="h-5 w-5" />}
                      />
                    </Link>
                    <Link to="/reports/payments" className="block transition-transform hover:-translate-y-0.5">
                      <StatCard
                        title="Confirmed Collections"
                        value={formatCurrencyFromPaise(data.financial.confirmedCollectionsPaise, data.currency)}
                        delta={collDelta.label}
                        deltaTone={collDelta.direction === 'up' ? 'positive' : 'neutral'}
                        hint={`Verified Cash/UPI/Card · Unverified ${formatCurrencyFromPaise(data.payments.unverifiedPaise, data.currency)}`}
                        icon={<CreditCard className="h-5 w-5" />}
                      />
                    </Link>
                    <Link to="/reports/orders" className="block transition-transform hover:-translate-y-0.5">
                      <StatCard
                        title="Total Orders"
                        value={String(data.orders.total)}
                        delta={`${data.orders.completed} served`}
                        deltaTone="neutral"
                        hint={`AOV ${formatCurrencyFromPaise(data.orders.avgOrderValuePaise, data.currency)} · ${data.orders.avgItemsPerOrder} items/order`}
                        icon={<ShoppingBag className="h-5 w-5" />}
                      />
                    </Link>
                    <Link to="/reports/profitability" className="block transition-transform hover:-translate-y-0.5">
                      <StatCard
                        title="Est. Operating Profit"
                        value={formatCurrencyFromPaise(data.financial.estimatedOperatingProfitPaise, data.currency)}
                        delta={
                          data.financial.estimatedOperatingMarginPct !== null
                            ? `${data.financial.estimatedOperatingMarginPct}% margin`
                            : 'No sales'
                        }
                        deltaTone={data.financial.estimatedOperatingProfitPaise >= 0 ? 'positive' : 'warning'}
                        hint={`Expenses ${formatCurrencyFromPaise(data.financial.approvedOperatingExpensesPaise, data.currency)}`}
                        icon={<TrendingUp className="h-5 w-5" />}
                      />
                    </Link>
                    <Link to="/reports/expenses" className="block transition-transform hover:-translate-y-0.5">
                      <StatCard
                        title="Recorded Expenses"
                        value={formatCurrencyFromPaise(data.financial.approvedOperatingExpensesPaise, data.currency)}
                        delta={`${data.expenseBreakdown.length} categories`}
                        deltaTone="neutral"
                        hint="Approved operating expenses"
                        icon={<Wallet className="h-5 w-5" />}
                      />
                    </Link>
                    <Link to="/reports/payments" className="block transition-transform hover:-translate-y-0.5">
                      <StatCard
                        title="Outstanding Balances"
                        value={formatCurrencyFromPaise(data.financial.outstandingBalancePaise, data.currency)}
                        delta={data.payments.pendingCount > 0 ? `${data.payments.pendingCount} pending` : 'Settled'}
                        deltaTone={data.financial.outstandingBalancePaise > 0 ? 'warning' : 'positive'}
                        hint="Invoiced minus net verified collections"
                        icon={<AlertTriangle className="h-5 w-5" />}
                      />
                    </Link>
                    <Link to="/reports/tables" className="block transition-transform hover:-translate-y-0.5">
                      <StatCard
                        title="Active Tables"
                        value={`${data.tables.activeTables} / ${data.tables.totalTables}`}
                        delta={`${data.tables.occupancyRatePct}% occupied`}
                        deltaTone="neutral"
                        hint={`${data.tables.totalSessions} sessions · ${data.tables.avgSessionMinutes}m avg`}
                        icon={<Table2 className="h-5 w-5" />}
                      />
                    </Link>
                    <Link to="/reports/inventory" className="block transition-transform hover:-translate-y-0.5">
                      <StatCard
                        title="Inventory & Kitchen"
                        value={`${data.inventory.lowStockCount} Alerts`}
                        delta={`${data.kitchen.totalTickets} KOTs`}
                        deltaTone={data.inventory.lowStockCount > 0 ? 'warning' : 'positive'}
                        hint={`Delay threshold ${data.kitchen.delayThresholdMinutes}m`}
                        icon={<Boxes className="h-5 w-5" />}
                      />
                    </Link>
                  </>
                );
              })()}
            </section>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-12">
            {isVisible('revenue-trend') ? (
              <ChartCard
                title="Net Sales Trend & Period Comparison"
                description={`${data.dateLabel} · Tax excluded from revenue`}
                action={
                  <Link to="/reports/sales" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                    Drill down <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                }
                className="lg:col-span-8"
              >
                <TrendAreaChart
                  data={data.trendSeries.map((p) => ({
                    label: p.label,
                    value: p.netSalesPaise,
                    previousValue: p.prevNetSalesPaise,
                    formattedValue: formatCurrencyFromPaise(p.netSalesPaise, data.currency),
                    formattedPrevious: formatCurrencyFromPaise(p.prevNetSalesPaise, data.currency),
                  }))}
                  valueFormatter={(v) => formatCurrencyFromPaise(v, data.currency)}
                  ariaLabel="Net sales trend chart"
                />
              </ChartCard>
            ) : null}

            {isVisible('payment-mix') ? (
              <ChartCard
                title="Confirmed Payment Mix"
                description="Verified collections only (excludes pending UPI)"
                action={
                  <Link to="/reports/payments" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                    Details <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                }
                className="lg:col-span-4"
              >
                <DonutBreakdownChart
                  centerLabel="Verified"
                  centerValue={formatCurrencyFromPaise(data.financial.confirmedCollectionsPaise, data.currency)}
                  slices={[
                    {
                      label: 'Cash',
                      value: data.payments.cashPaise,
                      formattedValue: formatCurrencyFromPaise(data.payments.cashPaise, data.currency),
                    },
                    {
                      label: 'Direct UPI',
                      value: data.payments.upiPaise,
                      formattedValue: formatCurrencyFromPaise(data.payments.upiPaise, data.currency),
                    },
                    {
                      label: 'Card',
                      value: data.payments.cardPaise,
                      formattedValue: formatCurrencyFromPaise(data.payments.cardPaise, data.currency),
                    },
                  ]}
                />
              </ChartCard>
            ) : null}

            {isVisible('smart-insights') ? (
              <Card className="shadow-subtle lg:col-span-6">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 font-heading text-base">
                      <Lightbulb className="h-4 w-4 text-accent" />
                      Deterministic Smart Insights
                    </CardTitle>
                    <CardDescription>Rule-based operational & financial alerts (no AI predictions)</CardDescription>
                  </div>
                  <Link to="/reports/insights" className="text-xs font-semibold text-primary hover:underline">
                    View All
                  </Link>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {data.generatedInsightDrafts.length === 0 ? (
                    <EmptyState
                      title="No threshold alerts triggered"
                      description="Insights appear automatically as sales, expenses, stock, and kitchen metrics cross configured thresholds."
                    />
                  ) : (
                    data.generatedInsightDrafts.slice(0, 4).map((ins) => (
                      <div key={ins.dedupeKey} className="rounded-lg border bg-muted/30 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">{ins.title}</span>
                          <StatusBadge
                            label={ins.severity}
                            tone={
                              ins.severity === 'CRITICAL'
                                ? 'error'
                                : ins.severity === 'WARNING'
                                  ? 'warning'
                                  : ins.severity === 'POSITIVE'
                                    ? 'success'
                                    : 'info'
                            }
                          />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{ins.explanation}</p>
                        <div className="mt-2 flex items-center justify-between text-[11px]">
                          <span className="font-mono text-primary">
                            {ins.supportingMetricLabel}: {ins.supportingMetricValue}
                          </span>
                          <Link to={ins.targetRoute} className="font-semibold text-primary hover:underline">
                            Open Report →
                          </Link>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            ) : null}

            {isVisible('top-menu') ? (
              <Card className="shadow-subtle lg:col-span-6">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div>
                    <CardTitle className="font-heading text-base">Top Menu Performers</CardTitle>
                    <CardDescription>
                      Ranked by item revenue · {data.missingRecipeItemCount} item(s) awaiting recipe cost mapping
                    </CardDescription>
                  </div>
                  <Link to="/reports/menu-intelligence" className="text-xs font-semibold text-primary hover:underline">
                    Menu Matrix
                  </Link>
                </CardHeader>
                <CardContent>
                  {data.topMenuItems.length === 0 ? (
                    <EmptyState title="No menu sales in period" description="Menu item performance appears once orders are recorded." />
                  ) : (
                    <div className="space-y-2">
                      {data.topMenuItems.slice(0, 6).map((item) => (
                        <div key={item.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                          <div>
                            <p className="font-semibold text-foreground">{item.name}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {item.categoryName} · {item.quantitySold} sold
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge
                              label={item.engineeringCategory}
                              tone={
                                item.engineeringCategory === 'STAR'
                                  ? 'success'
                                  : item.engineeringCategory === 'UNCLASSIFIED'
                                    ? 'neutral'
                                    : 'info'
                              }
                            />
                            <span className="font-mono font-semibold">
                              {formatCurrencyFromPaise(item.revenuePaise, data.currency)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : null}

            {isVisible('peak-heatmap') ? (
              <ChartCard
                title="Peak Hour Heatmap"
                description={`Order distribution by day & hour (${data.timezone})`}
                action={
                  <Link to="/reports/peak-hours" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                    <Flame className="h-3.5 w-3.5" /> Staffing View
                  </Link>
                }
                className="lg:col-span-8"
              >
                <PeakHourHeatmap cells={data.heatmapCells} />
              </ChartCard>
            ) : null}

            {isVisible('expense-mix') ? (
              <Card className="shadow-subtle lg:col-span-4">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div>
                    <CardTitle className="font-heading text-base">Expense Breakdown</CardTitle>
                    <CardDescription>Approved operating expenses</CardDescription>
                  </div>
                  <Link to="/reports/expenses" className="text-xs font-semibold text-primary hover:underline">
                    Manage
                  </Link>
                </CardHeader>
                <CardContent>
                  {data.expenseBreakdown.length === 0 ? (
                    <EmptyState title="No expenses recorded" description="Record operating expenses to track cost structure." />
                  ) : (
                    <div className="space-y-2.5">
                      {data.expenseBreakdown.slice(0, 6).map((exp) => (
                        <div key={exp.category} className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground">{exp.category}</span>
                          <span className="font-mono text-muted-foreground">
                            {formatCurrencyFromPaise(exp.amountPaise, data.currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : null}

            {isVisible('inventory-health') ? (
              <Card className="shadow-subtle lg:col-span-12">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 font-heading text-base">
                      <ChefHat className="h-4 w-4 text-primary" />
                      Inventory & Kitchen Health
                    </CardTitle>
                    <CardDescription>Low-stock alerts, wastage movements, and KDS readiness</CardDescription>
                  </div>
                  <div className="flex gap-3 text-xs font-semibold">
                    <Link to="/reports/inventory" className="text-primary hover:underline">Inventory →</Link>
                    <Link to="/reports/kitchen" className="text-primary hover:underline">Kitchen →</Link>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-lg border p-3 text-xs">
                    <p className="text-muted-foreground">Low Stock Items</p>
                    <p className="mt-1 font-heading text-xl font-bold">{data.inventory.lowStockCount}</p>
                    <p className="text-[11px] text-muted-foreground">Out of {data.inventory.totalItems} active SKUs</p>
                  </div>
                  <div className="rounded-lg border p-3 text-xs">
                    <p className="text-muted-foreground">Recorded Wastage Qty</p>
                    <p className="mt-1 font-heading text-xl font-bold">{data.inventory.wastageQty}</p>
                    <p className="text-[11px] text-muted-foreground">From verified stock movements</p>
                  </div>
                  <div className="rounded-lg border p-3 text-xs">
                    <p className="text-muted-foreground">Kitchen Tickets (KOT)</p>
                    <p className="mt-1 font-heading text-xl font-bold">{data.kitchen.totalTickets}</p>
                    <p className="text-[11px] text-muted-foreground">Delay threshold: {data.kitchen.delayThresholdMinutes} min</p>
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
