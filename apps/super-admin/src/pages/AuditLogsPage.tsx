import { Breadcrumb, DataTable, ErrorState, PageHeader, SkeletonLoader, StatusBadge } from '@restropilot/ui';
import { usePlatformAuditLogs } from '../hooks/usePlatformData';

export function AuditLogsPage() {
  const { data, isLoading, error, refetch } = usePlatformAuditLogs();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Platform' }, { label: 'Audit Logs' }]} />
      <PageHeader title="Platform Audit Logs" description="Immutable security and onboarding audit trail." />

      {isLoading ? (
        <SkeletonLoader lines={6} />
      ) : error ? (
        <ErrorState description={error instanceof Error ? error.message : 'Unable to load audit logs'} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          rows={data ?? []}
          rowKey={(r) => r.id}
          emptyMessage="No audit logs recorded yet."
          columns={[
            { key: 'action', header: 'Action', render: (r) => <StatusBadge label={r.action} tone="emerald" dot={false} /> },
            {
              key: 'restaurant',
              header: 'Restaurant',
              render: (r) => (r.restaurants as { name?: string } | null)?.name ?? 'Platform',
            },
            { key: 'entity', header: 'Resource', render: (r) => r.entity_type },
            { key: 'req', header: 'Request ID', render: (r) => <span className="font-mono text-xs">{r.request_id ?? '—'}</span> },
            {
              key: 'created',
              header: 'Timestamp (UTC)',
              render: (r) => new Date(r.created_at).toISOString(),
            },
          ]}
        />
      )}
    </div>
  );
}
