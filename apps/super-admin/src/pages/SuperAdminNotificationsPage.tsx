import { useQuery } from '@tanstack/react-query';
import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import {
  Breadcrumb,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  PageHeader,
  StatCard,
  StatusBadge,
} from '@restropilot/ui';

export function SuperAdminNotificationsPage() {
  const query = useQuery({
    queryKey: ['platform', 'notifications-health'],
    queryFn: async () => {
      const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
      if (!client) throw new Error('Supabase client is not configured');

      const [eventsRes, jobsRes] = await Promise.all([
        client
          .from('notification_events')
          .select('id, event_type, category, priority, created_at')
          .is('restaurant_id', null)
          .order('created_at', { ascending: false })
          .limit(30),
        client
          .from('notification_delivery_jobs')
          .select('id, channel, status, retry_count, created_at')
          .order('created_at', { ascending: false })
          .limit(50),
      ]);

      const jobs = jobsRes.data ?? [];
      return {
        platformEvents: eventsRes.data ?? [],
        totalJobs: jobs.length,
        failedJobs: jobs.filter((j) => j.status === 'FAILED' || j.status === 'DEAD_LETTER').length,
        pendingJobs: jobs.filter((j) => j.status === 'PENDING' || j.status === 'RETRY_SCHEDULED').length,
      };
    },
  });

  const data = query.data;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Platform Command Center' }, { label: 'Platform Notifications' }]} />
      <PageHeader
        title="Platform Notification Center"
        description="Platform-level onboarding, subscription expiry, and delivery queue health (tenant message content remains isolated)."
        badge={<StatusBadge label="Platform Scope Only" tone="info" />}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title="Recent Queue Jobs" value={String(data?.totalJobs ?? 0)} />
        <StatCard title="Pending / Retrying" value={String(data?.pendingJobs ?? 0)} />
        <StatCard
          title="Failed / Dead Letter"
          value={String(data?.failedJobs ?? 0)}
          deltaTone={(data?.failedJobs ?? 0) > 0 ? 'warning' : 'positive'}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Platform Events</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={data?.platformEvents ?? []}
            rowKey={(r) => r.id}
            emptyMessage="No platform-level notification events recorded yet."
            columns={[
              { key: 'ev', header: 'Event Type', render: (r) => <span className="font-mono font-semibold">{r.event_type}</span> },
              { key: 'cat', header: 'Category', render: (r) => <StatusBadge label={r.category} tone="info" /> },
              { key: 'pri', header: 'Priority', render: (r) => r.priority },
              { key: 'at', header: 'Timestamp', render: (r) => new Date(r.created_at).toLocaleString() },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}
