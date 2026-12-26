import * as React from 'react';
import { Printer } from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { KitchenPaperSize, KitchenTicketRecord, KitchenTicketStatus } from '@restropilot/types';
import { computeElapsedMinutes } from '@restropilot/utils';
import {
  Button,
  DataTable,
  ErrorState,
  KotPrintModal,
  SearchInput,
  SelectControl,
  SideDrawer,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { KitchenStudioHeader } from '../../components/kitchen/KitchenStudioHeader';
import { useKitchenMutations, useKitchenStudioBundle } from '../../hooks/useKitchenData';

const PAGE_SIZE = 20;

export function KitchenHistoryPage() {
  const permissions = usePermissions();
  const canPrint = hasPermission(permissions, 'kitchen.print');
  const { data, isLoading, error, refetch, realtimeState } = useKitchenStudioBundle();
  const m = useKitchenMutations();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | KitchenTicketStatus>('ALL');
  const [stationFilter, setStationFilter] = React.useState<string>('ALL');
  const [dateFilter, setDateFilter] = React.useState<'today' | '7d' | 'all'>('all');
  const [page, setPage] = React.useState(1);

  const [selectedTicket, setSelectedTicket] = React.useState<KitchenTicketRecord | null>(null);
  const [printTarget, setPrintTarget] = React.useState<KitchenTicketRecord | null>(null);
  const [paperSize, setPaperSize] = React.useState<KitchenPaperSize>('80mm');
  const [printing, setPrinting] = React.useState(false);
  const [printError, setPrintError] = React.useState<string | null>(null);
  const [printSuccess, setPrintSuccess] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (data?.settings.defaultPaperSize) {
      setPaperSize(data.settings.defaultPaperSize);
    }
  }, [data?.settings.defaultPaperSize]);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load kitchen ticket history"
        description={error instanceof Error ? error.message : 'Check workspace permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const nowMs = Date.now();
  const q = search.trim().toLowerCase();

  const filtered = data.tickets.filter((kt) => {
    if (statusFilter !== 'ALL' && kt.status !== statusFilter) return false;
    if (stationFilter !== 'ALL' && kt.stationId !== stationFilter) return false;
    if (dateFilter !== 'all') {
      const diffHours = (nowMs - new Date(kt.acceptedAt).getTime()) / (1000 * 60 * 60);
      if (dateFilter === 'today' && diffHours > 24) return false;
      if (dateFilter === '7d' && diffHours > 24 * 7) return false;
    }
    if (q) {
      const hay = [
        kt.ticketNumber,
        kt.orderNumberSnapshot,
        kt.tableLabelSnapshot,
        kt.stationNameSnapshot,
        ...kt.items.map((i) => i.itemNameSnapshot),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectedHistory = selectedTicket
    ? data.history.filter((h) => h.ticketId === selectedTicket.id)
    : [];

  return (
    <div className="space-y-6">
      <KitchenStudioHeader
        restaurantName={data.restaurant.name}
        title="Kitchen Ticket History & Reprints"
        description="Search completed, cancelled, and live KOTs, inspect preparation durations, audit logs, and issue reprints."
        realtimeState={realtimeState}
      />

      <div className="grid gap-3 rounded-2xl border bg-card p-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          onClear={() => setSearch('')}
          placeholder="Search KOT#, ORD#, dish, table…"
        />

        <SelectControl
          aria-label="Filter ticket status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | KitchenTicketStatus);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: 'All Ticket Statuses' },
            { value: 'COMPLETED', label: 'Completed' },
            { value: 'READY', label: 'Ready' },
            { value: 'PREPARING', label: 'Preparing' },
            { value: 'QUEUED', label: 'Queued' },
            { value: 'CANCELLED', label: 'Cancelled' },
          ]}
        />

        <SelectControl
          aria-label="Filter station"
          value={stationFilter}
          onChange={(e) => {
            setStationFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: 'All Stations' },
            ...data.stations.map((st) => ({ value: st.id, label: st.name })),
          ]}
        />

        <SelectControl
          aria-label="Filter date range"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value as 'today' | '7d' | 'all');
            setPage(1);
          }}
          options={[
            { value: 'today', label: 'Last 24 Hours' },
            { value: '7d', label: 'Last 7 Days' },
            { value: 'all', label: 'All Loaded Records' },
          ]}
        />
      </div>

      <DataTable<KitchenTicketRecord>
        rows={pageRows}
        rowKey={(kt) => kt.id}
        emptyMessage="No kitchen tickets match these filters."
        columns={[
          {
            key: 'kot',
            header: 'KOT # / Order',
            render: (kt) => (
              <div>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(kt)}
                  className="font-mono text-xs font-bold text-primary hover:underline"
                >
                  {kt.ticketNumber}
                </button>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {kt.orderNumberSnapshot}
                </p>
              </div>
            ),
          },
          {
            key: 'station',
            header: 'Station / Table',
            render: (kt) => (
              <div className="text-xs">
                <p className="font-semibold text-foreground">{kt.stationNameSnapshot}</p>
                <p className="text-muted-foreground">{kt.tableLabelSnapshot}</p>
              </div>
            ),
          },
          {
            key: 'items',
            header: 'Dishes',
            render: (kt) => (
              <p className="max-w-xs truncate text-xs text-muted-foreground">
                {kt.items.map((i) => `${i.orderedQuantity}x ${i.itemNameSnapshot}`).join(', ')}
              </p>
            ),
          },
          {
            key: 'duration',
            header: 'Prep Duration',
            render: (kt) => {
              const mins = kt.readyAt
                ? computeElapsedMinutes(kt.acceptedAt, nowMs, kt.readyAt)
                : kt.cancelledAt
                  ? computeElapsedMinutes(kt.acceptedAt, nowMs, kt.cancelledAt)
                  : computeElapsedMinutes(kt.acceptedAt, nowMs);
              return (
                <span className="font-mono text-xs font-semibold tabular-nums">
                  {mins}m / {kt.expectedPrepMinutes}m
                </span>
              );
            },
          },
          {
            key: 'status',
            header: 'Status',
            render: (kt) => (
              <StatusBadge
                label={kt.status}
                tone={
                  kt.status === 'READY' || kt.status === 'COMPLETED'
                    ? 'success'
                    : kt.status === 'CANCELLED'
                      ? 'error'
                      : kt.status === 'PREPARING'
                        ? 'info'
                        : 'warning'
                }
              />
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (kt) => (
              <div className="inline-flex items-center gap-1.5">
                <Button size="sm" variant="ghost" onClick={() => setSelectedTicket(kt)}>
                  Timeline
                </Button>
                {canPrint ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setPrintError(null);
                      setPrintSuccess(false);
                      setPrintTarget(kt);
                    }}
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{kt.lastPrintedAt ? 'Reprint' : 'Print'}</span>
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]}
      />

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Showing {(safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} ticket(s)
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}

      <SideDrawer
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket ? `${selectedTicket.ticketNumber} History` : 'History'}
        description={
          selectedTicket
            ? `${selectedTicket.orderNumberSnapshot} · ${selectedTicket.tableLabelSnapshot}`
            : undefined
        }
      >
        {selectedTicket ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border bg-muted/20 p-3 space-y-1">
              <p>Accepted: {new Date(selectedTicket.acceptedAt).toLocaleString()}</p>
              {selectedTicket.prepStartedAt ? (
                <p>Prep Started: {new Date(selectedTicket.prepStartedAt).toLocaleString()}</p>
              ) : null}
              {selectedTicket.readyAt ? (
                <p>Ready: {new Date(selectedTicket.readyAt).toLocaleString()}</p>
              ) : null}
              {selectedTicket.cancellationReason ? (
                <p className="font-semibold text-red-600 dark:text-red-400">
                  Cancellation Reason: {selectedTicket.cancellationReason}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Events
              </h3>
              {selectedHistory.map((h) => (
                <div key={h.id} className="rounded-lg border p-2.5">
                  <div className="flex justify-between gap-2 font-semibold">
                    <span>
                      {h.eventKind}
                      {h.toStatus ? ` → ${h.toStatus}` : ''}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {new Date(h.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  {h.reason ? <p className="mt-0.5 text-muted-foreground">{h.reason}</p> : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </SideDrawer>

      <KotPrintModal
        open={Boolean(printTarget)}
        onClose={() => setPrintTarget(null)}
        documentData={
          printTarget
            ? {
                restaurantName: data.restaurant.name,
                ticketNumber: printTarget.ticketNumber,
                orderNumber: printTarget.orderNumberSnapshot,
                tableLabel: printTarget.tableLabelSnapshot,
                floorSection: printTarget.floorSectionSnapshot,
                stationName: printTarget.stationNameSnapshot,
                orderSource: printTarget.orderSource,
                acceptedAt: printTarget.acceptedAt,
                priority: printTarget.priority,
                isReprint: printTarget.lastPrintedAt !== null || printTarget.reprintCount > 0,
                printSequence: printTarget.reprintCount + 1,
                paperSize,
                items: printTarget.items
                  .filter((it) => it.status !== 'CANCELLED')
                  .map((it) => ({
                    name: it.itemNameSnapshot,
                    variant: it.variantNameSnapshot,
                    quantity: it.orderedQuantity - it.cancelledQuantity,
                    addons: it.addonsSummary.map((a) => `${a.addonName}`),
                    allergens: it.allergens,
                    specialInstructions: it.specialInstructions,
                  })),
              }
            : null
        }
        paperSize={paperSize}
        onChangePaperSize={setPaperSize}
        onExecutePrint={async (sz) => {
          if (!printTarget) return;
          setPrinting(true);
          setPrintError(null);
          setPrintSuccess(false);
          try {
            await m.printTicket.mutateAsync({
              restaurantName: data.restaurant.name,
              ticket: printTarget,
              paperSize: sz,
            });
            setPrintSuccess(true);
            setToast(`Printed ${printTarget.ticketNumber} (${sz})`);
          } catch (err) {
            setPrintError(err instanceof Error ? err.message : 'Unable to print KOT');
          } finally {
            setPrinting(false);
          }
        }}
        printing={printing}
        printError={printError}
        printSuccess={printSuccess}
      />

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast title="Print Logged" description={toast} tone="success" onClose={() => setToast(null)} />
        </div>
      ) : null}
    </div>
  );
}
