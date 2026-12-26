import * as React from 'react';
import { AlertTriangle, CheckCircle2, ChefHat, Clock, Flame } from 'lucide-react';
import { computeKitchenPerformanceMetrics } from '@restropilot/utils';
import {
  BentoCard,
  BentoGrid,
  DataTable,
  DateRangeFilter,
  ErrorState,
  OrbitBarChart,
  SelectControl,
  SkeletonLoader,
  StatCard,
  StatusBadge,
  type DateRangePreset,
} from '@restropilot/ui';
import { KitchenStudioHeader } from '../../components/kitchen/KitchenStudioHeader';
import { useKitchenStudioBundle } from '../../hooks/useKitchenData';

export function KitchenPerformancePage() {
  const { data, isLoading, error, refetch, realtimeState } = useKitchenStudioBundle();
  const [dateRange, setDateRange] = React.useState<DateRangePreset>('today');
  const [stationFilter, setStationFilter] = React.useState<string>('ALL');

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to calculate kitchen performance"
        description={error instanceof Error ? error.message : 'Check workspace permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const now = new Date();
  const fromIso = (() => {
    if (dateRange === 'today') {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      return start.toISOString();
    }
    if (dateRange === '7d') {
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    }
    if (dateRange === '30d') {
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }
    return null;
  })();

  const summary = computeKitchenPerformanceMetrics(data.tickets, {
    stationIdFilter: stationFilter === 'ALL' ? null : stationFilter,
    fromIso,
    nowMs: now.getTime(),
  });

  const barData = summary.stationBreakdown.map((s) => ({
    label: s.stationName.slice(0, 10),
    value: s.completedTickets + s.activeTickets,
    formattedValue: `${s.completedTickets} done / ${s.activeTickets} live`,
    highlight: s.delayedTickets > 0,
  }));

  return (
    <div className="space-y-6">
      <KitchenStudioHeader
        restaurantName={data.restaurant.name}
        title="Kitchen Performance Overview"
        description="Auditable preparation speed, delayed ticket monitoring, and station workload metrics derived strictly from persisted KOT timestamps."
        realtimeState={realtimeState}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeFilter value={dateRange} onChange={setDateRange} />
            <SelectControl
              aria-label="Filter metrics by station"
              value={stationFilter}
              onChange={(e) => setStationFilter(e.target.value)}
              options={[
                { value: 'ALL', label: 'All Stations' },
                ...data.stations.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Avg Accept → Ready"
          value={
            summary.avgAcceptanceToReadyMinutes !== null
              ? `${summary.avgAcceptanceToReadyMinutes} min`
              : '—'
          }
          delta="From acceptedAt to readyAt"
          accent="primary"
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          title="Avg Active Cook"
          value={
            summary.avgActivePrepMinutes !== null
              ? `${summary.avgActivePrepMinutes} min`
              : '—'
          }
          delta="From prepStartedAt to readyAt"
          accent="available"
          icon={<Flame className="h-4 w-4" />}
        />
        <StatCard
          title="Completed Tickets"
          value={String(summary.completedTickets)}
          delta={`${summary.completedItemUnits} finished portions`}
          deltaTone="positive"
          accent="available"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <StatCard
          title="Active Workload"
          value={String(summary.activeTickets)}
          delta="Queued + Preparing KOTs"
          accent="primary"
          icon={<ChefHat className="h-4 w-4" />}
        />
        <StatCard
          title="Delayed Tickets"
          value={String(summary.delayedTickets)}
          delta="Exceeded expected prep time"
          deltaTone={summary.delayedTickets > 0 ? 'warning' : 'positive'}
          accent="ember"
          icon={<AlertTriangle className="h-4 w-4" />}
        />
      </div>

      <BentoGrid>
        <div className="lg:col-span-6">
          <BentoCard
            title="Station Ticket Volume"
            description="Active + completed KOT tickets across active kitchen counters"
            badge={<StatusBadge label="Live Timestamps" tone="emerald" dot={false} />}
          >
            {barData.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                No KOT data recorded in selected window.
              </p>
            ) : (
              <OrbitBarChart data={barData} />
            )}
          </BentoCard>
        </div>

        <div className="lg:col-span-6">
          <BentoCard
            title="Transparent Metric Definitions"
            description="Prepared for Day 15 Reports & Analytics with zero fabricated targets"
          >
            <ul className="space-y-2.5 text-xs text-muted-foreground">
              <li>
                <strong className="text-foreground">Avg Accept → Ready:</strong> Mean elapsed minutes between immutable order acceptance (<code>accepted_at</code>) and station completion (<code>ready_at</code>).
              </li>
              <li>
                <strong className="text-foreground">Avg Active Cook:</strong> Mean elapsed minutes between kitchen start (<code>prep_started_at</code>) and ticket completion (<code>ready_at</code>).
              </li>
              <li>
                <strong className="text-foreground">Delayed Tickets:</strong> Non-cancelled tickets where elapsed duration exceeds the ticket&apos;s resolved <code>expected_prep_minutes</code>.
              </li>
              <li>
                <strong className="text-foreground">Completed Portions:</strong> Sum of individual <code>ready_quantity</code> units finished by kitchen staff.
              </li>
            </ul>
          </BentoCard>
        </div>

        <div className="lg:col-span-12">
          <BentoCard title="Station Breakdown">
            <DataTable
              rows={summary.stationBreakdown}
              rowKey={(r) => r.stationId ?? 'unassigned'}
              emptyMessage="No station workload recorded yet."
              columns={[
                {
                  key: 'station',
                  header: 'Kitchen Station',
                  render: (r) => (
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: r.colorHex }}
                      />
                      <span>{r.stationName}</span>
                    </span>
                  ),
                },
                {
                  key: 'active',
                  header: 'Live Active',
                  align: 'right',
                  render: (r) => <span className="font-mono font-bold">{r.activeTickets}</span>,
                },
                {
                  key: 'completed',
                  header: 'Completed KOTs',
                  align: 'right',
                  render: (r) => <span className="font-mono font-bold">{r.completedTickets}</span>,
                },
                {
                  key: 'units',
                  header: 'Dishes Ready',
                  align: 'right',
                  render: (r) => <span className="font-mono font-bold">{r.completedItemUnits}</span>,
                },
                {
                  key: 'avg',
                  header: 'Avg Accept → Ready',
                  align: 'right',
                  render: (r) => (
                    <span className="font-mono">
                      {r.avgPrepMinutes !== null ? `${r.avgPrepMinutes} min` : '—'}
                    </span>
                  ),
                },
                {
                  key: 'delayed',
                  header: 'Delayed',
                  align: 'right',
                  render: (r) => (
                    <StatusBadge
                      label={String(r.delayedTickets)}
                      tone={r.delayedTickets > 0 ? 'error' : 'success'}
                      dot={false}
                    />
                  ),
                },
              ]}
            />
          </BentoCard>
        </div>
      </BentoGrid>
    </div>
  );
}
