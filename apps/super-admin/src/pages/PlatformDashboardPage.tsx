import { Activity, Building2, Clock, CreditCard, Mail, Plus, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChartCard,
  EmptyState,
  ErrorState,
  PageHeader,
  SkeletonLoader,
  StatCard,
  StatusBadge,
} from '@restropilot/ui';
import { usePlatformDashboard } from '../hooks/usePlatformData';

export function PlatformDashboardPage() {
  const { data, isLoading, error, refetch } = usePlatformDashboard();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Platform Command Center' }, { label: 'Dashboard' }]} />

      <PageHeader
        title="Platform Command Center"
        description="Real-time tenant onboarding, subscription lifecycle, and platform audit metrics."
        badge={<StatusBadge label="Live DB Aggregation" tone="emerald" />}
        actions={
          <Link
            to="/restaurants/new"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary-dark"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Register Restaurant</span>
          </Link>
        }
      />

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
          title="Unable to load platform metrics"
          description={error instanceof Error ? error.message : 'Check Supabase connection and platform_admins access.'}
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <section aria-label="Platform KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Total Restaurants" value={String(data.metrics.totalRestaurants)} icon={<Building2 className="h-5 w-5" />} />
            <StatCard title="Active Restaurants" value={String(data.metrics.activeRestaurants)} delta="Operational" deltaTone="positive" icon={<ShieldCheck className="h-5 w-5" />} />
            <StatCard title="Pending Onboarding" value={String(data.metrics.pendingRestaurants)} delta="Awaiting admin accept" deltaTone="warning" icon={<Clock className="h-5 w-5" />} />
            <StatCard title="Suspended" value={String(data.metrics.suspendedRestaurants)} deltaTone="warning" icon={<Activity className="h-5 w-5" />} />
            <StatCard title="Trial Subscriptions" value={String(data.metrics.trialSubscriptions)} icon={<CreditCard className="h-5 w-5" />} />
            <StatCard title="Active Subscriptions" value={String(data.metrics.activeSubscriptions)} deltaTone="positive" icon={<CreditCard className="h-5 w-5" />} />
            <StatCard title="Expiring (7 Days)" value={String(data.metrics.expiringSubscriptions)} deltaTone="warning" icon={<Clock className="h-5 w-5" />} />
            <StatCard title="Pending Invitations" value={String(data.metrics.pendingInvitations)} icon={<Mail className="h-5 w-5" />} />
          </section>

          <div className="grid gap-6 lg:grid-cols-12">
            <ChartCard title="Onboarding Trend" description="Monthly restaurant registrations" className="lg:col-span-7">
              {data.metrics.onboardingTrend.length === 0 ? (
                <EmptyState title="No registrations yet" description="Register a restaurant to see monthly onboarding trends." />
              ) : (
                <div className="flex h-44 items-end gap-3 pt-4">
                  {data.metrics.onboardingTrend.map((point) => {
                    const max = Math.max(...data.metrics.onboardingTrend.map((p) => p.count), 1);
                    const pct = Math.max(15, Math.round((point.count / max) * 100));
                    return (
                      <div key={point.month} className="flex flex-1 flex-col items-center gap-1.5">
                        <span className="text-xs font-semibold">{point.count}</span>
                        <div className="flex h-28 w-full items-end rounded-md bg-muted/40 p-1">
                          <div className="w-full rounded bg-primary" style={{ height: `${pct}%` }} />
                        </div>
                        <span className="text-[11px] text-muted-foreground">{point.month}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>

            <ChartCard title="Subscription Distribution" description="Active & trial plans by code" className="lg:col-span-5">
              {data.metrics.planDistribution.length === 0 ? (
                <EmptyState title="No subscriptions yet" description="Plan distribution appears once restaurants are onboarded." />
              ) : (
                <div className="space-y-3 pt-2">
                  {data.metrics.planDistribution.map((item) => {
                    const total = Math.max(
                      data.metrics.planDistribution.reduce((sum, p) => sum + p.count, 0),
                      1
                    );
                    const pct = Math.round((item.count / total) * 100);
                    return (
                      <div key={item.planCode} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span>{item.planCode}</span>
                          <span className="text-muted-foreground">{item.count} ({pct}%)</span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>

            <Card className="shadow-subtle lg:col-span-6">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="font-heading text-base">Recently Registered</CardTitle>
                  <CardDescription>Latest onboarded restaurant tenants</CardDescription>
                </div>
                <Link to="/restaurants">
                  <Button variant="outline" size="sm">View all</Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.recentRestaurants.length === 0 ? (
                  <EmptyState title="No restaurants" description="Use the onboarding wizard to register your first restaurant." />
                ) : (
                  data.recentRestaurants.map((r) => (
                    <Link
                      key={r.id}
                      to={`/restaurants/${r.id}`}
                      className="flex items-center justify-between rounded-lg border p-3 text-sm transition-colors hover:border-primary/40"
                    >
                      <div>
                        <p className="font-semibold text-foreground">{r.name}</p>
                        <p className="text-xs text-muted-foreground">{r.business_type} · {r.city ?? '—'}</p>
                      </div>
                      <StatusBadge
                        label={r.status}
                        tone={r.status === 'ACTIVE' ? 'success' : r.status === 'PENDING' ? 'warning' : 'error'}
                      />
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="shadow-subtle lg:col-span-6">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="font-heading text-base">Recent Platform Audit Activity</CardTitle>
                  <CardDescription>Immutable operational & onboarding events</CardDescription>
                </div>
                <Link to="/audit-logs">
                  <Button variant="outline" size="sm">All logs</Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {data.recentAudits.length === 0 ? (
                  <EmptyState title="No audit events" description="Platform actions will be recorded here automatically." />
                ) : (
                  data.recentAudits.map((log) => (
                    <div key={log.id} className="flex items-center justify-between rounded-lg border p-2.5">
                      <div>
                        <p className="font-semibold text-foreground">{log.action}</p>
                        <p className="text-muted-foreground">{log.entity_type}</p>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
