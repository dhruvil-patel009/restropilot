import * as React from 'react';
import { ArrowDown, ArrowUp, Download, Lightbulb, Printer, RotateCcw, Save } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth, useTenant } from '@restropilot/auth';
import type { AnalyticsSettingsRecord, DashboardWidgetPreference } from '@restropilot/types';
import {
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  Input,
  PageHeader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import {
  buildCsvExport,
  buildSpreadsheetXmlExport,
  formatCurrencyFromPaise,
} from '@restropilot/utils';
import {
  useAnalyticsSettingsData,
  useAnalyticsSnapshot,
  useDashboardPreferencesData,
  useExportJobsData,
  usePersistedInsightsData,
} from '../../hooks/useAnalyticsData';
import {
  DEFAULT_DASHBOARD_WIDGETS,
  recordExportJob,
  updateInsightStatus,
} from '../../services/analyticsService';

function triggerBlobDownload(content: string, mimeType: string, filename: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ReportExportCenterPage() {
  const { activeRestaurantId, activeMembership } = useTenant();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: snapshot } = useAnalyticsSnapshot();
  const { data: jobs = [] } = useExportJobsData();
  const [toast, setToast] = React.useState<string | null>(null);

  const handleExport = async (format: 'CSV' | 'XLSX' | 'PDF') => {
    if (!snapshot || !activeRestaurantId || !user?.id) return;
    if (format === 'PDF') {
      window.print();
      await recordExportJob({
        restaurantId: activeRestaurantId,
        userId: user.id,
        reportName: 'Executive Financial & Sales Summary',
        exportFormat: 'PDF',
        rowCount: snapshot.topMenuItems.length,
        fileSizeBytes: 0,
        filters: { dateLabel: snapshot.dateLabel },
      });
      await queryClient.invalidateQueries({ queryKey: ['bi-export-jobs', activeRestaurantId] });
      return;
    }

    const headers = ['Menu Item', 'Category', 'Qty Sold', 'Revenue', 'Engineering Quadrant'];
    const rows = snapshot.topMenuItems.map((i) => [
      i.name,
      i.categoryName,
      i.quantitySold,
      formatCurrencyFromPaise(i.revenuePaise, snapshot.currency),
      i.engineeringCategory,
    ]);
    const meta = {
      restaurantName: activeMembership?.restaurantName ?? 'RestroPilot Restaurant',
      reportTitle: 'Menu & Sales Performance Export',
      dateRangeLabel: snapshot.dateLabel,
    };

    const content =
      format === 'CSV'
        ? buildCsvExport(headers, rows, meta)
        : buildSpreadsheetXmlExport(headers, rows, meta);

    triggerBlobDownload(
      content,
      format === 'CSV' ? 'text/csv;charset=utf-8;' : 'application/vnd.ms-excel',
      `restropilot-report-${new Date().toISOString().slice(0, 10)}.${format === 'CSV' ? 'csv' : 'xls'}`
    );

    await recordExportJob({
      restaurantId: activeRestaurantId,
      userId: user.id,
      reportName: meta.reportTitle,
      exportFormat: format,
      rowCount: rows.length,
      fileSizeBytes: content.length,
      filters: { dateLabel: snapshot.dateLabel },
    });
    await queryClient.invalidateQueries({ queryKey: ['bi-export-jobs', activeRestaurantId] });
    setToast(`${format} export generated with formula-injection protection.`);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'BI Studio' }, { label: 'Report Export Center' }]} />
      <PageHeader
        title="Report Export Center"
        description="Permission-protected CSV, Excel SpreadsheetML, and Print-PDF exports with formula injection neutralization."
        actions={
          <Link to="/reports" className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted">
            ← Executive Dashboard
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <h3 className="font-heading text-sm font-bold">CSV Export</h3>
          <p className="mt-1 text-xs text-muted-foreground">UTF-8 CSV with OWASP formula-injection sanitization.</p>
          <Button className="mt-4 w-full" size="sm" onClick={() => void handleExport('CSV')}>
            <Download className="mr-1.5 h-4 w-4" /> Download CSV
          </Button>
        </Card>
        <Card className="p-5">
          <h3 className="font-heading text-sm font-bold">Excel (XLSX / SpreadsheetML)</h3>
          <p className="mt-1 text-xs text-muted-foreground">Branded workbook with date range & filter headers.</p>
          <Button className="mt-4 w-full" size="sm" variant="outline" onClick={() => void handleExport('XLSX')}>
            <Download className="mr-1.5 h-4 w-4" /> Download Excel
          </Button>
        </Card>
        <Card className="p-5">
          <h3 className="font-heading text-sm font-bold">Print / PDF Report</h3>
          <p className="mt-1 text-xs text-muted-foreground">Print-ready layout stripping navigation chrome.</p>
          <Button className="mt-4 w-full" size="sm" variant="outline" onClick={() => void handleExport('PDF')}>
            <Printer className="mr-1.5 h-4 w-4" /> Print / Save PDF
          </Button>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Export Audit History</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={jobs}
            rowKey={(r) => r.id}
            emptyMessage="No exports generated yet."
            columns={[
              { key: 'name', header: 'Report', render: (r) => <span className="font-semibold">{r.reportName}</span> },
              { key: 'fmt', header: 'Format', render: (r) => <StatusBadge label={r.exportFormat} tone="info" /> },
              { key: 'rows', header: 'Rows', render: (r) => r.rowCount },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge label={r.status} tone="success" /> },
              { key: 'at', header: 'Generated', render: (r) => new Date(r.createdAt).toLocaleString() },
            ]}
          />
        </CardContent>
      </Card>

      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}

