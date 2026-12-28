import * as React from 'react';
import { Copy, Play, Save } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth, useTenant } from '@restropilot/auth';
import {
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Input,
  PageHeader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import {
  ALLOWED_CHART_TYPES,
  ALLOWED_REPORT_CATEGORIES,
  ALLOWED_REPORT_DIMENSIONS,
  ALLOWED_REPORT_METRICS,
  formatCurrencyFromPaise,
  validateReportDefinition,
} from '@restropilot/utils';
import { useAnalyticsSnapshot, useSavedReportsData } from '../../hooks/useAnalyticsData';
import { saveCustomReport } from '../../services/analyticsService';

export function CustomReportBuilderPage() {
  const { activeRestaurantId } = useTenant();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: snapshot } = useAnalyticsSnapshot();
  const { data: savedReports = [] } = useSavedReportsData();

  const [reportName, setReportName] = React.useState('Custom Revenue & Margin Summary');
  const [category, setCategory] = React.useState<string>('SALES');
  const [selectedMetrics, setSelectedMetrics] = React.useState<string[]>(['net_sales_paise', 'order_count']);
  const [selectedDimensions, setSelectedDimensions] = React.useState<string[]>(['category']);
  const [chartType, setChartType] = React.useState<string>('table');
  const [isShared, setIsShared] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const toggleItem = (list: string[], setter: (next: string[]) => void, item: string) => {
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const validation = validateReportDefinition({
    category,
    metrics: selectedMetrics,
    dimensions: selectedDimensions,
    chartType,
  });

  const handleSave = async () => {
    if (!activeRestaurantId || !user?.id) return;
    if (!validation.valid) {
      setToast(validation.errors[0] ?? 'Invalid report definition');
      return;
    }
    try {
      await saveCustomReport({
        restaurantId: activeRestaurantId,
        userId: user.id,
        name: reportName.trim() || 'Untitled Report',
        category,
        definition: {
          category,
          metrics: selectedMetrics,
          dimensions: selectedDimensions,
          chartType,
        },
        isShared,
      });
      await queryClient.invalidateQueries({ queryKey: ['bi-saved-reports', activeRestaurantId] });
      setToast('Saved report template to tenant workspace.');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Unable to save report');
    }
  };

  const previewRows = React.useMemo(() => {
    if (!snapshot) return [];
    return snapshot.categorySales.map((c) => ({
      id: c.categoryId,
      dimension: c.categoryName,
      netSales: formatCurrencyFromPaise(c.revenuePaise, snapshot.currency),
      orders: c.quantitySold,
    }));
  }, [snapshot]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'BI Studio' }, { label: 'Custom Report Builder' }]} />
      <PageHeader
        title="Custom Report Builder"
        description="Build allowlisted, tenant-scoped reports without arbitrary SQL. Save personal or shared restaurant templates."
        actions={
          <Link to="/reports" className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted">
            ← Executive Dashboard
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Report Configuration</CardTitle>
            <CardDescription>All metrics & dimensions are strictly allowlisted.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div>
              <label className="font-medium">Report Name</label>
              <Input value={reportName} onChange={(e) => setReportName(e.target.value)} className="mt-1" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="font-medium">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-xs"
                >
                  {ALLOWED_REPORT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium">Visualization</label>
                <select
                  value={chartType}
                  onChange={(e) => setChartType(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-xs"
                >
                  {ALLOWED_CHART_TYPES.map((t) => (
                    <option key={t} value={t}>{t.toUpperCase()}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="font-medium">Approved Metrics</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ALLOWED_REPORT_METRICS.map((m) => {
                  const active = selectedMetrics.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => toggleItem(selectedMetrics, setSelectedMetrics, m)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${active ? 'border-primary bg-primary text-primary-foreground' : 'bg-background text-muted-foreground'}`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="font-medium">Approved Dimensions</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ALLOWED_REPORT_DIMENSIONS.map((d) => {
                  const active = selectedDimensions.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleItem(selectedDimensions, setSelectedDimensions, d)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${active ? 'border-accent bg-accent text-accent-foreground' : 'bg-background text-muted-foreground'}`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2">
              <input type="checkbox" checked={isShared} onChange={(e) => setIsShared(e.target.checked)} />
              <span>Share with authorized restaurant team members</span>
            </label>

            {!validation.valid ? (
              <p className="text-destructive">{validation.errors.join(' ')}</p>
            ) : null}

            <div className="flex gap-2 pt-2">
              <Button size="sm" onClick={() => void handleSave()} disabled={!validation.valid}>
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Save Report
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Play className="h-4 w-4 text-primary" />
                Live Report Preview
              </CardTitle>
              <CardDescription>
                Metrics: {selectedMetrics.join(', ') || 'None'} · Dimensions: {selectedDimensions.join(', ') || 'None'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                rows={previewRows}
                rowKey={(r) => r.id}
                emptyMessage="No matching rows in selected period."
                columns={[
                  { key: 'dim', header: 'Dimension', render: (r) => <span className="font-semibold">{r.dimension}</span> },
                  { key: 'sales', header: 'Net Sales', render: (r) => r.netSales },
                  { key: 'ord', header: 'Qty / Orders', render: (r) => r.orders },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Saved Reports & Templates</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                rows={savedReports}
                rowKey={(r) => r.id}
                emptyMessage="No saved custom reports yet."
                columns={[
                  { key: 'name', header: 'Name', render: (r) => <span className="font-semibold">{r.name}</span> },
                  { key: 'cat', header: 'Category', render: (r) => <StatusBadge label={r.category} tone="info" /> },
                  { key: 'vis', header: 'Visibility', render: (r) => (r.isShared ? 'Shared' : 'Personal') },
                  {
                    key: 'dup',
                    header: 'Action',
                    render: (r) => (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setReportName(`${r.name} (Copy)`);
                          setCategory(r.category);
                        }}
                      >
                        <Copy className="mr-1 h-3 w-3" /> Duplicate
                      </Button>
                    ),
                  },
                ]}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
