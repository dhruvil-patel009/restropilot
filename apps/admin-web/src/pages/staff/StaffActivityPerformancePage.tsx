import * as React from 'react';
import { Activity, BarChart3, Clock, ShoppingBag, Utensils } from 'lucide-react';
import { ROLE_LABELS } from '@restropilot/auth';
import {
  computeStaffOperationalMetrics,
  formatOrderAgeLabel,
  formatWorkedDuration,
} from '@restropilot/utils';
import {
  BentoCard,
  BentoGrid,
  ChartCard,
  DataTable,
  DateRangeFilter,
  EmptyState,
  ErrorState,
  OrbitBarChart,
  SearchInput,
  SelectControl,
  SkeletonLoader,
  StatCard,
  StatusBadge,
  type DateRangePreset,
} from '@restropilot/ui';
import { StaffStudioHeader } from '../../components/staff/StaffStudioHeader';
import { useStaffCommandBundle } from '../../hooks/useStaffData';

function resolveFromIso(preset: DateRangePreset): string | null {
  const now = new Date();
  if (preset === 'today') {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    return start.toISOString();
  }
  if (preset === '7d') {
    return new Date(now.getTime() - 7 * 86_400_000).toISOString();
  }
  if (preset === '30d') {
    return new Date(now.getTime() - 30 * 86_400_000).toISOString();
  }
  if (preset === 'month') {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  }
  return null;
}

