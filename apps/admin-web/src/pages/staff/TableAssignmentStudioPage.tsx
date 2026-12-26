import * as React from 'react';
import {
  CheckSquare,
  GripVertical,
  History,
  Layers,
  ShieldAlert,
  UserMinus,
  Users,
} from 'lucide-react';
import { ROLE_LABELS, usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  ASSIGNMENT_ROLE_TYPES,
  type AssignmentRoleType,
  type TableShape,
  type TableStatus,
} from '@restropilot/types';
import { formatOrderAgeLabel } from '@restropilot/utils';
import { staffTableAssignmentSchema } from '@restropilot/validation';
import {
  BentoCard,
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  SelectControl,
  SideDrawer,
  SkeletonLoader,
  StaffAvailabilityBadge,
  StatusBadge,
  TableShapeVisual,
  Toast,
} from '@restropilot/ui';
import { StaffStudioHeader } from '../../components/staff/StaffStudioHeader';
import { useStaffCommandBundle, useStaffMutations } from '../../hooks/useStaffData';

export function TableAssignmentStudioPage() {
  const permissions = usePermissions();
  const canAssign = hasPermission(permissions, 'staff.assign');
  const { data, isLoading, error, refetch, realtimeState } = useStaffCommandBundle();
  const mutations = useStaffMutations();

  const [selectedFloorId, setSelectedFloorId] = React.useState<string>('ALL');
  const [selectedSectionId, setSelectedSectionId] = React.useState<string>('ALL');
  const [selectedTableIds, setSelectedTableIds] = React.useState<string[]>([]);
  const [selectedWaiterId, setSelectedWaiterId] = React.useState<string>('');
  const [assignmentRole, setAssignmentRole] = React.useState<AssignmentRoleType>('PRIMARY');
  const [draggedWaiterId, setDraggedWaiterId] = React.useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = React.useState(false);

  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  React.useEffect(() => {
    if (!data) return;
    const firstFloor = data.floors[0];
    if (selectedFloorId === 'ALL' && firstFloor) {
      setSelectedFloorId(firstFloor.id);
    }
  }, [data, selectedFloorId]);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Table Assignment Studio"
        description={error instanceof Error ? error.message : 'Check workspace permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const eligibleWaiters = data.profiles.filter(
    (p) =>
      p.isMembershipActive &&
      p.employmentStatus === 'ACTIVE' &&
      (p.role === 'WAITER' || p.role === 'MANAGER' || p.role === 'RESTAURANT_ADMIN')
  );

  const activeTableAssignments = data.tableAssignments.filter((ta) => ta.isActive);
  const activeByTable = new Map<
    string,
    Array<(typeof activeTableAssignments)[number]>
  >();
  for (const ta of activeTableAssignments) {
    const arr = activeByTable.get(ta.tableId) ?? [];
    arr.push(ta);
    activeByTable.set(ta.tableId, arr);
  }

  const tableCountByWaiter = new Map<string, number>();
  for (const ta of activeTableAssignments) {
    tableCountByWaiter.set(ta.userId, (tableCountByWaiter.get(ta.userId) ?? 0) + 1);
  }

  const visibleSections = data.sections.filter(
    (s) => selectedFloorId === 'ALL' || s.floorId === selectedFloorId
  );

  const visibleTables = data.tables.filter((t) => {
    if (selectedFloorId !== 'ALL' && t.floorId !== selectedFloorId) return false;
    if (selectedSectionId !== 'ALL' && t.sectionId !== selectedSectionId) return false;
    return true;
  });

  const unassignedTables = data.tables.filter(
    (t) => !(activeByTable.get(t.id)?.some((a) => a.assignmentRole === 'PRIMARY') ?? false)
  );

  const toggleTableSelection = (tableId: string) => {
    setSelectedTableIds((prev) =>
      prev.includes(tableId) ? prev.filter((id) => id !== tableId) : [...prev, tableId]
    );
  };

  const applyTableAssignment = async (
    tableIds: string[],
    waiterUserId: string | null,
    role: AssignmentRoleType = assignmentRole
  ) => {
    try {
      const parsed = staffTableAssignmentSchema.parse({
        tableIds,
        waiterUserId,
        assignmentRole: role,
      });
      await mutations.assignTables.mutateAsync({
        tableIds: parsed.tableIds,
        waiterUserId: parsed.waiterUserId,
        assignmentRole: parsed.assignmentRole,
      });
      setSelectedTableIds([]);
      setToast({
        title: waiterUserId ? 'Tables assigned cleanly' : 'Table assignments cleared',
        desc: `${tableIds.length} table(s) updated. Table QR codes remain unchanged.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Assignment blocked',
        desc: err instanceof Error ? err.message : 'Check server assignment rules.',
        tone: 'error',
      });
    }
  };

  const applySectionAssignment = async (sectionId: string, waiterUserId: string | null) => {
    try {
      await mutations.assignSection.mutateAsync({
        sectionId,
        waiterUserId,
        assignmentRole,
        applyToSectionTables: true,
      });
      setToast({
        title: waiterUserId ? 'Section assigned' : 'Section cleared',
        desc: 'Section and its floor tables updated in one atomic operation.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Section assignment failed',
        desc: err instanceof Error ? err.message : 'Unable to assign section.',
        tone: 'error',
      });
    }
  };

  // Compute safe canvas bounding box from existing Day 8 floor coordinates
  const maxX = Math.max(760, ...visibleTables.map((t) => t.positionX + t.width + 60));
  const maxY = Math.max(460, ...visibleTables.map((t) => t.positionY + t.height + 60));

  return (
    <div className="space-y-6">
      <StaffStudioHeader
        restaurantName={data.restaurant.name}
        title="Interactive Table & Section Assignment Studio"
        description="Drag a waiter onto any floor table or section, or bulk-assign via accessible controls. QR tokens remain untouched."
        realtimeState={realtimeState}
        unassignedTablesCount={unassignedTables.length}
        pendingRequestsCount={data.pendingServiceRequestsCount}
        actions={
          <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
            <History className="h-4 w-4" aria-hidden="true" />
            <span>Assignment Log ({data.tableAssignments.length})</span>
          </Button>
        }
      />

      {/* Floor & Section Navigation + Accessible Bulk Assignment Bar */}
      <div className="space-y-3 rounded-2xl border bg-card p-4 shadow-subtle">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant={selectedFloorId === 'ALL' ? 'default' : 'outline'}
              onClick={() => {
                setSelectedFloorId('ALL');
                setSelectedSectionId('ALL');
              }}
            >
              All Floors
            </Button>
            {data.floors.map((fl) => (
              <Button
                key={fl.id}
                size="sm"
                variant={selectedFloorId === fl.id ? 'default' : 'outline'}
                onClick={() => {
                  setSelectedFloorId(fl.id);
                  setSelectedSectionId('ALL');
                }}
              >
                {fl.name}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant={selectedSectionId === 'ALL' ? 'secondary' : 'ghost'}
              onClick={() => setSelectedSectionId('ALL')}
            >
              All Sections
            </Button>
            {visibleSections.map((sec) => (
              <div
                key={sec.id}
                onDragOver={(e) => {
                  if (canAssign && draggedWaiterId) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (canAssign && draggedWaiterId) {
                    void applySectionAssignment(sec.id, draggedWaiterId);
                    setDraggedWaiterId(null);
                  }
                }}
                className="inline-flex items-center rounded-xl border px-1 py-0.5"
                style={{ borderColor: `${sec.colorHex}55` }}
              >
                <Button
                  size="sm"
                  variant={selectedSectionId === sec.id ? 'secondary' : 'ghost'}
                  onClick={() => setSelectedSectionId(sec.id)}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: sec.colorHex }}
                  />
                  <span>{sec.name}</span>
                </Button>
                {canAssign && selectedWaiterId ? (
                  <button
                    type="button"
                    title={`Assign selected waiter to entire ${sec.name} section`}
                    onClick={() => void applySectionAssignment(sec.id, selectedWaiterId)}
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10"
                  >
                    +Sec
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        {/* Keyboard/Screen-Reader Accessible Bulk Assignment Strip */}
        {canAssign ? (
          <div className="grid gap-3 border-t pt-3 md:grid-cols-12 md:items-end">
            <div className="md:col-span-4">
              <SelectControl
                label="Target Captain / Waiter"
                value={selectedWaiterId}
                onChange={(e) => setSelectedWaiterId(e.target.value)}
                options={[
                  { value: '', label: 'Select staff member…' },
                  ...eligibleWaiters.map((w) => ({
                    value: w.userId,
                    label: `${w.displayName} (${ROLE_LABELS[w.role]} · ${tableCountByWaiter.get(w.userId) ?? 0} tables)`,
                  })),
                ]}
              />
            </div>
            <div className="md:col-span-2">
              <SelectControl
                label="Assignment Role"
                value={assignmentRole}
                onChange={(e) => setAssignmentRole(e.target.value as AssignmentRoleType)}
                options={ASSIGNMENT_ROLE_TYPES.map((r) => ({ value: r, label: r }))}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 md:col-span-6">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setSelectedTableIds(
                    visibleTables
                      .filter(
                        (t) =>
                          !(
                            activeByTable
                              .get(t.id)
                              ?.some((a) => a.assignmentRole === 'PRIMARY') ?? false
                          )
                      )
                      .map((t) => t.id)
                  )
                }
              >
                <CheckSquare className="h-3.5 w-3.5" />
                <span>Select Unassigned ({unassignedTables.length})</span>
              </Button>
              <Button
                size="sm"
                disabled={
                  !selectedWaiterId ||
                  selectedTableIds.length === 0 ||
                  mutations.assignTables.isPending
                }
                onClick={() =>
                  void applyTableAssignment(selectedTableIds, selectedWaiterId, assignmentRole)
                }
              >
                Assign {selectedTableIds.length} Selected
              </Button>
              {selectedTableIds.length > 0 ? (
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={mutations.assignTables.isPending}
                  onClick={() =>
                    void applyTableAssignment(selectedTableIds, null, assignmentRole)
                  }
                >
                  <UserMinus className="h-3.5 w-3.5" />
                  <span>Unassign Selected</span>
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* Main Workspace: Interactive Floor Map + Waiter Workload Sidebar */}
      <div className="grid gap-5 lg:grid-cols-12">
        <BentoCard
          className="lg:col-span-8"
          title="Live Floor Layout Canvas"
          description="Drop a waiter onto any table node or click tables to multi-select."
          badge={
            data.settings.allowMultiPrimaryTableAssignment ? (
              <StatusBadge label="Multi-Primary Allowed" tone="info" dot={false} />
            ) : (
              <StatusBadge label="1 Primary Waiter / Table" tone="emerald" dot={false} />
            )
          }
        >
          {visibleTables.length === 0 ? (
            <EmptyState
              title="No active tables on this floor/section"
              description="Switch floor filters or create tables inside Floor Studio first."
            />
          ) : (
            <div className="overflow-auto rounded-xl border border-border/80 bg-muted/20 p-4">
              <div
                className="relative rounded-xl border border-dashed border-border/70 bg-background/60"
                style={{ width: `${maxX}px`, height: `${maxY}px` }}
              >
                {visibleTables.map((tbl) => {
                  const assigns = activeByTable.get(tbl.id) ?? [];
                  const primary = assigns.find((a) => a.assignmentRole === 'PRIMARY');
                  const backups = assigns.filter((a) => a.assignmentRole === 'BACKUP');
                  const section = data.sections.find((s) => s.id === tbl.sectionId);
                  const isSelected = selectedTableIds.includes(tbl.id);

                  return (
                    <div
                      key={tbl.id}
                      onDragOver={(e) => {
                        if (canAssign && draggedWaiterId) e.preventDefault();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (canAssign && draggedWaiterId) {
                          void applyTableAssignment([tbl.id], draggedWaiterId, assignmentRole);
                          setDraggedWaiterId(null);
                        }
                      }}
                      onClick={() => toggleTableSelection(tbl.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleTableSelection(tbl.id);
                        }
                      }}
                      aria-pressed={isSelected}
                      aria-label={`${tbl.displayName}, ${primary ? `assigned to ${primary.staffName}` : 'unassigned'}`}
                      style={{
                        left: `${tbl.positionX}px`,
                        top: `${tbl.positionY}px`,
                        width: `${Math.max(88, tbl.width)}px`,
                        height: `${Math.max(76, tbl.height)}px`,
                      }}
                      className={`group absolute cursor-pointer rounded-xl transition-transform hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        !primary
                          ? 'ring-2 ring-amber-500/55 ring-offset-2 ring-offset-background'
                          : ''
                      }`}
                    >
                      <TableShapeVisual
                        tableCode={tbl.tableCode}
                        displayName={tbl.displayName}
                        capacity={tbl.capacity}
                        shape={(tbl.shape as TableShape) || 'SQUARE'}
                        status={(tbl.status as TableStatus) || 'AVAILABLE'}
                        rotationDeg={tbl.rotationDeg}
                        sectionColorHex={section?.colorHex ?? null}
                        selected={isSelected}
                        compact
                      />
                      <div className="pointer-events-none absolute inset-x-1 -bottom-3 flex items-center justify-center">
                        {primary ? (
                          <span className="truncate rounded-full border border-emerald-500/40 bg-card px-2 py-0.5 text-[10px] font-bold text-emerald-700 shadow-sm dark:text-emerald-300">
                            {primary.staffName?.split(' ')[0] ?? 'Assigned'}
                            {backups.length > 0 ? ` +${backups.length}` : ''}
                          </span>
                        ) : (
                          <span className="rounded-full border border-amber-500/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                            Unassigned
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </BentoCard>

        {/* Waiter Workload & Draggable Roster Sidebar */}
        <BentoCard
          className="lg:col-span-4"
          title="Waiter Workload Roster"
          description={
            canAssign
              ? 'Drag a waiter chip onto a table, or click to select for bulk assign.'
              : 'Live operational table ownership breakdown.'
          }
          badge={
            <StatusBadge
              label={`${eligibleWaiters.length} Staff`}
              tone="info"
              dot={false}
            />
          }
        >
          <div className="space-y-2.5">
            {eligibleWaiters.length === 0 ? (
              <EmptyState
                title="No active service staff"
                description="Invite or activate Waiters to begin assigning dining tables."
                icon={<Users className="h-6 w-6" />}
              />
            ) : (
              eligibleWaiters.map((w) => {
                const count = tableCountByWaiter.get(w.userId) ?? 0;
                const isSelected = selectedWaiterId === w.userId;
                return (
                  <div
                    key={w.userId}
                    draggable={canAssign}
                    onDragStart={() => setDraggedWaiterId(w.userId)}
                    onDragEnd={() => setDraggedWaiterId(null)}
                    onClick={() => setSelectedWaiterId(w.userId)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-3 transition-colors ${
                      isSelected
                        ? 'border-primary bg-primary/10'
                        : 'border-border/80 bg-background/60 hover:border-primary/40'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {canAssign ? (
                        <GripVertical
                          className="h-4 w-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <p className="truncate font-heading text-sm font-bold text-foreground">
                          {w.displayName}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <StaffAvailabilityBadge status={w.availabilityStatus} />
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {count} table(s)
                          </span>
                        </div>
                      </div>
                    </div>
                    <Layers className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </div>
                );
              })
            )}
          </div>

          {unassignedTables.length > 0 ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>{unassignedTables.length} table(s)</strong> lack a primary waiter. Requests
                from unassigned tables route to Manager Operations when fallback routing is active.
              </span>
            </div>
          ) : null}
        </BentoCard>
      </div>

      {/* Historical Assignment Drawer */}
      <SideDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Table Assignment Audit Trail"
        description="Preserves active and historical captain & backup assignments cleanly."
      >
        <DataTable
          rows={data.tableAssignments.slice(0, 50)}
          rowKey={(r) => r.id}
          columns={[
            {
              key: 'table',
              header: 'Table',
              render: (r) => (
                <span className="font-mono text-xs font-bold">
                  {data.tables.find((t) => t.id === r.tableId)?.displayName ?? r.tableId.slice(0, 6)}
                </span>
              ),
            },
            {
              key: 'waiter',
              header: 'Staff',
              render: (r) => (
                <span className="text-xs font-semibold">
                  {r.staffName ?? r.userId.slice(0, 6)} ({r.assignmentRole})
                </span>
              ),
            },
            {
              key: 'status',
              header: 'State',
              render: (r) => (
                <StatusBadge
                  label={r.isActive ? 'ACTIVE' : 'ENDED'}
                  tone={r.isActive ? 'emerald' : 'neutral'}
                  dot={false}
                />
              ),
            },
            {
              key: 'age',
              header: 'When',
              align: 'right',
              render: (r) => (
                <span className="text-[11px] text-muted-foreground">
                  {formatOrderAgeLabel(r.createdAt)} ago
                </span>
              ),
            },
          ]}
        />
      </SideDrawer>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title={toast.title}
            description={toast.desc}
            tone={toast.tone}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}
    </div>
  );
}
