import { Download, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, DateRangeFilter, type DateRangePreset } from '@restropilot/ui';
import { useBiFilters } from '../../hooks/useAnalyticsData';

const BI_PRESETS: DateRangePreset[] = [
  'today',
  'yesterday',
  '7d',
  '30d',
  'week',
  'month',
  'prev_month',
  'fy',
  'custom',
];

export interface BiGlobalFilterBarProps {
  lastUpdatedIso?: string;
  timezone?: string;
  isFetching?: boolean;
  onRefresh?: () => void;
  onQuickExport?: () => void;
}

export function BiGlobalFilterBar({
  lastUpdatedIso,
  timezone,
  isFetching,
  onRefresh,
  onQuickExport,
}: BiGlobalFilterBarProps) {
  const { filters, setFilters, resetFilters } = useBiFilters();

  return (
    <div className="no-print space-y-3 rounded-xl border bg-card p-3.5 shadow-subtle">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateRangeFilter
          value={filters.datePreset}
          presets={BI_PRESETS}
          onChange={(datePreset) => setFilters((prev) => ({ ...prev, datePreset }))}
        />

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by order type"
            value={filters.orderType ?? 'ALL'}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                orderType: e.target.value as 'ALL' | 'CUSTOMER_QR' | 'WAITER_MANUAL',
              }))
            }
            className="h-8 rounded-md border bg-background px-2.5 text-xs font-medium text-foreground"
          >
            <option value="ALL">All Order Types</option>
            <option value="CUSTOMER_QR">QR Customer Orders</option>
            <option value="WAITER_MANUAL">Waiter / Counter Orders</option>
          </select>

          <select
            aria-label="Filter by payment method"
            value={filters.paymentMethod ?? 'ALL'}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                paymentMethod: e.target.value as 'ALL' | 'CASH' | 'UPI' | 'CARD',
              }))
            }
            className="h-8 rounded-md border bg-background px-2.5 text-xs font-medium text-foreground"
          >
            <option value="ALL">All Payment Methods</option>
            <option value="CASH">Cash</option>
            <option value="UPI">Direct UPI</option>
            <option value="CARD">External Card</option>
          </select>

          {onRefresh ? (
            <Button variant="outline" size="sm" onClick={onRefresh} disabled={isFetching}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          ) : null}

          {onQuickExport ? (
            <Button variant="outline" size="sm" onClick={onQuickExport}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export
            </Button>
          ) : null}

          <Link
            to="/reports/customize"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-2.5 text-xs font-medium hover:bg-muted"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Customize
          </Link>

          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Reset
          </button>
        </div>
      </div>

      {filters.datePreset === 'custom' ? (
        <div className="flex flex-wrap items-center gap-2 border-t pt-2.5 text-xs">
          <span className="font-medium text-muted-foreground">Custom range:</span>
          <input
            type="date"
            aria-label="Start date"
            value={filters.customStart ?? ''}
            onChange={(e) => setFilters((prev) => ({ ...prev, customStart: e.target.value }))}
            className="h-8 rounded-md border bg-background px-2 text-xs"
          />
          <span>to</span>
          <input
            type="date"
            aria-label="End date"
            value={filters.customEnd ?? ''}
            onChange={(e) => setFilters((prev) => ({ ...prev, customEnd: e.target.value }))}
            className="h-8 rounded-md border bg-background px-2 text-xs"
          />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>Timezone: {timezone ?? 'Asia/Kolkata'} (aligned across all widgets)</span>
        {lastUpdatedIso ? (
          <span>Last updated: {new Date(lastUpdatedIso).toLocaleTimeString()}</span>
        ) : null}
      </div>
    </div>
  );
}
