import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck2,
  Clock,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Button, Card, EmptyState, PageHeader, StatCard } from '@restropilot/ui';
import { useAllDemoBookingsAnalytics } from '../../hooks/useDemoBookings';
import { BookingStatusBadge, RequestTypeBadge } from './SalesStatusBadge';

export function SalesOverviewPage() {
  const { rows, loading, error, reload } = useAllDemoBookingsAnalytics();
  const [rangeDays, setRangeDays] = React.useState<'7' | '30' | 'all'>('30');

  const filtered = React.useMemo(() => {
    if (rangeDays === 'all') return rows;
    const cutoff = Date.now() - Number(rangeDays) * 86400 * 1000;
    return rows.filter((r) => new Date(r.createdAt).getTime() >= cutoff);
  }, [rows, rangeDays]);

  const metrics = React.useMemo(() => {
    const total = filtered.length;
    const demos = filtered.filter((r) => r.requestType === 'LIVE_DEMO').length;
    const trials = filtered.filter((r) => r.requestType === 'FREE_TRIAL').length;
    const pending = filtered.filter((r) =>
      ['PENDING', 'FOLLOW_UP'].includes(r.status)
    ).length;
    const confirmed = filtered.filter((r) =>
      ['CONFIRMED', 'RESCHEDULED'].includes(r.status)
    ).length;
    const converted = filtered.filter((r) =>
      ['TRIAL_ACTIVE', 'CONVERTED'].includes(r.status)
    ).length;
    const conversionRate = total > 0 ? Math.round((converted / total) * 100) : 0;

    const byCity = new Map<string, number>();
    const byLanguage = new Map<string, number>();
    const byBusiness = new Map<string, number>();
    for (const r of filtered) {
      byCity.set(r.city || 'Unknown', (byCity.get(r.city || 'Unknown') ?? 0) + 1);
      byLanguage.set(
        r.preferredLanguage || 'English',
        (byLanguage.get(r.preferredLanguage || 'English') ?? 0) + 1
      );
      byBusiness.set(
        r.businessType || 'Restaurant',
        (byBusiness.get(r.businessType || 'Restaurant') ?? 0) + 1
      );
    }

    const topCities = Array.from(byCity.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const languages = Array.from(byLanguage.entries()).sort((a, b) => b[1] - a[1]);
    const businessTypes = Array.from(byBusiness.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      total,
      demos,
      trials,
      pending,
      confirmed,
      converted,
      conversionRate,
      topCities,
      languages,
      businessTypes,
    };
  }, [filtered]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales & Demo Overview"
        description="Live pipeline telemetry for RestroPilot Demo Bookings, 7-Day Free Trial requests, and Contact Enquiries."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(['7', '30', 'all'] as const).map((opt) => (
              <Button
                key={opt}
                type="button"
                size="sm"
                variant={rangeDays === opt ? 'default' : 'outline'}
                onClick={() => setRangeDays(opt)}
              >
                {opt === 'all' ? 'All Time' : `Last ${opt}d`}
              </Button>
            ))}
            <Button type="button" size="sm" variant="outline" onClick={() => void reload()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        }
      />

      {error ? (
        <Card className="border-rose-500/40 bg-rose-500/5 p-4 text-sm text-rose-600">
          {error}
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Leads"
          value={String(metrics.total)}
          hint={`${metrics.demos} demos · ${metrics.trials} trials`}
          icon={<Users className="h-4 w-4 text-amber-500" />}
        />
        <StatCard
          title="Pending Action"
          value={String(metrics.pending)}
          hint="Pending + Follow-Up"
          icon={<Clock className="h-4 w-4 text-sky-500" />}
        />
        <StatCard
          title="Confirmed Demos"
          value={String(metrics.confirmed)}
          hint="Scheduled in IST calendar"
          icon={<CalendarCheck2 className="h-4 w-4 text-amber-500" />}
        />
        <StatCard
          title="Trial Conversions"
          value={`${metrics.converted} (${metrics.conversionRate}%)`}
          hint="Provisioned via Super Admin"
          icon={<TrendingUp className="h-4 w-4 text-emerald-500" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="text-sm font-bold text-foreground">Top Cities</h3>
          <div className="mt-4 space-y-3">
            {metrics.topCities.length === 0 ? (
              <p className="text-xs text-muted-foreground">No city data yet.</p>
            ) : (
              metrics.topCities.map(([city, count]) => (
                <div key={city} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span>{city}</span>
                    <span className="font-bold">{count}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-amber-500"
                      style={{
                        width: `${Math.max(8, Math.round((count / Math.max(1, metrics.total)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-bold text-foreground">Preferred Language</h3>
          <div className="mt-4 space-y-3">
            {metrics.languages.length === 0 ? (
              <p className="text-xs text-muted-foreground">No language data yet.</p>
            ) : (
              metrics.languages.map(([lang, count]) => (
                <div key={lang} className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{lang}</span>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 font-bold">{count}</span>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-bold text-foreground">Business Types</h3>
          <div className="mt-4 space-y-3">
            {metrics.businessTypes.length === 0 ? (
              <p className="text-xs text-muted-foreground">No business type data yet.</p>
            ) : (
              metrics.businessTypes.map(([bt, count]) => (
                <div key={bt} className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{bt}</span>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 font-bold">{count}</span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground">Recent Incoming Leads</h3>
          <Link to="/demo-bookings" className="text-xs font-bold text-amber-600 hover:underline">
            View All Bookings
          </Link>
        </div>
        {loading ? (
          <p className="mt-4 text-xs text-muted-foreground">Loading recent leads...</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No leads in selected period"
            description="Public demo bookings, free trial requests, and contact enquiries will appear here."
          />
        ) : (
          <div className="mt-4 divide-y divide-border">
            {filtered.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div className="min-w-[200px]">
                  <Link
                    to={`/demo-bookings/${item.id}`}
                    className="font-bold text-foreground hover:text-amber-600 hover:underline"
                  >
                    {item.bookingReference} · {item.restaurantName}
                  </Link>
                  <p className="text-muted-foreground">
                    {item.fullName} · {item.city} · {item.phone}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <RequestTypeBadge type={item.requestType} />
                  <BookingStatusBadge status={item.status} />
                  <Link to={`/demo-bookings/${item.id}`}>
                    <Button type="button" size="sm" variant="outline">
                      Open
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
