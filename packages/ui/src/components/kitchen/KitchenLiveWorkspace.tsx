import * as React from 'react';
import {
  AlertTriangle,
  ChefHat,
  CheckCircle2,
  Clock,
  Flame,
  Maximize2,
  Minimize2,
  Printer,
  RefreshCw,
  UserCheck,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  KitchenDisplayDensity,
  KitchenItemStatus,
  KitchenPaperSize,
  KitchenPriority,
  KitchenPrintJobRecord,
  KitchenSettingsRecord,
  KitchenStationRecord,
  KitchenStatusHistoryRecord,
  KitchenTicketItemRecord,
  KitchenTicketRecord,
  KitchenTicketStatus,
} from '@restropilot/types';
import {
  cn,
  computeElapsedMinutes,
  computeKitchenPerformanceMetrics,
  evaluateKitchenDelayState,
  sortKitchenTickets,
} from '@restropilot/utils';
import { Button } from '../Button';
import { SearchInput, SelectControl } from '../FormControls';
import { SideDrawer } from '../OverlayPanels';
import { ResponsiveModal } from '../ResponsiveModal';
import { StatCard } from '../StatCard';
import { StatusBadge } from '../StatusBadge';
import { KitchenTicketCard } from './KitchenTicketCard';
import { KotPrintModal } from './KotPrintPreview';

export interface KitchenStaffOption {
  userId: string;
  fullName: string;
  role: string;
}

export interface KitchenLiveWorkspaceProps {
  restaurantName: string;
  currentUserId?: string | null;
  settings: KitchenSettingsRecord;
  stations: readonly KitchenStationRecord[];
  staffMembers: readonly KitchenStaffOption[];
  tickets: readonly KitchenTicketRecord[];
  history: readonly KitchenStatusHistoryRecord[];
  printJobs: readonly KitchenPrintJobRecord[];
  realtimeState: 'CONNECTED' | 'RECONNECTING' | 'POLLING';
  lastSyncedAt?: string | null;
  initialStationId?: string | null;
  initialSelectedTicketId?: string | null;
  isFullscreen?: boolean;
  canUpdatePrep?: boolean;
  canAssignChef?: boolean;
  canChangePriority?: boolean;
  canPrint?: boolean;
  busyItemId?: string | null;
  busyTicketId?: string | null;
  onRefresh: () => void;
  onToggleFullscreen?: () => void;
  onAdvanceItem: (
    item: KitchenTicketItemRecord,
    targetStatus: Extract<KitchenItemStatus, 'PREPARING' | 'READY'>,
    deltaQuantity?: number
  ) => Promise<void> | void;
  onTransitionTicket: (
    ticket: KitchenTicketRecord,
    targetStatus: KitchenTicketStatus
  ) => Promise<void> | void;
  onAssignChef: (
    ticket: KitchenTicketRecord,
    chefUserId: string | null
  ) => Promise<void> | void;
  onUpdatePriority: (
    ticket: KitchenTicketRecord,
    priority: KitchenPriority,
    reason: string
  ) => Promise<void> | void;
  onPrintTicket: (
    ticket: KitchenTicketRecord,
    paperSize: KitchenPaperSize
  ) => Promise<void> | void;
}

type LayoutViewMode = 'KANBAN' | 'GRID';

