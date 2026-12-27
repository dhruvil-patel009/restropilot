import * as React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Flame,
  IndianRupee,
  RefreshCw,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type {
  InventoryAlertRecord,
  StockMovementRecord,
} from '@restropilot/types';
import {
  BentoCard,
  BentoGrid,
  Button,
  ChartCard,
  DataTable,
  EmptyState,
  ErrorState,
  InventoryAlertStatusBadge,
  OrbitBarChart,
  OrbitDonutChart,
  PurchaseOrderStatusBadge,
  SearchInput,
  SkeletonLoader,
  StatCard,
  StockMovementTypeBadge,
  Toast,
} from '@restropilot/ui';
import {
  computeInventoryValuationPaise,
  formatCurrencyFromPaise,
} from '@restropilot/utils';
import {
  useInventoryCommandBundle,
  useInventoryMutations,
} from '../../hooks/useInventoryData';
import { InventoryStudioHeader } from '../../components/inventory/InventoryStudioHeader';
import { SelectControl } from '../../components/inventory/LabeledInput';

export interface InventoryCommandCenterPageProps {
  restaurantName: string;
  currency: string;
}

export function InventoryCommandCenterPage({
  restaurantName,
  currency,
}: InventoryCommandCenterPageProps) {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const { data: bundle, isLoading, error, refetch, realtimeState } =
    useInventoryCommandBundle();
  const mutations = useInventoryMutations();

  const [movementSearch, setMovementSearch] = React.useState('');
  const [movementTypeFilter, setMovementTypeFilter] = React.useState('ALL');
  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    tone: 'success' | 'error';
  } | null>(null);

  const canManageAlerts =
    hasPermission(permissions, 'inventory.adjust') ||
    hasPermission(permissions, 'inventory.manage');
  const canViewPurchases =
    hasPermission(permissions, 'inventory.purchases.manage') ||
    hasPermission(permissions, 'inventory.suppliers.manage');

  if (isLoading) {
    return (
      <div className="space-y-6">
        <InventoryStudioHeader
          restaurantName={restaurantName}
          title="Inventory Command Center"
          description="Live valuation, stock health, expiry warnings, and recipe consumption."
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
          title="Inventory Command Center"
          description="Live valuation, stock health, expiry warnings, and recipe consumption."
          realtimeState={realtimeState}
        />
        <ErrorState
          title="Failed to load inventory command bundle"
          description={error instanceof Error ? error.message : 'Unable to reach Supabase.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const activeItems = bundle.items.filter((item) => item.isActive && !item.deletedAt);
  const outOfStockItems = activeItems.filter((item) => item.currentQuantity <= 0);
  const lowStockItems = activeItems.filter(
    (item) =>
      item.currentQuantity > 0 &&
      item.lowStockThreshold > 0 &&
      item.currentQuantity <= item.lowStockThreshold
  );
  const healthyItems = activeItems.filter(
    (item) =>
      item.currentQuantity > 0 &&
      (item.lowStockThreshold <= 0 || item.currentQuantity > item.lowStockThreshold)
  );
  const lowOrOutCount = outOfStockItems.length + lowStockItems.length;

  const totalValuationPaise = bundle.hasSensitiveCostingAccess
    ? computeInventoryValuationPaise(activeItems)
    : 0;

  const expiringSoonBatches = bundle.batches.filter(
    (b) => b.status === 'EXPIRING_SOON' && b.remainingQuantity > 0
  );
  const expiredBatches = bundle.batches.filter(
    (b) => b.status === 'EXPIRED' && b.remainingQuantity > 0
  );
  const pendingPos = bundle.purchaseOrders.filter(
    (po) => po.status === 'ORDERED' || po.status === 'PARTIALLY_RECEIVED'
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayConsumptions = bundle.consumptions.filter(
    (c) => c.createdAt.slice(0, 10) === todayIso && c.eventStage === 'CONSUMED'
  );
  const todayConsumedQty = Number(
    todayConsumptions.reduce((acc, c) => acc + c.consumedBaseQuantity, 0).toFixed(2)
  );
  const todayWastage = bundle.wastage.filter(
    (w) => w.recordedAt.slice(0, 10) === todayIso
  );
  const todayWastageCostPaise = bundle.hasSensitiveCostingAccess
    ? todayWastage.reduce((acc, w) => acc + w.estimatedCostPaise, 0)
    : 0;

  const openAlerts = bundle.alerts.filter((a) => a.status !== 'RESOLVED');
  const itemsById = new Map(bundle.items.map((item) => [item.id, item]));
  const suppliersById = new Map(bundle.suppliers.map((s) => [s.id, s]));

  const filteredMovements = bundle.movements
    .filter((mov) => {
      if (movementTypeFilter !== 'ALL' && mov.movementType !== movementTypeFilter) {
        return false;
      }
      if (movementSearch.trim()) {
        const q = movementSearch.trim().toLowerCase();
        const item = itemsById.get(mov.inventoryItemId);
        const hay = `${item?.name ?? ''} ${item?.sku ?? ''} ${mov.reason ?? ''} ${mov.movementType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .slice(0, 12);

  const topValuedChartData = [...activeItems]
    .sort((a, b) =>
      bundle.hasSensitiveCostingAccess
        ? b.estimatedValuationPaise - a.estimatedValuationPaise
        : b.currentQuantity - a.currentQuantity
    )
    .slice(0, 6)
    .map((item) => ({
      label: item.name.slice(0, 12),
      value: bundle.hasSensitiveCostingAccess
        ? Math.max(1, Math.round(item.estimatedValuationPaise / 100))
        : Math.max(0, item.currentQuantity),
      formattedValue: bundle.hasSensitiveCostingAccess
        ? formatCurrencyFromPaise(item.estimatedValuationPaise, currency)
        : `${item.currentQuantity} ${item.unit}`,
      hint: `${item.currentQuantity} ${item.unit}`,
    }));

  const handleAlertUpdate = async (
    alert: InventoryAlertRecord,
    nextStatus: 'ACKNOWLEDGED' | 'RESOLVED'
  ) => {
    try {
      await mutations.updateAlertStatus.mutateAsync({
        alertId: alert.id,
        status: nextStatus,
      });
      setToast({
        title: `Alert ${nextStatus === 'RESOLVED' ? 'resolved' : 'acknowledged'}`,
        description: alert.title,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Unable to update alert',
        description: err instanceof Error ? err.message : 'Unexpected error',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <InventoryStudioHeader
        restaurantName={restaurantName}
        title="Inventory Command Center"
        description="Real-time ingredient valuation, low-stock alerts, FEFO expiry watch, and automatic kitchen deductions."
        realtimeState={realtimeState}
        openAlertsCount={openAlerts.length}
        lowStockCount={lowOrOutCount}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void mutations.syncBatchStatuses.mutateAsync()}
            disabled={mutations.syncBatchStatuses.isPending}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Sync Expiry & Alerts
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Stock Items"
          value={String(activeItems.length)}
          hint={`${activeItems.filter((i) => i.itemType === 'INGREDIENT' || i.itemType === 'BEVERAGE').length} food/bev · ${activeItems.filter((i) => i.itemType !== 'INGREDIENT' && i.itemType !== 'BEVERAGE').length} non-food supplies`}
          icon={<Boxes className="h-5 w-5" />}
          accent="primary"
          onClick={() => navigate('/inventory/items')}
        />
        <StatCard
          title="Estimated Stock Valuation"
          value={
            bundle.hasSensitiveCostingAccess
              ? formatCurrencyFromPaise(totalValuationPaise, currency)
              : 'Restricted'
          }
          hint={
            bundle.hasSensitiveCostingAccess
              ? 'Weighted average cost basis across active locations'
              : 'Cost valuation requires costing permission'
          }
          icon={<IndianRupee className="h-5 w-5" />}
          accent="available"
        />
        <StatCard
          title="Low & Out of Stock"
          value={String(lowOrOutCount)}
          hint={`${outOfStockItems.length} out of stock · ${lowStockItems.length} below threshold`}
          delta={lowOrOutCount > 0 ? 'Action Needed' : 'Healthy'}
          deltaTone={lowOrOutCount > 0 ? 'warning' : 'positive'}
          icon={<AlertTriangle className="h-5 w-5" />}
          accent="ember"
          onClick={() => navigate('/inventory/items')}
        />
        <StatCard
          title="Batches Watchlist"
          value={`${expiringSoonBatches.length + expiredBatches.length}`}
          hint={`${expiredBatches.length} expired (blocked) · ${expiringSoonBatches.length} expiring soon`}
          delta={expiredBatches.length > 0 ? 'Expired Blocked' : 'FEFO Active'}
          deltaTone={expiredBatches.length > 0 ? 'warning' : 'positive'}
          icon={<Clock className="h-5 w-5" />}
          accent="info"
          onClick={() => navigate('/inventory/batches')}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Today's Recipe Consumption"
          value={`${todayConsumptions.length} deduction(s)`}
          hint={`${todayConsumedQty} total base units auto-deducted today`}
          icon={<Flame className="h-5 w-5" />}
          accent="primary"
          onClick={() => navigate('/inventory/operations')}
        />
        <StatCard
          title="Today's Recorded Wastage"
          value={
            bundle.hasSensitiveCostingAccess
              ? formatCurrencyFromPaise(todayWastageCostPaise, currency)
              : `${todayWastage.length} log(s)`
          }
          hint={`${todayWastage.length} wastage event(s) logged today`}
          icon={<Trash2 className="h-5 w-5" />}
          accent="ember"
          onClick={() => navigate('/inventory/operations')}
        />
        <StatCard
          title="Pending Purchase Orders"
          value={canViewPurchases ? String(pendingPos.length) : 'Restricted'}
          hint={
            canViewPurchases
              ? `${bundle.goodsReceipts.length} total GRNs recorded`
              : 'Requires purchasing access'
          }
          icon={<ShoppingBag className="h-5 w-5" />}
          accent="info"
          onClick={canViewPurchases ? () => navigate('/inventory/purchasing') : undefined}
        />
      </div>

      <BentoGrid columns={12}>
        <div className="lg:col-span-5">
          <ChartCard
            title="Stock Health Breakdown"
            description="Active inventory items grouped by threshold status."
          >
            <OrbitDonutChart
              segments={[
                { label: 'Healthy', value: healthyItems.length, color: '#10B981' },
                { label: 'Low Stock', value: lowStockItems.length, color: '#F59E0B' },
                { label: 'Out of Stock', value: outOfStockItems.length, color: '#EF4444' },
              ]}
              centerValue={String(activeItems.length)}
              centerLabel="Active Items"
            />
          </ChartCard>
        </div>

        <div className="lg:col-span-7">
          <ChartCard
            title={
              bundle.hasSensitiveCostingAccess
                ? 'Highest-Value Stock Holdings'
                : 'Highest-Quantity Stock Holdings'
            }
            description="Live snapshot across active storage locations."
            action={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => navigate('/inventory/reports')}
              >
                Full Reports <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            }
          >
            {topValuedChartData.length > 0 ? (
              <OrbitBarChart data={topValuedChartData} accent="primary" />
            ) : (
              <EmptyState
                title="No active ingredients yet"
                description="Create ingredients and record opening stock to visualize live holdings."
              />
            )}
          </ChartCard>
        </div>
      </BentoGrid>

      <BentoGrid columns={12}>
        <div className="lg:col-span-6">
          <BentoCard
            title="Active Inventory Alerts"
            description="Deduplicated alerts for low stock, expiry, unmapped recipes, and discrepancies."
            badge={
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">
                {openAlerts.length}
              </span>
            }
            highlight={openAlerts.length > 0 ? 'ember' : 'none'}
          >
            {openAlerts.length === 0 ? (
              <EmptyState
                title="All inventory alerts clear"
                description="Stock levels, batches, and recipe links have no unresolved alerts."
                icon={<CheckCircle2 className="h-6 w-6" />}
              />
            ) : (
              <div className="space-y-2.5">
                {openAlerts.slice(0, 8).map((alert) => (
                  <div
                    key={alert.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border/70 bg-muted/40 p-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <InventoryAlertStatusBadge status={alert.status} />
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {alert.alertType}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-foreground">{alert.title}</p>
                      <p className="text-xs text-muted-foreground">{alert.message}</p>
                    </div>
                    {canManageAlerts ? (
                      <div className="flex shrink-0 gap-1.5">
                        {alert.status === 'OPEN' ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleAlertUpdate(alert, 'ACKNOWLEDGED')}
                          >
                            Acknowledge
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleAlertUpdate(alert, 'RESOLVED')}
                        >
                          Resolve
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </BentoCard>
        </div>

        <div className="lg:col-span-6">
          <BentoCard
            title="Operational Shortcuts & Pending Deliveries"
            description="Jump into stock operations, audits, recipe costing, or incoming PO deliveries."
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                <Button type="button" variant="secondary" onClick={() => navigate('/inventory/items')}>
                  Manage Ingredients
                </Button>
                <Button type="button" variant="secondary" onClick={() => navigate('/inventory/operations')}>
                  <ClipboardCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Stock Audit & Move
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate('/inventory/recipes')}>
                  Recipe & Food Costing
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate('/inventory/batches')}>
                  Expiry Timeline ({expiringSoonBatches.length})
                </Button>
              </div>

              {canViewPurchases ? (
                <div className="space-y-2 border-t border-border/60 pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Incoming Purchase Orders ({pendingPos.length})
                  </p>
                  {pendingPos.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No open purchase orders waiting for goods receipt.
                    </p>
                  ) : (
                    pendingPos.slice(0, 4).map((po) => (
                      <div
                        key={po.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-mono font-semibold text-foreground">{po.poNumber}</span>
                          <span className="ml-2 text-muted-foreground">
                            {suppliersById.get(po.supplierId)?.name ?? 'Supplier'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <PurchaseOrderStatusBadge status={po.status} />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => navigate('/inventory/purchasing')}
                          >
                            Receive GRN
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </div>
          </BentoCard>
        </div>
      </BentoGrid>

      <BentoCard
        title="Recent Stock Movement Ledger"
        description="Append-only transactional movements across purchases, kitchen consumption, wastage, and transfers."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={movementSearch}
              onChange={setMovementSearch}
              placeholder="Search item or reason…"
              className="w-52"
            />
            <SelectControl
              value={movementTypeFilter}
              onChange={setMovementTypeFilter}
              options={[
                { value: 'ALL', label: 'All Movement Types' },
                { value: 'IN', label: 'Manual Stock IN' },
                { value: 'OUT', label: 'Manual Stock OUT' },
                { value: 'PURCHASE_RECEIPT', label: 'GRN Receipt' },
                { value: 'RECIPE_CONSUMPTION', label: 'Recipe Consumption' },
                { value: 'WASTAGE', label: 'Wastage' },
                { value: 'ADJUSTMENT', label: 'Adjustment' },
                { value: 'TRANSFER_OUT', label: 'Transfer OUT' },
                { value: 'TRANSFER_IN', label: 'Transfer IN' },
                { value: 'REVERSAL', label: 'Reversal' },
              ]}
            />
          </div>
        }
      >
        <DataTable<StockMovementRecord>
          rows={filteredMovements}
          rowKey={(row) => row.id}
          emptyMessage="No stock movements recorded yet."
          columns={[
            {
              key: 'item',
              header: 'Ingredient',
              render: (row) => {
                const item = itemsById.get(row.inventoryItemId);
                return (
                  <div>
                    <p className="font-semibold text-foreground">{item?.name ?? 'Ingredient'}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">{item?.sku ?? ''}</p>
                  </div>
                );
              },
            },
            {
              key: 'type',
              header: 'Movement',
              render: (row) => <StockMovementTypeBadge movementType={row.movementType} />,
            },
            {
              key: 'delta',
              header: 'Delta',
              align: 'right',
              render: (row) => {
                const item = itemsById.get(row.inventoryItemId);
                return (
                  <span
                    className={
                      row.quantityDelta >= 0
                        ? 'font-semibold text-emerald-500'
                        : 'font-semibold text-orbit-ember'
                    }
                  >
                    {row.quantityDelta >= 0 ? `+${row.quantityDelta}` : row.quantityDelta}{' '}
                    {item?.unit ?? row.unitCode ?? ''}
                  </span>
                );
              },
            },
            {
              key: 'balance',
              header: 'Balance After',
              align: 'right',
              render: (row) => {
                const item = itemsById.get(row.inventoryItemId);
                return (
                  <span className="font-mono text-xs">
                    {row.balanceAfter} {item?.unit ?? ''}
                  </span>
                );
              },
            },
            {
              key: 'reason',
              header: 'Reason / Reference',
              render: (row) => (
                <span className="text-xs text-muted-foreground">
                  {row.reason ?? row.referenceType ?? 'Manual operation'}
                </span>
              ),
            },
          ]}
        />
      </BentoCard>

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
