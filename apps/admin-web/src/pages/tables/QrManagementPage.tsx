import * as React from 'react';
import {
  CheckSquare,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  FileText,
  PauseCircle,
  PlayCircle,
  Printer,
  QrCode,
  RefreshCw,
  Search,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import {
  buildPublicTableQrUrl,
  resolveCustomerAppBaseUrl,
} from '@restropilot/config';
import { hasPermission } from '@restropilot/permissions';
import type { RestaurantTableRecord } from '@restropilot/types';
import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  QrCodeCardPreview,
  ResponsiveModal,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { TableStudioHeader } from '../../components/tables/TableStudioHeader';
import { useDebouncedValue } from '../../hooks/useMenuData';
import { useTableMutations, useTableStudioBundle } from '../../hooks/useTableData';
import {
  type BrandedQrRenderContext,
  type PrintableTableQrItem,
  downloadBulkA4QrPdf,
  downloadBulkQrZip,
  downloadSingleQrPdf,
  downloadSingleQrPng,
  downloadSingleQrSvg,
} from '../../services/qrExportService';

export function QrManagementPage() {
  const permissions = usePermissions();
  const canManageQr = hasPermission(permissions, 'table.qr.manage');
  const { data, isLoading, error, refetch } = useTableStudioBundle();
  const mutations = useTableMutations();

  const [searchInput, setSearchInput] = React.useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 250);
  const [floorFilter, setFloorFilter] = React.useState('ALL');
  const [stateFilter, setStateFilter] = React.useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);

  const [previewTable, setPreviewTable] = React.useState<RestaurantTableRecord | null>(null);
  const [regenTarget, setRegenTarget] = React.useState<RestaurantTableRecord | null>(null);
  const [printPreviewOpen, setPrintPreviewOpen] = React.useState(false);
  const [exportBusy, setExportBusy] = React.useState(false);
  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  const urlResolution = React.useMemo(
    () =>
      resolveCustomerAppBaseUrl(
        import.meta.env,
        typeof window !== 'undefined' ? window.location.origin : undefined
      ),
    []
  );

  const activeFloors = React.useMemo(
    () => (data?.floors ?? []).filter((f) => !f.deletedAt),
    [data?.floors]
  );
  const floorMap = React.useMemo(
    () => new Map(activeFloors.map((f) => [f.id, f.name])),
    [activeFloors]
  );
  const sectionMap = React.useMemo(
    () => new Map((data?.sections ?? []).map((s) => [s.id, s.name])),
    [data?.sections]
  );

  const activeTables = React.useMemo(
    () => (data?.tables ?? []).filter((t) => !t.deletedAt),
    [data?.tables]
  );

  const filteredTables = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return activeTables.filter((t) => {
      if (floorFilter !== 'ALL' && t.floorId !== floorFilter) return false;
      const qr = data?.activeQrByTableId[t.id];
      if (stateFilter === 'ACTIVE' && !qr?.isActive) return false;
      if (stateFilter === 'INACTIVE' && qr?.isActive) return false;
      if (q) {
        const hay = `${t.tableCode} ${t.displayName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeTables, floorFilter, stateFilter, debouncedSearch, data?.activeQrByTableId]);

  const buildQrLink = (token: string) => {
    try {
      return buildPublicTableQrUrl(
        token,
        import.meta.env,
        typeof window !== 'undefined' ? window.location.origin : undefined
      );
    } catch {
      return `/q/${token}`;
    }
  };

  const renderContext: BrandedQrRenderContext | null = data
    ? {
        restaurantName: data.restaurant.name,
        logoUrl: data.restaurant.logoUrl,
        settings: data.qrCardSettings,
      }
    : null;

  const toPrintableItems = (tablesList: RestaurantTableRecord[]): PrintableTableQrItem[] => {
    const out: PrintableTableQrItem[] = [];
    for (const tbl of tablesList) {
      const qr = data?.activeQrByTableId[tbl.id];
      if (!qr) continue;
      out.push({
        tableId: tbl.id,
        tableCode: tbl.tableCode,
        displayName: tbl.displayName,
        floorName: (tbl.floorId ? floorMap.get(tbl.floorId) : tbl.floorName) ?? null,
        sectionName: tbl.sectionId ? (sectionMap.get(tbl.sectionId) ?? null) : null,
        qrUrl: buildQrLink(qr.token),
      });
    }
    return out;
  };

  const targetTablesForBulk = React.useMemo(() => {
    const baseList =
      selectedIds.length > 0
        ? filteredTables.filter((t) => selectedIds.includes(t.id))
        : filteredTables;
    return baseList;
  }, [filteredTables, selectedIds]);

  const handleBulkExport = async (mode: 'pdf' | 'zip') => {
    if (!renderContext) return;
    const printable = toPrintableItems(targetTablesForBulk);
    if (printable.length === 0) {
      setToast({
        title: 'No active QR codes selected',
        description: 'Activate or generate QR codes before exporting printable sheets.',
        tone: 'error',
      });
      return;
    }

    setExportBusy(true);
    try {
      if (mode === 'pdf') {
        await downloadBulkA4QrPdf(printable, renderContext);
      } else {
        await downloadBulkQrZip(printable, renderContext);
      }
      setToast({
        title:
          mode === 'pdf'
            ? `Exported A4 sheet (${printable.length} QR cards)`
            : `Downloaded ZIP (${printable.length} tables)`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Export failed',
        description: err instanceof Error ? err.message : 'Unable to generate export.',
        tone: 'error',
      });
    } finally {
      setExportBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <TableStudioHeader
          title="QR Management Studio"
          description="Generate, preview, rotate, and batch-export scannable table QR cards."
        />
        <SkeletonLoader className="h-96" />
      </div>
    );
  }

  if (error || !data || !renderContext) {
    return (
      <div className="space-y-6">
        <TableStudioHeader
          title="QR Management Studio"
          description="Manage opaque high-entropy table QR tokens."
        />
        <ErrorState
          title="Unable to load QR Studio"
          description={error instanceof Error ? error.message : 'Try again.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const allFilteredSelected =
    filteredTables.length > 0 && filteredTables.every((t) => selectedIds.includes(t.id));

  const printableTargetItems = toPrintableItems(targetTablesForBulk);

  return (
    <div className="space-y-6">
      <TableStudioHeader
        title="QR Management Studio"
        description="Manage opaque table tokens, inspect scan telemetry, and export print-ready A4 cards."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageQr ? (
              <Button
                variant="secondary"
                onClick={() =>
                  void mutations.bulkGenerateQrs
                    .mutateAsync({ tableIds: selectedIds.length > 0 ? selectedIds : null })
                    .then((res) => {
                      const count = (res as { generatedCount?: number } | null)?.generatedCount ?? 0;
                      setToast({
                        title:
                          count > 0
                            ? `Generated ${count} missing QR token(s)`
                            : 'All selected active tables already have active QR codes',
                        tone: 'success',
                      });
                    })
                }
                disabled={mutations.bulkGenerateQrs.isPending}
              >
                <QrCode className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Generate Missing QRs
              </Button>
            ) : null}
            <Button
              variant="secondary"
              disabled={printableTargetItems.length === 0}
              onClick={() => setPrintPreviewOpen(true)}
            >
              <Printer className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Print Preview
            </Button>
            <Button
              variant="secondary"
              disabled={exportBusy || printableTargetItems.length === 0}
              onClick={() => void handleBulkExport('zip')}
            >
              <FileArchive className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Bulk ZIP
            </Button>
            <Button
              disabled={exportBusy || printableTargetItems.length === 0}
              onClick={() => void handleBulkExport('pdf')}
            >
              <FileText className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Bulk A4 PDF
            </Button>
          </div>
        }
      />

      {urlResolution.error ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
          <strong>Production QR URL Configuration Required:</strong> {urlResolution.error}
        </div>
      ) : (
        <div className="rounded-xl border bg-card px-4 py-2.5 text-xs text-muted-foreground">
          Public Customer QR Origin:{' '}
          <span className="font-mono font-semibold text-foreground">
            {urlResolution.baseUrl}/q/&lt;opaque-token&gt;
          </span>
        </div>
      )}

      {/* Filter & Bulk Selection */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search table..."
                  aria-label="Search QR tables"
                  className="h-9 w-full rounded-lg border bg-background pl-9 pr-3 text-sm"
                />
              </div>
              <select
                value={floorFilter}
                onChange={(e) => setFloorFilter(e.target.value)}
                className="h-9 rounded-lg border bg-background px-3 text-sm"
              >
                <option value="ALL">All Floors</option>
                {activeFloors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <select
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
                className="h-9 rounded-lg border bg-background px-3 text-sm"
              >
                <option value="ALL">All QR States</option>
                <option value="ACTIVE">Active QRs</option>
                <option value="INACTIVE">Paused / Missing QRs</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() =>
                setSelectedIds(allFilteredSelected ? [] : filteredTables.map((t) => t.id))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-semibold hover:border-primary"
            >
              <CheckSquare className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {allFilteredSelected
                ? 'Clear Selection'
                : `Select All (${filteredTables.length})`}
            </button>
          </div>
        </CardContent>
      </Card>

      {filteredTables.length === 0 ? (
        <EmptyState
          title="No tables found"
          description="Create tables in Table Overview to generate secure table QR codes."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTables.map((table) => {
            const activeQr = data.activeQrByTableId[table.id];
            const latestQr = data.latestQrByTableId[table.id];
            const floorName = (table.floorId ? floorMap.get(table.floorId) : table.floorName) ?? '';
            const sectionName = table.sectionId ? (sectionMap.get(table.sectionId) ?? '') : '';
            const tokenToShow = activeQr?.token ?? latestQr?.token ?? table.qrToken;
            const qrUrl = buildQrLink(tokenToShow);
            const isSelected = selectedIds.includes(table.id);

            return (
              <Card key={table.id} className={isSelected ? 'border-primary ring-1 ring-primary' : ''}>
                <CardContent className="pt-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(table.id)
                              ? prev.filter((id) => id !== table.id)
                              : [...prev, table.id]
                          )
                        }
                      />
                      <div>
                        <p className="font-heading text-sm font-bold">{table.displayName}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {table.tableCode} · {floorName}
                          {sectionName ? ` · ${sectionName}` : ''}
                        </p>
                      </div>
                    </label>

                    <StatusBadge
                      label={
                        activeQr
                          ? `Active v${activeQr.tokenVersion}`
                          : latestQr?.deactivationReason === 'REGENERATED'
                            ? 'Pending New'
                            : 'Paused'
                      }
                      tone={activeQr ? 'success' : 'warning'}
                    />
                  </div>

                  <div className="rounded-lg border bg-muted/30 p-2.5 text-xs space-y-1">
                    <p className="truncate font-mono text-[11px] text-muted-foreground" title={qrUrl}>
                      {qrUrl}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Scans: <strong className="text-foreground">{activeQr?.scanCount ?? latestQr?.scanCount ?? 0}</strong>
                      {latestQr?.lastScannedAt
                        ? ` · Last ${new Date(latestQr.lastScannedAt).toLocaleDateString()}`
                        : ' · Not scanned yet'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setPreviewTable(table)}
                    >
                      <Eye className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Preview
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        void navigator.clipboard.writeText(qrUrl);
                        setToast({ title: `Copied ${table.tableCode} link`, tone: 'success' });
                      }}
                    >
                      <Copy className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={!activeQr}
                      onClick={() =>
                        void downloadSingleQrPng(
                          {
                            tableId: table.id,
                            tableCode: table.tableCode,
                            displayName: table.displayName,
                            floorName,
                            sectionName,
                            qrUrl,
                          },
                          renderContext
                        )
                      }
                    >
                      <Download className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      PNG
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={!activeQr}
                      onClick={() =>
                        void downloadSingleQrSvg({
                          tableId: table.id,
                          tableCode: table.tableCode,
                          displayName: table.displayName,
                          qrUrl,
                        })
                      }
                    >
                      SVG
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={!activeQr}
                      onClick={() =>
                        void downloadSingleQrPdf(
                          {
                            tableId: table.id,
                            tableCode: table.tableCode,
                            displayName: table.displayName,
                            floorName,
                            sectionName,
                            qrUrl,
                          },
                          renderContext
                        )
                      }
                    >
                      PDF
                    </Button>
                  </div>

                  {canManageQr ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          void mutations.setQrActive
                            .mutateAsync({
                              tableId: table.id,
                              isActive: !activeQr,
                              reason: activeQr ? 'Paused from QR studio' : 'Reactivated from QR studio',
                            })
                            .then(() =>
                              setToast({
                                title: activeQr
                                  ? `${table.displayName} QR paused`
                                  : `${table.displayName} QR active`,
                                tone: 'info',
                              })
                            )
                        }
                      >
                        {activeQr ? (
                          <>
                            <PauseCircle className="mr-1 h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                            Deactivate
                          </>
                        ) : (
                          <>
                            <PlayCircle className="mr-1 h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            Reactivate
                          </>
                        )}
                      </Button>

                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setRegenTarget(table)}
                      >
                        <RefreshCw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                        Regenerate
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      <ResponsiveModal
        open={Boolean(previewTable)}
        onClose={() => setPreviewTable(null)}
        title={`QR Preview — ${previewTable?.displayName ?? ''}`}
        description="Customers scanning this code will be routed directly to your table welcome landing page."
      >
        {previewTable ? (
          <div className="space-y-4">
            <QrCodeCardPreview
              restaurantName={data.restaurant.name}
              logoUrl={data.restaurant.logoUrl}
              tableDisplayName={previewTable.displayName}
              tableCode={previewTable.tableCode}
              floorName={previewTable.floorId ? floorMap.get(previewTable.floorId) : previewTable.floorName}
              sectionName={previewTable.sectionId ? sectionMap.get(previewTable.sectionId) : null}
              qrUrl={buildQrLink(
                data.activeQrByTableId[previewTable.id]?.token ?? previewTable.qrToken
              )}
              settings={data.qrCardSettings}
            />
            <div className="flex justify-center">
              <a
                href={buildQrLink(
                  data.activeQrByTableId[previewTable.id]?.token ?? previewTable.qrToken
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                Open Public Customer Route
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : null}
      </ResponsiveModal>

      {/* Printable Sheet Preview Modal */}
      <ResponsiveModal
        open={printPreviewOpen}
        onClose={() => setPrintPreviewOpen(false)}
        title={`Print Preview (${printableTargetItems.length} QR Cards)`}
        description="Printable layout matching your active QR Card Designer preset."
      >
        <div className="space-y-4">
          <div className="flex justify-end gap-2 print:hidden">
            <Button variant="secondary" onClick={() => void handleBulkExport('pdf')}>
              Download A4 PDF
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Print Now
            </Button>
          </div>
          <div className="grid max-h-[65vh] gap-4 overflow-y-auto p-2 sm:grid-cols-2 print:max-h-none print:grid-cols-2 print:overflow-visible">
            {printableTargetItems.map((item) => (
              <QrCodeCardPreview
                key={item.tableId}
                restaurantName={data.restaurant.name}
                logoUrl={data.restaurant.logoUrl}
                tableDisplayName={item.displayName}
                tableCode={item.tableCode}
                floorName={item.floorName}
                sectionName={item.sectionName}
                qrUrl={item.qrUrl}
                settings={data.qrCardSettings}
              />
            ))}
          </div>
        </div>
      </ResponsiveModal>

      {/* Token Regeneration Warning Confirmation */}
      <ConfirmDialog
        open={Boolean(regenTarget)}
        onClose={() => setRegenTarget(null)}
        title={`Regenerate QR Code for ${regenTarget?.displayName ?? 'Table'}?`}
        description="WARNING: Existing printed QR cards for this table will stop working immediately after token regeneration. Reprint or replace table cards once confirmed."
        confirmLabel="Invalidate Old & Regenerate"
        destructive
        onConfirm={() => {
          if (!regenTarget) return;
          void mutations.regenerateQr
            .mutateAsync({
              tableId: regenTarget.id,
              reason: 'Security rotation via QR Management Studio',
            })
            .then(() => {
              setToast({
                title: `New QR issued for ${regenTarget.displayName}`,
                description: 'Previous printed token has been permanently revoked.',
                tone: 'success',
              });
              setRegenTarget(null);
            })
            .catch((err: unknown) => {
              setToast({
                title: 'Regeneration failed',
                description: err instanceof Error ? err.message : 'Unable to regenerate QR.',
                tone: 'error',
              });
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
