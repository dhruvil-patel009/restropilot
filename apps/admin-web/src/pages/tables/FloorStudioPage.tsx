import * as React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  DoorOpen,
  Eye,
  Grid,
  Minus,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Trash2,
  Undo2,
  Utensils,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  TABLE_SHAPES,
  type FloorLayoutElementType,
  type TableShape,
  type TableStatus,
} from '@restropilot/types';
import { TABLE_SHAPE_DEFAULT_DIMENSIONS, snapToGrid } from '@restropilot/utils';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  OPERATIONAL_TABLE_STATUSES,
  SkeletonLoader,
  TABLE_STATUS_META,
  TableShapeVisual,
  TableStatusBadge,
  Toast,
  UnsavedChangesDialog,
} from '@restropilot/ui';
import { TableStudioHeader } from '../../components/tables/TableStudioHeader';
import { useTableMutations, useTableStudioBundle } from '../../hooks/useTableData';

interface DraftTableNode {
  id: string;
  tableCode: string;
  displayName: string;
  capacity: number;
  status: TableStatus;
  sectionId: string | null;
  shape: TableShape;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  rotationDeg: number;
}

interface DraftElementNode {
  clientKey: string;
  id: string | null;
  elementType: FloorLayoutElementType;
  label: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  rotationDeg: number;
  colorHex: string | null;
  zIndex: number;
}

interface LayoutSnapshot {
  tables: DraftTableNode[];
  elements: DraftElementNode[];
}

const ARCHITECTURAL_ELEMENT_CATALOG: Array<{
  type: FloorLayoutElementType;
  label: string;
  width: number;
  height: number;
  color: string;
}> = [
  { type: 'ENTRANCE', label: 'Entrance', width: 110, height: 42, color: '#059669' },
  { type: 'EXIT', label: 'Exit', width: 96, height: 42, color: '#DC2626' },
  { type: 'KITCHEN', label: 'Kitchen Window', width: 180, height: 64, color: '#D97706' },
  { type: 'SERVICE_COUNTER', label: 'Service Counter', width: 160, height: 52, color: '#0284C7' },
  { type: 'RECEPTION', label: 'Reception', width: 130, height: 52, color: '#7C3AED' },
  { type: 'DECORATIVE_WALL', label: 'Wall Partition', width: 180, height: 18, color: '#475569' },
];

type SelectedTarget =
  | { kind: 'table'; id: string }
  | { kind: 'element'; clientKey: string }
  | null;

type DragInteraction =
  | {
      mode: 'move-table';
      id: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      baseSnapshot: LayoutSnapshot;
    }
  | {
      mode: 'resize-table';
      id: string;
      startClientX: number;
      startClientY: number;
      origW: number;
      origH: number;
      baseSnapshot: LayoutSnapshot;
    }
  | {
      mode: 'move-element';
      clientKey: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      baseSnapshot: LayoutSnapshot;
    }
  | {
      mode: 'resize-element';
      clientKey: string;
      startClientX: number;
      startClientY: number;
      origW: number;
      origH: number;
      baseSnapshot: LayoutSnapshot;
    }
  | {
      mode: 'pan';
      startClientX: number;
      startClientY: number;
      origPanX: number;
      origPanY: number;
    };

function cloneSnapshot(snap: LayoutSnapshot): LayoutSnapshot {
  return {
    tables: snap.tables.map((t) => ({ ...t })),
    elements: snap.elements.map((e) => ({ ...e })),
  };
}

