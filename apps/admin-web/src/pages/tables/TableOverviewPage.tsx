import * as React from 'react';
import {
  Archive,
  CheckSquare,
  Copy,
  Edit3,
  LayoutGrid,
  List,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  TABLE_SHAPES,
  type RestaurantTableRecord,
  type TableShape,
  type TableStatus,
} from '@restropilot/types';
import { generateBulkTableCodes } from '@restropilot/utils';
import {
  bulkCreateTablesFormSchema,
  duplicateTableFormSchema,
} from '@restropilot/validation';
import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  OPERATIONAL_TABLE_STATUSES,
  ResponsiveModal,
  SkeletonLoader,
  StatCard,
  TableShapeVisual,
  TableStatusBadge,
  TABLE_STATUS_META,
  Toast,
} from '@restropilot/ui';
import { TableStudioHeader } from '../../components/tables/TableStudioHeader';
import { useDebouncedValue } from '../../hooks/useMenuData';
import { useTableMutations, useTableStudioBundle } from '../../hooks/useTableData';

export function TableOverviewPage() {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canManageLayout = hasPermission(permissions, 'table.layout.manage');
  const canUpdateStatus = hasPermission(permissions, 'table.status.update');

  const { data, isLoading, error, refetch } = useTableStudioBundle();
  const mutations = useTableMutations();

  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid');
  const [searchInput, setSearchInput] = React.useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 250);
  const [floorFilter, setFloorFilter] = React.useState<string>('ALL');
  const [sectionFilter, setSectionFilter] = React.useState<string>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<TableStatus | 'ALL'>('ALL');
  const [showArchived, setShowArchived] = React.useState(false);

  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [bulkStatusTarget, setBulkStatusTarget] = React.useState<TableStatus>('AVAILABLE');

  const [bulkModalOpen, setBulkModalOpen] = React.useState(false);
  const [bulkFloorId, setBulkFloorId] = React.useState('');
  const [bulkSectionId, setBulkSectionId] = React.useState('');
  const [bulkPrefix, setBulkPrefix] = React.useState('T');
  const [bulkStart, setBulkStart] = React.useState(1);
  const [bulkEnd, setBulkEnd] = React.useState(10);
  const [bulkPad, setBulkPad] = React.useState(2);
  const [bulkCapacity, setBulkCapacity] = React.useState(4);
  const [bulkShape, setBulkShape] = React.useState<TableShape>('SQUARE');

  const [duplicateTarget, setDuplicateTarget] = React.useState<RestaurantTableRecord | null>(null);
  const [dupCode, setDupCode] = React.useState('');
  const [dupName, setDupName] = React.useState('');

  const [archiveTarget, setArchiveTarget] = React.useState<RestaurantTableRecord | null>(null);
  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  const activeFloors = React.useMemo(
    () => (data?.floors ?? []).filter((f) => !f.deletedAt),
    [data?.floors]
  );

  React.useEffect(() => {
    if (!bulkFloorId && activeFloors[0]) {
      setBulkFloorId(activeFloors[0].id);
    }
  }, [activeFloors, bulkFloorId]);

  const sectionsForSelectedFloor = React.useMemo(
    () =>
      (data?.sections ?? []).filter(
        (s) => !s.deletedAt && (floorFilter === 'ALL' || s.floorId === floorFilter)
      ),
    [data?.sections, floorFilter]
  );

  const floorNameMap = React.useMemo(
    () => new Map((data?.floors ?? []).map((f) => [f.id, f.name])),
    [data?.floors]
  );
  const sectionMap = React.useMemo(
    () => new Map((data?.sections ?? []).map((s) => [s.id, s])),
    [data?.sections]
  );

  const activeTables = React.useMemo(
    () => (data?.tables ?? []).filter((t) => !t.deletedAt),
    [data?.tables]
  );

  const metrics = React.useMemo(() => {
    const totalTables = activeTables.length;
    const totalCapacity = activeTables.reduce((acc, t) => acc + t.capacity, 0);
    const available = activeTables.filter((t) => t.status === 'AVAILABLE').length;
    const occupied = activeTables.filter((t) => t.status === 'OCCUPIED').length;
    const reserved = activeTables.filter((t) => t.status === 'RESERVED').length;
    const cleaning = activeTables.filter((t) => t.status === 'CLEANING').length;
    return { totalTables, totalCapacity, available, occupied, reserved, cleaning };
  }, [activeTables]);

  const filteredTables = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return (data?.tables ?? []).filter((table) => {
      if (!showArchived && table.deletedAt) return false;
      if (floorFilter !== 'ALL' && table.floorId !== floorFilter) return false;
      if (sectionFilter !== 'ALL' && table.sectionId !== sectionFilter) return false;
      if (statusFilter !== 'ALL' && table.status !== statusFilter) return false;
      if (q) {
        const floorLabel = (table.floorId ? floorNameMap.get(table.floorId) : table.floorName) ?? '';
        const secLabel = table.sectionId ? (sectionMap.get(table.sectionId)?.name ?? '') : '';
        const hay = `${table.tableCode} ${table.displayName} ${floorLabel} ${secLabel} ${table.notes ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    data?.tables,
    debouncedSearch,
    showArchived,
    floorFilter,
    sectionFilter,
    statusFilter,
    floorNameMap,
    sectionMap,
  ]);

  const bulkCodePreview = React.useMemo(() => {
    if (!bulkPrefix.trim() || bulkEnd < bulkStart || bulkEnd - bulkStart > 50) return [];
    return generateBulkTableCodes({
      prefix: bulkPrefix,
      startNumber: bulkStart,
      endNumber: bulkEnd,
      padWidth: bulkPad,
    });
  }, [bulkPrefix, bulkStart, bulkEnd, bulkPad]);

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkStatusApply = async () => {
    if (selectedIds.length === 0) return;
    try {
      await mutations.bulkUpdateStatus.mutateAsync({
        tableIds: selectedIds,
        newStatus: bulkStatusTarget,
        reason: 'Bulk status update from Table Overview',
      });
      setToast({
        title: `Updated ${selectedIds.length} table(s)`,
        description: `Status set to ${TABLE_STATUS_META[bulkStatusTarget].label}.`,
        tone: 'success',
      });
      setSelectedIds([]);
    } catch (err) {
      setToast({
        title: 'Bulk status update failed',
        description: err instanceof Error ? err.message : 'Unable to update statuses.',
        tone: 'error',
      });
    }
  };

  const handleQuickStatusChange = async (table: RestaurantTableRecord, nextStatus: TableStatus) => {
    try {
      await mutations.updateStatus.mutateAsync({
        tableId: table.id,
        newStatus: nextStatus,
        reason: 'Updated from Table Overview',
      });
      setToast({
        title: `${table.displayName} is now ${TABLE_STATUS_META[nextStatus].label}`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Status update rejected',
        description: err instanceof Error ? err.message : 'Unable to update status.',
        tone: 'error',
      });
    }
  };

  const handleBulkCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = bulkCreateTablesFormSchema.safeParse({
      floorId: bulkFloorId,
      sectionId: bulkSectionId || null,
      prefix: bulkPrefix,
      startNumber: bulkStart,
      endNumber: bulkEnd,
      padWidth: bulkPad,
      capacity: bulkCapacity,
      shape: bulkShape,
    });
    if (!parsed.success) {
      setToast({
        title: 'Validation error',
        description: parsed.error.issues[0]?.message ?? 'Check bulk table inputs.',
        tone: 'error',
      });
      return;
    }

    try {
      const res = (await mutations.bulkCreateTables.mutateAsync(parsed.data)) as {
        createdCount?: number;
      } | null;
      setBulkModalOpen(false);
      setToast({
        title: `Created ${res?.createdCount ?? bulkCodePreview.length} table(s)`,
        description: 'Each table has been assigned a cryptographically unique QR token.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Bulk creation failed',
        description: err instanceof Error ? err.message : 'Failed to create tables.',
        tone: 'error',
      });
    }
  };

  const handleDuplicateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!duplicateTarget) return;
    const parsed = duplicateTableFormSchema.safeParse({
      sourceTableId: duplicateTarget.id,
      newTableCode: dupCode,
      newDisplayName: dupName,
    });
    if (!parsed.success) {
      setToast({
        title: 'Invalid table code',
        description: parsed.error.issues[0]?.message,
        tone: 'error',
      });
      return;
    }

    try {
      await mutations.duplicateTable.mutateAsync(parsed.data);
      setDuplicateTarget(null);
      setDupCode('');
      setDupName('');
      setToast({ title: 'Table duplicated with new QR token', tone: 'success' });
    } catch (err) {
      setToast({
        title: 'Could not duplicate table',
        description: err instanceof Error ? err.message : 'Duplicate failed.',
        tone: 'error',
      });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <TableStudioHeader
          title="Table Overview"
          description="Monitor live floor statuses, seating capacity, and dining tables across zones."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <SkeletonLoader key={idx} className="h-24" lines={2} />
          ))}
        </div>
        <SkeletonLoader className="h-80" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <TableStudioHeader
          title="Table Overview"
          description="Monitor live floor statuses, seating capacity, and dining tables across zones."
        />
        <ErrorState
          title="Unable to load Table Studio"
          description={error instanceof Error ? error.message : 'Verify your connection and permissions.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <TableStudioHeader
        title="Table Overview"
        description="Manage floor plans, section seating capacities, real-time statuses, and table QRs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageLayout && activeFloors.length === 0 ? (
              <Button
                variant="secondary"
                onClick={() =>
                  void mutations.seedStarterFloors.mutateAsync().then(() => {
                    setToast({
                      title: 'Starter floors & sections created',
                      description: 'Ground Floor, First Floor, and Rooftop zones are ready.',
                      tone: 'success',
                    });
                  })
                }
                disabled={mutations.seedStarterFloors.isPending}
              >
                <Sparkles className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Seed Starter Floors
              </Button>
            ) : null}
            {canManageLayout ? (
              <>
                <Button
                  variant="secondary"
                  onClick={() => setBulkModalOpen(true)}
                  disabled={activeFloors.length === 0}
                >
                  Bulk Create
                </Button>
                <Button onClick={() => navigate('/tables/new')}>
                  <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Add Table
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      {/* 6 KPI Metric Cards */}
      <section aria-label="Table occupancy metrics" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard title="Total Tables" value={String(metrics.totalTables)} delta="Active dining" deltaTone="neutral" />
        <StatCard title="Total Capacity" value={`${metrics.totalCapacity} seats`} delta="Across all floors" deltaTone="neutral" />
        <StatCard title="Available" value={String(metrics.available)} delta="Ready to seat" deltaTone="positive" />
        <StatCard title="Occupied" value={String(metrics.occupied)} delta="Active guests" deltaTone="warning" />
        <StatCard title="Reserved" value={String(metrics.reserved)} delta="Held bookings" deltaTone="neutral" />
        <StatCard title="Cleaning" value={String(metrics.cleaning)} delta="Turnover" deltaTone="neutral" />
      </section>

      {/* Filter & Search Bar */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search table number, name, notes..."
                  aria-label="Search tables"
                  className="h-9 w-full rounded-lg border bg-background pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <select
                value={floorFilter}
                onChange={(e) => {
                  setFloorFilter(e.target.value);
                  setSectionFilter('ALL');
                }}
                aria-label="Filter by floor"
                className="h-9 rounded-lg border bg-background px-3 text-sm"
              >
                <option value="ALL">All Floors ({activeFloors.length})</option>
                {activeFloors.map((floor) => (
                  <option key={floor.id} value={floor.id}>
                    {floor.name}
                  </option>
                ))}
              </select>

              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                aria-label="Filter by section"
                className="h-9 rounded-lg border bg-background px-3 text-sm"
              >
                <option value="ALL">All Sections</option>
                {sectionsForSelectedFloor.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as TableStatus | 'ALL')}
                aria-label="Filter by status"
                className="h-9 rounded-lg border bg-background px-3 text-sm"
              >
                <option value="ALL">All Statuses</option>
                {OPERATIONAL_TABLE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {TABLE_STATUS_META[st].label}
                  </option>
                ))}
              </select>

              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="rounded border-border"
                />
                Show archived
              </label>
            </div>

            <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1 self-start">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                  viewMode === 'grid' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                  viewMode === 'list' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                List
              </button>
            </div>
          </div>

          {/* Bulk Status Action Bar */}
          {selectedIds.length > 0 && canUpdateStatus ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <CheckSquare className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{selectedIds.length} table(s) selected</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bulkStatusTarget}
                  onChange={(e) => setBulkStatusTarget(e.target.value as TableStatus)}
                  aria-label="Bulk target status"
                  className="h-8 rounded-md border bg-background px-2.5 text-xs font-medium"
                >
                  {OPERATIONAL_TABLE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      Set {TABLE_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
                <Button size="sm" onClick={() => void handleBulkStatusApply()}>
                  Apply Status
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                  Clear
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Main Content */}
      {filteredTables.length === 0 ? (
        <EmptyState
          title="No tables match these filters"
          description={
            activeFloors.length === 0
              ? 'Create your first floor (e.g. Ground Floor) or seed starter floors to add dining tables.'
              : 'Adjust your floor/section filters or create individual or bulk tables.'
          }
          action={
            canManageLayout ? (
              <div className="flex flex-wrap justify-center gap-2">
                {activeFloors.length === 0 ? (
                  <Button variant="secondary" onClick={() => navigate('/tables/floors-sections')}>
                    Configure Floors First
                  </Button>
                ) : (
                  <Button onClick={() => navigate('/tables/new')}>Add Dining Table</Button>
                )}
              </div>
            ) : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredTables.map((table) => {
            const section = table.sectionId ? sectionMap.get(table.sectionId) : undefined;
            const floorName = (table.floorId ? floorNameMap.get(table.floorId) : table.floorName) ?? 'Unassigned';
            const isSelected = selectedIds.includes(table.id);
            const activeQr = data.activeQrByTableId[table.id];

            return (
              <Card
                key={table.id}
                className={`relative transition-all ${
                  table.deletedAt ? 'opacity-65 border-dashed' : 'hover:border-primary/40'
                }`}
              >
                <CardContent className="pt-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {!table.deletedAt && canUpdateStatus ? (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(table.id)}
                          aria-label={`Select ${table.displayName}`}
                          className="rounded border-border"
                        />
                      ) : null}
                      <div>
                        <p className="font-heading text-sm font-bold text-foreground">
                          {table.displayName}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {table.tableCode} · {floorName}
                        </p>
                      </div>
                    </div>
                    <TableStatusBadge status={table.status} />
                  </div>

                  {/* Mini visual shape + metadata */}
                  <div className="flex items-center gap-3 rounded-lg bg-muted/30 p-2.5">
                    <div className="h-14 w-16 shrink-0">
                      <TableShapeVisual
                        tableCode={table.tableCode}
                        displayName={table.displayName}
                        capacity={table.capacity}
                        shape={table.shape}
                        status={table.status}
                        sectionColorHex={section?.colorHex}
                        compact
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1 text-xs">
                      <p className="flex items-center gap-1.5 font-medium text-foreground">
                        <Users className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                        {table.capacity} seats · {table.shape.toLowerCase()}
                      </p>
                      {section ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-2 py-0.5 text-[11px] font-medium">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: section.colorHex }}
                            aria-hidden="true"
                          />
                          {section.name}
                        </span>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">No section assigned</p>
                      )}
                      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <QrCode className="h-3 w-3" aria-hidden="true" />
                        {activeQr ? `QR v${activeQr.tokenVersion} active` : 'QR inactive'}
                      </p>
                    </div>
                  </div>

                  {/* Quick Operational Status Action */}
                  {!table.deletedAt && canUpdateStatus ? (
                    <div className="flex items-center gap-2">
                      <label className="sr-only" htmlFor={`status-${table.id}`}>
                        Quick status for {table.displayName}
                      </label>
                      <select
                        id={`status-${table.id}`}
                        value={table.status}
                        onChange={(e) =>
                          void handleQuickStatusChange(table, e.target.value as TableStatus)
                        }
                        className="h-8 flex-1 rounded-md border bg-background px-2 text-xs font-medium"
                      >
                        {OPERATIONAL_TABLE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {TABLE_STATUS_META[st].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  {/* Card Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-1 border-t pt-2.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigate(`/tables/${table.id}`)}
                    >
                      <Edit3 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      {canManageLayout ? 'Edit' : 'View'}
                    </Button>
                    {canManageLayout && !table.deletedAt ? (
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setDuplicateTarget(table);
                            setDupCode(`${table.tableCode}-COPY`);
                            setDupName(`${table.displayName} Copy`);
                          }}
                          title="Duplicate table"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setArchiveTarget(table)}
                          title="Archive table"
                        >
                          <Archive className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                        </Button>
                      </div>
                    ) : null}
                    {canManageLayout && table.deletedAt ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void mutations.restoreTable.mutateAsync(table.id)}
                      >
                        <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                        Restore
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <DataTable<RestaurantTableRecord>
          rows={filteredTables}
          rowKey={(row) => row.id}
          columns={[
            {
              key: 'select',
              header: 'Select',
              render: (row) =>
                !row.deletedAt && canUpdateStatus ? (
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(row.id)}
                    onChange={() => handleToggleSelect(row.id)}
                    aria-label={`Select ${row.displayName}`}
                  />
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                ),
            },
            {
              key: 'table',
              header: 'Table',
              render: (row) => (
                <div>
                  <p className="font-semibold text-foreground">{row.displayName}</p>
                  <p className="font-mono text-xs text-muted-foreground">{row.tableCode}</p>
                </div>
              ),
            },
            {
              key: 'location',
              header: 'Floor & Section',
              render: (row) => {
                const floorLabel = (row.floorId ? floorNameMap.get(row.floorId) : row.floorName) ?? '—';
                const sec = row.sectionId ? sectionMap.get(row.sectionId) : undefined;
                return (
                  <div className="text-xs">
                    <p className="font-medium text-foreground">{floorLabel}</p>
                    <p className="text-muted-foreground">{sec?.name ?? 'General'}</p>
                  </div>
                );
              },
            },
            {
              key: 'capacity',
              header: 'Capacity / Shape',
              render: (row) => (
                <span className="text-xs">
                  {row.capacity} seats · {row.shape.toLowerCase()}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (row) =>
                !row.deletedAt && canUpdateStatus ? (
                  <select
                    value={row.status}
                    onChange={(e) =>
                      void handleQuickStatusChange(row, e.target.value as TableStatus)
                    }
                    aria-label={`Status for ${row.displayName}`}
                    className="h-8 rounded-md border bg-background px-2 text-xs font-medium"
                  >
                    {OPERATIONAL_TABLE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {TABLE_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <TableStatusBadge status={row.status} />
                ),
            },
            {
              key: 'actions',
              header: 'Actions',
              render: (row) => (
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => navigate(`/tables/${row.id}`)}>
                    Edit
                  </Button>
                  {canManageLayout && row.deletedAt ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void mutations.restoreTable.mutateAsync(row.id)}
                    >
                      Restore
                    </Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      )}

      {/* Bulk Create Tables Modal */}
      <ResponsiveModal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        title="Bulk Create Tables"
        description="Quickly generate numbered dining tables (e.g. T01 to T20) with unique QR tokens and grid positions."
      >
        <form onSubmit={(e) => void handleBulkCreateSubmit(e)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Floor *</label>
              <select
                value={bulkFloorId}
                onChange={(e) => {
                  setBulkFloorId(e.target.value);
                  setBulkSectionId('');
                }}
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                required
              >
                {activeFloors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Section (optional)</label>
              <select
                value={bulkSectionId}
                onChange={(e) => setBulkSectionId(e.target.value)}
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              >
                <option value="">No specific section</option>
                {(data.sections ?? [])
                  .filter((s) => !s.deletedAt && s.floorId === bulkFloorId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold">Prefix</label>
              <input
                type="text"
                value={bulkPrefix}
                onChange={(e) => setBulkPrefix(e.target.value)}
                maxLength={8}
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Start #</label>
              <input
                type="number"
                value={bulkStart}
                onChange={(e) => setBulkStart(Number(e.target.value))}
                min={1}
                max={999}
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">End #</label>
              <input
                type="number"
                value={bulkEnd}
                onChange={(e) => setBulkEnd(Number(e.target.value))}
                min={1}
                max={999}
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Zero Padding</label>
              <input
                type="number"
                value={bulkPad}
                onChange={(e) => setBulkPad(Number(e.target.value))}
                min={1}
                max={4}
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Seats Per Table</label>
              <input
                type="number"
                value={bulkCapacity}
                onChange={(e) => setBulkCapacity(Number(e.target.value))}
                min={1}
                max={40}
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Shape</label>
              <select
                value={bulkShape}
                onChange={(e) => setBulkShape(e.target.value as TableShape)}
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              >
                {TABLE_SHAPES.map((shape) => (
                  <option key={shape} value={shape}>
                    {shape}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {bulkCodePreview.length > 0 ? (
            <div className="rounded-lg border bg-muted/40 p-3 text-xs">
              <p className="font-semibold text-foreground">
                Preview ({bulkCodePreview.length} table codes):
              </p>
              <p className="mt-1 font-mono text-muted-foreground">
                {bulkCodePreview.slice(0, 12).join(', ')}
                {bulkCodePreview.length > 12 ? ` … +${bulkCodePreview.length - 12} more` : ''}
              </p>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setBulkModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.bulkCreateTables.isPending}>
              {mutations.bulkCreateTables.isPending ? 'Creating...' : 'Create Tables'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Duplicate Table Modal */}
      <ResponsiveModal
        open={Boolean(duplicateTarget)}
        onClose={() => setDuplicateTarget(null)}
        title="Duplicate Table"
        description="Creates an independent copy with the same capacity and dimensions plus a brand-new QR code."
      >
        <form onSubmit={(e) => void handleDuplicateSubmit(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">New Table Identifier *</label>
            <input
              type="text"
              value={dupCode}
              onChange={(e) => setDupCode(e.target.value)}
              required
              className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">New Display Name</label>
            <input
              type="text"
              value={dupName}
              onChange={(e) => setDupName(e.target.value)}
              className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setDuplicateTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.duplicateTable.isPending}>
              Duplicate Table
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Archive Table Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        title={`Archive ${archiveTarget?.displayName ?? 'table'}?`}
        description="Archiving hides this table from floor operations and deactivates its current QR code. Active dining sessions block archival."
        confirmLabel="Archive Table"
        destructive
        onConfirm={() => {
          if (!archiveTarget) return;
          void mutations.archiveTable
            .mutateAsync(archiveTarget.id)
            .then(() => {
              setToast({ title: `${archiveTarget.displayName} archived`, tone: 'info' });
              setArchiveTarget(null);
            })
            .catch((err: unknown) => {
              setToast({
                title: 'Cannot archive table',
                description: err instanceof Error ? err.message : 'Active session or error.',
                tone: 'error',
              });
              setArchiveTarget(null);
            });
        }}
      />

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title={toast.title}
            description={toast.description}
            tone={toast.tone}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}
    </div>
  );
}
