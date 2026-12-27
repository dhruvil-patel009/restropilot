import * as React from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  ClipboardCheck,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  INVENTORY_WASTAGE_REASONS,
  type InventoryConsumptionRecord,
  type InventoryWastageReason,
  type StockMovementType,
} from '@restropilot/types';
import {
  BentoCard,
  Button,
  DataTable,
  ErrorState,
  InventoryCountStatusBadge,
  SearchInput,
  SegmentedControl,
  SkeletonLoader,
  StatusBadge,
  StockMovementTypeBadge,
  Toast,
} from '@restropilot/ui';
import { convertInventoryUnit, formatCurrencyFromPaise } from '@restropilot/utils';
import {
  useInventoryCommandBundle,
  useInventoryMutations,
} from '../../hooks/useInventoryData';
import { InventoryStudioHeader } from '../../components/inventory/InventoryStudioHeader';
import { LabeledInput, SelectControl } from '../../components/inventory/LabeledInput';

export interface StockOperationsPageProps {
  restaurantName: string;
  currency: string;
}

export function StockOperationsPage({
  restaurantName,
  currency,
}: StockOperationsPageProps) {
  const permissions = usePermissions();
  const canAdjust =
    hasPermission(permissions, 'inventory.adjust') ||
    hasPermission(permissions, 'inventory.manage');
  const canTransfer = canAdjust;
  const canWastage =
    hasPermission(permissions, 'inventory.wastage.manage') || canAdjust;
  const canAudit =
    hasPermission(permissions, 'inventory.audit.manage') || canAdjust;

  const { data: bundle, isLoading, error, refetch, realtimeState } =
    useInventoryCommandBundle();
  const mutations = useInventoryMutations();

  const [tab, setTab] = React.useState<
    'move' | 'transfer' | 'wastage' | 'audit' | 'consumptions' | 'ledger'
  >('move');

  const [movItemId, setMovItemId] = React.useState('');
  const [movType, setMovType] = React.useState<StockMovementType>('IN');
  const [movQty, setMovQty] = React.useState('1');
  const [movUnitId, setMovUnitId] = React.useState('');
  const [movLocId, setMovLocId] = React.useState('');
  const [movCostRupees, setMovCostRupees] = React.useState('');
  const [movReason, setMovReason] = React.useState('');

  const [trItemId, setTrItemId] = React.useState('');
  const [trFromLocId, setTrFromLocId] = React.useState('');
  const [trToLocId, setTrToLocId] = React.useState('');
  const [trQty, setTrQty] = React.useState('1');
  const [trReason, setTrReason] = React.useState('');

  const [wasteItemId, setWasteItemId] = React.useState('');
  const [wasteBatchId, setWasteBatchId] = React.useState('');
  const [wasteLocId, setWasteLocId] = React.useState('');
  const [wasteQty, setWasteQty] = React.useState('1');
  const [wasteReason, setWasteReason] =
    React.useState<InventoryWastageReason>('SPOILAGE');
  const [wasteAlreadyConsumed, setWasteAlreadyConsumed] = React.useState(false);
  const [wasteNotes, setWasteNotes] = React.useState('');

  const [auditLocId, setAuditLocId] = React.useState('');
  const [auditNotes, setAuditNotes] = React.useState('');
  const [auditSubmitNow, setAuditSubmitNow] = React.useState(true);
  const [auditCounts, setAuditCounts] = React.useState<Record<string, string>>({});

  const [ledgerSearch, setLedgerSearch] = React.useState('');
  const [reverseReason, setReverseReason] = React.useState('');

  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    tone: 'success' | 'error';
  } | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <InventoryStudioHeader
          restaurantName={restaurantName}
          title="Stock Movements, Audits & Wastage"
          description="Record Stock IN/OUT, location transfers, cycle counts, wastage logs, and consumption reversals."
          realtimeState={realtimeState}
        />
        <SkeletonLoader className="h-72 w-full" />
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="space-y-6">
        <InventoryStudioHeader
          restaurantName={restaurantName}
          title="Stock Movements, Audits & Wastage"
          description="Record Stock IN/OUT, location transfers, cycle counts, wastage logs, and consumption reversals."
          realtimeState={realtimeState}
        />
        <ErrorState
          title="Failed to load stock operations"
          description={error instanceof Error ? error.message : 'Unable to reach Supabase.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const activeItems = bundle.items.filter((i) => i.isActive && !i.deletedAt);
  const activeLocs = bundle.locations.filter((l) => l.isActive && !l.deletedAt);
  const itemsById = new Map(bundle.items.map((i) => [i.id, i]));
  const locsById = new Map(bundle.locations.map((l) => [l.id, l]));
  const unitsById = new Map(bundle.units.map((u) => [u.id, u]));

  const selectedMovItem = activeItems.find((i) => i.id === movItemId);
  const selectedMovUnit = unitsById.get(movUnitId || selectedMovItem?.baseUnitId || '');
  const selectedMovBaseUnit = unitsById.get(selectedMovItem?.baseUnitId ?? '');
  const conversionPreview =
    selectedMovItem && selectedMovUnit && selectedMovBaseUnit && Number(movQty) > 0
      ? convertInventoryUnit({
          quantity: Math.abs(Number(movQty)),
          fromUnit: selectedMovUnit,
          toUnit: selectedMovBaseUnit,
          itemConversions: bundle.itemConversions.filter(
            (c) => c.inventoryItemId === selectedMovItem.id
          ),
        })
      : null;

  const filteredLedger = bundle.movements.filter((mov) => {
    if (!ledgerSearch.trim()) return true;
    const item = itemsById.get(mov.inventoryItemId);
    return `${item?.name ?? ''} ${item?.sku ?? ''} ${mov.movementType} ${mov.reason ?? ''}`
      .toLowerCase()
      .includes(ledgerSearch.trim().toLowerCase());
  });

  const handleManualMovement = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!movItemId) return;
    const qty = Number(movQty);
    try {
      if (movType === 'ADJUSTMENT') {
        await mutations.adjustStockSigned.mutateAsync({
          inventoryItemId: movItemId,
          signedDelta: qty,
          locationId: movLocId || null,
          reason: movReason.trim() || 'Stock adjustment',
        });
      } else {
        await mutations.recordMovement.mutateAsync({
          inventoryItemId: movItemId,
          movementType: movType,
          quantity: Math.abs(qty),
          unitId: movUnitId || selectedMovItem?.baseUnitId || null,
          locationId: movLocId || selectedMovItem?.defaultLocationId || null,
          unitCostPaise:
            movCostRupees.trim() !== '' ? Math.round(Number(movCostRupees) * 100) : null,
          reason: movReason.trim() || 'Manual stock operation',
        });
      }
      setMovReason('');
      setToast({ title: 'Movement recorded cleanly', tone: 'success' });
    } catch (err) {
      setToast({
        title: 'Movement rejected',
        description: err instanceof Error ? err.message : 'Check unit or available balance.',
        tone: 'error',
      });
    }
  };

  const handleTransfer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (trFromLocId === trToLocId) {
      setToast({ title: 'Source and destination locations must differ', tone: 'error' });
      return;
    }
    try {
      await mutations.transferStock.mutateAsync({
        inventoryItemId: trItemId,
        fromLocationId: trFromLocId,
        toLocationId: trToLocId,
        quantity: Number(trQty),
        reason: trReason.trim() || 'Location stock transfer',
      });
      setTrReason('');
      setToast({
        title: 'Atomic location transfer complete',
        description: 'Total restaurant stock unchanged.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Transfer failed',
        description: err instanceof Error ? err.message : 'Insufficient balance at source.',
        tone: 'error',
      });
    }
  };

  const handleWastageSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await mutations.recordWastage.mutateAsync({
        inventoryItemId: wasteItemId,
        batchId: wasteBatchId || null,
        locationId: wasteLocId || null,
        quantity: Number(wasteQty),
        reason: wasteReason,
        notes: wasteNotes.trim() || null,
        alreadyConsumedInPrep: wasteAlreadyConsumed,
      });
      setWasteNotes('');
      setToast({ title: 'Wastage logged', tone: 'success' });
    } catch (err) {
      setToast({
        title: 'Wastage failed',
        description: err instanceof Error ? err.message : 'Check balance',
        tone: 'error',
      });
    }
  };

  const handleCreateStockCount = async (event: React.FormEvent) => {
    event.preventDefault();
    const lines = activeItems
      .filter((item) => auditCounts[item.id] !== undefined && auditCounts[item.id] !== '')
      .map((item) => ({
        inventoryItemId: item.id,
        countedQuantity: Number(auditCounts[item.id]),
        adjustmentReason: auditNotes.trim() || 'Physical cycle count',
      }));
    if (lines.length === 0) {
      setToast({ title: 'Enter counted quantities for at least one ingredient', tone: 'error' });
      return;
    }
    try {
      await mutations.createStockCount.mutateAsync({
        locationId: auditLocId || null,
        notes: auditNotes.trim() || null,
        items: lines,
        submitForApproval: auditSubmitNow,
      });
      setAuditCounts({});
      setAuditNotes('');
      setToast({ title: 'Physical stock count recorded', tone: 'success' });
    } catch (err) {
      setToast({
        title: 'Audit creation failed',
        description: err instanceof Error ? err.message : 'Error',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <InventoryStudioHeader
        restaurantName={restaurantName}
        title="Stock Movements, Audits & Wastage"
        description="Execute Stock IN/OUT, atomic location transfers, cycle counts, wastage logs, and order consumption reversals."
        realtimeState={realtimeState}
      />

      <SegmentedControl
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
        options={[
          { value: 'move', label: 'Stock IN / OUT' },
          { value: 'transfer', label: 'Location Transfer' },
          { value: 'wastage', label: `Wastage (${bundle.wastage.length})` },
          { value: 'audit', label: `Physical Audits (${bundle.stockCounts.length})` },
          { value: 'consumptions', label: `Auto Consumptions (${bundle.consumptions.length})` },
          { value: 'ledger', label: 'Ledger' },
        ]}
      />

      {tab === 'move' ? (
        <BentoCard
          title="Manual Stock Movement"
          description="Weight-to-Volume conversions are rejected unless explicitly verified per ingredient."
        >
          <form onSubmit={(e) => void handleManualMovement(e)} className="grid gap-4 sm:grid-cols-2">
            <SelectControl
              label="Ingredient / Supply"
              value={movItemId}
              onChange={(id) => {
                setMovItemId(id);
                const found = activeItems.find((i) => i.id === id);
                if (found?.baseUnitId) setMovUnitId(found.baseUnitId);
                if (found?.defaultLocationId) setMovLocId(found.defaultLocationId);
              }}
              options={[
                { value: '', label: 'Select ingredient…' },
                ...activeItems.map((i) => ({
                  value: i.id,
                  label: `${i.name} (${i.currentQuantity} ${i.unit})`,
                })),
              ]}
            />
            <SelectControl
              label="Movement Type"
              value={movType}
              onChange={(v) => setMovType(v as StockMovementType)}
              options={[
                { value: 'IN', label: 'Direct Stock IN (Purchase)' },
                { value: 'OUT', label: 'Manual Stock OUT' },
                { value: 'OPENING_STOCK', label: 'Opening Stock IN' },
                { value: 'SUPPLIER_RETURN', label: 'Supplier Return OUT' },
                { value: 'ADJUSTMENT', label: 'Signed Adjustment (+/- Base Unit)' },
              ]}
            />
            <LabeledInput
              label={movType === 'ADJUSTMENT' ? 'Signed Delta (+/-)' : 'Quantity'}
              type="number"
              step="0.001"
              value={movQty}
              onChange={(e) => setMovQty(e.target.value)}
              hint={
                conversionPreview
                  ? conversionPreview.ok
                    ? `Converts to ${conversionPreview.convertedQuantity} ${selectedMovBaseUnit?.code}`
                    : `Blocked: ${conversionPreview.error}`
                  : undefined
              }
            />
            <SelectControl
              label="Input Unit"
              value={movUnitId}
              onChange={setMovUnitId}
              options={bundle.units.map((u) => ({
                value: u.id,
                label: `${u.name} (${u.code}) [${u.unitFamily}]`,
              }))}
            />
            <SelectControl
              label="Storage Location"
              value={movLocId}
              onChange={setMovLocId}
              options={activeLocs.map((l) => ({ value: l.id, label: l.name }))}
            />
            {bundle.hasSensitiveCostingAccess ? (
              <LabeledInput
                label={`Unit Cost (${currency})`}
                type="number"
                step="0.01"
                value={movCostRupees}
                onChange={(e) => setMovCostRupees(e.target.value)}
              />
            ) : (
              <div />
            )}
            <div className="sm:col-span-2">
              <LabeledInput
                label="Reason / Audit Note"
                value={movReason}
                onChange={(e) => setMovReason(e.target.value)}
                required
                placeholder="Explain purpose of manual stock change"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" disabled={!canAdjust || !movItemId}>
                Record Movement
              </Button>
            </div>
          </form>
        </BentoCard>
      ) : null}

      {tab === 'transfer' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <BentoCard
              title="Atomic Location Transfer"
              description="Moves stock across zones via linked TRANSFER_OUT and TRANSFER_IN ledger entries."
            >
              <form onSubmit={(e) => void handleTransfer(e)} className="space-y-3">
                <SelectControl
                  label="Ingredient"
                  value={trItemId}
                  onChange={setTrItemId}
                  options={[
                    { value: '', label: 'Select ingredient…' },
                    ...activeItems.map((i) => ({ value: i.id, label: `${i.name} (${i.unit})` })),
                  ]}
                />
                <div className="grid grid-cols-2 gap-3">
                  <SelectControl
                    label="From Location"
                    value={trFromLocId}
                    onChange={setTrFromLocId}
                    options={[
                      { value: '', label: 'Source…' },
                      ...activeLocs.map((l) => ({ value: l.id, label: l.name })),
                    ]}
                  />
                  <SelectControl
                    label="To Location"
                    value={trToLocId}
                    onChange={setTrToLocId}
                    options={[
                      { value: '', label: 'Destination…' },
                      ...activeLocs.map((l) => ({ value: l.id, label: l.name })),
                    ]}
                  />
                </div>
                <LabeledInput
                  label="Transfer Quantity (Base Unit)"
                  type="number"
                  step="0.001"
                  value={trQty}
                  onChange={(e) => setTrQty(e.target.value)}
                  required
                />
                <LabeledInput
                  label="Transfer Reason"
                  value={trReason}
                  onChange={(e) => setTrReason(e.target.value)}
                  placeholder="Morning kitchen prep replenishment"
                />
                <Button
                  type="submit"
                  disabled={!canTransfer || !trItemId || !trFromLocId || !trToLocId}
                >
                  <ArrowLeftRight className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Execute Transfer
                </Button>
              </form>
            </BentoCard>
          </div>
          <div className="lg:col-span-7">
            <DataTable
              rows={bundle.stockBalances}
              rowKey={(row) => row.id}
              emptyMessage="No location-level balances recorded yet."
              columns={[
                {
                  key: 'item',
                  header: 'Ingredient',
                  render: (row) => (
                    <span className="font-semibold">
                      {itemsById.get(row.inventoryItemId)?.name ?? 'Ingredient'}
                    </span>
                  ),
                },
                {
                  key: 'loc',
                  header: 'Storage Zone',
                  render: (row) => locsById.get(row.locationId)?.name ?? 'Zone',
                },
                {
                  key: 'bal',
                  header: 'On Hand',
                  align: 'right',
                  render: (row) => {
                    const item = itemsById.get(row.inventoryItemId);
                    return `${row.onHandQuantity} ${item?.unit ?? ''}`;
                  },
                },
              ]}
            />
          </div>
        </div>
      ) : null}

      {tab === 'wastage' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <BentoCard
              title="Log Inventory Wastage"
              description="Tracks expired, damaged, spoiled, or prep-wasted food cost."
            >
              <form onSubmit={(e) => void handleWastageSubmit(e)} className="space-y-3">
                <SelectControl
                  label="Ingredient"
                  value={wasteItemId}
                  onChange={(id) => {
                    setWasteItemId(id);
                    const found = activeItems.find((i) => i.id === id);
                    if (found?.defaultLocationId) setWasteLocId(found.defaultLocationId);
                  }}
                  options={[
                    { value: '', label: 'Select ingredient…' },
                    ...activeItems.map((i) => ({ value: i.id, label: `${i.name} (${i.unit})` })),
                  ]}
                />
                <div className="grid grid-cols-2 gap-3">
                  <LabeledInput
                    label="Quantity Wasted"
                    type="number"
                    step="0.001"
                    value={wasteQty}
                    onChange={(e) => setWasteQty(e.target.value)}
                  />
                  <SelectControl
                    label="Reason"
                    value={wasteReason}
                    onChange={(v) => setWasteReason(v as InventoryWastageReason)}
                    options={INVENTORY_WASTAGE_REASONS.map((r) => ({ value: r, label: r }))}
                  />
                </div>
                <SelectControl
                  label="Batch (Optional)"
                  value={wasteBatchId}
                  onChange={setWasteBatchId}
                  options={[
                    { value: '', label: 'No batch selected' },
                    ...bundle.batches
                      .filter(
                        (b) =>
                          b.inventoryItemId === wasteItemId && b.remainingQuantity > 0
                      )
                      .map((b) => ({
                        value: b.id,
                        label: `${b.batchNumber} (${b.remainingQuantity} rem)`,
                      })),
                  ]}
                />
                <label className="flex items-start gap-2 rounded-lg border border-border/70 bg-muted/40 p-2.5 text-xs">
                  <input
                    type="checkbox"
                    checked={wasteAlreadyConsumed}
                    onChange={(e) => setWasteAlreadyConsumed(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <strong>Already deducted in prep</strong> — records financial waste cost without
                    double-deducting warehouse stock.
                  </span>
                </label>
                <LabeledInput
                  label="Notes"
                  value={wasteNotes}
                  onChange={(e) => setWasteNotes(e.target.value)}
                />
                <Button type="submit" disabled={!canWastage || !wasteItemId}>
                  <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Record Wastage
                </Button>
              </form>
            </BentoCard>
          </div>
          <div className="lg:col-span-7">
            <DataTable
              rows={bundle.wastage}
              rowKey={(row) => row.id}
              emptyMessage="No wastage logs recorded."
              columns={[
                {
                  key: 'item',
                  header: 'Ingredient',
                  render: (row) => itemsById.get(row.inventoryItemId)?.name ?? 'Ingredient',
                },
                {
                  key: 'qty',
                  header: 'Base Qty',
                  align: 'right',
                  render: (row) => `${row.baseQuantity} ${row.unitCode}`,
                },
                {
                  key: 'reason',
                  header: 'Reason',
                  render: (row) => <StatusBadge label={row.reason} tone="warning" />,
                },
                {
                  key: 'cost',
                  header: 'Cost',
                  align: 'right',
                  render: (row) =>
                    bundle.hasSensitiveCostingAccess
                      ? formatCurrencyFromPaise(row.estimatedCostPaise, currency)
                      : 'Restricted',
                },
              ]}
            />
          </div>
        </div>
      ) : null}

      {tab === 'audit' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <BentoCard
              title="New Physical Stock Audit"
              description="Count stock across multiple items; approval checks version snapshots to prevent stale overrides."
            >
              <form onSubmit={(e) => void handleCreateStockCount(e)} className="space-y-3">
                <SelectControl
                  label="Location"
                  value={auditLocId}
                  onChange={setAuditLocId}
                  options={[
                    { value: '', label: 'Primary / Selected Location' },
                    ...activeLocs.map((l) => ({ value: l.id, label: l.name })),
                  ]}
                />
                <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-border/70 p-2.5">
                  {activeItems.slice(0, 20).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{item.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Expected: {item.currentQuantity} {item.unit}
                        </p>
                      </div>
                      <input
                        type="number"
                        step="0.001"
                        placeholder="Count"
                        value={auditCounts[item.id] ?? ''}
                        onChange={(e) =>
                          setAuditCounts((p) => ({ ...p, [item.id]: e.target.value }))
                        }
                        className="w-24 rounded-lg border border-border bg-background px-2 py-1 text-right text-xs"
                      />
                    </div>
                  ))}
                </div>
                <LabeledInput
                  label="Audit Notes"
                  value={auditNotes}
                  onChange={(e) => setAuditNotes(e.target.value)}
                />
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={auditSubmitNow}
                    onChange={(e) => setAuditSubmitNow(e.target.checked)}
                  />
                  Submit immediately for manager approval
                </label>
                <Button type="submit" disabled={!canAudit}>
                  <ClipboardCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Create Stock Audit
                </Button>
              </form>
            </BentoCard>
          </div>
          <div className="lg:col-span-7 space-y-3">
            {bundle.stockCounts.map((cnt) => (
              <BentoCard
                key={cnt.id}
                title={`${cnt.countNumber} (${cnt.items.length} items)`}
                description={cnt.notes ?? 'Cycle stock count'}
                badge={<InventoryCountStatusBadge status={cnt.status} />}
                action={
                  canAudit &&
                  (cnt.status === 'DRAFT' ||
                    cnt.status === 'IN_PROGRESS' ||
                    cnt.status === 'PENDING_APPROVAL') ? (
                    <div className="flex gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          try {
                            await mutations.approveStockCount.mutateAsync({
                              stockCountId: cnt.id,
                              action: 'APPROVE',
                            });
                            setToast({
                              title: 'Audit approved & variance posted',
                              tone: 'success',
                            });
                          } catch (err) {
                            setToast({
                              title: 'Approval conflict or error',
                              description:
                                err instanceof Error ? err.message : 'Stock changed concurrently.',
                              tone: 'error',
                            });
                          }
                        }}
                      >
                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                        Approve & Post Variance
                      </Button>
                    </div>
                  ) : null
                }
              >
                <div className="space-y-1.5 text-xs">
                  {cnt.items.slice(0, 6).map((line) => (
                    <div
                      key={line.id}
                      className="flex justify-between rounded bg-muted/40 px-2.5 py-1.5"
                    >
                      <span>{itemsById.get(line.inventoryItemId)?.name ?? 'Ingredient'}</span>
                      <span className="font-mono">
                        Exp {line.expectedQuantity} → Count {line.countedQuantity} (Var:{' '}
                        {line.varianceQuantity >= 0
                          ? `+${line.varianceQuantity}`
                          : line.varianceQuantity}
                        )
                      </span>
                    </div>
                  ))}
                </div>
              </BentoCard>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'consumptions' ? (
        <BentoCard
          title="Automatic Kitchen Order Consumptions & Reversals"
          description="Idempotent per-(order_item_id, ingredient) deductions triggered on kitchen prep start or order accept."
          action={
            <LabeledInput
              label="Reversal Reason"
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="Required when reversing…"
              className="w-56"
            />
          }
        >
          <DataTable<InventoryConsumptionRecord>
            rows={bundle.consumptions}
            rowKey={(row) => row.id}
            emptyMessage="No order ingredient consumptions recorded yet."
            columns={[
              {
                key: 'item',
                header: 'Ingredient',
                render: (row) => (
                  <div>
                    <p className="font-semibold">
                      {itemsById.get(row.inventoryItemId)?.name ?? 'Ingredient'}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      Order {row.orderId.slice(0, 8)} · v{row.recipeVersion ?? 1}
                    </p>
                  </div>
                ),
              },
              {
                key: 'stage',
                header: 'Stage',
                render: (row) => (
                  <StatusBadge
                    label={row.eventStage}
                    tone={
                      row.eventStage === 'CONSUMED'
                        ? 'success'
                        : row.eventStage === 'REVERSED'
                          ? 'info'
                          : row.eventStage === 'WASTED_AFTER_CANCEL'
                            ? 'error'
                            : 'warning'
                    }
                  />
                ),
              },
              {
                key: 'qty',
                header: 'Consumed / Shortage',
                align: 'right',
                render: (row) => (
                  <span className="font-mono text-xs">
                    {row.consumedBaseQuantity} / req {row.requiredBaseQuantity}{' '}
                    {row.shortageQuantity > 0 ? `(short ${row.shortageQuantity})` : ''}
                  </span>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                align: 'right',
                render: (row) => (
                  <div className="flex justify-end gap-1.5">
                    {canAdjust && row.shortageQuantity > 0 && row.eventStage === 'CONSUMED' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void mutations.retryPendingOrderConsumption.mutateAsync({
                            orderId: row.orderId,
                            orderItemId: row.orderItemId,
                          })
                        }
                      >
                        Retry Shortage
                      </Button>
                    ) : null}
                    {canAdjust && row.eventStage === 'CONSUMED' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          try {
                            await mutations.reverseOrderConsumption.mutateAsync({
                              consumptionId: row.id,
                              reason:
                                reverseReason.trim() || 'Authorized kitchen mistake reversal',
                            });
                            setToast({
                              title: 'Consumption reversed safely',
                              tone: 'success',
                            });
                          } catch (err) {
                            setToast({
                              title: 'Reversal failed',
                              description: err instanceof Error ? err.message : 'Error',
                              tone: 'error',
                            });
                          }
                        }}
                      >
                        <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                        Reverse
                      </Button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        </BentoCard>
      ) : null}

      {tab === 'ledger' ? (
        <BentoCard
          title="Append-Only Stock Movement Ledger"
          action={
            <SearchInput
              value={ledgerSearch}
              onChange={setLedgerSearch}
              placeholder="Search movement ledger…"
              className="w-60"
            />
          }
        >
          <DataTable
            rows={filteredLedger}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'item',
                header: 'Ingredient',
                render: (row) => itemsById.get(row.inventoryItemId)?.name ?? 'Ingredient',
              },
              {
                key: 'type',
                header: 'Type',
                render: (row) => <StockMovementTypeBadge movementType={row.movementType} />,
              },
              {
                key: 'delta',
                header: 'Delta',
                align: 'right',
                render: (row) => (row.quantityDelta >= 0 ? `+${row.quantityDelta}` : row.quantityDelta),
              },
              {
                key: 'after',
                header: 'After',
                align: 'right',
                render: (row) => row.balanceAfter,
              },
              {
                key: 'reason',
                header: 'Reason',
                render: (row) => row.reason ?? '—',
              },
            ]}
          />
        </BentoCard>
      ) : null}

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
