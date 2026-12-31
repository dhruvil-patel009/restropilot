import * as React from 'react';
import { Link } from 'react-router-dom';
import { Download, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import {
  DEMO_BOOKING_STATUSES,
  DEMO_BUSINESS_TYPES,
  DEMO_LANGUAGES,
  type DemoBookingStatus,
  type DemoRequestType,
} from '@restropilot/types';
import { Button, Card, EmptyState, PageHeader } from '@restropilot/ui';
import { useDemoBookingsList } from '../../hooks/useDemoBookings';
import { buildDemoBookingsCsv } from '../../services/demoBookingsService';
import { BookingStatusBadge, RequestTypeBadge } from './SalesStatusBadge';

export function DemoBookingsListPage({
  defaultRequestType = 'ALL',
  defaultStatus = 'ALL',
  title = 'Demo Bookings & Leads',
  description = 'Search, filter, export, and manage incoming demo bookings, trial requests, and contact enquiries.',
}: {
  defaultRequestType?: DemoRequestType | 'ALL';
  defaultStatus?: DemoBookingStatus | 'ALL';
  title?: string;
  description?: string;
}) {
  const [search, setSearch] = React.useState('');
  const [requestType, setRequestType] = React.useState<DemoRequestType | 'ALL'>(defaultRequestType);
  const [status, setStatus] = React.useState<DemoBookingStatus | 'ALL'>(defaultStatus);
  const [language, setLanguage] = React.useState('ALL');
  const [businessType, setBusinessType] = React.useState('ALL');
  const [page, setPage] = React.useState(1);
  const [showExtraCols, setShowExtraCols] = React.useState(true);

  React.useEffect(() => {
    setRequestType(defaultRequestType);
    setStatus(defaultStatus);
    setPage(1);
  }, [defaultRequestType, defaultStatus]);

  const { items, total, loading, error, reload } = useDemoBookingsList({
    search,
    requestType,
    status,
    language,
    businessType,
    page,
    pageSize: 20,
    sortBy: 'created_at',
    sortDir: 'desc',
  });

  const handleExportCsv = () => {
    const csv = buildDemoBookingsCsv(items);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `restropilot-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowExtraCols((v) => !v)}
            >
              <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" />
              {showExtraCols ? 'Compact Columns' : 'All Columns'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportCsv}
              disabled={items.length === 0}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => void reload()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        }
      />

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ref, name, restaurant, phone, city..."
              className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-xs outline-none focus:border-amber-500"
            />
          </div>

          <select
            value={requestType}
            onChange={(e) => {
              setRequestType(e.target.value as DemoRequestType | 'ALL');
              setPage(1);
            }}
            className="h-9 rounded-lg border border-border bg-background px-3 text-xs"
          >
            <option value="ALL">All Request Types</option>
            <option value="LIVE_DEMO">Live Demo</option>
            <option value="FREE_TRIAL">7-Day Free Trial</option>
            <option value="CONTACT_ENQUIRY">Contact Enquiry</option>
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as DemoBookingStatus | 'ALL');
              setPage(1);
            }}
            className="h-9 rounded-lg border border-border bg-background px-3 text-xs"
          >
            <option value="ALL">All Statuses</option>
            {DEMO_BOOKING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ')}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-lg border border-border bg-background px-2 text-xs"
            >
              <option value="ALL">All Languages</option>
              {DEMO_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <select
              value={businessType}
              onChange={(e) => {
                setBusinessType(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-lg border border-border bg-background px-2 text-xs"
            >
              <option value="ALL">All Formats</option>
              {DEMO_BUSINESS_TYPES.map((bt) => (
                <option key={bt} value={bt}>
                  {bt}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {error ? (
        <Card className="border-rose-500/40 bg-rose-500/5 p-4 text-sm text-rose-600">
          {error}
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-muted-foreground">Loading leads...</div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No matching leads found"
            description="Adjust your search or filter criteria, or wait for new incoming submissions."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Restaurant &amp; Contact</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Slot (IST)</th>
                  {showExtraCols ? (
                    <>
                      <th className="px-4 py-3">City / Format</th>
                      <th className="px-4 py-3">Lang / Plan</th>
                    </>
                  ) : null}
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((row) => (
                  <tr key={row.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-mono font-bold text-foreground">
                      <Link to={`/demo-bookings/${row.id}`} className="hover:text-amber-600 hover:underline">
                        {row.bookingReference}
                      </Link>
                      <div className="mt-0.5 text-[10px] font-normal text-muted-foreground">
                        {new Date(row.createdAt).toLocaleDateString('en-IN')}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-foreground">{row.restaurantName}</div>
                      <div className="text-muted-foreground">
                        {row.fullName} · {row.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <RequestTypeBadge type={row.requestType} />
                    </td>
                    <td className="px-4 py-3">
                      {row.preferredDate ? (
                        <div>
                          <div className="font-semibold text-foreground">{row.preferredDate}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {row.preferredSlotLabel}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    {showExtraCols ? (
                      <>
                        <td className="px-4 py-3">
                          <div>{row.city}</div>
                          <div className="text-[11px] text-muted-foreground">{row.businessType}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div>{row.preferredLanguage}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {row.interestedPlan ?? '—'}
                          </div>
                        </td>
                      </>
                    ) : null}
                    <td className="px-4 py-3">
                      <BookingStatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/demo-bookings/${row.id}`}>
                        <Button type="button" size="sm" variant="outline">
                          Manage
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {total > 20 ? (
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs">
            <span className="text-muted-foreground">
              Page {page} of {totalPages} ({total} total)
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
