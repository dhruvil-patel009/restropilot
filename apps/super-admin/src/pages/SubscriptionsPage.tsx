import * as React from 'react';
import type { SubscriptionStatus } from '@restropilot/types';
import {
  Breadcrumb,
  Button,
  DataTable,
  ErrorState,
  PageHeader,
  ResponsiveModal,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { usePlatformMutations, useSubscriptionPlans, useSubscriptionsDirectory } from '../hooks/usePlatformData';

export function SubscriptionsPage() {
  const { data: subs, isLoading, error, refetch } = useSubscriptionsDirectory();
  const { data: plans } = useSubscriptionPlans();
  const { manageSubscription } = usePlatformMutations();
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [selectedSubId, setSelectedSubId] = React.useState<string | null>(null);
  const [planCode, setPlanCode] = React.useState('STARTER');
  const [nextStatus, setNextStatus] = React.useState<SubscriptionStatus>('ACTIVE');
  const [extendDays, setExtendDays] = React.useState('0');
  const [reason, setReason] = React.useState('');
  const [toast, setToast] = React.useState<{ title: string; desc: string; tone: 'success' | 'error' } | null>(null);

  const filtered = (subs ?? []).filter(
    (s) => statusFilter === 'ALL' || s.status === statusFilter
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubId) return;
    try {
      await manageSubscription.mutateAsync({
        subscriptionId: selectedSubId,
        planCode,
        nextStatus,
        extendTrialDays: Number(extendDays) > 0 ? Number(extendDays) : undefined,
        reason: reason.trim() || undefined,
      });
      setSelectedSubId(null);
      setExtendDays('0');
      setReason('');
      setToast({ title: 'Subscription updated', desc: 'Changes and history recorded.', tone: 'success' });
    } catch (err) {
      setToast({
        title: 'Update failed',
        desc: err instanceof Error ? err.message : 'Unable to update subscription',
        tone: 'error',
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Platform' }, { label: 'Subscriptions' }]} />
      <PageHeader title="Subscriptions" description="Manage trial extensions, manual plan changes, and subscription lifecycle." />

      <div className="flex items-center gap-3">
        <select
          aria-label="Filter subscriptions by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-lg border bg-card px-3 text-xs font-semibold"
        >
          <option value="ALL">All Statuses</option>
          <option value="TRIAL">TRIAL</option>
          <option value="TRIALING">TRIALING</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="EXPIRED">EXPIRED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </div>

      {isLoading ? (
        <SkeletonLoader lines={5} />
      ) : error ? (
        <ErrorState description={error instanceof Error ? error.message : 'Unable to load subscriptions'} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          rows={filtered}
          rowKey={(r) => r.id}
          emptyMessage="No subscriptions found."
          columns={[
            {
              key: 'restaurant',
              header: 'Restaurant',
              render: (r) => (r.restaurants as { name?: string } | null)?.name ?? r.restaurant_id,
            },
            { key: 'plan', header: 'Plan', render: (r) => <StatusBadge label={r.plan_code} tone="info" dot={false} /> },
            {
              key: 'status',
              header: 'Status',
              render: (r) => {
                const isExpiredByTime = new Date(r.current_period_end).getTime() <= Date.now();
                return (
                  <div className="flex items-center gap-1.5">
                    <StatusBadge label={r.status} tone={r.status === 'ACTIVE' ? 'success' : r.status === 'CANCELLED' ? 'error' : 'warning'} />
                    {isExpiredByTime && r.status !== 'CANCELLED' ? (
                      <StatusBadge label="Past Due / Expired" tone="error" dot={false} />
                    ) : null}
                  </div>
                );
              },
            },
            {
              key: 'periodEnd',
              header: 'Period End',
              render: (r) => new Date(r.current_period_end).toLocaleDateString(),
            },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              render: (r) => (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedSubId(r.id);
                    setPlanCode(r.plan_code);
                    setNextStatus(r.status);
                  }}
                >
                  Manage
                </Button>
              ),
            },
          ]}
        />
      )}

      <ResponsiveModal
        open={Boolean(selectedSubId)}
        onClose={() => setSelectedSubId(null)}
        title="Manage Subscription"
        description="Updates subscription snapshot, history, and audit logs."
      >
        <form onSubmit={handleSave} className="space-y-3 text-sm">
          <div>
            <label className="text-xs font-semibold">Plan</label>
            <select className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={planCode} onChange={(e) => setPlanCode(e.target.value)}>
              {(plans ?? []).map((p) => (
                <option key={p.id} value={p.planCode}>{p.name} ({p.planCode})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold">Status</label>
            <select className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={nextStatus} onChange={(e) => setNextStatus(e.target.value as SubscriptionStatus)}>
              <option value="TRIAL">TRIAL</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="EXPIRED">EXPIRED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold">Extend Trial (Days, 0 = no change)</label>
            <input type="number" min={0} max={90} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={extendDays} onChange={(e) => setExtendDays(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-semibold">Reason</label>
            <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Authorized manual adjustment reason" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setSelectedSubId(null)}>Cancel</Button>
            <Button type="submit" disabled={manageSubscription.isPending}>Save Changes</Button>
          </div>
        </form>
      </ResponsiveModal>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast title={toast.title} description={toast.desc} tone={toast.tone} onClose={() => setToast(null)} />
        </div>
      ) : null}
    </div>
  );
}