export function FloorStudioPage() {
  const permissions = usePermissions();
  const canManageLayout = hasPermission(permissions, 'table.layout.manage');
  const canUpdateStatus = hasPermission(permissions, 'table.status.update');

  const { data, isLoading, error, refetch } = useTableStudioBundle();
  const mutations = useTableMutations();

  const activeFloors = React.useMemo(
    () => (data?.floors ?? []).filter((f) => !f.deletedAt),
    [data?.floors]
  );

  const [selectedFloorId, setSelectedFloorId] = React.useState('');
  const [pendingFloorSwitchId, setPendingFloorSwitchId] = React.useState<string | null>(null);
  const [studioMode, setStudioMode] = React.useState<'edit' | 'live'>(
    canManageLayout ? 'edit' : 'live'
  );
  const [snapEnabled, setSnapEnabled] = React.useState(true);
  const [zoom, setZoom] = React.useState(0.85);
  const [pan, setPan] = React.useState({ x: 24, y: 24 });

  const [draft, setDraft] = React.useState<LayoutSnapshot>({ tables: [], elements: [] });
  const [undoStack, setUndoStack] = React.useState<LayoutSnapshot[]>([]);
  const [redoStack, setRedoStack] = React.useState<LayoutSnapshot[]>([]);
  const [isDirty, setIsDirty] = React.useState(false);
  const [selected, setSelected] = React.useState<SelectedTarget>(null);
  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  const dragRef = React.useRef<DragInteraction | null>(null);
  const draftRef = React.useRef<LayoutSnapshot>(draft);
  draftRef.current = draft;

  React.useEffect(() => {
    if (!canManageLayout && studioMode === 'edit') {
      setStudioMode('live');
    }
  }, [canManageLayout, studioMode]);

  React.useEffect(() => {
    if (!selectedFloorId && activeFloors[0]) {
      setSelectedFloorId(activeFloors[0].id);
    }
  }, [activeFloors, selectedFloorId]);

  const currentFloor = React.useMemo(
    () => activeFloors.find((f) => f.id === selectedFloorId) ?? activeFloors[0] ?? null,
    [activeFloors, selectedFloorId]
  );

  const buildSnapshotFromServer = React.useCallback((): LayoutSnapshot => {
    if (!data || !currentFloor) return { tables: [], elements: [] };
    const floorTables: DraftTableNode[] = data.tables
      .filter((t) => !t.deletedAt && t.floorId === currentFloor.id)
      .map((t) => ({
        id: t.id,
        tableCode: t.tableCode,
        displayName: t.displayName,
        capacity: t.capacity,
        status: t.status,
        sectionId: t.sectionId,
        shape: t.shape,
        positionX: t.positionX,
        positionY: t.positionY,
        width: t.width,
        height: t.height,
        rotationDeg: t.rotationDeg,
      }));
    const floorElements: DraftElementNode[] = data.layoutElements
      .filter((e) => !e.deletedAt && e.floorId === currentFloor.id)
      .map((e) => ({
        clientKey: e.id,
        id: e.id,
        elementType: e.elementType,
        label: e.label,
        positionX: e.positionX,
        positionY: e.positionY,
        width: e.width,
        height: e.height,
        rotationDeg: e.rotationDeg,
        colorHex: e.colorHex,
        zIndex: e.zIndex,
      }));
    return { tables: floorTables, elements: floorElements };
  }, [data, currentFloor]);

  // Load floor snapshot cleanly unless editing dirty state
  React.useEffect(() => {
    if (!currentFloor || !data || isDirty) return;
    setDraft(buildSnapshotFromServer());
    setUndoStack([]);
    setRedoStack([]);
  }, [currentFloor, data, isDirty, buildSnapshotFromServer]);

  // Warn browser tab close when layout edits are unsaved
  React.useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const commitDraftMutation = React.useCallback(
    (mutator: (prev: LayoutSnapshot) => LayoutSnapshot, pushUndo = true) => {
      setDraft((prev) => {
        if (pushUndo) {
          setUndoStack((u) => [...u.slice(-24), cloneSnapshot(prev)]);
          setRedoStack([]);
        }
        setIsDirty(true);
        return mutator(cloneSnapshot(prev));
      });
    },
    []
  );

  const handleUndo = React.useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1]!;
      setRedoStack((r) => [...r, cloneSnapshot(draftRef.current)]);
      setDraft(cloneSnapshot(previous));
      setIsDirty(true);
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = React.useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1]!;
      setUndoStack((u) => [...u, cloneSnapshot(draftRef.current)]);
      setDraft(cloneSnapshot(next));
      setIsDirty(true);
      return r.slice(0, -1);
    });
  }, []);

  const handleResetUnsaved = () => {
    setDraft(buildSnapshotFromServer());
    setUndoStack([]);
    setRedoStack([]);
    setIsDirty(false);
    setToast({ title: 'Reset layout to last saved state', tone: 'info' });
  };

  // Global pointer drag & resize handlers
  React.useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const activeDrag = dragRef.current;
      if (!activeDrag || !currentFloor) return;

      const grid = snapEnabled ? currentFloor.gridSize : 1;

      if (activeDrag.mode === 'pan') {
        setPan({
          x: activeDrag.origPanX + (e.clientX - activeDrag.startClientX),
          y: activeDrag.origPanY + (e.clientY - activeDrag.startClientY),
        });
        return;
      }

      const dx = (e.clientX - activeDrag.startClientX) / zoom;
      const dy = (e.clientY - activeDrag.startClientY) / zoom;

      setDraft((prev) => {
        const next = cloneSnapshot(prev);
        if (activeDrag.mode === 'move-table') {
          const item = next.tables.find((t) => t.id === activeDrag.id);
          if (item) {
            item.positionX = Math.max(
              0,
              Math.min(
                currentFloor.canvasWidth - item.width,
                snapToGrid(activeDrag.origX + dx, grid)
              )
            );
            item.positionY = Math.max(
              0,
              Math.min(
                currentFloor.canvasHeight - item.height,
                snapToGrid(activeDrag.origY + dy, grid)
              )
            );
          }
        } else if (activeDrag.mode === 'resize-table') {
          const item = next.tables.find((t) => t.id === activeDrag.id);
          if (item) {
            item.width = Math.max(
              48,
              Math.min(320, snapToGrid(activeDrag.origW + dx, grid))
            );
            item.height = Math.max(
              40,
              Math.min(320, snapToGrid(activeDrag.origH + dy, grid))
            );
          }
        } else if (activeDrag.mode === 'move-element') {
          const item = next.elements.find((el) => el.clientKey === activeDrag.clientKey);
          if (item) {
            item.positionX = Math.max(
              0,
              Math.min(
                currentFloor.canvasWidth - item.width,
                snapToGrid(activeDrag.origX + dx, grid)
              )
            );
            item.positionY = Math.max(
              0,
              Math.min(
                currentFloor.canvasHeight - item.height,
                snapToGrid(activeDrag.origY + dy, grid)
              )
            );
          }
        } else if (activeDrag.mode === 'resize-element') {
          const item = next.elements.find((el) => el.clientKey === activeDrag.clientKey);
          if (item) {
            item.width = Math.max(
              24,
              Math.min(800, snapToGrid(activeDrag.origW + dx, grid))
            );
            item.height = Math.max(
              14,
              Math.min(800, snapToGrid(activeDrag.origH + dy, grid))
            );
          }
        }
        return next;
      });
      setIsDirty(true);
    };

    const onPointerUp = () => {
      const activeDrag = dragRef.current;
      if (!activeDrag) return;
      if (activeDrag.mode !== 'pan') {
        setUndoStack((u) => [...u.slice(-24), cloneSnapshot(activeDrag.baseSnapshot)]);
        setRedoStack([]);
      }
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [currentFloor, snapEnabled, zoom]);

  const floorSections = React.useMemo(
    () =>
      (data?.sections ?? []).filter(
        (s) => !s.deletedAt && (!currentFloor || s.floorId === currentFloor.id)
      ),
    [data?.sections, currentFloor]
  );

  const sectionColorMap = React.useMemo(
    () => new Map(floorSections.map((s) => [s.id, s.colorHex])),
    [floorSections]
  );

  const selectedTable =
    selected?.kind === 'table'
      ? draft.tables.find((t) => t.id === selected.id) ?? null
      : null;

  const selectedElement =
    selected?.kind === 'element'
      ? draft.elements.find((el) => el.clientKey === selected.clientKey) ?? null
      : null;

  const nudgeSelected = (dx: number, dy: number) => {
    if (!selected || !currentFloor || studioMode !== 'edit') return;
    commitDraftMutation((snap) => {
      if (selected.kind === 'table') {
        const tbl = snap.tables.find((t) => t.id === selected.id);
        if (tbl) {
          tbl.positionX = Math.max(0, Math.min(currentFloor.canvasWidth - tbl.width, tbl.positionX + dx));
          tbl.positionY = Math.max(0, Math.min(currentFloor.canvasHeight - tbl.height, tbl.positionY + dy));
        }
      } else {
        const el = snap.elements.find((item) => item.clientKey === selected.clientKey);
        if (el) {
          el.positionX = Math.max(0, Math.min(currentFloor.canvasWidth - el.width, el.positionX + dx));
          el.positionY = Math.max(0, Math.min(currentFloor.canvasHeight - el.height, el.positionY + dy));
        }
      }
      return snap;
    });
  };

  const handleAddArchitecturalElement = (
    catalogItem: (typeof ARCHITECTURAL_ELEMENT_CATALOG)[number]
  ) => {
    if (!currentFloor || studioMode !== 'edit') return;
    const key = `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    commitDraftMutation((snap) => {
      snap.elements.push({
        clientKey: key,
        id: null,
        elementType: catalogItem.type,
        label: catalogItem.label,
        positionX: 40,
        positionY: 40,
        width: catalogItem.width,
        height: catalogItem.height,
        rotationDeg: 0,
        colorHex: catalogItem.color,
        zIndex: 1,
      });
      return snap;
    });
    setSelected({ kind: 'element', clientKey: key });
  };

  const handleSaveLayout = async () => {
    if (!currentFloor) return;
    try {
      await mutations.saveLayout.mutateAsync({
        floorId: currentFloor.id,
        expectedVersion: currentFloor.version,
        tables: draft.tables.map((t) => ({
          id: t.id,
          positionX: t.positionX,
          positionY: t.positionY,
          width: t.width,
          height: t.height,
          rotationDeg: t.rotationDeg,
          shape: t.shape,
          sectionId: t.sectionId,
        })),
        elements: draft.elements.map((el) => ({
          id: el.id,
          elementType: el.elementType,
          label: el.label,
          positionX: el.positionX,
          positionY: el.positionY,
          width: el.width,
          height: el.height,
          rotationDeg: el.rotationDeg,
          colorHex: el.colorHex,
          zIndex: el.zIndex,
        })),
      });
      setIsDirty(false);
      setUndoStack([]);
      setRedoStack([]);
      setToast({
        title: `Saved layout for ${currentFloor.name}`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Layout save failed',
        description: err instanceof Error ? err.message : 'Unable to save floor plan.',
        tone: 'error',
      });
    }
  };

  const switchToFloor = (nextFloorId: string) => {
    if (nextFloorId === selectedFloorId) return;
    if (isDirty) {
      setPendingFloorSwitchId(nextFloorId);
      return;
    }
    setSelected(null);
    setSelectedFloorId(nextFloorId);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <TableStudioHeader
          title="Interactive Floor Studio"
          description="Design spatial floor layouts with snap-to-grid and architectural fixtures."
        />
        <SkeletonLoader className="h-[520px]" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <TableStudioHeader
          title="Interactive Floor Studio"
          description="Design spatial floor layouts."
        />
        <ErrorState
          title="Unable to load floor studio"
          description={error instanceof Error ? error.message : 'Try again.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  if (!currentFloor) {
    return (
      <div className="space-y-6">
        <TableStudioHeader
          title="Interactive Floor Studio"
          description="Design spatial floor layouts."
        />
        <EmptyState
          title="Create a floor to open the visual layout canvas"
          description="Go to Floors & Sections to create Ground Floor or Rooftop first."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <TableStudioHeader
        title="Interactive Floor Studio"
        description="Position tables, rotate shapes, place entrances/kitchens, or operate live floor status."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageLayout ? (
              <div className="flex rounded-lg border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setStudioMode('edit')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                    studioMode === 'edit' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                  }`}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit Layout
                </button>
                <button
                  type="button"
                  onClick={() => setStudioMode('live')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                    studioMode === 'live' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Live Mode
                </button>
              </div>
            ) : null}

            {studioMode === 'edit' && canManageLayout ? (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!isDirty}
                  onClick={handleResetUnsaved}
                >
                  Reset
                </Button>
                <Button
                  size="sm"
                  disabled={!isDirty || mutations.saveLayout.isPending}
                  onClick={() => void handleSaveLayout()}
                >
                  <Save className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  {mutations.saveLayout.isPending
                    ? 'Saving...'
                    : isDirty
                      ? 'Save Layout *'
                      : 'Layout Saved'}
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      {/* Floor Selector + Canvas Controls */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {activeFloors.map((floor) => (
                <button
                  key={floor.id}
                  type="button"
                  onClick={() => switchToFloor(floor.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    currentFloor.id === floor.id
                      ? 'bg-primary text-primary-foreground'
                      : 'border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {floor.name}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {studioMode === 'edit' ? (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={undoStack.length === 0}
                    onClick={handleUndo}
                    title="Undo"
                  >
                    <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={redoStack.length === 0}
                    onClick={handleRedo}
                    title="Redo"
                  >
                    <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <label className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-2.5 py-1 text-xs font-medium">
                    <Grid className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    <input
                      type="checkbox"
                      checked={snapEnabled}
                      onChange={(e) => setSnapEnabled(e.target.checked)}
                    />
                    Snap ({currentFloor.gridSize}px)
                  </label>
                </>
              ) : null}

              <div className="flex items-center gap-1 rounded-lg border bg-background px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                  aria-label="Zoom out"
                  className="p-1 text-muted-foreground hover:text-foreground"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[42px] text-center font-mono text-xs font-semibold">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
                  aria-label="Zoom in"
                  className="p-1 text-muted-foreground hover:text-foreground"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(0.85);
                    setPan({ x: 24, y: 24 });
                  }}
                  className="ml-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-muted"
                >
                  Reset View
                </button>
              </div>
            </div>
          </div>

          {studioMode === 'edit' ? (
            <div className="flex flex-wrap items-center gap-1.5 border-t pt-2.5 text-xs">
              <span className="font-semibold text-muted-foreground mr-1">
                Place Floor Fixtures:
              </span>
              {ARCHITECTURAL_ELEMENT_CATALOG.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => handleAddArchitecturalElement(item)}
                  className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:border-primary"
                >
                  {item.type === 'ENTRANCE' || item.type === 'EXIT' ? (
                    <DoorOpen className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Utensils className="h-3 w-3 text-amber-600" aria-hidden="true" />
                  )}
                  + {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Main Split Workspace: Interactive Canvas + Inspector */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Interactive Floor Canvas */}
        <Card className="lg:col-span-8 xl:col-span-9 overflow-hidden rounded-2xl shadow-elevated">
          <div
            className="relative h-[540px] w-full overflow-hidden bg-muted/40 dark:bg-background select-none cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) {
                setSelected(null);
                dragRef.current = {
                  mode: 'pan',
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  origPanX: pan.x,
                  origPanY: pan.y,
                };
              }
            }}
          >
            {/* Scaled World Stage */}
            <div
              style={{
                width: currentFloor.canvasWidth,
                height: currentFloor.canvasHeight,
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: '0 0',
                backgroundImage: snapEnabled
                  ? `radial-gradient(circle, rgba(100,116,139,0.28) 1px, transparent 1px)`
                  : undefined,
                backgroundSize: snapEnabled
                  ? `${currentFloor.gridSize}px ${currentFloor.gridSize}px`
                  : undefined,
              }}
              className="relative rounded-xl border-2 border-dashed border-border bg-background/95 shadow-sm"
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) {
                  setSelected(null);
                  dragRef.current = {
                    mode: 'pan',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origPanX: pan.x,
                    origPanY: pan.y,
                  };
                }
              }}
            >
              {/* Non-table architectural elements */}
              {draft.elements.map((el) => {
                const isSelected =
                  selected?.kind === 'element' && selected.clientKey === el.clientKey;
                return (
                  <div
                    key={el.clientKey}
                    role="button"
                    tabIndex={0}
                    aria-label={`${el.label} fixture`}
                    onClick={() => setSelected({ kind: 'element', clientKey: el.clientKey })}
                    onKeyDown={(e) => {
                      if (studioMode !== 'edit') return;
                      const step = e.shiftKey ? 5 : currentFloor.gridSize;
                      if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        nudgeSelected(step, 0);
                      } else if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        nudgeSelected(-step, 0);
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        nudgeSelected(0, step);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        nudgeSelected(0, -step);
                      }
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelected({ kind: 'element', clientKey: el.clientKey });
                      if (studioMode !== 'edit') return;
                      dragRef.current = {
                        mode: 'move-element',
                        clientKey: el.clientKey,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: el.positionX,
                        origY: el.positionY,
                        baseSnapshot: cloneSnapshot(draftRef.current),
                      };
                    }}
                    style={{
                      left: el.positionX,
                      top: el.positionY,
                      width: el.width,
                      height: el.height,
                      transform: el.rotationDeg ? `rotate(${el.rotationDeg}deg)` : undefined,
                      borderColor: el.colorHex ?? '#64748B',
                      backgroundColor: `${el.colorHex ?? '#64748B'}1A`,
                    }}
                    className={`absolute flex items-center justify-center rounded-md border-2 px-2 text-center text-[11px] font-bold tracking-wide text-foreground transition-shadow ${
                      isSelected ? 'ring-2 ring-primary ring-offset-2' : ''
                    } ${studioMode === 'edit' ? 'cursor-move' : ''}`}
                  >
                    <span className="truncate">{el.label}</span>
                    {studioMode === 'edit' && isSelected ? (
                      <span
                        role="presentation"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          dragRef.current = {
                            mode: 'resize-element',
                            clientKey: el.clientKey,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origW: el.width,
                            origH: el.height,
                            baseSnapshot: cloneSnapshot(draftRef.current),
                          };
                        }}
                        className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border border-background bg-primary"
                      />
                    ) : null}
                  </div>
                );
              })}

              {/* Interactive Tables */}
              {draft.tables.map((table) => {
                const isSelected = selected?.kind === 'table' && selected.id === table.id;
                const liveTable = data.tables.find((t) => t.id === table.id);
                const effectiveStatus = liveTable?.status ?? table.status;
                const sectionColor = table.sectionId ? sectionColorMap.get(table.sectionId) : undefined;

                return (
                  <div
                    key={table.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${table.displayName} (${table.tableCode})`}
                    onClick={() => setSelected({ kind: 'table', id: table.id })}
                    onKeyDown={(e) => {
                      if (studioMode !== 'edit') return;
                      const step = e.shiftKey ? 5 : currentFloor.gridSize;
                      if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        nudgeSelected(step, 0);
                      } else if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        nudgeSelected(-step, 0);
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        nudgeSelected(0, step);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        nudgeSelected(0, -step);
                      }
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelected({ kind: 'table', id: table.id });
                      if (studioMode !== 'edit') return;
                      dragRef.current = {
                        mode: 'move-table',
                        id: table.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: table.positionX,
                        origY: table.positionY,
                        baseSnapshot: cloneSnapshot(draftRef.current),
                      };
                    }}
                    style={{
                      left: table.positionX,
                      top: table.positionY,
                      width: table.width,
                      height: table.height,
                    }}
                    className={`absolute ${studioMode === 'edit' ? 'cursor-move' : 'cursor-pointer'}`}
                  >
                    <TableShapeVisual
                      tableCode={table.tableCode}
                      displayName={table.displayName}
                      capacity={table.capacity}
                      shape={table.shape}
                      status={effectiveStatus}
                      rotationDeg={table.rotationDeg}
                      sectionColorHex={sectionColor}
                      selected={isSelected}
                    />
                    {studioMode === 'edit' && isSelected ? (
                      <span
                        role="presentation"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          dragRef.current = {
                            mode: 'resize-table',
                            id: table.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origW: table.width,
                            origH: table.height,
                            baseSnapshot: cloneSnapshot(draftRef.current),
                          };
                        }}
                        title="Drag to resize table"
                        className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border border-background bg-primary shadow"
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        {/* Right Side Panel: Legend & Table Properties Inspector */}
        <div className="space-y-4 lg:col-span-4 xl:col-span-3">
          {/* Status Legend */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Status Legend</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              {OPERATIONAL_TABLE_STATUSES.map((st) => (
                <TableStatusBadge key={st} status={st} />
              ))}
            </CardContent>
          </Card>

          {/* Selection Properties Panel */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">
                {selectedTable
                  ? `${selectedTable.displayName} (${selectedTable.tableCode})`
                  : selectedElement
                    ? selectedElement.label
                    : 'Inspector'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {!selectedTable && !selectedElement ? (
                <p className="text-muted-foreground leading-relaxed">
                  Click any table or floor fixture on the canvas to inspect properties, nudge with
                  arrow keys, resize, rotate, or update operational status.
                </p>
              ) : selectedTable ? (
                studioMode === 'edit' && canManageLayout ? (
                  <div className="space-y-3">
                    {/* Accessible Keyboard/Button Nudging */}
                    <div>
                      <span className="mb-1 block font-semibold">Position (px)</span>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          value={Math.round(selectedTable.positionX)}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            commitDraftMutation((snap) => {
                              const t = snap.tables.find((x) => x.id === selectedTable.id);
                              if (t) t.positionX = Math.max(0, val);
                              return snap;
                            });
                          }}
                          aria-label="Position X"
                          className="h-8 rounded border bg-background px-2 font-mono"
                        />
                        <input
                          type="number"
                          value={Math.round(selectedTable.positionY)}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            commitDraftMutation((snap) => {
                              const t = snap.tables.find((x) => x.id === selectedTable.id);
                              if (t) t.positionY = Math.max(0, val);
                              return snap;
                            });
                          }}
                          aria-label="Position Y"
                          className="h-8 rounded border bg-background px-2 font-mono"
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => nudgeSelected(-currentFloor.gridSize, 0)} aria-label="Nudge left">
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => nudgeSelected(0, -currentFloor.gridSize)} aria-label="Nudge up">
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => nudgeSelected(0, currentFloor.gridSize)} aria-label="Nudge down">
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => nudgeSelected(currentFloor.gridSize, 0)} aria-label="Nudge right">
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block font-semibold">Width</label>
                        <input
                          type="number"
                          value={Math.round(selectedTable.width)}
                          min={32}
                          max={600}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            commitDraftMutation((snap) => {
                              const t = snap.tables.find((x) => x.id === selectedTable.id);
                              if (t) t.width = Math.max(32, Math.min(600, val));
                              return snap;
                            });
                          }}
                          className="h-8 w-full rounded border bg-background px-2 font-mono"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold">Height</label>
                        <input
                          type="number"
                          value={Math.round(selectedTable.height)}
                          min={32}
                          max={600}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            commitDraftMutation((snap) => {
                              const t = snap.tables.find((x) => x.id === selectedTable.id);
                              if (t) t.height = Math.max(32, Math.min(600, val));
                              return snap;
                            });
                          }}
                          className="h-8 w-full rounded border bg-background px-2 font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between font-semibold">
                        <span>Rotation</span>
                        <span>{selectedTable.rotationDeg}°</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            commitDraftMutation((snap) => {
                              const t = snap.tables.find((x) => x.id === selectedTable.id);
                              if (t) t.rotationDeg = ((t.rotationDeg - 15 + 360) % 360) - (t.rotationDeg - 15 < -180 ? 0 : 0);
                              return snap;
                            })
                          }
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={5}
                          value={selectedTable.rotationDeg}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            commitDraftMutation((snap) => {
                              const t = snap.tables.find((x) => x.id === selectedTable.id);
                              if (t) t.rotationDeg = val;
                              return snap;
                            });
                          }}
                          className="flex-1"
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            commitDraftMutation((snap) => {
                              const t = snap.tables.find((x) => x.id === selectedTable.id);
                              if (t) t.rotationDeg = Math.min(180, t.rotationDeg + 15);
                              return snap;
                            })
                          }
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold">Shape</label>
                      <select
                        value={selectedTable.shape}
                        onChange={(e) => {
                          const nextShape = e.target.value as TableShape;
                          const dims = TABLE_SHAPE_DEFAULT_DIMENSIONS[nextShape];
                          commitDraftMutation((snap) => {
                            const t = snap.tables.find((x) => x.id === selectedTable.id);
                            if (t) {
                              t.shape = nextShape;
                              t.width = dims.width;
                              t.height = dims.height;
                            }
                            return snap;
                          });
                        }}
                        className="h-8 w-full rounded border bg-background px-2"
                      >
                        {TABLE_SHAPES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold">Section</label>
                      <select
                        value={selectedTable.sectionId ?? ''}
                        onChange={(e) => {
                          const nextSec = e.target.value || null;
                          commitDraftMutation((snap) => {
                            const t = snap.tables.find((x) => x.id === selectedTable.id);
                            if (t) t.sectionId = nextSec;
                            return snap;
                          });
                        }}
                        className="h-8 w-full rounded border bg-background px-2"
                      >
                        <option value="">General floor</option>
                        {floorSections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-muted-foreground">
                      Seating capacity: <strong className="text-foreground">{selectedTable.capacity}</strong>
                    </p>
                    {canUpdateStatus ? (
                      <div className="space-y-1.5">
                        <span className="block font-semibold">Update Live Status</span>
                        <div className="grid grid-cols-1 gap-1.5">
                          {OPERATIONAL_TABLE_STATUSES.map((st) => (
                            <Button
                              key={st}
                              size="sm"
                              variant={
                                (data.tables.find((x) => x.id === selectedTable.id)?.status ??
                                  selectedTable.status) === st
                                  ? 'default'
                                  : 'secondary'
                              }
                              onClick={() =>
                                void mutations.updateStatus
                                  .mutateAsync({
                                    tableId: selectedTable.id,
                                    newStatus: st,
                                    reason: 'Live Floor Studio update',
                                  })
                                  .then(() =>
                                    setToast({
                                      title: `${selectedTable.displayName} marked ${TABLE_STATUS_META[st].label}`,
                                      tone: 'success',
                                    })
                                  )
                              }
                            >
                              {TABLE_STATUS_META[st].label}
                            </Button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              ) : selectedElement ? (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block font-semibold">Label</label>
                    <input
                      type="text"
                      value={selectedElement.label}
                      disabled={studioMode !== 'edit'}
                      onChange={(e) => {
                        const nextLabel = e.target.value;
                        commitDraftMutation((snap) => {
                          const item = snap.elements.find(
                            (x) => x.clientKey === selectedElement.clientKey
                          );
                          if (item) item.label = nextLabel;
                          return snap;
                        });
                      }}
                      className="h-8 w-full rounded border bg-background px-2"
                    />
                  </div>
                  {studioMode === 'edit' ? (
                    <Button
                      size="sm"
                      variant="destructive"
                      className="w-full"
                      onClick={() => {
                        commitDraftMutation((snap) => {
                          snap.elements = snap.elements.filter(
                            (x) => x.clientKey !== selectedElement.clientKey
                          );
                          return snap;
                        });
                        setSelected(null);
                      }}
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      Remove Fixture
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      <UnsavedChangesDialog
        open={Boolean(pendingFloorSwitchId)}
        onCancel={() => setPendingFloorSwitchId(null)}
        onConfirmLeave={() => {
          const next = pendingFloorSwitchId;
          setPendingFloorSwitchId(null);
          setIsDirty(false);
          setSelected(null);
          if (next) setSelectedFloorId(next);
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
