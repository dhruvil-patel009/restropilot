import * as React from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import type { DemoBookingRecord, DemoBookingStatus } from '@restropilot/types';
import { Button, Card, PageHeader } from '@restropilot/ui';
import { useAllDemoBookingsAnalytics } from '../../hooks/useDemoBookings';
import { updateDemoBookingStatus } from '../../services/demoBookingsService';
import { BookingStatusBadge, RequestTypeBadge } from './SalesStatusBadge';

const PIPELINE_COLUMNS: { status: DemoBookingStatus; title: string }[] = [
  { status: 'PENDING', title: 'Pending' },
  { status: 'CONTACTED', title: 'Contacted' },
  { status: 'CONFIRMED', title: 'Demo Scheduled' },
  { status: 'COMPLETED', title: 'Demo Completed' },
  { status: 'FOLLOW_UP', title: 'Follow-Up' },
  { status: 'TRIAL_ACTIVE', title: 'Trial Active' },
];

export function LeadPipelinePage() {
  const { rows, loading, error, reload } = useAllDemoBookingsAnalytics();
  const [notice, setNotice] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const moveLead = async (row: DemoBookingRecord, targetStatus: DemoBookingStatus) => {
    if (row.status === targetStatus) return;
    if (
      (targetStatus === 'TRIAL_ACTIVE' || targetStatus === 'CONVERTED') &&
      !row.convertedRestaurantId
    ) {
      setNotice(
        `Lead ${row.bookingReference} must be provisioned via "Activate 7-Day Trial" on its detail page before moving to ${targetStatus}.`
      );
      return;
    }
    setBusyId(row.id);
    setNotice(null);
    try {
      await updateDemoBookingStatus({
        bookingId: row.id,
        previousStatus: row.status,
        newStatus: targetStatus,
      });
      await reload();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lead Conversion Pipeline"
        description="Track every restaurant lead from initial demo request to 7-day trial activation."
        actions={
          <Button type="button" size="sm" variant="outline" onClick={() => void reload()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      {notice ? (
        <Card className="border-amber-500/40 bg-amber-500/10 p-3 text-xs font-medium text-foreground">
          {notice}
        </Card>
      ) : null}
      {error ? (
        <Card className="border-rose-500/40 bg-rose-500/5 p-3 text-xs text-rose-600">{error}</Card>
      ) : null}

      {loading ? (
        <div className="p-8 text-center text-xs text-muted-foreground">Loading pipeline...</div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3 xl:grid-cols-6">
          {PIPELINE_COLUMNS.map((col) => {
            const colRows = rows.filter((r) => r.status === col.status);
            return (
              <div
                key={col.status}
                className="flex flex-col rounded-2xl border border-border bg-muted/20 p-3"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-foreground">
                    {col.title}
                  </h3>
                  <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-bold">
                    {colRows.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colRows.length === 0 ? (
                    <p className="py-4 text-center text-[11px] text-muted-foreground">Empty</p>
                  ) : (
                    colRows.map((item) => (
                      <Card key={item.id} className="space-y-2 p-3 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/demo-bookings/${item.id}`}
                            className="font-bold text-foreground hover:text-amber-600 hover:underline"
                          >
                            {item.restaurantName}
                          </Link>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {item.fullName} · {item.city}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          <RequestTypeBadge type={item.requestType} />
                          <BookingStatusBadge status={item.status} />
                        </div>
                        <select
                          value={item.status}
                          disabled={busyId === item.id}
                          onChange={(e) => void moveLead(item, e.target.value as DemoBookingStatus)}
                          className="h-7 w-full rounded-md border border-border bg-background px-2 text-[11px]"
                        >
                          {PIPELINE_COLUMNS.map((opt) => (
                            <option key={opt.status} value={opt.status}>
                              Move to: {opt.title}
                            </option>
                          ))}
                        </select>
                      </Card>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
