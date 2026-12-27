import * as React from 'react';
import {
  CheckCircle2,
  PackageCheck,
  Plus,
  Printer,
  Truck,
  XCircle,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type {
  PurchaseOrderRecord,
  SupplierRecord,
} from '@restropilot/types';
import {
  BentoCard,
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  PurchaseOrderStatusBadge,
  ResponsiveModal,
  SearchInput,
  SegmentedControl,
  SideDrawer,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  useInventoryCommandBundle,
  useInventoryMutations,
} from '../../hooks/useInventoryData';
import { printPurchaseOrderSheet } from '../../services/inventoryExportService';
import { InventoryStudioHeader } from '../../components/inventory/InventoryStudioHeader';
import { LabeledInput, SelectControl } from '../../components/inventory/LabeledInput';

export interface SuppliersPurchasingPageProps {
  restaurantName: string;
  currency: string;
}

export function SuppliersPurchasingPage({
  restaurantName,
  currency,
}: SuppliersPurchasingPageProps) {
  const permissions = usePermissions();
  const canManageSuppliers = hasPermission(permissions, 'inventory.suppliers.manage');
  const canManagePurchases = hasPermission(permissions, 'inventory.purchases.manage');

  const { data: bundle, isLoading, error, refetch, realtimeState } =
    useInventoryCommandBundle();
  const mutations = useInventoryMutations();

  const [tab, setTab] = React.useState<'suppliers' | 'pos' | 'grns'>('pos');
  const [supplierSearch, setSupplierSearch] = React.useState('');

  const [editingSupplier, setEditingSupplier] = React.useState<SupplierRecord | null>(null);
  const [supDrawerOpen, setSupDrawerOpen] = React.useState(false);
  const [supForm, setSupForm] = React.useState({
    name: '',
    contactName: '',
    phone: '',
    email: '',
    address: '',
    gstin: '',
    categoriesText: '',
    paymentTerms: 'Net 15',
    leadTimeDays: '2',
    notes: '',
    isActive: true,
  });

  const [poModalOpen, setPoModalOpen] = React.useState(false);
  const [poSupplierId, setPoSupplierId] = React.useState('');
  const [poLocId, setPoLocId] = React.useState('');
  const [poExpectedDate, setPoExpectedDate] = React.useState('');
  const [poNotes, setPoNotes] = React.useState('');
  const [poAction, setPoAction] = React.useState<'DRAFT' | 'ORDER'>('ORDER');
  const [poLines, setPoLines] = React.useState<
    Array<{
      inventoryItemId: string;
      orderedQuantity: string;
      unitCostRupees: string;
      taxRatePct: string;
    }>
  >([{ inventoryItemId: '', orderedQuantity: '5', unitCostRupees: '100', taxRatePct: '5' }]);

  const [grnPo, setGrnPo] = React.useState<PurchaseOrderRecord | null>(null);
  const [grnNotes, setGrnNotes] = React.useState('');
  const [grnRows, setGrnRows] = React.useState<
    Array<{
      purchaseOrderItemId: string;
      inventoryItemId: string;
      itemName: string;
      remainingQty: number;
      unitCode: string;
      receivedQuantity: string;
      unitCostRupees: string;
      locationId: string;
      batchNumber: string;
      expiryDate: string;
    }>
  >([]);

  const [selectedSupplierHistory, setSelectedSupplierHistory] =
    React.useState<SupplierRecord | null>(null);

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
          title="Suppliers, Purchase Orders & GRN"
          description="Manage verified vendors, draft/submit Purchase Orders, and receive goods into FEFO batches."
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
          title="Suppliers, Purchase Orders & GRN"
          description="Manage verified vendors, draft/submit Purchase Orders, and receive goods into FEFO batches."
          realtimeState={realtimeState}
        />
        <ErrorState
          title="Unable to load procurement data"
          description={error instanceof Error ? error.message : 'Supabase connection error.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const activeItems = bundle.items.filter((i) => i.isActive && !i.deletedAt);
  const itemsById = new Map(bundle.items.map((i) => [i.id, i]));
  const suppliersById = new Map(bundle.suppliers.map((s) => [s.id, s]));
  const activeLocs = bundle.locations.filter((l) => l.isActive && !l.deletedAt);

  const filteredSuppliers = bundle.suppliers.filter((s) => {
    if (!supplierSearch.trim()) return true;
    const q = supplierSearch.trim().toLowerCase();
    return `${s.name} ${s.contactName ?? ''} ${s.gstin ?? ''} ${s.phone ?? ''}`
      .toLowerCase()
      .includes(q);
  });

  const openSupplierForm = (supplier?: SupplierRecord) => {
    setEditingSupplier(supplier ?? null);
    setSupForm({
      name: supplier?.name ?? '',
      contactName: supplier?.contactName ?? '',
      phone: supplier?.phone ?? '',
      email: supplier?.email ?? '',
      address: supplier?.address ?? '',
      gstin: supplier?.gstin ?? '',
      categoriesText: supplier?.suppliedCategories.join(', ') ?? '',
      paymentTerms: supplier?.paymentTerms ?? 'Net 15',
      leadTimeDays: supplier?.leadTimeDays !== null && supplier?.leadTimeDays !== undefined
        ? String(supplier.leadTimeDays)
        : '2',
      notes: supplier?.notes ?? '',
      isActive: supplier?.isActive ?? true,
    });
    setSupDrawerOpen(true);
  };

  const handleSaveSupplier = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await mutations.upsertSupplier.mutateAsync({
        id: editingSupplier?.id,
        name: supForm.name.trim(),
        contactName: supForm.contactName.trim() || null,
        phone: supForm.phone.trim() || null,
        email: supForm.email.trim() || null,
        address: supForm.address.trim() || null,
        gstin: supForm.gstin.trim().toUpperCase() || null,
        suppliedCategories: supForm.categoriesText
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        paymentTerms: supForm.paymentTerms.trim() || null,
        leadTimeDays: supForm.leadTimeDays ? Number(supForm.leadTimeDays) : null,
        notes: supForm.notes.trim() || null,
        isActive: supForm.isActive,
      });
      setSupDrawerOpen(false);
      setToast({
        title: editingSupplier ? 'Supplier updated' : 'Supplier added',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Supplier save failed',
        description: err instanceof Error ? err.message : 'Validation failed',
        tone: 'error',
      });
    }
  };

  const handleCreatePo = async (event: React.FormEvent) => {
    event.preventDefault();
    const validLines = poLines
      .filter((l) => l.inventoryItemId && Number(l.orderedQuantity) > 0)
      .map((l) => {
        const item = itemsById.get(l.inventoryItemId);
        return {
          inventoryItemId: l.inventoryItemId,
          orderedQuantity: Number(l.orderedQuantity),
          purchaseUnitCode: item?.purchaseUnit ?? item?.unit ?? 'pc',
          baseConversionFactor: item?.purchaseToBaseFactor ?? 1,
          unitCostPaise: Math.max(0, Math.round(Number(l.unitCostRupees || 0) * 100)),
          taxRateBps: Math.max(0, Math.round(Number(l.taxRatePct || 0) * 100)),
        };
      });
    if (!poSupplierId || validLines.length === 0) {
      setToast({ title: 'Select a supplier and at least one line item', tone: 'error' });
      return;
    }
    try {
      await mutations.upsertPurchaseOrder.mutateAsync({
        action: poAction,
        supplierId: poSupplierId,
        destinationLocationId: poLocId || activeLocs[0]?.id || null,
        expectedDeliveryDate: poExpectedDate || null,
        notes: poNotes.trim() || null,
        items: validLines,
      });
      setPoModalOpen(false);
      setToast({
        title: poAction === 'ORDER' ? 'Purchase Order issued' : 'Draft PO saved',
        description: 'Stock quantities remain unchanged until physical GRN receiving.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Failed to create PO',
        description: err instanceof Error ? err.message : 'Error',
        tone: 'error',
      });
    }
  };

  const openGrnModal = (po: PurchaseOrderRecord) => {
    const defaultLoc =
      po.destinationLocationId ?? activeLocs.find((l) => l.isDefault)?.id ?? activeLocs[0]?.id ?? '';
    setGrnPo(po);
    setGrnNotes('');
    setGrnRows(
      po.items
        .filter((line) => line.receivedQuantity < line.orderedQuantity)
        .map((line) => {
          const item = itemsById.get(line.inventoryItemId);
          const remaining = Number(
            (line.orderedQuantity - line.receivedQuantity).toFixed(4)
          );
          return {
            purchaseOrderItemId: line.id,
            inventoryItemId: line.inventoryItemId,
            itemName: item?.name ?? 'Ingredient',
            remainingQty: remaining,
            unitCode: line.purchaseUnitCode,
            receivedQuantity: String(remaining),
            unitCostRupees: String((line.unitCostPaise / 100).toFixed(2)),
            locationId: defaultLoc,
            batchNumber: '',
            expiryDate: '',
          };
        })
    );
  };

  const handleReceiveGrn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!grnPo) return;
    const payloadItems = grnRows
      .filter((r) => Number(r.receivedQuantity) > 0)
      .map((r) => ({
        purchaseOrderItemId: r.purchaseOrderItemId,
        receivedQuantity: Number(r.receivedQuantity),
        unitCostPaise: Math.max(0, Math.round(Number(r.unitCostRupees || 0) * 100)),
        locationId: r.locationId || null,
        batchNumber: r.batchNumber.trim() || null,
        expiryDate: r.expiryDate || null,
      }));
    if (payloadItems.length === 0) {
      setToast({ title: 'Enter positive received quantity for at least one line', tone: 'error' });
      return;
    }
    try {
      await mutations.receivePurchaseOrderGoods.mutateAsync({
        purchaseOrderId: grnPo.id,
        items: payloadItems,
        notes: grnNotes.trim() || null,
        idempotencyKey: `grn-${grnPo.id}-${Date.now()}`,
      });
      setGrnPo(null);
      setToast({
        title: 'Goods Received (GRN) posted',
        description: 'Stock balances, FEFO batches, and weighted unit cost updated.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'GRN validation failed',
        description: err instanceof Error ? err.message : 'Check remaining quantities',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <InventoryStudioHeader
        restaurantName={restaurantName}
        title="Suppliers, Purchase Orders & GRN"
        description="Maintain vendor directory, submit Purchase Orders, and receive stock via GRN with batch & expiry capture."
        realtimeState={realtimeState}
        actions={
          <div className="flex flex-wrap gap-2">
            {canManageSuppliers ? (
              <Button type="button" variant="outline" size="sm" onClick={() => openSupplierForm()}>
                <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Add Supplier
              </Button>
            ) : null}
            {canManagePurchases ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setPoSupplierId(bundle.suppliers.find((s) => s.isActive)?.id ?? '');
                  setPoLocId(activeLocs.find((l) => l.isDefault)?.id ?? activeLocs[0]?.id ?? '');
                  setPoExpectedDate('');
                  setPoNotes('');
                  setPoModalOpen(true);
                }}
              >
                <Truck className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                New Purchase Order
              </Button>
            ) : null}
          </div>
        }
      />

      <SegmentedControl
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
        options={[
          { value: 'pos', label: `Purchase Orders (${bundle.purchaseOrders.length})` },
          { value: 'grns', label: `Goods Receipts (${bundle.goodsReceipts.length})` },
          { value: 'suppliers', label: `Suppliers (${bundle.suppliers.length})` },
        ]}
      />

      {tab === 'pos' ? (
        bundle.purchaseOrders.length === 0 ? (
          <EmptyState
            title="No purchase orders created yet"
            description="Create a Draft or Ordered PO; stock only increments when a Goods Receipt Note (GRN) is recorded."
          />
        ) : (
          <div className="space-y-4">
            {bundle.purchaseOrders.map((po) => {
              const supplier = suppliersById.get(po.supplierId);
              return (
                <BentoCard
                  key={po.id}
                  title={`${po.poNumber} · ${supplier?.name ?? 'Supplier'}`}
                  description={`Expected: ${po.expectedDeliveryDate ?? 'Flexible'} · ${po.items.length} item(s) · Total ${bundle.hasSensitiveCostingAccess ? formatCurrencyFromPaise(po.totalPaise, currency) : 'Restricted'}`}
                  badge={<PurchaseOrderStatusBadge status={po.status} />}
                  action={
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          printPurchaseOrderSheet({
                            restaurantName,
                            currency,
                            po,
                            supplier,
                            itemsById,
                          })
                        }
                      >
                        <Printer className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                        Print PO
                      </Button>
                      {canManagePurchases && po.status === 'DRAFT' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void mutations.upsertPurchaseOrder.mutateAsync({
                              id: po.id,
                              action: 'ORDER',
                              supplierId: po.supplierId,
                              destinationLocationId: po.destinationLocationId,
                              items: po.items,
                            })
                          }
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          Submit Order
                        </Button>
                      ) : null}
                      {canManagePurchases &&
                      (po.status === 'ORDERED' || po.status === 'PARTIALLY_RECEIVED') ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => openGrnModal(po)}
                        >
                          <PackageCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          Receive Goods (GRN)
                        </Button>
                      ) : null}
                      {canManagePurchases &&
                      (po.status === 'DRAFT' || po.status === 'ORDERED') ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            void mutations.upsertPurchaseOrder.mutateAsync({
                              id: po.id,
                              action: 'CANCEL',
                              cancellationReason: 'Cancelled in purchasing studio',
                            })
                          }
                        >
                          <XCircle className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          Cancel
                        </Button>
                      ) : null}
                    </div>
                  }
                >
                  <div className="space-y-1.5 text-xs">
                    {po.items.map((line) => (
                      <div
                        key={line.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2"
                      >
                        <span className="font-semibold text-foreground">
                          {itemsById.get(line.inventoryItemId)?.name ?? 'Ingredient'}
                        </span>
                        <span className="font-mono text-muted-foreground">
                          Received {line.receivedQuantity} / {line.orderedQuantity}{' '}
                          {line.purchaseUnitCode}
                          {bundle.hasSensitiveCostingAccess
                            ? ` · ${formatCurrencyFromPaise(line.lineTotalPaise, currency)}`
                            : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </BentoCard>
              );
            })}
          </div>
        )
      ) : null}

      {tab === 'grns' ? (
        <DataTable
          rows={bundle.goodsReceipts}
          rowKey={(row) => row.id}
          emptyMessage="No Goods Receipts recorded yet."
          columns={[
            {
              key: 'grn',
              header: 'GRN Number',
              render: (row) => <span className="font-mono font-semibold">{row.grnNumber}</span>,
            },
            {
              key: 'supplier',
              header: 'Supplier',
              render: (row) => suppliersById.get(row.supplierId)?.name ?? 'Supplier',
            },
            {
              key: 'lines',
              header: 'Items Received',
              render: (row) => `${row.items.length} lot(s)`,
            },
            {
              key: 'total',
              header: 'Total Value',
              align: 'right',
              render: (row) =>
                bundle.hasSensitiveCostingAccess
                  ? formatCurrencyFromPaise(row.totalCostPaise, currency)
                  : 'Restricted',
            },
          ]}
        />
      ) : null}

      {tab === 'suppliers' ? (
        <div className="space-y-4">
          <BentoCard>
            <SearchInput
              value={supplierSearch}
              onChange={setSupplierSearch}
              placeholder="Search supplier name, GSTIN, contact…"
              className="max-w-sm"
            />
          </BentoCard>
          <DataTable<SupplierRecord>
            rows={filteredSuppliers}
            rowKey={(row) => row.id}
            emptyMessage="No suppliers registered yet."
            columns={[
              {
                key: 'name',
                header: 'Supplier',
                render: (row) => (
                  <div>
                    <p className="font-semibold text-foreground">{row.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {row.contactName ?? 'No contact'} · {row.phone ?? 'No phone'}
                    </p>
                  </div>
                ),
              },
              {
                key: 'gstin',
                header: 'GSTIN / Terms',
                render: (row) => (
                  <span className="text-xs">
                    {row.gstin ?? 'Unregistered'} · {row.paymentTerms ?? 'Standard'}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (row) => (
                  <StatusBadge
                    label={row.isActive ? 'Active' : 'Inactive'}
                    tone={row.isActive ? 'success' : 'neutral'}
                  />
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                align: 'right',
                render: (row) => (
                  <div className="flex justify-end gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelectedSupplierHistory(row)}
                    >
                      History
                    </Button>
                    {canManageSuppliers ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openSupplierForm(row)}
                      >
                        Edit
                      </Button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        </div>
      ) : null}

      <SideDrawer
        open={supDrawerOpen}
        onClose={() => setSupDrawerOpen(false)}
        title={editingSupplier ? `Edit ${editingSupplier.name}` : 'Add Supplier'}
      >
        <form onSubmit={(e) => void handleSaveSupplier(e)} className="space-y-3">
          <LabeledInput
            label="Supplier Name"
            value={supForm.name}
            onChange={(e) => setSupForm((p) => ({ ...p, name: e.target.value }))}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <LabeledInput
              label="Contact Person"
              value={supForm.contactName}
              onChange={(e) => setSupForm((p) => ({ ...p, contactName: e.target.value }))}
            />
            <LabeledInput
              label="Phone"
              value={supForm.phone}
              onChange={(e) => setSupForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <LabeledInput
              label="Email"
              type="email"
              value={supForm.email}
              onChange={(e) => setSupForm((p) => ({ ...p, email: e.target.value }))}
            />
            <LabeledInput
              label="GSTIN"
              value={supForm.gstin}
              onChange={(e) => setSupForm((p) => ({ ...p, gstin: e.target.value }))}
            />
          </div>
          <LabeledInput
            label="Supplied Categories (comma separated)"
            value={supForm.categoriesText}
            onChange={(e) => setSupForm((p) => ({ ...p, categoriesText: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <LabeledInput
              label="Payment Terms"
              value={supForm.paymentTerms}
              onChange={(e) => setSupForm((p) => ({ ...p, paymentTerms: e.target.value }))}
            />
            <LabeledInput
              label="Lead Time (Days)"
              type="number"
              value={supForm.leadTimeDays}
              onChange={(e) => setSupForm((p) => ({ ...p, leadTimeDays: e.target.value }))}
            />
          </div>
          <LabeledInput
            label="Address"
            value={supForm.address}
            onChange={(e) => setSupForm((p) => ({ ...p, address: e.target.value }))}
          />
          <LabeledInput
            label="Notes"
            value={supForm.notes}
            onChange={(e) => setSupForm((p) => ({ ...p, notes: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setSupDrawerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Supplier</Button>
          </div>
        </form>
      </SideDrawer>

      <ResponsiveModal
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Create Purchase Order"
        description="POs do not affect stock until goods are physically received."
      >
        <form onSubmit={(e) => void handleCreatePo(e)} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <SelectControl
              label="Supplier"
              value={poSupplierId}
              onChange={setPoSupplierId}
              options={[
                { value: '', label: 'Select supplier…' },
                ...bundle.suppliers
                  .filter((s) => s.isActive && !s.deletedAt)
                  .map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
            <SelectControl
              label="Destination Location"
              value={poLocId}
              onChange={setPoLocId}
              options={activeLocs.map((l) => ({ value: l.id, label: l.name }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <LabeledInput
              label="Expected Delivery"
              type="date"
              value={poExpectedDate}
              onChange={(e) => setPoExpectedDate(e.target.value)}
            />
            <SelectControl
              label="Initial State"
              value={poAction}
              onChange={(v) => setPoAction(v as 'DRAFT' | 'ORDER')}
              options={[
                { value: 'ORDER', label: 'Submit Immediately (Ordered)' },
                { value: 'DRAFT', label: 'Save as Draft' },
              ]}
            />
          </div>
          <div className="space-y-2 rounded-lg border border-border/70 p-2.5">
            {poLines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <div className="col-span-5">
                  <SelectControl
                    value={line.inventoryItemId}
                    onChange={(v) =>
                      setPoLines((prev) =>
                        prev.map((row, rIdx) => (rIdx === idx ? { ...row, inventoryItemId: v } : row))
                      )
                    }
                    options={[
                      { value: '', label: 'Item…' },
                      ...activeItems.map((i) => ({
                        value: i.id,
                        label: `${i.name} (${i.purchaseUnit ?? i.unit})`,
                      })),
                    ]}
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    step="0.01"
                    value={line.orderedQuantity}
                    onChange={(e) =>
                      setPoLines((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, orderedQuantity: e.target.value } : row
                        )
                      )
                    }
                    className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs"
                    placeholder="Qty"
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    step="0.01"
                    value={line.unitCostRupees}
                    onChange={(e) =>
                      setPoLines((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, unitCostRupees: e.target.value } : row
                        )
                      )
                    }
                    className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs"
                    placeholder="Cost"
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    step="0.1"
                    value={line.taxRatePct}
                    onChange={(e) =>
                      setPoLines((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, taxRatePct: e.target.value } : row
                        )
                      )
                    }
                    className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs"
                    placeholder="Tax%"
                  />
                </div>
              </div>
            ))}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                setPoLines((prev) => [
                  ...prev,
                  {
                    inventoryItemId: '',
                    orderedQuantity: '1',
                    unitCostRupees: '0',
                    taxRatePct: '5',
                  },
                ])
              }
            >
              + Add Line Item
            </Button>
          </div>
          <LabeledInput
            label="Notes"
            value={poNotes}
            onChange={(e) => setPoNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setPoModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Confirm PO</Button>
          </div>
        </form>
      </ResponsiveModal>

      <ResponsiveModal
        open={Boolean(grnPo)}
        onClose={() => setGrnPo(null)}
        title={`Receive Goods (GRN) · ${grnPo?.poNumber ?? ''}`}
        description="Over-receiving above ordered quantity is blocked. Enter batch lot & expiry where required."
      >
        <form onSubmit={(e) => void handleReceiveGrn(e)} className="space-y-3">
          {grnRows.map((row, idx) => (
            <div
              key={row.purchaseOrderItemId}
              className="space-y-2 rounded-lg border border-border/70 bg-muted/40 p-3 text-xs"
            >
              <div className="flex justify-between font-semibold">
                <span>{row.itemName}</span>
                <span>
                  Max Remaining: {row.remainingQty} {row.unitCode}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <LabeledInput
                  label={`Qty Received (${row.unitCode})`}
                  type="number"
                  step="0.001"
                  max={row.remainingQty}
                  value={row.receivedQuantity}
                  onChange={(e) =>
                    setGrnRows((prev) =>
                      prev.map((r, rIdx) =>
                        rIdx === idx ? { ...r, receivedQuantity: e.target.value } : r
                      )
                    )
                  }
                />
                <LabeledInput
                  label={`Actual Cost (${currency})`}
                  type="number"
                  step="0.01"
                  value={row.unitCostRupees}
                  onChange={(e) =>
                    setGrnRows((prev) =>
                      prev.map((r, rIdx) =>
                        rIdx === idx ? { ...r, unitCostRupees: e.target.value } : r
                      )
                    )
                  }
                />
                <LabeledInput
                  label="Batch Number"
                  value={row.batchNumber}
                  onChange={(e) =>
                    setGrnRows((prev) =>
                      prev.map((r, rIdx) =>
                        rIdx === idx ? { ...r, batchNumber: e.target.value } : r
                      )
                    )
                  }
                  placeholder="Optional lot code"
                />
                <LabeledInput
                  label="Expiry Date"
                  type="date"
                  value={row.expiryDate}
                  onChange={(e) =>
                    setGrnRows((prev) =>
                      prev.map((r, rIdx) =>
                        rIdx === idx ? { ...r, expiryDate: e.target.value } : r
                      )
                    )
                  }
                />
              </div>
            </div>
          ))}
          <LabeledInput
            label="Delivery Challan / Invoice Note"
            value={grnNotes}
            onChange={(e) => setGrnNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setGrnPo(null)}>
              Cancel
            </Button>
            <Button type="submit">Post Goods Receipt</Button>
          </div>
        </form>
      </ResponsiveModal>

      <ResponsiveModal
        open={Boolean(selectedSupplierHistory)}
        onClose={() => setSelectedSupplierHistory(null)}
        title={`Supplier History · ${selectedSupplierHistory?.name ?? ''}`}
      >
        <div className="space-y-3 text-xs">
          <p className="font-semibold text-foreground">Recent Purchase Orders</p>
          {bundle.purchaseOrders
            .filter((po) => po.supplierId === selectedSupplierHistory?.id)
            .slice(0, 6)
            .map((po) => (
              <div
                key={po.id}
                className="flex items-center justify-between rounded border border-border/60 px-3 py-2"
              >
                <span className="font-mono font-semibold">{po.poNumber}</span>
                <span>{po.status}</span>
                <span>
                  {bundle.hasSensitiveCostingAccess
                    ? formatCurrencyFromPaise(po.totalPaise, currency)
                    : 'Restricted'}
                </span>
              </div>
            ))}
          <p className="pt-2 font-semibold text-foreground">Recent Goods Deliveries (GRN)</p>
          {bundle.goodsReceipts
            .filter((g) => g.supplierId === selectedSupplierHistory?.id)
            .slice(0, 6)
            .map((grn) => (
              <div
                key={grn.id}
                className="flex items-center justify-between rounded border border-border/60 px-3 py-2"
              >
                <span className="font-mono">{grn.grnNumber}</span>
                <span>{grn.receivedAt.slice(0, 10)}</span>
                <span>
                  {bundle.hasSensitiveCostingAccess
                    ? formatCurrencyFromPaise(grn.totalCostPaise, currency)
                    : 'Restricted'}
                </span>
              </div>
            ))}
        </div>
      </ResponsiveModal>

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