export function KitchenLiveWorkspace({
  restaurantName,
  currentUserId = null,
  settings,
  stations,
  staffMembers,
  tickets,
  history,
  printJobs,
  realtimeState,
  lastSyncedAt,
  initialStationId = null,
  initialSelectedTicketId = null,
  isFullscreen = false,
  canUpdatePrep = false,
  canAssignChef = false,
  canChangePriority = false,
  canPrint = false,
  busyItemId = null,
  busyTicketId = null,
  onRefresh,
  onToggleFullscreen,
  onAdvanceItem,
  onTransitionTicket,
  onAssignChef,
  onUpdatePriority,
  onPrintTicket,
}: KitchenLiveWorkspaceProps) {
  const [selectedStationFilter, setSelectedStationFilter] = React.useState<string>(
    initialStationId ?? 'ALL'
  );
  const [chefFilter, setChefFilter] = React.useState<'ALL' | 'MINE' | 'UNASSIGNED'>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<'LIVE' | KitchenTicketStatus>('LIVE');
  const [sortMode, setSortMode] = React.useState<'PRIORITY_OLDEST' | 'OLDEST_FIRST' | 'STATION'>(
    'PRIORITY_OLDEST'
  );
  const [density, setDensity] = React.useState<KitchenDisplayDensity>(
    settings.ticketDisplayDensity
  );
  const [layoutMode, setLayoutMode] = React.useState<LayoutViewMode>('KANBAN');
  const [search, setSearch] = React.useState('');
  const [soundMuted, setSoundMuted] = React.useState(!settings.soundAlertsEnabled);

  // Interactive modals / drawers
  const [detailTicketId, setDetailTicketId] = React.useState<string | null>(initialSelectedTicketId);
  const [priorityTarget, setPriorityTarget] = React.useState<KitchenTicketRecord | null>(null);
  const [priorityChoice, setPriorityChoice] = React.useState<KitchenPriority>('HIGH');
  const [priorityReason, setPriorityReason] = React.useState('');
  const [priorityError, setPriorityError] = React.useState<string | null>(null);

  const [assignTarget, setAssignTarget] = React.useState<KitchenTicketRecord | null>(null);
  const [assignChefId, setAssignChefId] = React.useState<string>('');

  const [printTarget, setPrintTarget] = React.useState<KitchenTicketRecord | null>(null);
  const [printPaperSize, setPrintPaperSize] = React.useState<KitchenPaperSize>(
    settings.defaultPaperSize
  );
  const [printing, setPrinting] = React.useState(false);
  const [printError, setPrintError] = React.useState<string | null>(null);
  const [printSuccess, setPrintSuccess] = React.useState(false);

  React.useEffect(() => {
    setDensity(settings.ticketDisplayDensity);
  }, [settings.ticketDisplayDensity]);

  React.useEffect(() => {
    setPrintPaperSize(settings.defaultPaperSize);
  }, [settings.defaultPaperSize]);

  React.useEffect(() => {
    if (initialStationId) {
      setSelectedStationFilter(initialStationId);
    }
  }, [initialStationId]);

  React.useEffect(() => {
    if (initialSelectedTicketId) {
      setDetailTicketId(initialSelectedTicketId);
    }
  }, [initialSelectedTicketId]);

  const activeStations = React.useMemo(
    () => stations.filter((s) => !s.deletedAt && s.isActive),
    [stations]
  );

  const liveTickets = React.useMemo(
    () =>
      tickets.filter(
        (t) =>
          t.status === 'QUEUED' ||
          t.status === 'PREPARING' ||
          t.status === 'READY' ||
          (t.status === 'CANCELLED' &&
            t.cancelledAt &&
            Date.now() - new Date(t.cancelledAt).getTime() <= 15 * 60 * 1000)
      ),
    [tickets]
  );

  const metrics = React.useMemo(
    () => computeKitchenPerformanceMetrics(tickets),
    [tickets]
  );

  const queuedCount = liveTickets.filter((t) => t.status === 'QUEUED').length;
  const preparingCount = liveTickets.filter((t) => t.status === 'PREPARING').length;
  const readyCount = liveTickets.filter((t) => t.status === 'READY').length;
  const urgentOrHighCount = liveTickets.filter(
    (t) => t.status !== 'CANCELLED' && t.priority !== 'NORMAL'
  ).length;
  const delayedLiveCount = liveTickets.filter((t) => {
    if (t.status === 'READY' || t.status === 'COMPLETED' || t.status === 'CANCELLED') return false;
    const mins = computeElapsedMinutes(t.acceptedAt);
    return (
      evaluateKitchenDelayState(
        mins,
        t.expectedPrepMinutes,
        settings.delayWarningMinutes,
        settings.urgentDelayMinutes
      ) === 'DELAYED'
    );
  }).length;

  const filteredTickets = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = liveTickets.filter((t) => {
      if (statusFilter !== 'LIVE' && t.status !== statusFilter) return false;
      if (selectedStationFilter === 'UNASSIGNED_FALLBACK') {
        if (!t.isFallbackUnassigned) return false;
      } else if (selectedStationFilter !== 'ALL') {
        if (t.stationId !== selectedStationFilter) return false;
      }

      if (chefFilter === 'MINE') {
        if (!currentUserId || t.assignedChefId !== currentUserId) return false;
      } else if (chefFilter === 'UNASSIGNED') {
        if (t.assignedChefId) return false;
      }

      if (q) {
        const hay = [
          t.ticketNumber,
          t.orderNumberSnapshot,
          t.tableLabelSnapshot,
          t.stationNameSnapshot,
          t.assignedChefName ?? '',
          ...t.items.map((i) => `${i.itemNameSnapshot} ${i.variantNameSnapshot ?? ''}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    return sortKitchenTickets(list, sortMode);
  }, [
    liveTickets,
    statusFilter,
    selectedStationFilter,
    chefFilter,
    currentUserId,
    search,
    sortMode,
  ]);

  const queuedTickets = filteredTickets.filter((t) => t.status === 'QUEUED');
  const preparingTickets = filteredTickets.filter((t) => t.status === 'PREPARING');
  const readyTickets = filteredTickets.filter((t) => t.status === 'READY' || t.status === 'CANCELLED');

  const detailTicket = React.useMemo(
    () => (detailTicketId ? tickets.find((t) => t.id === detailTicketId) ?? null : null),
    [tickets, detailTicketId]
  );

  const detailHistory = React.useMemo(
    () =>
      detailTicket
        ? history.filter((h) => h.ticketId === detailTicket.id)
        : [],
    [history, detailTicket]
  );

  const detailPrints = React.useMemo(
    () =>
      detailTicket
        ? printJobs.filter((p) => p.ticketId === detailTicket.id)
        : [],
    [printJobs, detailTicket]
  );

  const handleConfirmPriority = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!priorityTarget) return;
    if (priorityChoice !== 'NORMAL' && priorityReason.trim().length < 3) {
      setPriorityError('Provide a reason (minimum 3 characters) when escalating ticket priority.');
      return;
    }
    setPriorityError(null);
    await onUpdatePriority(priorityTarget, priorityChoice, priorityReason.trim());
    setPriorityTarget(null);
  };

  const handleConfirmAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget) return;
    await onAssignChef(assignTarget, assignChefId || null);
    setAssignTarget(null);
  };

  const handleExecutePrint = async (paperSize: KitchenPaperSize) => {
    if (!printTarget) return;
    setPrinting(true);
    setPrintError(null);
    setPrintSuccess(false);
    try {
      await onPrintTicket(printTarget, paperSize);
      setPrintSuccess(true);
    } catch (err) {
      setPrintError(err instanceof Error ? err.message : 'Unable to print KOT');
    } finally {
      setPrinting(false);
    }
  };

  const gridColsClass =
    density === 'TOUCH_LARGE'
      ? 'grid-cols-1 lg:grid-cols-2'
      : density === 'COMPACT'
        ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'
        : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';

  return (
    <div className="space-y-5">
      {/* KPI Metrics Row (Compact or hidden minimal header when Fullscreen) */}
      {!isFullscreen ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <StatCard
            title="New / Queued"
            value={String(queuedCount)}
            delta="Awaiting prep start"
            deltaTone={queuedCount > 0 ? 'neutral' : 'positive'}
            accent="ember"
            icon={<Clock className="h-4 w-4" />}
          />
          <StatCard
            title="Preparing"
            value={String(preparingCount)}
            delta="Active stations"
            accent="primary"
            icon={<ChefHat className="h-4 w-4" />}
          />
          <StatCard
            title="Ready to Serve"
            value={String(readyCount)}
            delta="Pickup pass"
            deltaTone="positive"
            accent="available"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          <StatCard
            title="Delayed Tickets"
            value={String(delayedLiveCount)}
            delta={`Target >= ${settings.urgentDelayMinutes}m`}
            deltaTone={delayedLiveCount > 0 ? 'warning' : 'positive'}
            accent="ember"
            icon={<AlertTriangle className="h-4 w-4" />}
          />
          <StatCard
            title="High / Urgent"
            value={String(urgentOrHighCount)}
            delta="Priority escalations"
            accent="ember"
            icon={<Flame className="h-4 w-4" />}
          />
          <StatCard
            title="Avg Prep Time"
            value={
              metrics.avgAcceptanceToReadyMinutes !== null
                ? `${metrics.avgAcceptanceToReadyMinutes}m`
                : '—'
            }
            delta={`${metrics.completedTickets} completed KOTs`}
            accent="primary"
            icon={<Clock className="h-4 w-4" />}
          />
        </div>
      ) : null}

      {/* Station Switcher & Quick Controls Strip */}
      <div className="rounded-2xl border border-border/80 bg-card/90 p-3.5 shadow-subtle space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Station Pills */}
          <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedStationFilter('ALL')}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors',
                selectedStationFilter === 'ALL'
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'bg-background text-muted-foreground hover:text-foreground'
              )}
            >
              <span>All Stations</span>
              <span className="font-mono text-[11px] opacity-85">{liveTickets.length}</span>
            </button>

            {activeStations.map((st) => {
              const activeForSt = liveTickets.filter(
                (t) => t.stationId === st.id && t.status !== 'CANCELLED'
              ).length;
              const active = selectedStationFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStationFilter(st.id)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors',
                    active
                      ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                      : 'bg-background text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: st.colorHex }}
                  />
                  <span>{st.name}</span>
                  <span className="font-mono text-[11px] opacity-85">{activeForSt}</span>
                </button>
              );
            })}

            {liveTickets.some((t) => t.isFallbackUnassigned) ? (
              <button
                type="button"
                onClick={() => setSelectedStationFilter('UNASSIGNED_FALLBACK')}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-500/40 px-3.5 py-1.5 text-xs font-bold',
                  selectedStationFilter === 'UNASSIGNED_FALLBACK'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unassigned Fallback</span>
              </button>
            ) : null}
          </div>

          {/* Connection & Display Mode Tools */}
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={
                realtimeState === 'CONNECTED'
                  ? 'Realtime Live'
                  : realtimeState === 'RECONNECTING'
                    ? 'Reconnecting…'
                    : 'Polling Sync'
              }
              tone={
                realtimeState === 'CONNECTED'
                  ? 'emerald'
                  : realtimeState === 'RECONNECTING'
                    ? 'warning'
                    : 'info'
              }
              pulse={realtimeState === 'CONNECTED'}
            />

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSoundMuted((p) => !p)}
              aria-label={soundMuted ? 'Enable KDS audio chimes' : 'Mute KDS audio chimes'}
              title={lastSyncedAt ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}` : undefined}
            >
              {soundMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onRefresh}
              aria-label="Refresh kitchen tickets"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>

            {onToggleFullscreen ? (
              <Button
                type="button"
                size="sm"
                variant={isFullscreen ? 'ember' : 'outline'}
                onClick={onToggleFullscreen}
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>Exit Fullscreen</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Fullscreen</span>
                  </>
                )}
              </Button>
            ) : null}
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              onClear={() => setSearch('')}
              placeholder="Search KOT#, ORD#, table, or dish…"
            />
          </div>

          <SelectControl
            aria-label="Filter by ticket status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'LIVE' | KitchenTicketStatus)}
            options={[
              { value: 'LIVE', label: 'All Live Board (Queued/Prep/Ready)' },
              { value: 'QUEUED', label: 'New / Queued Only' },
              { value: 'PREPARING', label: 'Preparing Only' },
              { value: 'READY', label: 'Ready Only' },
              { value: 'CANCELLED', label: 'Recently Cancelled' },
            ]}
          />

          <SelectControl
            aria-label="Filter by chef assignment"
            value={chefFilter}
            onChange={(e) => setChefFilter(e.target.value as 'ALL' | 'MINE' | 'UNASSIGNED')}
            options={[
              { value: 'ALL', label: 'All Chefs & Tickets' },
              { value: 'MINE', label: 'My Assigned Tickets' },
              { value: 'UNASSIGNED', label: 'Unassigned Tickets Only' },
            ]}
          />

          <SelectControl
            aria-label="Sort kitchen tickets"
            value={sortMode}
            onChange={(e) =>
              setSortMode(e.target.value as 'PRIORITY_OLDEST' | 'OLDEST_FIRST' | 'STATION')
            }
            options={[
              { value: 'PRIORITY_OLDEST', label: 'Priority First + Oldest' },
              { value: 'OLDEST_FIRST', label: 'Oldest Ticket First' },
              { value: 'STATION', label: 'Group by Station' },
            ]}
          />

          <div className="flex items-center justify-end gap-1.5">
            <SelectControl
              aria-label="Ticket density"
              value={density}
              onChange={(e) => setDensity(e.target.value as KitchenDisplayDensity)}
              options={[
                { value: 'COMFORTABLE', label: 'Standard Cards' },
                { value: 'COMPACT', label: 'Compact Grid' },
                { value: 'TOUCH_LARGE', label: 'Large Touch Screen' },
              ]}
            />

            <div className="inline-flex rounded-xl border bg-background p-0.5">
              <button
                type="button"
                onClick={() => setLayoutMode('KANBAN')}
                className={cn(
                  'rounded-lg px-2.5 py-1.5 text-xs font-semibold',
                  layoutMode === 'KANBAN' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                )}
              >
                Kanban
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('GRID')}
                className={cn(
                  'rounded-lg px-2.5 py-1.5 text-xs font-semibold',
                  layoutMode === 'GRID' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                )}
              >
                Grid
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Board Content */}
      {filteredTickets.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-card p-12 text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            {realtimeState === 'CONNECTED' ? (
              <Wifi className="h-6 w-6" aria-hidden="true" />
            ) : (
              <WifiOff className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <h3 className="font-heading text-lg font-bold">Kitchen queue is clear</h3>
          <p className="mx-auto max-w-md text-xs text-muted-foreground">
            Accepted orders automatically generate station-routed KOT tickets here in real time. Adjust filters or check Ticket History if viewing past orders.
          </p>
        </div>
      ) : layoutMode === 'GRID' ? (
        <div className={cn('grid gap-4', gridColsClass)}>
          {filteredTickets.map((ticket) => (
            <KitchenTicketCard
              key={ticket.id}
              ticket={ticket}
              density={density}
              delayWarningMinutes={settings.delayWarningMinutes}
              urgentDelayMinutes={settings.urgentDelayMinutes}
              canUpdatePrep={canUpdatePrep}
              canAssignChef={canAssignChef}
              canChangePriority={canChangePriority}
              canPrint={canPrint}
              busyItemId={busyItemId}
              busyTicketId={busyTicketId}
              onAdvanceItem={(it, tgt, qty) => void onAdvanceItem(it, tgt, qty)}
              onTransitionTicket={(kt, tgt) => void onTransitionTicket(kt, tgt)}
              onOpenDetails={(kt) => setDetailTicketId(kt.id)}
              onOpenPrint={(kt) => {
                setPrintError(null);
                setPrintSuccess(false);
                setPrintTarget(kt);
              }}
              onOpenAssignChef={(kt) => {
                setAssignChefId(kt.assignedChefId ?? '');
                setAssignTarget(kt);
              }}
              onOpenPriority={(kt) => {
                setPriorityChoice(kt.priority === 'URGENT' ? 'NORMAL' : kt.priority === 'HIGH' ? 'URGENT' : 'HIGH');
                setPriorityReason(kt.priorityReason ?? '');
                setPriorityError(null);
                setPriorityTarget(kt);
              }}
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          {[
            {
              key: 'QUEUED',
              title: 'New / Queued',
              rail: 'border-t-amber-500',
              list: queuedTickets,
              tone: 'warning' as const,
            },
            {
              key: 'PREPARING',
              title: 'Preparing',
              rail: 'border-t-primary',
              list: preparingTickets,
              tone: 'info' as const,
            },
            {
              key: 'READY',
              title: 'Ready & Alerts',
              rail: 'border-t-emerald-500',
              list: readyTickets,
              tone: 'success' as const,
            },
          ].map((col) => (
            <section
              key={col.key}
              aria-label={col.title}
              className={cn(
                'flex flex-col gap-3 rounded-2xl border border-t-4 bg-card/65 p-4 shadow-subtle',
                col.rail
              )}
            >
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <h2 className="font-heading text-base font-extrabold text-foreground">
                  {col.title}
                </h2>
                <StatusBadge label={`${col.list.length} KOTs`} tone={col.tone} />
              </div>

              {col.list.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  No tickets in {col.title.toLowerCase()}.
                </p>
              ) : (
                <div className="space-y-3">
                  {col.list.map((ticket) => (
                    <KitchenTicketCard
                      key={ticket.id}
                      ticket={ticket}
                      density={density}
                      delayWarningMinutes={settings.delayWarningMinutes}
                      urgentDelayMinutes={settings.urgentDelayMinutes}
                      canUpdatePrep={canUpdatePrep}
                      canAssignChef={canAssignChef}
                      canChangePriority={canChangePriority}
                      canPrint={canPrint}
                      busyItemId={busyItemId}
                      busyTicketId={busyTicketId}
                      onAdvanceItem={(it, tgt, qty) => void onAdvanceItem(it, tgt, qty)}
                      onTransitionTicket={(kt, tgt) => void onTransitionTicket(kt, tgt)}
                      onOpenDetails={(kt) => setDetailTicketId(kt.id)}
                      onOpenPrint={(kt) => {
                        setPrintError(null);
                        setPrintSuccess(false);
                        setPrintTarget(kt);
                      }}
                      onOpenAssignChef={(kt) => {
                        setAssignChefId(kt.assignedChefId ?? '');
                        setAssignTarget(kt);
                      }}
                      onOpenPriority={(kt) => {
                        setPriorityChoice(kt.priority === 'URGENT' ? 'NORMAL' : kt.priority === 'HIGH' ? 'URGENT' : 'HIGH');
                        setPriorityReason(kt.priorityReason ?? '');
                        setPriorityError(null);
                        setPriorityTarget(kt);
                      }}
                    />
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Ticket Details SideDrawer */}
      <SideDrawer
        open={Boolean(detailTicket)}
        onClose={() => setDetailTicketId(null)}
        title={detailTicket ? `${detailTicket.ticketNumber} · ${detailTicket.orderNumberSnapshot}` : 'Ticket Details'}
        description={
          detailTicket
            ? `${detailTicket.tableLabelSnapshot}${detailTicket.floorSectionSnapshot ? ` (${detailTicket.floorSectionSnapshot})` : ''} · ${detailTicket.stationNameSnapshot}`
            : undefined
        }
      >
        {detailTicket ? (
          <div className="space-y-5 text-sm">
            <KitchenTicketCard
              ticket={detailTicket}
              density="COMFORTABLE"
              delayWarningMinutes={settings.delayWarningMinutes}
              urgentDelayMinutes={settings.urgentDelayMinutes}
              canUpdatePrep={canUpdatePrep}
              canAssignChef={canAssignChef}
              canChangePriority={canChangePriority}
              canPrint={canPrint}
              busyItemId={busyItemId}
              busyTicketId={busyTicketId}
              onAdvanceItem={(it, tgt, qty) => void onAdvanceItem(it, tgt, qty)}
              onTransitionTicket={(kt, tgt) => void onTransitionTicket(kt, tgt)}
              onOpenPrint={(kt) => {
                setPrintError(null);
                setPrintSuccess(false);
                setPrintTarget(kt);
              }}
              onOpenAssignChef={(kt) => {
                setAssignChefId(kt.assignedChefId ?? '');
                setAssignTarget(kt);
              }}
              onOpenPriority={(kt) => {
                setPriorityChoice(kt.priority === 'URGENT' ? 'NORMAL' : kt.priority === 'HIGH' ? 'URGENT' : 'HIGH');
                setPriorityReason(kt.priorityReason ?? '');
                setPriorityError(null);
                setPriorityTarget(kt);
              }}
            />

            <div className="space-y-2 rounded-2xl border bg-muted/20 p-4">
              <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Audit &amp; Preparation Timeline ({detailHistory.length})
              </h3>
              {detailHistory.length === 0 ? (
                <p className="text-xs text-muted-foreground">No kitchen events recorded yet.</p>
              ) : (
                <ul className="space-y-2">
                  {detailHistory.map((h) => (
                    <li key={h.id} className="flex items-start justify-between gap-2 border-b border-border/50 pb-1.5 text-xs last:border-0 last:pb-0">
                      <div>
                        <p className="font-semibold text-foreground">
                          {h.eventKind.replace('_', ' ')}
                          {h.fromStatus || h.toStatus
                            ? ` (${h.fromStatus ?? 'START'} → ${h.toStatus ?? ''})`
                            : ''}
                          {h.fromPriority || h.toPriority
                            ? ` (${h.fromPriority ?? ''} → ${h.toPriority ?? ''})`
                            : ''}
                          {h.quantityDelta ? ` · Qty ${h.quantityDelta}` : ''}
                        </p>
                        {h.reason ? (
                          <p className="text-muted-foreground">{h.reason}</p>
                        ) : null}
                        <p className="text-[11px] text-muted-foreground">
                          By {h.changedByName || 'System'}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {new Date(h.createdAt).toLocaleTimeString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {detailPrints.length > 0 ? (
              <div className="space-y-2 rounded-2xl border bg-muted/20 p-4">
                <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Print Jobs ({detailPrints.length})
                </h3>
                <ul className="space-y-1.5 text-xs">
                  {detailPrints.map((pj) => (
                    <li key={pj.id} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <Printer className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>
                          {pj.paperSize} {pj.isReprint ? `(Reprint #${pj.printSequence})` : '(Original)'}
                        </span>
                      </span>
                      <StatusBadge
                        label={pj.status}
                        tone={pj.status === 'PRINTED' ? 'success' : 'error'}
                        dot={false}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </SideDrawer>

      {/* Priority Escalation Modal */}
      <ResponsiveModal
        open={Boolean(priorityTarget)}
        onClose={() => setPriorityTarget(null)}
        title={`Ticket Priority · ${priorityTarget?.ticketNumber ?? ''}`}
        description="Priority changes are logged to the immutable kitchen audit timeline."
      >
        <form onSubmit={(e) => void handleConfirmPriority(e)} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(['NORMAL', 'HIGH', 'URGENT'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setPriorityChoice(level)}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors',
                  priorityChoice === level
                    ? level === 'URGENT'
                      ? 'border-red-500 bg-red-600 text-white'
                      : level === 'HIGH'
                        ? 'border-amber-500 bg-amber-500 text-slate-950'
                        : 'border-primary bg-primary text-primary-foreground'
                    : 'bg-background text-muted-foreground'
                )}
              >
                {level}
              </button>
            ))}
          </div>

          <div>
            <label className="text-xs font-semibold">
              Reason {priorityChoice !== 'NORMAL' ? '(Required *)' : '(Optional)'}
            </label>
            <textarea
              rows={2}
              value={priorityReason}
              onChange={(e) => setPriorityReason(e.target.value)}
              placeholder="e.g. Guest delayed from earlier batch, allergic prep re-fire"
              className="mt-1 w-full rounded-xl border bg-background p-2.5 text-sm"
            />
          </div>

          {priorityError ? (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400">{priorityError}</p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPriorityTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="glow">
              Update Priority
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Chef Assignment Modal */}
      <ResponsiveModal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={`Assign Chef · ${assignTarget?.ticketNumber ?? ''}`}
        description="Assign an authorized kitchen team member responsible for completing this KOT."
      >
        <form onSubmit={(e) => void handleConfirmAssign(e)} className="space-y-4">
          <div>
            <label className="text-xs font-semibold">Kitchen Team Member</label>
            <select
              value={assignChefId}
              onChange={(e) => setAssignChefId(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm"
            >
              <option value="">Unassigned (Station Pool)</option>
              {staffMembers
                .filter((m) => m.role === 'KITCHEN_STAFF' || m.role === 'MANAGER' || m.role === 'RESTAURANT_ADMIN')
                .map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.fullName} ({m.role.replace('_', ' ')})
                  </option>
                ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAssignTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="glow">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>Save Assignment</span>
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* KOT Print Preview Modal */}
      <KotPrintModal
        open={Boolean(printTarget)}
        onClose={() => setPrintTarget(null)}
        documentData={
          printTarget
            ? {
                restaurantName,
                ticketNumber: printTarget.ticketNumber,
                orderNumber: printTarget.orderNumberSnapshot,
                tableLabel: printTarget.tableLabelSnapshot,
                floorSection: printTarget.floorSectionSnapshot,
                stationName: printTarget.stationNameSnapshot,
                orderSource: printTarget.orderSource,
                acceptedAt: printTarget.acceptedAt,
                priority: printTarget.priority,
                isReprint:
                  printTarget.lastPrintedAt !== null || printTarget.reprintCount > 0,
                printSequence: printTarget.reprintCount + 1,
                paperSize: printPaperSize,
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
        paperSize={printPaperSize}
        onChangePaperSize={setPrintPaperSize}
        onExecutePrint={handleExecutePrint}
        printing={printing}
        printError={printError}
        printSuccess={printSuccess}
      />
    </div>
  );
}
