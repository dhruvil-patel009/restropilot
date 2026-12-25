import * as React from 'react';
import { Eye, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { OrderRecord } from '@restropilot/types';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  Button,
  Card,
  CardContent,
  DataTable,
  EmptyState,
  ErrorState,
  ORDER_SOURCE_LABELS,
  OrderStatusBadge,
  SkeletonLoader,
  type DataTableColumn,
} from '@restropilot/ui';
import { OrdersStudioHeader } from '../../components/orders/OrdersStudioHeader';
import { useDebouncedValue } from '../../hooks/useMenuData';
import { useOrderStudioBundle } from '../../hooks/useOrderData';

const PAGE_SIZE = 15;

export function OrderHistoryPage() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useOrderStudioBundle();

  const [searchInput, setSearchInput] = React.useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 200);
  const [tableFilter, setTableFilter] = React.useState('ALL');
  const [sessionFilter, setSessionFilter] = React.useState('ALL');
  const [staffFilter, setStaffFilter] = React.useState('ALL');
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [sourceFilter, setSourceFilter] = React.useState('ALL');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [page, setPage] = React.useState(1);

  const orders = React.useMemo(() => data?.orders ?? [], [data?.orders]);

  const filtered = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (tableFilter !== 'ALL' && o.tableId !== tableFilter) return false;
      if (sessionFilter !== 'ALL' && o.sessionId !== sessionFilter) return false;
      if (staffFilter !== 'ALL' && o.placedBy !== staffFilter && o.acceptedBy !== staffFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (sourceFilter !== 'ALL' && o.source !== sourceFilter) return false;

      if (fromDate) {
        if (o.createdAt.slice(0, 10) < fromDate) return false;
      }
      if (toDate) {
        if (o.createdAt.slice(0, 10) > toDate) return false;
      }
      if (q) {
        const hay = `${o.orderNumber} ${o.tableDisplayName ?? ''} ${o.sessionCode ?? ''} ${o.items
          .map((i) => i.itemNameSnapshot)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, debouncedSearch, tableFilter, sessionFilter, staffFilter, statusFilter, sourceFilter, fromDate, toDate]);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, tableFilter, sessionFilter, staffFilter, statusFilter, sourceFilter, fromDate, toDate]);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load order history"
        description={error instanceof Error ? error.message : 'Retry loading.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const columns: DataTableColumn<OrderRecord>[] = [
    {
      key: 'orderNumber',
      header: 'Order #',
      render: (o) => (
        <div>
          <p className="font-heading text-xs font-bold">{o.orderNumber}</p>
          <p className="text-[11px] text-muted-foreground">
            {new Date(o.createdAt).toLocaleString()}
          </p>
        </div>
      ),
    },
    {
      key: 'table',
      header: 'Table / Session',
      render: (o) => (
        <div className="text-xs">
          <p className="font-semibold">{o.tableDisplayName}</p>
          <p className="text-muted-foreground">{o.sessionCode ?? o.sessionId.slice(0, 8)}</p>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Source / Staff',
      render: (o) => (
        <div className="text-xs">
          <p className="font-semibold">{ORDER_SOURCE_LABELS[o.source] ?? o.source}</p>
          {o.placedByName ? (
            <p className="text-muted-foreground">{o.placedByName}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Items',
      render: (o) => (
        <span className="text-xs text-muted-foreground">
          {o.items.reduce((acc, i) => acc + i.quantity, 0)} item(s)
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      render: (o) => (
        <span className="font-heading text-xs font-bold">
          {formatCurrencyFromPaise(o.totalPaise, o.currency)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (o) => <OrderStatusBadge status={o.status} />,
    },
    {
      key: 'action',
      header: '',
      render: (o) => (
        <Button size="sm" variant="ghost" onClick={() => navigate(`/orders/${o.id}`)}>
          <Eye className="mr-1 h-3.5 w-3.5" />
          Inspect
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <OrdersStudioHeader
        restaurantName={data.restaurant.name}
        title="Restaurant Order History"
        description="Searchable immutable order archive preserved against accidental hard deletion."
      />

      <Card>
        <CardContent className="grid gap-2.5 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Order #, dish, session..."
              className="h-9 w-full rounded-md border bg-background pl-8 pr-3 text-sm"
            />
          </div>
          <select value={tableFilter} onChange={(e) => setTableFilter(e.target.value)} className="h-9 rounded-md border bg-background px-2.5 text-sm">
            <option value="ALL">All Tables</option>
            {data.tables.map((t) => (
              <option key={t.id} value={t.id}>
                {t.displayName} ({t.tableCode})
              </option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 rounded-md border bg-background px-2.5 text-sm">
            <option value="ALL">All Statuses</option>
            {['PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'REJECTED', 'CANCELLED'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="h-9 rounded-md border bg-background px-2.5 text-sm">
            <option value="ALL">All Sources</option>
            <option value="CUSTOMER_QR">Customer QR</option>
            <option value="WAITER">Waiter POS</option>
            <option value="MANAGER">Manager POS</option>
            <option value="ADMIN">Admin POS</option>
          </select>
          <select value={staffFilter} onChange={(e) => setStaffFilter(e.target.value)} className="h-9 rounded-md border bg-background px-2.5 text-sm">
            <option value="ALL">All Staff Members</option>
            {data.staffMembers.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.fullName}
              </option>
            ))}
          </select>
          <select value={sessionFilter} onChange={(e) => setSessionFilter(e.target.value)} className="h-9 rounded-md border bg-background px-2.5 text-sm">
            <option value="ALL">All Sessions</option>
            {data.sessions.slice(0, 40).map((s) => (
              <option key={s.id} value={s.id}>
                {s.sessionCode ?? s.id.slice(0, 8)} · {s.tableDisplayName}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
            className="h-9 rounded-md border bg-background px-2.5 text-sm"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
            className="h-9 rounded-md border bg-background px-2.5 text-sm"
          />
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title="No historical orders match your filters"
          description="Try widening the date range or resetting status/source filters."
        />
      ) : (
        <div className="space-y-3">
          <DataTable<OrderRecord> columns={columns} rows={paged} rowKey={(o) => o.id} />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of{' '}
              {filtered.length} order(s)
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
