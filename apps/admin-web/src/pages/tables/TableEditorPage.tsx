import * as React from 'react';
import {
  ArrowLeft,
  Copy,
  Download,
  RefreshCw,
  Save,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { buildPublicTableQrUrl } from '@restropilot/config';
import { hasPermission } from '@restropilot/permissions';
import {
  TABLE_SHAPES,
  type TableShape,
  type TableStatus,
} from '@restropilot/types';
import { TABLE_SHAPE_DEFAULT_DIMENSIONS } from '@restropilot/utils';
import { restaurantTableFormSchema } from '@restropilot/validation';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  ErrorState,
  OPERATIONAL_TABLE_STATUSES,
  QrCodeCardPreview,
  SkeletonLoader,
  TABLE_STATUS_META,
  TableShapeVisual,
  Toast,
  UnsavedChangesDialog,
} from '@restropilot/ui';
import { TableStudioHeader } from '../../components/tables/TableStudioHeader';
import { useTableMutations, useTableStudioBundle } from '../../hooks/useTableData';
import {
  downloadSingleQrPdf,
  downloadSingleQrPng,
  downloadSingleQrSvg,
} from '../../services/qrExportService';

export function TableEditorPage() {
  const { tableId } = useParams<{ tableId?: string }>();
  const isNew = !tableId || tableId === 'new';
  const navigate = useNavigate();

  const permissions = usePermissions();
  const canManageLayout = hasPermission(permissions, 'table.layout.manage');
  const canManageQr = hasPermission(permissions, 'table.qr.manage');

  const { data, isLoading, error, refetch } = useTableStudioBundle();
  const mutations = useTableMutations();

  const existingTable = React.useMemo(
    () => (!isNew ? data?.tables.find((t) => t.id === tableId) ?? null : null),
    [data?.tables, isNew, tableId]
  );

  const activeFloors = React.useMemo(
    () => (data?.floors ?? []).filter((f) => !f.deletedAt),
    [data?.floors]
  );

  const [floorId, setFloorId] = React.useState('');
  const [sectionId, setSectionId] = React.useState('');
  const [tableCode, setTableCode] = React.useState('');
  const [displayName, setDisplayName] = React.useState('');
  const [capacity, setCapacity] = React.useState(4);
  const [shape, setShape] = React.useState<TableShape>('SQUARE');
  const [positionX, setPositionX] = React.useState(80);
  const [positionY, setPositionY] = React.useState(80);
  const [width, setWidth] = React.useState(96);
  const [height, setHeight] = React.useState(96);
  const [rotationDeg, setRotationDeg] = React.useState(0);
  const [status, setStatus] = React.useState<TableStatus>('AVAILABLE');
  const [notes, setNotes] = React.useState('');
  const [isActive, setIsActive] = React.useState(true);
  const [isDirty, setIsDirty] = React.useState(false);

  const [cancelPromptOpen, setCancelPromptOpen] = React.useState(false);
  const [regenConfirmOpen, setRegenConfirmOpen] = React.useState(false);
  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  React.useEffect(() => {
    if (existingTable) {
      setFloorId(existingTable.floorId ?? activeFloors[0]?.id ?? '');
      setSectionId(existingTable.sectionId ?? '');
      setTableCode(existingTable.tableCode);
      setDisplayName(existingTable.displayName);
      setCapacity(existingTable.capacity);
      setShape(existingTable.shape);
      setPositionX(existingTable.positionX);
      setPositionY(existingTable.positionY);
      setWidth(existingTable.width);
      setHeight(existingTable.height);
      setRotationDeg(existingTable.rotationDeg);
      setStatus(existingTable.status);
      setNotes(existingTable.notes ?? '');
      setIsActive(existingTable.isActive);
      setIsDirty(false);
    } else if (isNew && activeFloors[0] && !floorId) {
      setFloorId(activeFloors[0].id);
    }
  }, [existingTable, isNew, activeFloors, floorId]);

  const sectionsForFloor = React.useMemo(
    () => (data?.sections ?? []).filter((s) => !s.deletedAt && s.floorId === floorId),
    [data?.sections, floorId]
  );

  const markDirty = () => setIsDirty(true);

  const activeQr = existingTable ? data?.activeQrByTableId[existingTable.id] : undefined;
  const qrToken = activeQr?.token ?? existingTable?.qrToken ?? '';

  const publicQrUrl = React.useMemo(() => {
    if (!qrToken) return '';
    try {
      return buildPublicTableQrUrl(qrToken, import.meta.env);
    } catch {
      return `/q/${qrToken}`;
    }
  }, [qrToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = restaurantTableFormSchema.safeParse({
      id: existingTable?.id ?? null,
      floorId,
      sectionId: sectionId || null,
      tableCode,
      displayName,
      capacity,
      shape,
      positionX,
      positionY,
      width,
      height,
      rotationDeg,
      displayOrder: existingTable?.displayOrder ?? 0,
      notes,
      status,
      isActive,
    });

    if (!parsed.success) {
      setToast({
        title: 'Invalid table configuration',
        description: parsed.error.issues[0]?.message ?? 'Please review the highlighted fields.',
        tone: 'error',
      });
      return;
    }

    try {
      const saved = (await mutations.saveTable.mutateAsync(parsed.data)) as {
        table?: { id?: string };
      } | null;
      setIsDirty(false);
      setToast({
        title: existingTable ? 'Table updated' : 'Table created with secure QR code',
        tone: 'success',
      });
      if (isNew && saved?.table?.id) {
        navigate(`/tables/${saved.table.id}`, { replace: true });
      }
    } catch (err) {
      setToast({
        title: 'Failed to save table',
        description: err instanceof Error ? err.message : 'Unable to save table.',
        tone: 'error',
      });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <TableStudioHeader title="Table Editor" description="Configure table geometry and QR." />
        <SkeletonLoader className="h-96" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <TableStudioHeader title="Table Editor" description="Configure table geometry and QR." />
        <ErrorState
          title="Unable to load table editor"
          description={error instanceof Error ? error.message : 'Please try again.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  if (!isNew && !existingTable) {
    return (
      <div className="space-y-6">
        <TableStudioHeader title="Table Not Found" description="This table may have been removed." />
        <Button variant="secondary" onClick={() => navigate('/tables')}>
          Back to Table Overview
        </Button>
      </div>
    );
  }

  const selectedFloorName = activeFloors.find((f) => f.id === floorId)?.name ?? null;
  const selectedSection = sectionsForFloor.find((s) => s.id === sectionId);

  return (
    <div className="space-y-6">
      <TableStudioHeader
        title={isNew ? 'Create Dining Table' : `Edit ${existingTable?.displayName ?? 'Table'}`}
        description="Configure floor assignment, seating capacity, shape, status, and secure QR."
        actions={
          <Button
            variant="ghost"
            onClick={() => (isDirty ? setCancelPromptOpen(true) : navigate('/tables'))}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Back to Overview
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Table Information</CardTitle>
              <CardDescription>
                Restaurant-unique table identifier, seating capacity, floor, and dining zone.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Table Identifier *</label>
                  <input
                    type="text"
                    value={tableCode}
                    onChange={(e) => {
                      setTableCode(e.target.value);
                      markDirty();
                    }}
                    placeholder="e.g. T01, VIP-2"
                    disabled={!canManageLayout}
                    required
                    className="h-9 w-full rounded-lg border bg-background px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Display Name *</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      markDirty();
                    }}
                    placeholder="e.g. Window Booth 01"
                    disabled={!canManageLayout}
                    required
                    className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Floor *</label>
                  <select
                    value={floorId}
                    onChange={(e) => {
                      setFloorId(e.target.value);
                      setSectionId('');
                      markDirty();
                    }}
                    disabled={!canManageLayout}
                    required
                    className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    <option value="">Select floor</option>
                    {activeFloors.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">Section</label>
                  <select
                    value={sectionId}
                    onChange={(e) => {
                      setSectionId(e.target.value);
                      markDirty();
                    }}
                    disabled={!canManageLayout}
                    className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    <option value="">No specific section</option>
                    {sectionsForFloor.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">Seating Capacity *</label>
                  <input
                    type="number"
                    value={capacity}
                    onChange={(e) => {
                      setCapacity(Number(e.target.value));
                      markDirty();
                    }}
                    min={1}
                    max={40}
                    disabled={!canManageLayout}
                    required
                    className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Shape</label>
                  <select
                    value={shape}
                    onChange={(e) => {
                      const next = e.target.value as TableShape;
                      setShape(next);
                      const dims = TABLE_SHAPE_DEFAULT_DIMENSIONS[next];
                      setWidth(dims.width);
                      setHeight(dims.height);
                      markDirty();
                    }}
                    disabled={!canManageLayout}
                    className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    {TABLE_SHAPES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">Operational Status</label>
                  <select
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value as TableStatus);
                      markDirty();
                    }}
                    disabled={!canManageLayout}
                    className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    {OPERATIONAL_TABLE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {TABLE_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Staff Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    markDirty();
                  }}
                  rows={2}
                  disabled={!canManageLayout}
                  placeholder="Optional accessibility notes, power outlet access, garden view..."
                  className="w-full rounded-lg border bg-background p-2.5 text-sm"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => {
                    setIsActive(e.target.checked);
                    markDirty();
                  }}
                  disabled={!canManageLayout}
                />
                Table active for seating &amp; QR scans
              </label>

              {canManageLayout ? (
                <div className="flex justify-end gap-2 pt-2 border-t">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => (isDirty ? setCancelPromptOpen(true) : navigate('/tables'))}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={mutations.saveTable.isPending}>
                    <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    {mutations.saveTable.isPending
                      ? 'Saving...'
                      : isNew
                        ? 'Create Table'
                        : 'Save Changes'}
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </form>

        {/* Right Live Visual + QR Preview */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Shape &amp; Floor Preview</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-4">
              <div
                style={{
                  width: Math.min(200, Math.max(72, width)),
                  height: Math.min(140, Math.max(64, height)),
                }}
              >
                <TableShapeVisual
                  tableCode={tableCode || 'T01'}
                  displayName={displayName || 'New Table'}
                  capacity={capacity}
                  shape={shape}
                  status={status}
                  rotationDeg={rotationDeg}
                  sectionColorHex={selectedSection?.colorHex}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Floor coordinates ({Math.round(positionX)}, {Math.round(positionY)}) · {width}×
                {height}px · {rotationDeg}°
              </p>
            </CardContent>
          </Card>

          {!isNew && existingTable && publicQrUrl ? (
            <Card>
              <CardHeader>
                <CardTitle>Table QR Code Preview</CardTitle>
                <CardDescription>
                  Token version v{activeQr?.tokenVersion ?? 1} ·{' '}
                  {activeQr?.isActive ? 'Active' : 'Paused'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <QrCodeCardPreview
                  restaurantName={data.restaurant.name}
                  logoUrl={data.restaurant.logoUrl}
                  tableDisplayName={existingTable.displayName}
                  tableCode={existingTable.tableCode}
                  floorName={selectedFloorName}
                  sectionName={selectedSection?.name}
                  qrUrl={publicQrUrl}
                  settings={data.qrCardSettings}
                />

                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      void navigator.clipboard.writeText(publicQrUrl);
                      setToast({ title: 'Public QR URL copied', tone: 'success' });
                    }}
                  >
                    <Copy className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    Copy Link
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      void downloadSingleQrPng(
                        {
                          tableId: existingTable.id,
                          tableCode: existingTable.tableCode,
                          displayName: existingTable.displayName,
                          floorName: selectedFloorName,
                          sectionName: selectedSection?.name,
                          qrUrl: publicQrUrl,
                        },
                        {
                          restaurantName: data.restaurant.name,
                          logoUrl: data.restaurant.logoUrl,
                          settings: data.qrCardSettings,
                        }
                      )
                    }
                  >
                    <Download className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    PNG
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      void downloadSingleQrSvg({
                        tableId: existingTable.id,
                        tableCode: existingTable.tableCode,
                        displayName: existingTable.displayName,
                        qrUrl: publicQrUrl,
                      })
                    }
                  >
                    SVG
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      void downloadSingleQrPdf(
                        {
                          tableId: existingTable.id,
                          tableCode: existingTable.tableCode,
                          displayName: existingTable.displayName,
                          floorName: selectedFloorName,
                          sectionName: selectedSection?.name,
                          qrUrl: publicQrUrl,
                        },
                        {
                          restaurantName: data.restaurant.name,
                          logoUrl: data.restaurant.logoUrl,
                          settings: data.qrCardSettings,
                        }
                      )
                    }
                  >
                    PDF
                  </Button>
                  {canManageQr ? (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setRegenConfirmOpen(true)}
                    >
                      <RefreshCw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Regenerate
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={regenConfirmOpen}
        onClose={() => setRegenConfirmOpen(false)}
        title="Regenerate Table QR Token?"
        description="Existing printed QR cards for this table will immediately stop working after regeneration. Customers scanning old cards will be notified to scan the updated card."
        confirmLabel="Regenerate Token"
        destructive
        onConfirm={() => {
          if (!existingTable) return;
          void mutations.regenerateQr
            .mutateAsync({ tableId: existingTable.id, reason: 'Regenerated from table editor' })
            .then(() => {
              setRegenConfirmOpen(false);
              setToast({
                title: 'New high-entropy QR token issued',
                description: 'Previous token has been invalidated.',
                tone: 'success',
              });
            });
        }}
      />

      <UnsavedChangesDialog
        open={cancelPromptOpen}
        onCancel={() => setCancelPromptOpen(false)}
        onConfirmLeave={() => {
          setCancelPromptOpen(false);
          navigate('/tables');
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
