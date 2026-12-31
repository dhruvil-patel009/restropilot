import * as React from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { DemoAvailabilityRule, DemoUnavailableDateRecord } from '@restropilot/types';
import { Button, Card, PageHeader } from '@restropilot/ui';
import { useAllDemoBookingsAnalytics } from '../../hooks/useDemoBookings';
import {
  addDemoUnavailableDate,
  deleteDemoUnavailableDate,
  fetchDemoAvailability,
  fetchDemoUnavailableDates,
  updateDemoAvailabilityRule,
} from '../../services/demoBookingsService';
import { BookingStatusBadge } from './SalesStatusBadge';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function DemoCalendarPage() {
  const { rows, loading, reload } = useAllDemoBookingsAnalytics();
  const [selectedDate, setSelectedDate] = React.useState(new Date().toISOString().slice(0, 10));

  const scheduledRows = React.useMemo(
    () =>
      rows.filter(
        (r) =>
          r.preferredDate &&
          !['CANCELLED', 'NO_SHOW', 'NOT_INTERESTED'].includes(r.status) &&
          r.preferredDate === selectedDate
      ),
    [rows, selectedDate]
  );

  const upcomingCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rows) {
      if (r.preferredDate && !['CANCELLED', 'NO_SHOW', 'NOT_INTERESTED'].includes(r.status)) {
        map.set(r.preferredDate, (map.get(r.preferredDate) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(0, 14);
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Demo Calendar (IST)"
        description="View scheduled product demonstrations by date and IST time slot."
        actions={
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-9 rounded-lg border border-border bg-background px-3 text-xs"
            />
            <Button type="button" size="sm" variant="outline" onClick={() => void reload()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <CalendarDays className="h-4 w-4 text-amber-500" />
            Active Dates
          </h3>
          <div className="mt-4 space-y-2">
            {upcomingCounts.length === 0 ? (
              <p className="text-xs text-muted-foreground">No scheduled demos yet.</p>
            ) : (
              upcomingCounts.map(([date, count]) => (
                <button
                  key={date}
                  type="button"
                  onClick={() => setSelectedDate(date)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold ${
                    date === selectedDate
                      ? 'border-amber-500 bg-amber-500/10 text-foreground'
                      : 'border-border hover:bg-muted/40'
                  }`}
                >
                  <span>{date}</span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{count}</span>
                </button>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5 lg:col-span-8">
          <h3 className="text-sm font-bold text-foreground">
            Demos on {selectedDate} (IST)
          </h3>
          {loading ? (
            <p className="mt-4 text-xs text-muted-foreground">Loading calendar...</p>
          ) : scheduledRows.length === 0 ? (
            <p className="mt-4 text-xs text-muted-foreground">
              No active demo bookings for {selectedDate}.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border">
              {scheduledRows.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-foreground">
                      {item.preferredSlotLabel} · {item.restaurantName}
                    </p>
                    <p className="text-muted-foreground">
                      {item.fullName} · {item.phone} · {item.preferredLanguage}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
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
    </div>
  );
}

export function DemoSettingsPage() {
  const [rules, setRules] = React.useState<DemoAvailabilityRule[]>([]);
  const [blockedDates, setBlockedDates] = React.useState<DemoUnavailableDateRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [newBlockedDate, setNewBlockedDate] = React.useState('');
  const [newBlockedReason, setNewBlockedReason] = React.useState('');
  const [selectedDay, setSelectedDay] = React.useState(1);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [r, d] = await Promise.all([
        fetchDemoAvailability(),
        fetchDemoUnavailableDates(),
      ]);
      setRules(r);
      setBlockedDates(d);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const dayRules = rules.filter((r) => r.dayOfWeek === selectedDay);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Demo Availability Settings"
        description="Configure IST working days, slot capacity, and blocked holidays for public Live Demo bookings."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">Weekly IST Time Slots</h3>
            <div className="flex flex-wrap gap-1">
              {DAY_NAMES.map((name, idx) => (
                <Button
                  key={name}
                  type="button"
                  size="sm"
                  variant={selectedDay === idx ? 'default' : 'outline'}
                  onClick={() => setSelectedDay(idx)}
                >
                  {name.slice(0, 3)}
                </Button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="mt-4 text-xs text-muted-foreground">Loading slots...</p>
          ) : (
            <div className="mt-4 divide-y divide-border text-xs">
              {dayRules.map((rule) => (
                <div key={rule.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-foreground">
                      {rule.startTime} – {rule.endTime} IST
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Max bookings per slot: {rule.capacity}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={rule.isActive ? 'default' : 'outline'}
                      onClick={async () => {
                        await updateDemoAvailabilityRule(rule.id, { isActive: !rule.isActive });
                        await load();
                      }}
                    >
                      {rule.isActive ? 'Active' : 'Disabled'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h3 className="text-sm font-bold text-foreground">Blocked Dates / Holidays</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newBlockedDate) return;
              await addDemoUnavailableDate(newBlockedDate, newBlockedReason);
              setNewBlockedDate('');
              setNewBlockedReason('');
              await load();
            }}
            className="mt-3 space-y-2"
          >
            <input
              type="date"
              required
              value={newBlockedDate}
              onChange={(e) => setNewBlockedDate(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newBlockedReason}
                onChange={(e) => setNewBlockedReason(e.target.value)}
                placeholder="Reason (e.g. Uttarayan / Team Offsite)"
                className="h-9 flex-1 rounded-lg border border-border bg-background px-3 text-xs"
              />
              <Button type="submit" size="sm">
                <Plus className="mr-1 h-3.5 w-3.5" />
                Block
              </Button>
            </div>
          </form>

          <div className="mt-4 space-y-2 text-xs">
            {blockedDates.length === 0 ? (
              <p className="text-muted-foreground">No blocked dates configured.</p>
            ) : (
              blockedDates.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                >
                  <div>
                    <p className="font-semibold">{d.unavailableDate}</p>
                    {d.reason ? (
                      <p className="text-[11px] text-muted-foreground">{d.reason}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteDemoUnavailableDate(d.id);
                      await load();
                    }}
                    className="rounded p-1 text-rose-600 hover:bg-rose-500/10"
                    aria-label="Remove blocked date"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