export function StaffActivityHistoryPage() {
  const { data, isLoading, error, refetch, realtimeState } = useStaffCommandBundle();
  const [search, setSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState('ALL');
  const [staffFilter, setStaffFilter] = React.useState('ALL');

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Staff Activity Feed"
        description={error instanceof Error ? error.message : 'Check audit permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const activityTypes = Array.from(new Set(data.activityLogs.map((a) => a.activityType))).sort();
  const q = search.trim().toLowerCase();

  const filtered = data.activityLogs.filter((log) => {
    if (typeFilter !== 'ALL' && log.activityType !== typeFilter) return false;
    if (
      staffFilter !== 'ALL' &&
      log.userId !== staffFilter &&
      log.actorUserId !== staffFilter
    ) {
      return false;
    }
    if (!q) return true;
    return (
      log.summary.toLowerCase().includes(q) ||
      log.activityType.toLowerCase().includes(q) ||
      (log.staffName ?? '').toLowerCase().includes(q) ||
      (log.actorName ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <StaffStudioHeader
        restaurantName={data.restaurant.name}
        title="Staff Operational Activity Timeline"
        description="Append-only immutable feed recording assignments, shift updates, attendance punches, requests, and food deliveries."
        realtimeState={realtimeState}
        pendingRequestsCount={data.pendingServiceRequestsCount}
      />

      <div className="grid gap-3 rounded-2xl border bg-card p-3 sm:grid-cols-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search event summary…" />
        <SelectControl
          aria-label="Filter by activity type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          options={[
            { value: 'ALL', label: 'All Activity Types' },
            ...activityTypes.map((t) => ({ value: t, label: t })),
          ]}
        />
        <SelectControl
          aria-label="Filter by staff member"
          value={staffFilter}
          onChange={(e) => setStaffFilter(e.target.value)}
          options={[
            { value: 'ALL', label: 'All Employees' },
            ...data.profiles.map((p) => ({ value: p.userId, label: p.displayName })),
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching activity entries"
          description="Operational actions performed across Staff, Table Assignment, Waiter PWA, and KDS appear here cleanly."
          icon={<Activity className="h-7 w-7" />}
        />
      ) : (
        <BentoCard title={`Audit Stream (${filtered.length})`}>
          <DataTable
            rows={filtered}
            rowKey={(r) => r.id}
            columns={[
              {
                key: 'type',
                header: 'Event',
                render: (r) => <StatusBadge label={r.activityType} tone="info" dot={false} />,
              },
              {
                key: 'summary',
                header: 'Summary',
                render: (r) => (
                  <div>
                    <p className="font-medium text-foreground">{r.summary}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Actor: {r.actorName ?? 'System'}
                      {r.staffName ? ` → Target: ${r.staffName}` : ''}
                    </p>
                  </div>
                ),
              },
              {
                key: 'entity',
                header: 'Entity',
                render: (r) => (
                  <span className="font-mono text-xs text-muted-foreground">{r.entityType}</span>
                ),
              },
              {
                key: 'time',
                header: 'Recorded',
                align: 'right',
                render: (r) => (
                  <div className="font-mono text-xs text-muted-foreground">
                    <div>{formatOrderAgeLabel(r.createdAt)} ago</div>
                    <div className="text-[10px]">
                      {new Date(r.createdAt).toLocaleTimeString()}
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </BentoCard>
      )}
    </div>
  );
}

export function StaffPerformanceOverviewPage() {
  const { data, isLoading, error, refetch, realtimeState } = useStaffCommandBundle();
  const [dateRange, setDateRange] = React.useState<DateRangePreset>('7d');

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Staff Performance"
        description={error instanceof Error ? error.message : 'Check permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const fromIso = resolveFromIso(dateRange);
  const metrics = computeStaffOperationalMetrics({
    members: data.profiles.map((p) => ({
      userId: p.userId,
      displayName: p.displayName,
      role: p.role,
      department: p.department,
    })),
    orders: data.recentOrders,
    serviceRequests: data.serviceRequests,
    attendance: data.attendance,
    activityLogs: data.activityLogs,
    tableAssignments: data.tableAssignments,
    fromIso,
  });

  const totalOrdersHandled = metrics.reduce((acc, m) => acc + m.ordersHandledCount, 0);
  const totalRequestsResolved = metrics.reduce((acc, m) => acc + m.requestsResolvedCount, 0);
  const totalDeliveries = metrics.reduce((acc, m) => acc + m.foodDeliveriesConfirmedCount, 0);
  const totalMinutes = metrics.reduce((acc, m) => acc + m.totalWorkedMinutes, 0);

  const chartData = metrics
    .map((m) => ({
      label: m.displayName.split(' ')[0] ?? m.displayName,
      value: m.ordersHandledCount + m.requestsResolvedCount + m.foodDeliveriesConfirmedCount,
      formattedValue: `${m.ordersHandledCount + m.requestsResolvedCount + m.foodDeliveriesConfirmedCount} ops`,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <StaffStudioHeader
        restaurantName={data.restaurant.name}
        title="Staff Operational Performance"
        description="Real metrics calculated from orders, service requests, kitchen deliveries, and server attendance logs (no synthetic scores)."
        realtimeState={realtimeState}
        pendingRequestsCount={data.pendingServiceRequestsCount}
        actions={<DateRangeFilter value={dateRange} onChange={setDateRange} />}
      />

      <BentoGrid columns={4}>
        <StatCard
          title="Orders Handled"
          value={String(totalOrdersHandled)}
          hint="Placed or accepted in window"
          icon={<ShoppingBag className="h-5 w-5" />}
          accent="primary"
        />
        <StatCard
          title="Requests Resolved"
          value={String(totalRequestsResolved)}
          hint="Guest service alerts completed"
          icon={<BarChart3 className="h-5 w-5" />}
          accent="available"
        />
        <StatCard
          title="Deliveries Confirmed"
          value={String(totalDeliveries)}
          hint="Dishes handed off to tables"
          icon={<Utensils className="h-5 w-5" />}
          accent="ember"
        />
        <StatCard
          title="Logged Duty Time"
          value={formatWorkedDuration(totalMinutes)}
          hint="Verified server attendance"
          icon={<Clock className="h-5 w-5" />}
          accent="info"
        />
      </BentoGrid>

      <ChartCard
        title="Combined Service Throughput by Employee"
        description="Sum of handled orders, resolved service calls, and confirmed dish deliveries."
      >
        {chartData.every((c) => c.value === 0) ? (
          <EmptyState
            title="No recorded operations in selected range"
            description="Metrics update automatically as staff take orders, serve KDS items, and resolve guest requests."
          />
        ) : (
          <OrbitBarChart data={chartData} heightPx={200} accent="available" />
        )}
      </ChartCard>

      <BentoCard
        title="Employee Operational Breakdown"
        description="Every column derives directly from persisted PostgreSQL records."
      >
        <DataTable
          rows={metrics}
          rowKey={(r) => r.userId}
          columns={[
            {
              key: 'name',
              header: 'Team Member',
              render: (r) => (
                <div>
                  <p className="font-semibold text-foreground">{r.displayName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {ROLE_LABELS[r.role as keyof typeof ROLE_LABELS] ?? r.role} · {r.department}
                  </p>
                </div>
              ),
            },
            {
              key: 'tables',
              header: 'Assigned Tables',
              align: 'right',
              render: (r) => <span className="font-mono font-semibold">{r.assignedTableCount}</span>,
            },
            {
              key: 'orders',
              header: 'Orders',
              align: 'right',
              render: (r) => <span className="font-mono font-semibold">{r.ordersHandledCount}</span>,
            },
            {
              key: 'requests',
              header: 'Req Resolved',
              align: 'right',
              render: (r) => <span className="font-mono font-semibold">{r.requestsResolvedCount}</span>,
            },
            {
              key: 'ack',
              header: 'Avg Ack / Resolve',
              align: 'right',
              render: (r) => (
                <span className="font-mono text-xs text-muted-foreground">
                  {r.avgRequestAckMinutes !== null ? `${r.avgRequestAckMinutes}m` : '—'} /{' '}
                  {r.avgRequestResolutionMinutes !== null ? `${r.avgRequestResolutionMinutes}m` : '—'}
                </span>
              ),
            },
            {
              key: 'deliveries',
              header: 'Food Delivered',
              align: 'right',
              render: (r) => (
                <span className="font-mono font-semibold">{r.foodDeliveriesConfirmedCount}</span>
              ),
            },
            {
              key: 'hours',
              header: 'Worked Time',
              align: 'right',
              render: (r) => (
                <span className="font-mono font-semibold">
                  {formatWorkedDuration(r.totalWorkedMinutes)}
                </span>
              ),
            },
          ]}
        />
      </BentoCard>
    </div>
  );
}
