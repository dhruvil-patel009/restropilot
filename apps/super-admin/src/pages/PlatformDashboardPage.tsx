import { Activity, Building2, Clock, CreditCard, Mail, Plus, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  BentoCard,
  BentoGrid,
  Breadcrumb,
  Button,
  Card,
  EmptyState,
  ErrorState,
  OrbitAreaChart,
  OrbitDonutChart,
  PageHeader,
  SkeletonLoader,
  StatCard,
  StatusBadge,
} from '@restropilot/ui';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import { usePlatformDashboard, useSuperAdminPlatformAnalytics } from '../hooks/usePlatformData';

const PLAN_COLORS = ['#8B5CF6', '#FF7849', '#24A874', '#0EA5E9', '#F59E0B'];

export function PlatformDashboardPage() {
  const { data, isLoading, error, refetch } = usePlatformDashboard();
  const analyticsQuery = useSuperAdminPlatformAnalytics();

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      <Breadcrumb items={[{ label: 'Platform Command' }, { label: 'Overview' }]} />

      <PageHeader
        title="Platform Command Center"
        description="Real-time multi-tenant onboarding, subscription lifecycle, and security audit telemetry."
        badge={<StatusBadge label="Live DB Aggregation" tone="emerald" pulse />}
        actions={
          <Link
            to="/restaurants/new"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-glow transition-colors hover:bg-primary-dark"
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
          description={
            error instanceof Error
              ? error.message
              : 'Check Supabase connection and platform_admins access.'
          }
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <section aria-label="Platform KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Restaurants"
              value={String(data.metrics.totalRestaurants)}
              accent="primary"
              icon={<Building2 className="h-5 w-5" />}
            />
            <StatCard
              title="Active Tenants"
              value={String(data.metrics.activeRestaurants)}
              delta="Operational"
              deltaTone="positive"
              accent="available"
              icon={<ShieldCheck className="h-5 w-5" />}
            />
            <StatCard
              title="Pending Onboarding"
              value={String(data.metrics.pendingRestaurants)}
              delta="Awaiting accept"
              deltaTone="warning"
              accent="ember"
              icon={<Clock className="h-5 w-5" />}
            />
            <StatCard
              title="Suspended"
              value={String(data.metrics.suspendedRestaurants)}
              deltaTone="warning"
              accent="info"
              icon={<Activity className="h-5 w-5" />}
            />
            <StatCard
              title="Trial Subscriptions"
              value={String(data.metrics.trialSubscriptions)}
              accent="info"
              icon={<CreditCard className="h-5 w-5" />}
            />
            <StatCard
              title="Active Subscriptions"
              value={String(data.metrics.activeSubscriptions)}
              deltaTone="positive"
              accent="available"
              icon={<CreditCard className="h-5 w-5" />}
            />
            <StatCard
              title="Expiring (7 Days)"
              value={String(data.metrics.expiringSubscriptions)}
              deltaTone="warning"
              accent="ember"
              icon={<Clock className="h-5 w-5" />}
            />
            <StatCard
              title="Pending Invitations"
              value={String(data.metrics.pendingInvitations)}
              accent="primary"
              icon={<Mail className="h-5 w-5" />}
            />
          </section>

          {analyticsQuery.data ? (
            <BentoCard
              title="Platform Subscription & Activation Analytics"
              description="Aggregated RestroPilot subscription metrics only (distinct from tenant restaurant sales; no tenant PII exposed)."
              highlight="primary"
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg border p-3 text-xs">
                  <p className="text-muted-foreground">Est. Active Plan MRR (Normalized)</p>
                  <p className="mt-1 font-heading text-lg font-bold">
                    {formatCurrencyFromPaise(analyticsQuery.data.estimatedMrrPaise)}
                  </p>
                </div>
                <div className="rounded-lg border p-3 text-xs">
                  <p className="text-muted-foreground">Expiring Within 30 Days</p>
                  <p className="mt-1 font-heading text-lg font-bold">{analyticsQuery.data.expiring30d}</p>
                </div>
                <div className="rounded-lg border p-3 text-xs">
                  <p className="text-muted-foreground">Activation Rate</p>
                  <p className="mt-1 font-heading text-lg font-bold">
                    {analyticsQuery.data.totalRestaurants > 0
                      ? `${Math.round((analyticsQuery.data.activeRestaurants * 100) / analyticsQuery.data.totalRestaurants)}%`
                      : '0%'}
                  </p>
                </div>
              </div>
            </BentoCard>
          ) : null}

          <BentoGrid columns={12}>
            <BentoCard
              title="Onboarding Growth Trajectory"
              description="Monthly registered restaurant workspaces"
              highlight="primary"
              className="lg:col-span-7"
            >
              {data.metrics.onboardingTrend.length === 0 ? (
                <EmptyState
                  title="No registrations yet"
                  description="Register a restaurant to see monthly onboarding trends."
                />
              ) : (
                <OrbitAreaChart
                  data={data.metrics.onboardingTrend.map((p) => ({
                    label: p.month,
                    value: p.count,
                    formattedValue: `${p.count} tenant(s)`,
                  }))}
                />
              )}
            </BentoCard>

            <BentoCard
              title="Subscription Plan Mix"
              description="Active and trial plan share"
              highlight="ember"
              className="lg:col-span-5"
            >
              {data.metrics.planDistribution.length === 0 ? (
                <EmptyState
                  title="No subscriptions yet"
                  description="Plan distribution appears once restaurants are onboarded."
                />
              ) : (
                <OrbitDonutChart
                  segments={data.metrics.planDistribution.map((p, i) => ({
                    label: p.planCode,
                    value: p.count,
                    color: PLAN_COLORS[i % PLAN_COLORS.length]!,
                  }))}
                  centerValue={String(
                    data.metrics.planDistribution.reduce((sum, p) => sum + p.count, 0)
                  )}
                  centerLabel="Plans"
                />
              )}
            </BentoCard>

            <BentoCard
              title="Recently Registered Restaurants"
              description="Latest onboarded tenant workspaces"
              className="lg:col-span-6"
              action={
                <Link to="/restaurants">
                  <Button variant="outline" size="sm">
                    View all
                  </Button>
                </Link>
              }
            >
              {data.recentRestaurants.length === 0 ? (
                <EmptyState
                  title="No restaurants"
                  description="Use the onboarding wizard to register your first restaurant."
                />
              ) : (
                <div className="space-y-2.5">
                  {data.recentRestaurants.map((r) => (
                    <Link
                      key={r.id}
                      to={`/restaurants/${r.id}`}
                      className="orbit-card-interactive flex items-center justify-between rounded-xl border bg-background/60 p-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-foreground">{r.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {r.business_type} · {r.city ?? '—'}
                        </p>
                      </div>
                      <StatusBadge
                        label={r.status}
                        tone={
                          r.status === 'ACTIVE'
                            ? 'success'
                            : r.status === 'PENDING'
                              ? 'warning'
                              : 'error'
                        }
                      />
                    </Link>
                  ))}
                </div>
              )}
            </BentoCard>

            <BentoCard
              title="Recent Platform Audit Activity"
              description="Immutable security & lifecycle log entries"
              className="lg:col-span-6"
              action={
                <Link to="/audit-logs">
                  <Button variant="outline" size="sm">
                    All logs
                  </Button>
                </Link>
              }
            >
              {data.recentAudits.length === 0 ? (
                <EmptyState
                  title="No audit events"
                  description="Platform actions will be recorded here automatically."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {data.recentAudits.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between rounded-xl border bg-background/60 p-3"
                    >
                      <div>
                        <p className="font-semibold text-foreground">{log.action}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {log.entity_type}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </BentoCard>
          </BentoGrid>
        </>
      )}
    </div>
  );
}
