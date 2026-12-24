import * as React from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Edit3,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { RestaurantFloor, RestaurantSection } from '@restropilot/types';
import { restaurantFloorFormSchema, restaurantSectionFormSchema } from '@restropilot/validation';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ResponsiveModal,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { TableStudioHeader } from '../../components/tables/TableStudioHeader';
import { useTableMutations, useTableStudioBundle } from '../../hooks/useTableData';

const SUGGESTED_SECTION_TEMPLATES = [
  { name: 'AC Dining', color: '#059669' },
  { name: 'Non-AC Dining', color: '#65A30D' },
  { name: 'VIP Lounge', color: '#B45309' },
  { name: 'Family Dining', color: '#0D9488' },
  { name: 'Outdoor Dining', color: '#16A34A' },
  { name: 'Private Dining', color: '#7C3AED' },
  { name: 'Takeaway Counter', color: '#EA580C' },
] as const;

export function FloorsSectionsPage() {
  const permissions = usePermissions();
  const canManage = hasPermission(permissions, 'table.layout.manage');
  const { data, isLoading, error, refetch } = useTableStudioBundle();
  const mutations = useTableMutations();

  const [selectedFloorId, setSelectedFloorId] = React.useState<string>('');
  const [floorModalOpen, setFloorModalOpen] = React.useState(false);
  const [editingFloor, setEditingFloor] = React.useState<RestaurantFloor | null>(null);
  const [floorName, setFloorName] = React.useState('');
  const [floorDesc, setFloorDesc] = React.useState('');
  const [floorCanvasW, setFloorCanvasW] = React.useState(1200);
  const [floorCanvasH, setFloorCanvasH] = React.useState(800);
  const [floorGridSize, setFloorGridSize] = React.useState(20);
  const [floorActive, setFloorActive] = React.useState(true);

  const [archiveFloorTarget, setArchiveFloorTarget] = React.useState<RestaurantFloor | null>(null);
  const [reassignFloorId, setReassignFloorId] = React.useState<string>('');

  const [sectionModalOpen, setSectionModalOpen] = React.useState(false);
  const [editingSection, setEditingSection] = React.useState<RestaurantSection | null>(null);
  const [sectionFloorId, setSectionFloorId] = React.useState('');
  const [sectionName, setSectionName] = React.useState('');
  const [sectionDesc, setSectionDesc] = React.useState('');
  const [sectionColor, setSectionColor] = React.useState('#10B981');
  const [sectionActive, setSectionActive] = React.useState(true);

  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  const activeFloors = React.useMemo(
    () => (data?.floors ?? []).filter((f) => !f.deletedAt),
    [data?.floors]
  );
  const archivedFloors = React.useMemo(
    () => (data?.floors ?? []).filter((f) => Boolean(f.deletedAt)),
    [data?.floors]
  );

  React.useEffect(() => {
    if (!selectedFloorId && activeFloors[0]) {
      setSelectedFloorId(activeFloors[0].id);
    } else if (selectedFloorId && !activeFloors.some((f) => f.id === selectedFloorId)) {
      setSelectedFloorId(activeFloors[0]?.id ?? '');
    }
  }, [activeFloors, selectedFloorId]);

  const floorStats = React.useMemo(() => {
    const map = new Map<string, { tableCount: number; capacity: number }>();
    for (const table of data?.tables ?? []) {
      if (table.deletedAt || !table.floorId) continue;
      const cur = map.get(table.floorId) ?? { tableCount: 0, capacity: 0 };
      cur.tableCount += 1;
      cur.capacity += table.capacity;
      map.set(table.floorId, cur);
    }
    return map;
  }, [data?.tables]);

  const sectionStats = React.useMemo(() => {
    const map = new Map<string, { tableCount: number; capacity: number }>();
    for (const table of data?.tables ?? []) {
      if (table.deletedAt || !table.sectionId) continue;
      const cur = map.get(table.sectionId) ?? { tableCount: 0, capacity: 0 };
      cur.tableCount += 1;
      cur.capacity += table.capacity;
      map.set(table.sectionId, cur);
    }
    return map;
  }, [data?.tables]);

  const openFloorModal = (floor?: RestaurantFloor) => {
    setEditingFloor(floor ?? null);
    setFloorName(floor?.name ?? '');
    setFloorDesc(floor?.description ?? '');
    setFloorCanvasW(floor?.canvasWidth ?? 1200);
    setFloorCanvasH(floor?.canvasHeight ?? 800);
    setFloorGridSize(floor?.gridSize ?? 20);
    setFloorActive(floor?.isActive ?? true);
    setFloorModalOpen(true);
  };

  const openSectionModal = (section?: RestaurantSection) => {
    setEditingSection(section ?? null);
    setSectionFloorId(section?.floorId ?? selectedFloorId ?? activeFloors[0]?.id ?? '');
    setSectionName(section?.name ?? '');
    setSectionDesc(section?.description ?? '');
    setSectionColor(section?.colorHex ?? '#10B981');
    setSectionActive(section?.isActive ?? true);
    setSectionModalOpen(true);
  };

  const handleSaveFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = restaurantFloorFormSchema.safeParse({
      id: editingFloor?.id ?? null,
      name: floorName,
      description: floorDesc,
      displayOrder: editingFloor?.displayOrder ?? activeFloors.length,
      canvasWidth: floorCanvasW,
      canvasHeight: floorCanvasH,
      gridSize: floorGridSize,
      isActive: floorActive,
    });
    if (!parsed.success) {
      setToast({
        title: 'Invalid floor details',
        description: parsed.error.issues[0]?.message,
        tone: 'error',
      });
      return;
    }

    try {
      await mutations.saveFloor.mutateAsync(parsed.data);
      setFloorModalOpen(false);
      setToast({
        title: editingFloor ? 'Floor updated' : 'Floor created',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Failed to save floor',
        description: err instanceof Error ? err.message : 'Unable to save floor.',
        tone: 'error',
      });
    }
  };

  const handleMoveFloor = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= activeFloors.length) return;
    const ids = activeFloors.map((f) => f.id);
    const [item] = ids.splice(index, 1);
    if (!item) return;
    ids.splice(targetIdx, 0, item);
    await mutations.reorderFloors.mutateAsync(ids);
    setToast({ title: 'Floor order updated', tone: 'success' });
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = restaurantSectionFormSchema.safeParse({
      id: editingSection?.id ?? null,
      floorId: sectionFloorId,
      name: sectionName,
      description: sectionDesc,
      colorHex: sectionColor,
      displayOrder: editingSection?.displayOrder ?? 0,
      isActive: sectionActive,
    });
    if (!parsed.success) {
      setToast({
        title: 'Invalid section details',
        description: parsed.error.issues[0]?.message,
        tone: 'error',
      });
      return;
    }

    try {
      await mutations.saveSection.mutateAsync(parsed.data);
      setSectionModalOpen(false);
      setToast({
        title: editingSection ? 'Section updated' : 'Section created',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Failed to save section',
        description: err instanceof Error ? err.message : 'Unable to save section.',
        tone: 'error',
      });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <TableStudioHeader
          title="Floors & Sections"
          description="Organize restaurant levels and seating zones before laying out tables."
        />
        <SkeletonLoader className="h-96" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <TableStudioHeader
          title="Floors & Sections"
          description="Organize restaurant levels and seating zones before laying out tables."
        />
        <ErrorState
          title="Unable to load floors and sections"
          description={error instanceof Error ? error.message : 'Please try again.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const floorSections = (data.sections ?? []).filter(
    (s) => !selectedFloorId || s.floorId === selectedFloorId
  );

  const archiveTargetStats = archiveFloorTarget
    ? (floorStats.get(archiveFloorTarget.id) ?? { tableCount: 0, capacity: 0 })
    : { tableCount: 0, capacity: 0 };
  const alternativeFloors = activeFloors.filter((f) => f.id !== archiveFloorTarget?.id);

  return (
    <div className="space-y-6">
      <TableStudioHeader
        title="Floors & Sections"
        description="Configure multi-level dining floors and custom seating zones with color tags."
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              {activeFloors.length === 0 ? (
                <Button
                  variant="secondary"
                  onClick={() => void mutations.seedStarterFloors.mutateAsync()}
                >
                  <Sparkles className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Seed Example Floors
                </Button>
              ) : null}
              <Button variant="secondary" onClick={() => openFloorModal()}>
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Add Floor
              </Button>
              <Button onClick={() => openSectionModal()} disabled={activeFloors.length === 0}>
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Add Section
              </Button>
            </div>
          ) : null
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Floors List */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
              Restaurant Floors ({activeFloors.length})
            </CardTitle>
            <CardDescription>
              Select a floor to manage its sections, or reorder floors shown to staff.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeFloors.length === 0 ? (
              <EmptyState
                title="No floors configured"
                description="Add Ground Floor, First Floor, Rooftop, or Garden zones."
              />
            ) : (
              activeFloors.map((floor, idx) => {
                const stats = floorStats.get(floor.id) ?? { tableCount: 0, capacity: 0 };
                const isSelected = selectedFloorId === floor.id;
                return (
                  <div
                    key={floor.id}
                    className={`rounded-xl border p-3.5 transition-all ${
                      isSelected ? 'border-primary bg-primary/5' : 'bg-card hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedFloorId(floor.id)}
                        className="flex-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-heading text-sm font-bold text-foreground">
                            {floor.name}
                          </span>
                          <StatusBadge
                            label={floor.isActive ? 'Active' : 'Paused'}
                            tone={floor.isActive ? 'success' : 'neutral'}
                          />
                        </div>
                        {floor.description ? (
                          <p className="mt-1 text-xs text-muted-foreground">{floor.description}</p>
                        ) : null}
                        <p className="mt-2 text-xs font-medium text-foreground">
                          {stats.tableCount} tables · {stats.capacity} seats · {floor.canvasWidth}×
                          {floor.canvasHeight}px canvas
                        </p>
                      </button>

                      {canManage ? (
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={idx === 0}
                            onClick={() => void handleMoveFloor(idx, -1)}
                            aria-label={`Move ${floor.name} up`}
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={idx === activeFloors.length - 1}
                            onClick={() => void handleMoveFloor(idx, 1)}
                            aria-label={`Move ${floor.name} down`}
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openFloorModal(floor)}
                            aria-label={`Edit ${floor.name}`}
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setArchiveFloorTarget(floor);
                              setReassignFloorId(
                                activeFloors.find((f) => f.id !== floor.id)?.id ?? ''
                              );
                            }}
                            aria-label={`Archive ${floor.name}`}
                          >
                            <Archive className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}

            {archivedFloors.length > 0 ? (
              <div className="pt-3 border-t space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Archived Floors ({archivedFloors.length})
                </p>
                {archivedFloors.map((floor) => (
                  <div
                    key={floor.id}
                    className="flex items-center justify-between rounded-lg border border-dashed p-2.5 text-xs"
                  >
                    <span className="text-muted-foreground">{floor.name}</span>
                    {canManage ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void mutations.restoreFloor.mutateAsync(floor.id)}
                      >
                        <RotateCcw className="mr-1 h-3 w-3" aria-hidden="true" />
                        Restore
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Sections Panel */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>
              Dining Sections{' '}
              {selectedFloorId
                ? `— ${activeFloors.find((f) => f.id === selectedFloorId)?.name ?? ''}`
                : ''}
            </CardTitle>
            <CardDescription>
              Group tables by AC Dining, VIP Lounge, Family Hall, Outdoor, or custom zones.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {canManage && selectedFloorId ? (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-muted/30 p-2.5">
                <span className="text-xs font-semibold text-muted-foreground mr-1">
                  Quick presets:
                </span>
                {SUGGESTED_SECTION_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => {
                      setEditingSection(null);
                      setSectionFloorId(selectedFloorId);
                      setSectionName(tpl.name);
                      setSectionColor(tpl.color);
                      setSectionDesc('');
                      setSectionActive(true);
                      setSectionModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs font-medium hover:border-primary"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: tpl.color }}
                      aria-hidden="true"
                    />
                    + {tpl.name}
                  </button>
                ))}
              </div>
            ) : null}

            {floorSections.length === 0 ? (
              <EmptyState
                title="No sections on this floor yet"
                description="Add custom seating sections or click a quick preset above."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {floorSections.map((section) => {
                  const stats = sectionStats.get(section.id) ?? { tableCount: 0, capacity: 0 };
                  return (
                    <div
                      key={section.id}
                      className={`rounded-xl border p-3.5 ${
                        section.deletedAt ? 'border-dashed opacity-65' : 'bg-card'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3.5 w-3.5 rounded-full border shadow-sm"
                            style={{ backgroundColor: section.colorHex }}
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-heading text-sm font-bold">{section.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {stats.tableCount} tables · {stats.capacity} seats
                            </p>
                          </div>
                        </div>
                        <StatusBadge
                          label={section.deletedAt ? 'Archived' : section.isActive ? 'Active' : 'Paused'}
                          tone={section.deletedAt ? 'neutral' : section.isActive ? 'success' : 'warning'}
                        />
                      </div>

                      {section.description ? (
                        <p className="mt-2 text-xs text-muted-foreground">{section.description}</p>
                      ) : null}

                      {canManage ? (
                        <div className="mt-3 flex justify-end gap-1 border-t pt-2">
                          {!section.deletedAt ? (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openSectionModal(section)}
                              >
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  void mutations.archiveSection
                                    .mutateAsync(section.id)
                                    .then(() =>
                                      setToast({
                                        title: `${section.name} archived`,
                                        tone: 'info',
                                      })
                                    )
                                }
                              >
                                Archive
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => void mutations.restoreSection.mutateAsync(section.id)}
                            >
                              Restore
                            </Button>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add/Edit Floor Modal */}
      <ResponsiveModal
        open={floorModalOpen}
        onClose={() => setFloorModalOpen(false)}
        title={editingFloor ? `Edit ${editingFloor.name}` : 'Create Floor'}
        description="Configure floor level, description, and floor plan studio grid canvas size."
      >
        <form onSubmit={(e) => void handleSaveFloor(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Floor Name *</label>
            <input
              type="text"
              value={floorName}
              onChange={(e) => setFloorName(e.target.value)}
              placeholder="e.g. Ground Floor, Rooftop"
              required
              className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Description</label>
            <textarea
              value={floorDesc}
              onChange={(e) => setFloorDesc(e.target.value)}
              rows={2}
              className="w-full rounded-lg border bg-background p-2.5 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Canvas Width</label>
              <input
                type="number"
                value={floorCanvasW}
                onChange={(e) => setFloorCanvasW(Number(e.target.value))}
                min={400}
                max={4000}
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Canvas Height</label>
              <input
                type="number"
                value={floorCanvasH}
                onChange={(e) => setFloorCanvasH(Number(e.target.value))}
                min={300}
                max={4000}
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Snap Grid (px)</label>
              <input
                type="number"
                value={floorGridSize}
                onChange={(e) => setFloorGridSize(Number(e.target.value))}
                min={5}
                max={100}
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={floorActive}
              onChange={(e) => setFloorActive(e.target.checked)}
            />
            Floor active for daily operations
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setFloorModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.saveFloor.isPending}>
              {editingFloor ? 'Save Floor' : 'Create Floor'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Safe Floor Archive & Table Reassignment Modal */}
      <ResponsiveModal
        open={Boolean(archiveFloorTarget)}
        onClose={() => setArchiveFloorTarget(null)}
        title={`Archive ${archiveFloorTarget?.name ?? 'Floor'}`}
        description="Floors containing active tables require reassignment before archiving."
      >
        {archiveTargetStats.tableCount > 0 && alternativeFloors.length === 0 ? (
          <div className="space-y-4">
            <p className="text-sm text-destructive">
              This floor still has {archiveTargetStats.tableCount} active table(s), and there is no
              other active floor to move them into. Create another floor or archive those tables
              first.
            </p>
            <div className="flex justify-end">
              <Button variant="secondary" onClick={() => setArchiveFloorTarget(null)}>
                Close
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {archiveTargetStats.tableCount > 0 ? (
              <div className="space-y-2">
                <p className="text-sm text-foreground">
                  {archiveTargetStats.tableCount} active table(s) will be reassigned before archiving:
                </p>
                <label className="block text-xs font-semibold">Reassign Tables To Floor *</label>
                <select
                  value={reassignFloorId}
                  onChange={(e) => setReassignFloorId(e.target.value)}
                  className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                >
                  {alternativeFloors.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No active tables are placed on this floor. You can restore it later if needed.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setArchiveFloorTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (!archiveFloorTarget) return;
                  void mutations.archiveFloor
                    .mutateAsync({
                      floorId: archiveFloorTarget.id,
                      reassignFloorId:
                        archiveTargetStats.tableCount > 0 ? reassignFloorId : null,
                    })
                    .then(() => {
                      setToast({
                        title: `${archiveFloorTarget.name} archived`,
                        tone: 'info',
                      });
                      setArchiveFloorTarget(null);
                    })
                    .catch((err: unknown) => {
                      setToast({
                        title: 'Floor archival blocked',
                        description: err instanceof Error ? err.message : 'Unable to archive floor.',
                        tone: 'error',
                      });
                    });
                }}
              >
                Confirm Archive
              </Button>
            </div>
          </div>
        )}
      </ResponsiveModal>

      {/* Add/Edit Section Modal */}
      <ResponsiveModal
        open={sectionModalOpen}
        onClose={() => setSectionModalOpen(false)}
        title={editingSection ? `Edit ${editingSection.name}` : 'Create Section'}
        description="Assign a color-coded seating zone to a restaurant floor."
      >
        <form onSubmit={(e) => void handleSaveSection(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Floor *</label>
            <select
              value={sectionFloorId}
              onChange={(e) => setSectionFloorId(e.target.value)}
              required
              className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
            >
              {activeFloors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Section Name *</label>
              <input
                type="text"
                value={sectionName}
                onChange={(e) => setSectionName(e.target.value)}
                required
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Zone Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={sectionColor}
                  onChange={(e) => setSectionColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border bg-background p-0.5"
                />
                <input
                  type="text"
                  value={sectionColor}
                  onChange={(e) => setSectionColor(e.target.value)}
                  className="h-9 w-full rounded-lg border bg-background px-2 font-mono text-xs"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Description</label>
            <textarea
              value={sectionDesc}
              onChange={(e) => setSectionDesc(e.target.value)}
              rows={2}
              className="w-full rounded-lg border bg-background p-2.5 text-sm"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={sectionActive}
              onChange={(e) => setSectionActive(e.target.checked)}
            />
            Section active
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setSectionModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.saveSection.isPending}>
              {editingSection ? 'Save Section' : 'Create Section'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      <ConfirmDialog
        open={false}
        onClose={() => undefined}
        title=""
        description=""
        onConfirm={() => undefined}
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
