import * as React from 'react';
import {
  Archive,
  Edit3,
  ExternalLink,
  Plus,
  RotateCcw,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { KitchenStationRecord } from '@restropilot/types';
import { kitchenStationFormSchema } from '@restropilot/validation';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  ResponsiveModal,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { KitchenStudioHeader } from '../../components/kitchen/KitchenStudioHeader';
import { useKitchenMutations, useKitchenStudioBundle } from '../../hooks/useKitchenData';

const STARTER_STATIONS = [
  { name: 'Indian Kitchen', code: 'INDIAN', colorHex: '#FF7849', defaultPrepMinutes: 18 },
  { name: 'Tandoor', code: 'TANDOOR', colorHex: '#EA580C', defaultPrepMinutes: 15 },
  { name: 'Chinese Kitchen', code: 'CHINESE', colorHex: '#8B5CF6', defaultPrepMinutes: 14 },
  { name: 'Pizza', code: 'PIZZA', colorHex: '#D97706', defaultPrepMinutes: 16 },
  { name: 'Fast Food', code: 'FASTFOOD', colorHex: '#0EA5E9', defaultPrepMinutes: 10 },
  { name: 'Beverages', code: 'BEV', colorHex: '#10B981', defaultPrepMinutes: 5 },
  { name: 'Desserts', code: 'DESSERT', colorHex: '#EC4899', defaultPrepMinutes: 8 },
  { name: 'Packing Station', code: 'PACKING', colorHex: '#6366F1', defaultPrepMinutes: 6 },
] as const;

export function KitchenStationsPage() {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canManageStations = hasPermission(permissions, 'kitchen.stations.manage');
  const canAssign = hasPermission(permissions, 'kitchen.assign');

  const { data, isLoading, error, refetch, realtimeState } = useKitchenStudioBundle();
  const m = useKitchenMutations();

  const [showArchived, setShowArchived] = React.useState(false);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<KitchenStationRecord | null>(null);
  const [form, setForm] = React.useState({
    name: '',
    code: '',
    description: '',
    colorHex: '#8B5CF6',
    displayOrder: 0,
    defaultPrepMinutes: 15,
    isActive: true,
    isDefaultFallback: false,
  });

  const [archiveTarget, setArchiveTarget] = React.useState<KitchenStationRecord | null>(null);
  const [reassignTargetId, setReassignTargetId] = React.useState('');

  const [memberModalStation, setMemberModalStation] =
    React.useState<KitchenStationRecord | null>(null);
  const [memberDrafts, setMemberDrafts] = React.useState<
    Array<{ userId: string; isLead: boolean }>
  >([]);

  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load kitchen stations"
        description={error instanceof Error ? error.message : 'Check workspace permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const liveStations = data.stations.filter((s) => !s.deletedAt);
  const displayedStations = data.stations.filter((s) =>
    showArchived ? Boolean(s.deletedAt) : !s.deletedAt
  );

  const openTicketsCountByStation = new Map<string, number>();
  for (const kt of data.tickets) {
    if (kt.stationId && (kt.status === 'QUEUED' || kt.status === 'PREPARING' || kt.status === 'READY')) {
      openTicketsCountByStation.set(
        kt.stationId,
        (openTicketsCountByStation.get(kt.stationId) ?? 0) + 1
      );
    }
  }

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      code: '',
      description: '',
      colorHex: '#8B5CF6',
      displayOrder: liveStations.length + 1,
      defaultPrepMinutes: data.settings.defaultPrepMinutes,
      isActive: true,
      isDefaultFallback: liveStations.length === 0,
    });
    setModalOpen(true);
  };

  const openEdit = (st: KitchenStationRecord) => {
    setEditing(st);
    setForm({
      name: st.name,
      code: st.code,
      description: st.description ?? '',
      colorHex: st.colorHex,
      displayOrder: st.displayOrder,
      defaultPrepMinutes: st.defaultPrepMinutes,
      isActive: st.isActive,
      isDefaultFallback: st.isDefaultFallback,
    });
    setModalOpen(true);
  };

  const handleSaveStation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = kitchenStationFormSchema.parse({
        id: editing?.id ?? null,
        ...form,
      });
      await m.upsertStation.mutateAsync(parsed);
      setModalOpen(false);
      setToast({
        title: editing ? 'Station updated' : 'Kitchen station created',
        desc: `"${parsed.name}" saved cleanly.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Unable to save station',
        desc: err instanceof Error ? err.message : 'Verify station details.',
        tone: 'error',
      });
    }
  };

  const handleSeedStarters = async () => {
    try {
      let created = 0;
      const existingNames = new Set(liveStations.map((s) => s.name.toLowerCase()));
      for (let idx = 0; idx < STARTER_STATIONS.length; idx++) {
        const preset = STARTER_STATIONS[idx]!;
        if (existingNames.has(preset.name.toLowerCase())) continue;
        await m.upsertStation.mutateAsync({
          name: preset.name,
          code: preset.code,
          colorHex: preset.colorHex,
          displayOrder: liveStations.length + created + 1,
          defaultPrepMinutes: preset.defaultPrepMinutes,
          isActive: true,
          isDefaultFallback: liveStations.length === 0 && created === 0,
        });
        created += 1;
      }
      setToast({
        title: created > 0 ? `Added ${created} starter station(s)` : 'Stations already configured',
        desc: 'Assign chefs and map menu categories next.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Starter seeding failed',
        desc: err instanceof Error ? err.message : 'Check station permissions.',
        tone: 'error',
      });
    }
  };

  const handleArchiveConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!archiveTarget) return;
    const openCount = openTicketsCountByStation.get(archiveTarget.id) ?? 0;
    if (openCount > 0 && !reassignTargetId) {
      setToast({
        title: 'Reassignment required',
        desc: `Select an active destination station for ${openCount} open ticket(s) before archiving.`,
        tone: 'error',
      });
      return;
    }

    try {
      await m.archiveOrRestoreStation.mutateAsync({
        stationId: archiveTarget.id,
        action: 'ARCHIVE',
        reassignToStationId: reassignTargetId || null,
      });
      setArchiveTarget(null);
      setReassignTargetId('');
      setToast({
        title: 'Station archived',
        desc: reassignTargetId
          ? 'Active tickets & routes reassigned cleanly before archival.'
          : `"${archiveTarget.name}" moved to archive.`,
        tone: 'info',
      });
    } catch (err) {
      setToast({
        title: 'Archive blocked',
        desc: err instanceof Error ? err.message : 'Resolve active tickets first.',
        tone: 'error',
      });
    }
  };

  const openMembersEditor = (st: KitchenStationRecord) => {
    const existing = data.stationMembers
      .filter((sm) => sm.stationId === st.id)
      .map((sm) => ({ userId: sm.userId, isLead: sm.isLead }));
    setMemberDrafts(existing);
    setMemberModalStation(st);
  };

  const handleSaveMembers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberModalStation) return;
    try {
      await m.setStationMembers.mutateAsync({
        stationId: memberModalStation.id,
        members: memberDrafts,
      });
      setMemberModalStation(null);
      setToast({
        title: 'Station roster updated',
        desc: `Updated staff assignments for ${memberModalStation.name}.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Failed to update roster',
        desc: err instanceof Error ? err.message : 'Try again shortly.',
        tone: 'error',
      });
    }
  };

  const eligibleStaff = data.staffMembers.filter(
    (s) => s.role === 'KITCHEN_STAFF' || s.role === 'MANAGER' || s.role === 'RESTAURANT_ADMIN'
  );
  const unassignedTickets = data.tickets.filter(
    (t) =>
      !t.assignedChefId &&
      (t.status === 'QUEUED' || t.status === 'PREPARING' || t.status === 'READY')
  );

  return (
    <div className="space-y-6">
      <KitchenStudioHeader
        restaurantName={data.restaurant.name}
        title="Kitchen Stations & Chef Assignments"
        description="Configure kitchen prep counters, fallback routing stations, station staff rosters, and workload ownership."
        realtimeState={realtimeState}
        actions={
          canManageStations ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => void handleSeedStarters()}>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Load Indian / Pizza / Bar Presets</span>
              </Button>
              <Button variant="glow" size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>New Station</span>
              </Button>
            </div>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={!showArchived ? 'default' : 'outline'}
            onClick={() => setShowArchived(false)}
          >
            Active Stations ({liveStations.length})
          </Button>
          <Button
            size="sm"
            variant={showArchived ? 'default' : 'outline'}
            onClick={() => setShowArchived(true)}
          >
            Archived ({data.stations.length - liveStations.length})
          </Button>
        </div>

        <StatusBadge
          label={`${unassignedTickets.length} Unassigned Active Ticket(s)`}
          tone={unassignedTickets.length > 0 ? 'warning' : 'success'}
          dot={false}
        />
      </div>

      {displayedStations.length === 0 ? (
        <EmptyState
          title={showArchived ? 'No archived kitchen stations' : 'No kitchen stations created yet'}
          description={
            showArchived
              ? 'Archived stations can be restored here.'
              : 'Create kitchen counters like Indian Kitchen, Tandoor, Pizza, Chinese Kitchen, Beverages, or Desserts to split KOTs automatically.'
          }
          action={
            !showArchived && canManageStations ? (
              <Button type="button" variant="glow" onClick={() => void handleSeedStarters()}>
                Load Recommended Presets
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {displayedStations.map((st) => {
            const activeTickets = openTicketsCountByStation.get(st.id) ?? 0;
            const assignedTeam = data.stationMembers.filter((m) => m.stationId === st.id);

            return (
              <Card key={st.id} className="overflow-hidden border-border/80">
                <span
                  aria-hidden="true"
                  className="block h-1.5 w-full"
                  style={{ backgroundColor: st.colorHex }}
                />
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                        <span>{st.name}</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-bold">
                          {st.code}
                        </span>
                      </CardTitle>
                      {st.description ? (
                        <p className="mt-1 text-xs text-muted-foreground">{st.description}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <StatusBadge
                        label={st.deletedAt ? 'Archived' : st.isActive ? 'Active' : 'Disabled'}
                        tone={st.deletedAt ? 'error' : st.isActive ? 'success' : 'neutral'}
                      />
                      {st.isDefaultFallback ? (
                        <StatusBadge label="Default Fallback" tone="info" dot={false} />
                      ) : null}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <div className="grid grid-cols-3 gap-2 rounded-xl border bg-muted/20 p-2.5 text-center">
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground">Active KOTs</p>
                      <p className="font-mono text-sm font-extrabold text-foreground">
                        {activeTickets}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground">Target Prep</p>
                      <p className="font-mono text-sm font-extrabold text-foreground">
                        {st.defaultPrepMinutes}m
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground">Staff</p>
                      <p className="font-mono text-sm font-extrabold text-foreground">
                        {assignedTeam.length}
                      </p>
                    </div>
                  </div>

                  {/* Assigned Chefs */}
                  <div className="space-y-1.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      Assigned Staff Roster
                    </p>
                    {assignedTeam.length === 0 ? (
                      <p className="text-muted-foreground">Open station (any authorized chef)</p>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {assignedTeam.map((tm) => (
                          <span
                            key={tm.id}
                            className="inline-flex items-center gap-1 rounded-full border bg-background px-2 py-0.5 text-[11px] font-semibold"
                          >
                            <span>{tm.fullName}</span>
                            {tm.isLead ? (
                              <span className="text-[10px] font-bold text-primary">★ Lead</span>
                            ) : null}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`/kitchen/station/${st.id}`)}
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Station Board</span>
                    </Button>

                    <div className="flex flex-wrap gap-1.5">
                      {!st.deletedAt && (canAssign || canManageStations) ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openMembersEditor(st)}
                        >
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Chefs</span>
                        </Button>
                      ) : null}

                      {canManageStations && !st.deletedAt ? (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openEdit(st)}
                            aria-label={`Edit ${st.name}`}
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Archive ${st.name}`}
                            onClick={() => {
                              setReassignTargetId(
                                liveStations.find((other) => other.id !== st.id)?.id ?? ''
                              );
                              setArchiveTarget(st);
                            }}
                          >
                            <Archive className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                          </Button>
                        </>
                      ) : canManageStations && st.deletedAt ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void m.archiveOrRestoreStation.mutateAsync({
                              stationId: st.id,
                              action: 'RESTORE',
                            })
                          }
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Restore</span>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Quick Unassigned Ticket Chef Assignment Section */}
      {unassignedTickets.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Unassigned Active Kitchen Tickets ({unassignedTickets.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {unassignedTickets.slice(0, 12).map((kt) => (
              <div
                key={kt.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-foreground">{kt.ticketNumber}</span>
                  <span className="mx-1.5 text-muted-foreground">·</span>
                  <span className="font-semibold">{kt.stationNameSnapshot}</span>
                  <span className="mx-1.5 text-muted-foreground">·</span>
                  <span>{kt.tableLabelSnapshot}</span>
                </div>
                {canAssign ? (
                  <select
                    aria-label={`Assign chef to ${kt.ticketNumber}`}
                    defaultValue=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      void m.assignChef.mutateAsync({
                        ticketId: kt.id,
                        chefUserId: val,
                        expectedVersion: kt.version,
                      });
                    }}
                    className="h-8 rounded-lg border bg-background px-2 text-xs"
                  >
                    <option value="">Assign Chef…</option>
                    {eligibleStaff.map((s) => (
                      <option key={s.userId} value={s.userId}>
                        {s.fullName} ({s.role.replace('_', ' ')})
                      </option>
                    ))}
                  </select>
                ) : (
                  <StatusBadge label={kt.status} tone="warning" dot={false} />
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Create / Edit Station Modal */}
      <ResponsiveModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Station — ${editing.name}` : 'Create Kitchen Station'}
      >
        <form onSubmit={(e) => void handleSaveStation(e)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Station Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    name: e.target.value,
                    code:
                      !editing && !p.code
                        ? e.target.value.toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 12)
                        : p.code,
                  }))
                }
                placeholder="e.g. Tandoor Station"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold">Station Code *</label>
              <input
                required
                value={form.code}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                  }))
                }
                placeholder="TANDOOR"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 font-mono text-sm uppercase"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold">Description (Optional)</label>
              <input
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Charcoal oven, kebabs, naan & rotis"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold">Station Accent Color</label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="color"
                  value={form.colorHex}
                  onChange={(e) => setForm((p) => ({ ...p, colorHex: e.target.value }))}
                  className="h-9 w-12 cursor-pointer rounded border bg-background p-0.5"
                />
                <input
                  value={form.colorHex}
                  onChange={(e) => setForm((p) => ({ ...p, colorHex: e.target.value }))}
                  className="h-9 flex-1 rounded-md border bg-background px-2 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold">Expected Prep Time (Min)</label>
              <input
                type="number"
                min={1}
                max={180}
                value={form.defaultPrepMinutes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, defaultPrepMinutes: Number(e.target.value) }))
                }
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold">Display Order</label>
              <input
                type="number"
                min={0}
                value={form.displayOrder}
                onChange={(e) =>
                  setForm((p) => ({ ...p, displayOrder: Number(e.target.value) }))
                }
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              />
              <span>Station is active and receiving new KOT tickets</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={form.isDefaultFallback}
                onChange={(e) => setForm((p) => ({ ...p, isDefaultFallback: e.target.checked }))}
              />
              <span>Set as default fallback station for unmapped menu categories</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="glow" disabled={m.upsertStation.isPending}>
              {m.upsertStation.isPending ? 'Saving...' : 'Save Station'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Station Staff Assignment Modal */}
      <ResponsiveModal
        open={Boolean(memberModalStation)}
        onClose={() => setMemberModalStation(null)}
        title={`Station Roster — ${memberModalStation?.name ?? ''}`}
        description="Assign chefs and station leads from active restaurant members."
      >
        <form onSubmit={(e) => void handleSaveMembers(e)} className="space-y-4">
          {eligibleStaff.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No active kitchen or management staff found in restaurant_members.
            </p>
          ) : (
            <div className="space-y-2">
              {eligibleStaff.map((staff) => {
                const match = memberDrafts.find((d) => d.userId === staff.userId);
                return (
                  <div
                    key={staff.userId}
                    className="flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs"
                  >
                    <label className="flex items-center gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(match)}
                        onChange={(e) => {
                          setMemberDrafts((prev) =>
                            e.target.checked
                              ? [...prev, { userId: staff.userId, isLead: false }]
                              : prev.filter((x) => x.userId !== staff.userId)
                          );
                        }}
                      />
                      <span>{staff.fullName}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                        {staff.role.replace('_', ' ')}
                      </span>
                    </label>

                    {match ? (
                      <label className="flex items-center gap-1.5 text-[11px] font-bold text-primary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={match.isLead}
                          onChange={(e) => {
                            setMemberDrafts((prev) =>
                              prev.map((x) =>
                                x.userId === staff.userId ? { ...x, isLead: e.target.checked } : x
                              )
                            );
                          }}
                        />
                        <span>Station Lead</span>
                      </label>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setMemberModalStation(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="glow" disabled={m.setStationMembers.isPending}>
              {m.setStationMembers.isPending ? 'Saving...' : 'Save Assignments'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Safe Archive + Ticket Reassignment Modal */}
      <ResponsiveModal
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        title={`Archive "${archiveTarget?.name ?? ''}"?`}
        description="Unresolved active tickets must be reassigned to another active station before archiving."
      >
        <form onSubmit={(e) => void handleArchiveConfirm(e)} className="space-y-4">
          {archiveTarget && (openTicketsCountByStation.get(archiveTarget.id) ?? 0) > 0 ? (
            <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
              <p className="font-bold text-amber-800 dark:text-amber-200">
                {openTicketsCountByStation.get(archiveTarget.id)} active ticket(s) currently queued on this station.
              </p>
              <label className="block font-semibold">Reassign Active Tickets &amp; Routes To *</label>
              <select
                required
                value={reassignTargetId}
                onChange={(e) => setReassignTargetId(e.target.value)}
                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
              >
                <option value="">Select target active station...</option>
                {liveStations
                  .filter((s) => s.isActive && s.id !== archiveTarget.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              This station has zero active KOTs and can be archived safely. Optional: migrate category defaults and item routes below.
            </p>
          )}

          {liveStations.some((s) => s.isActive && s.id !== archiveTarget?.id) &&
          !(archiveTarget && (openTicketsCountByStation.get(archiveTarget.id) ?? 0) > 0) ? (
            <div>
              <label className="text-xs font-semibold">Optional Route Migration Target</label>
              <select
                value={reassignTargetId}
                onChange={(e) => setReassignTargetId(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
              >
                <option value="">Do not migrate routes (revert to fallback)</option>
                {liveStations
                  .filter((s) => s.isActive && s.id !== archiveTarget?.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
              </select>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => setArchiveTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={m.archiveOrRestoreStation.isPending}>
              {m.archiveOrRestoreStation.isPending ? 'Archiving...' : 'Confirm Archive'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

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