export function SmartBusinessInsightsPage() {
  const { activeRestaurantId } = useTenant();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: snapshot } = useAnalyticsSnapshot();
  const { data: persisted = [] } = usePersistedInsightsData();
  const [dismissedKeys, setDismissedKeys] = React.useState<string[]>([]);

  const visibleDrafts = (snapshot?.generatedInsightDrafts ?? []).filter(
    (d) => !dismissedKeys.includes(d.dedupeKey)
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'BI Studio' }, { label: 'Smart Business Insights' }]} />
      <PageHeader
        title="Rule-Based Smart Business Insights"
        description="Deterministic threshold engine analyzing sales, margins, wastage, stock, kitchen prep, and expenses. No paid AI APIs or fabricated predictions."
        actions={
          <Link to="/reports" className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted">
            ← Executive Dashboard
          </Link>
        }
      />

      {visibleDrafts.length === 0 && persisted.length === 0 ? (
        <EmptyState title="All clear" description="No active operational or financial threshold alerts for this period." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleDrafts.map((ins) => (
            <Card key={ins.dedupeKey} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-accent" />
                  <h3 className="font-heading text-sm font-bold">{ins.title}</h3>
                </div>
                <StatusBadge
                  label={ins.severity}
                  tone={ins.severity === 'CRITICAL' ? 'error' : ins.severity === 'WARNING' ? 'warning' : 'info'}
                />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{ins.explanation}</p>
              <p className="mt-2 text-xs font-medium text-foreground">
                Recommended Action: {ins.recommendedAction}
              </p>
              <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs">
                <span className="font-mono text-primary">
                  {ins.supportingMetricLabel}: {ins.supportingMetricValue}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setDismissedKeys((prev) => [...prev, ins.dedupeKey])}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Dismiss
                  </button>
                  <Link to={ins.targetRoute} className="font-semibold text-primary hover:underline">
                    Open Report →
                  </Link>
                </div>
              </div>
            </Card>
          ))}

          {persisted.map((ins) => (
            <Card key={ins.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-heading text-sm font-bold">{ins.title}</h3>
                <StatusBadge label={ins.status} tone="neutral" />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">{ins.explanation}</p>
              <div className="mt-3 flex justify-end gap-2 text-xs">
                {ins.status === 'ACTIVE' && activeRestaurantId && user?.id ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void updateInsightStatus(ins.id, activeRestaurantId, 'ACKNOWLEDGED', user.id).then(() =>
                        queryClient.invalidateQueries({ queryKey: ['bi-insights', activeRestaurantId] })
                      )
                    }
                  >
                    Acknowledge
                  </Button>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function DashboardCustomizationPage() {
  const { query, mutation, widgets } = useDashboardPreferencesData();
  const [localWidgets, setLocalWidgets] = React.useState<DashboardWidgetPreference[]>(widgets);
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    setLocalWidgets(widgets);
  }, [widgets]);

  const move = (idx: number, delta: -1 | 1) => {
    const next = [...localWidgets].sort((a, b) => a.order - b.order);
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    const temp = next[idx]!;
    next[idx] = next[target]!;
    next[target] = temp;
    setLocalWidgets(next.map((w, i) => ({ ...w, order: i })));
  };

  const toggle = (id: string) => {
    setLocalWidgets((prev) => prev.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)));
  };

  const handleSave = async () => {
    await mutation.mutateAsync({
      preferredDateRange: query.data?.preferredDateRange ?? '7d',
      preferredChartType: query.data?.preferredChartType ?? 'area',
      widgets: localWidgets,
    });
    setToast('Dashboard preferences saved.');
  };

  const sorted = [...localWidgets].sort((a, b) => a.order - b.order);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Breadcrumb items={[{ label: 'BI Studio' }, { label: 'Customize Dashboard' }]} />
      <PageHeader
        title="Personalized Dashboard Layout"
        description="Keyboard-accessible widget visibility and ordering. Permissions are always enforced on the backend."
        actions={
          <Link to="/reports" className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted">
            ← Executive Dashboard
          </Link>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Executive Bento Widgets</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {sorted.map((w, idx) => (
            <div key={w.id} className="flex items-center justify-between rounded-lg border p-3 text-xs">
              <label className="flex items-center gap-2.5 font-medium">
                <input type="checkbox" checked={w.visible} onChange={() => toggle(w.id)} />
                <span>{w.label}</span>
              </label>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label={`Move ${w.label} up`}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button variant="outline" size="sm" onClick={() => move(idx, 1)} disabled={idx === sorted.length - 1} aria-label={`Move ${w.label} down`}>
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
          <div className="flex justify-between pt-3">
            <Button variant="outline" size="sm" onClick={() => setLocalWidgets(DEFAULT_DASHBOARD_WIDGETS)}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset Default
            </Button>
            <Button size="sm" onClick={() => void handleSave()} disabled={mutation.isPending}>
              <Save className="mr-1.5 h-3.5 w-3.5" /> Save Layout
            </Button>
          </div>
        </CardContent>
      </Card>

      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}

export function AnalyticsSettingsPage() {
  const { query, mutation } = useAnalyticsSettingsData();
  const [form, setForm] = React.useState<AnalyticsSettingsRecord | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (query.data) setForm(query.data);
  }, [query.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    await mutation.mutateAsync(form);
    setToast('Analytics thresholds & business day cutoff updated.');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Breadcrumb items={[{ label: 'BI Studio' }, { label: 'Analytics Settings' }]} />
      <PageHeader
        title="Analytics Settings"
        description="Configure overnight business day cutoff, menu engineering thresholds, KDS delay SLA, and insight triggers."
        actions={
          <Link to="/reports" className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted">
            ← Executive Dashboard
          </Link>
        }
      />
      {form ? (
        <Card>
          <CardContent className="pt-6">
            <form onSubmit={(e) => void handleSave(e)} className="grid gap-4 text-xs sm:grid-cols-2">
              <div>
                <label className="font-medium">Overnight Business Day Cutoff Hour (0–6)</label>
                <Input
                  type="number"
                  min={0}
                  max={6}
                  value={form.businessDayCutoffHour}
                  onChange={(e) => setForm({ ...form, businessDayCutoffHour: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="font-medium">KDS Delay Threshold (minutes)</label>
                <Input
                  type="number"
                  min={1}
                  max={180}
                  value={form.kdsDelayThresholdMinutes}
                  onChange={(e) => setForm({ ...form, kdsDelayThresholdMinutes: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="font-medium">Menu Popularity Threshold (%)</label>
                <Input
                  type="number"
                  min={10}
                  max={100}
                  value={form.menuEngPopularityThresholdPct}
                  onChange={(e) => setForm({ ...form, menuEngPopularityThresholdPct: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="font-medium">Menu Margin Threshold (%)</label>
                <Input
                  type="number"
                  min={10}
                  max={100}
                  value={form.menuEngMarginThresholdPct}
                  onChange={(e) => setForm({ ...form, menuEngMarginThresholdPct: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="font-medium">Food Cost Warning (%)</label>
                <Input
                  type="number"
                  min={5}
                  max={95}
                  value={form.insightFoodCostWarnPct}
                  onChange={(e) => setForm({ ...form, insightFoodCostWarnPct: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="font-medium">Expense Spike Alert (%)</label>
                <Input
                  type="number"
                  min={5}
                  max={200}
                  value={form.insightExpenseSpikePct}
                  onChange={(e) => setForm({ ...form, insightExpenseSpikePct: Number(e.target.value) })}
                />
              </div>
              <div className="sm:col-span-2 flex justify-end pt-2">
                <Button type="submit" size="sm" disabled={mutation.isPending}>
                  <Save className="mr-1.5 h-3.5 w-3.5" /> Save Analytics Settings
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
