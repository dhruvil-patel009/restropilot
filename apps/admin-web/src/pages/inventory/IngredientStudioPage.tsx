import * as React from 'react';
import {
  LayoutGrid,
  Plus,
  Scale,
  Table as TableIcon,
  Trash2,
  Upload,
  Warehouse,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  INVENTORY_ITEM_TYPES,
  INVENTORY_LOCATION_TYPES,
  INVENTORY_UNIT_FAMILIES,
  type InventoryCategoryRecord,
  type InventoryItemRecord,
  type InventoryItemType,
  type InventoryLocationType,
  type InventoryUnitFamily,
} from '@restropilot/types';
import {
  BentoCard,
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  IngredientCard,
  ResponsiveModal,
  SearchInput,
  SegmentedControl,
  SideDrawer,
  SkeletonLoader,
  StockHealthBadge,
  Toast,
} from '@restropilot/ui';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  removeInventoryItemImage,
  uploadInventoryItemImage,
  useInventoryCommandBundle,
  useInventoryImageUrls,
  useInventoryMutations,
} from '../../hooks/useInventoryData';
import { InventoryStudioHeader } from '../../components/inventory/InventoryStudioHeader';
import { LabeledInput, SelectControl } from '../../components/inventory/LabeledInput';

export interface IngredientStudioPageProps {
  restaurantName: string;
  currency: string;
}

export function IngredientStudioPage({
  restaurantName,
  currency,
}: IngredientStudioPageProps) {
  const permissions = usePermissions();
  const canManage = hasPermission(permissions, 'inventory.manage');
  const canAdjust =
    hasPermission(permissions, 'inventory.adjust') || canManage;

  const {
    data: bundle,
    isLoading,
    error,
    refetch,
    realtimeState,
    activeRestaurantId,
  } = useInventoryCommandBundle();
  const mutations = useInventoryMutations();

  const [section, setSection] = React.useState<
    'items' | 'categories' | 'units' | 'locations'
  >('items');
  const [viewMode, setViewMode] = React.useState<'grid' | 'table'>('grid');
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState('ALL');
  const [typeFilter, setTypeFilter] = React.useState('ALL');
  const [healthFilter, setHealthFilter] = React.useState('ALL');

  const [itemDrawerOpen, setItemDrawerOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<InventoryItemRecord | null>(
    null
  );
  const [uploadingImage, setUploadingImage] = React.useState(false);

  const [itemForm, setItemForm] = React.useState({
    sku: '',
    name: '',
    categoryId: '',
    itemType: 'INGREDIENT' as InventoryItemType,
    imagePath: '' as string,
    baseUnitId: '',
    purchaseUnitId: '',
    purchaseToBaseFactor: '1',
    defaultLocationId: '',
    preferredSupplierId: '',
    lowStockThreshold: '5',
    maxStockLevel: '',
    openingQuantity: '0',
    currentUnitCostRupees: '0',
    trackBatches: false,
    trackExpiry: false,
    expiryWarningDays: '7',
    notes: '',
  });

  const [quickMoveItem, setQuickMoveItem] =
    React.useState<InventoryItemRecord | null>(null);
  const [quickMoveType, setQuickMoveType] = React.useState<
    'IN' | 'OUT' | 'ADJUSTMENT'
  >('IN');
  const [quickMoveQty, setQuickMoveQty] = React.useState('1');
  const [quickMoveUnitId, setQuickMoveUnitId] = React.useState('');
  const [quickMoveLocId, setQuickMoveLocId] = React.useState('');
  const [quickMoveCostRupees, setQuickMoveCostRupees] = React.useState('');
  const [quickMoveReason, setQuickMoveReason] = React.useState('');

  const [catName, setCatName] = React.useState('');
  const [catType, setCatType] = React.useState<InventoryItemType>('INGREDIENT');
  const [catDesc, setCatDesc] = React.useState('');
  const [editingCat, setEditingCat] =
    React.useState<InventoryCategoryRecord | null>(null);

  const [unitCode, setUnitCode] = React.useState('');
  const [unitName, setUnitName] = React.useState('');
  const [unitSymbol, setUnitSymbol] = React.useState('');
  const [unitFamily, setUnitFamily] = React.useState<InventoryUnitFamily>('COUNT');
  const [unitBaseCode, setUnitBaseCode] = React.useState('pc');
  const [unitFactor, setUnitFactor] = React.useState('1');

  const [convItemId, setConvItemId] = React.useState('');
  const [convFromUnitId, setConvFromUnitId] = React.useState('');
  const [convToUnitId, setConvToUnitId] = React.useState('');
  const [convFactor, setConvFactor] = React.useState('1');
  const [convNotes, setConvNotes] = React.useState('');

  const [locName, setLocName] = React.useState('');
  const [locCode, setLocCode] = React.useState('');
  const [locType, setLocType] =
    React.useState<InventoryLocationType>('CUSTOM');
  const [locDesc, setLocDesc] = React.useState('');
  const [locDefault, setLocDefault] = React.useState(false);

  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    tone: 'success' | 'error';
  } | null>(null);

  const imagePaths = React.useMemo(
    () => (bundle?.items ?? []).map((item) => item.imagePath),
    [bundle?.items]
  );
  const { data: signedUrls = {} } = useInventoryImageUrls(imagePaths);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <InventoryStudioHeader
          restaurantName={restaurantName}
          title="Ingredients, Units & Storage"
          description="Manage food ingredients, packaging supplies, custom units, and storage zones."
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
          title="Ingredients, Units & Storage"
          description="Manage food ingredients, packaging supplies, custom units, and storage zones."
          realtimeState={realtimeState}
        />
        <ErrorState
          title="Unable to load ingredient catalog"
          description={error instanceof Error ? error.message : 'Network failure'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const categoriesById = new Map(bundle.categories.map((c) => [c.id, c]));
  const locationsById = new Map(bundle.locations.map((l) => [l.id, l]));
  const unitsById = new Map(bundle.units.map((u) => [u.id, u]));

  const filteredItems = bundle.items.filter((item) => {
    const isArchived = !item.isActive || Boolean(item.deletedAt);
    if (healthFilter === 'ARCHIVED') {
      if (!isArchived) return false;
    } else if (isArchived) {
      return false;
    }
    if (
      healthFilter === 'OUT' &&
      item.currentQuantity > 0
    ) {
      return false;
    }
    if (
      healthFilter === 'LOW' &&
      (item.currentQuantity <= 0 ||
        item.lowStockThreshold <= 0 ||
        item.currentQuantity > item.lowStockThreshold)
    ) {
      return false;
    }
    if (
      healthFilter === 'HEALTHY' &&
      (item.currentQuantity <= 0 ||
        (item.lowStockThreshold > 0 &&
          item.currentQuantity <= item.lowStockThreshold))
    ) {
      return false;
    }
    if (categoryFilter !== 'ALL' && item.categoryId !== categoryFilter) {
      return false;
    }
    if (typeFilter !== 'ALL' && item.itemType !== typeFilter) {
      return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const catName = item.categoryId ? categoriesById.get(item.categoryId)?.name ?? '' : '';
      if (!`${item.name} ${item.sku} ${catName}`.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  const openCreateItem = () => {
    const defaultBase =
      bundle.units.find((u) => u.code === 'kg') ?? bundle.units[0] ?? null;
    const defaultLoc =
      bundle.locations.find((l) => l.isDefault) ?? bundle.locations[0] ?? null;
    setEditingItem(null);
    setItemForm({
      sku: '',
      name: '',
      categoryId: bundle.categories[0]?.id ?? '',
      itemType: 'INGREDIENT',
      imagePath: '',
      baseUnitId: defaultBase?.id ?? '',
      purchaseUnitId: defaultBase?.id ?? '',
      purchaseToBaseFactor: '1',
      defaultLocationId: defaultLoc?.id ?? '',
      preferredSupplierId: '',
      lowStockThreshold: '5',
      maxStockLevel: '',
      openingQuantity: '0',
      currentUnitCostRupees: '0',
      trackBatches: false,
      trackExpiry: false,
      expiryWarningDays: '7',
      notes: '',
    });
    setItemDrawerOpen(true);
  };

  const openEditItem = (item: InventoryItemRecord) => {
    setEditingItem(item);
    setItemForm({
      sku: item.sku,
      name: item.name,
      categoryId: item.categoryId ?? '',
      itemType: item.itemType,
      imagePath: item.imagePath ?? '',
      baseUnitId: item.baseUnitId ?? '',
      purchaseUnitId: item.purchaseUnitId ?? item.baseUnitId ?? '',
      purchaseToBaseFactor: String(item.purchaseToBaseFactor || 1),
      defaultLocationId: item.defaultLocationId ?? '',
      preferredSupplierId: item.preferredSupplierId ?? '',
      lowStockThreshold: String(item.lowStockThreshold),
      maxStockLevel: item.maxStockLevel !== null ? String(item.maxStockLevel) : '',
      openingQuantity: '0',
      currentUnitCostRupees: String((item.currentUnitCostPaise / 100).toFixed(2)),
      trackBatches: item.trackBatches,
      trackExpiry: item.trackExpiry,
      expiryWarningDays: String(item.expiryWarningDays),
      notes: item.notes ?? '',
    });
    setItemDrawerOpen(true);
  };

  const handleUploadImage = async (file: File | undefined) => {
    if (!file || !activeRestaurantId) return;
    setUploadingImage(true);
    try {
      const nextPath = await uploadInventoryItemImage(
        activeRestaurantId,
        file,
        itemForm.imagePath || null
      );
      setItemForm((prev) => ({ ...prev, imagePath: nextPath }));
      setToast({
        title: 'Ingredient image uploaded',
        description: 'Stored inside tenant-scoped storage.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Image upload rejected',
        description: err instanceof Error ? err.message : 'Invalid file',
        tone: 'error',
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveImage = async () => {
    if (!activeRestaurantId || !itemForm.imagePath) return;
    try {
      await removeInventoryItemImage(activeRestaurantId, itemForm.imagePath);
      setItemForm((prev) => ({ ...prev, imagePath: '' }));
      setToast({ title: 'Image removed', tone: 'success' });
    } catch (err) {
      setToast({
        title: 'Failed to remove image',
        description: err instanceof Error ? err.message : 'Storage error',
        tone: 'error',
      });
    }
  };

  const handleSaveItem = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const unitCostPaise = Math.max(
        0,
        Math.round(Number(itemForm.currentUnitCostRupees || 0) * 100)
      );
      await mutations.upsertItem.mutateAsync({
        id: editingItem?.id,
        sku: itemForm.sku.trim(),
        name: itemForm.name.trim(),
        categoryId: itemForm.categoryId || null,
        itemType: itemForm.itemType,
        imagePath: itemForm.imagePath || null,
        baseUnitId: itemForm.baseUnitId || null,
        purchaseUnitId: itemForm.purchaseUnitId || itemForm.baseUnitId || null,
        purchaseToBaseFactor: Number(itemForm.purchaseToBaseFactor || 1),
        defaultLocationId: itemForm.defaultLocationId || null,
        preferredSupplierId: itemForm.preferredSupplierId || null,
        lowStockThreshold: Number(itemForm.lowStockThreshold || 0),
        maxStockLevel: itemForm.maxStockLevel
          ? Number(itemForm.maxStockLevel)
          : null,
        openingQuantity: editingItem ? 0 : Number(itemForm.openingQuantity || 0),
        currentUnitCostPaise: unitCostPaise,
        trackBatches: itemForm.trackBatches,
        trackExpiry: itemForm.trackExpiry,
        expiryWarningDays: Number(itemForm.expiryWarningDays || 7),
        notes: itemForm.notes.trim() || null,
      });
      setItemDrawerOpen(false);
      setToast({
        title: editingItem ? 'Ingredient updated' : 'Ingredient created',
        description: itemForm.name.trim(),
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Validation failed',
        tone: 'error',
      });
    }
  };

  const handleArchiveToggle = async (item: InventoryItemRecord) => {
    const isArchived = !item.isActive || Boolean(item.deletedAt);
    try {
      await mutations.archiveOrRestoreItem.mutateAsync({
        itemId: item.id,
        action: isArchived ? 'RESTORE' : 'ARCHIVE',
      });
      setToast({
        title: isArchived ? 'Ingredient restored' : 'Ingredient archived',
        description: item.name,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Error',
        tone: 'error',
      });
    }
  };

  const handleQuickMoveSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!quickMoveItem) return;
    const qty = Number(quickMoveQty);
    if (!Number.isFinite(qty) || qty === 0) {
      setToast({ title: 'Enter a valid non-zero quantity', tone: 'error' });
      return;
    }
    try {
      if (quickMoveType === 'ADJUSTMENT') {
        await mutations.adjustStockSigned.mutateAsync({
          inventoryItemId: quickMoveItem.id,
          signedDelta: qty,
          locationId: quickMoveLocId || null,
          reason: quickMoveReason.trim() || 'Quick stock adjustment',
        });
      } else {
        const unitCostPaise =
          quickMoveCostRupees.trim() !== ''
            ? Math.round(Number(quickMoveCostRupees) * 100)
            : null;
        await mutations.recordMovement.mutateAsync({
          inventoryItemId: quickMoveItem.id,
          movementType: quickMoveType,
          quantity: Math.abs(qty),
          unitId: quickMoveUnitId || quickMoveItem.baseUnitId || null,
          locationId: quickMoveLocId || quickMoveItem.defaultLocationId || null,
          unitCostPaise,
          reason: quickMoveReason.trim() || 'Manual stock operation',
        });
      }
      setQuickMoveItem(null);
      setToast({
        title: 'Stock movement posted',
        description: `${quickMoveItem.name}`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Stock movement blocked',
        description: err instanceof Error ? err.message : 'Error',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <InventoryStudioHeader
        restaurantName={restaurantName}
        title="Ingredients, Units & Storage"
        description="Configure food ingredients, non-food supplies, unit conversions, and restaurant storage zones."
        realtimeState={realtimeState}
        actions={
          canManage ? (
            <Button type="button" size="sm" onClick={openCreateItem}>
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Add Ingredient / Supply
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          value={section}
          onChange={(v) => setSection(v as typeof section)}
          options={[
            { value: 'items', label: `Ingredients (${bundle.items.length})` },
            { value: 'categories', label: `Categories (${bundle.categories.length})` },
            { value: 'units', label: `Units & Conversions (${bundle.units.length})` },
            { value: 'locations', label: `Storage Locations (${bundle.locations.length})` },
          ]}
        />
      </div>

      {section === 'items' ? (
        <div className="space-y-4">
          <BentoCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search SKU or name…"
                  className="w-56"
                />
                <SelectControl
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  options={[
                    { value: 'ALL', label: 'All Categories' },
                    ...bundle.categories
                      .filter((c) => !c.deletedAt)
                      .map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
                <SelectControl
                  value={typeFilter}
                  onChange={setTypeFilter}
                  options={[
                    { value: 'ALL', label: 'Food & Non-Food' },
                    ...INVENTORY_ITEM_TYPES.map((t) => ({ value: t, label: t })),
                  ]}
                />
                <SelectControl
                  value={healthFilter}
                  onChange={setHealthFilter}
                  options={[
                    { value: 'ALL', label: 'Active Items' },
                    { value: 'LOW', label: 'Low Stock' },
                    { value: 'OUT', label: 'Out of Stock' },
                    { value: 'HEALTHY', label: 'Healthy Stock' },
                    { value: 'ARCHIVED', label: 'Archived' },
                  ]}
                />
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                  onClick={() => setViewMode('table')}
                  aria-label="Table view"
                >
                  <TableIcon className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </BentoCard>

          {filteredItems.length === 0 ? (
            <EmptyState
              title="No matching inventory items"
              description="Try adjusting your filters or create a new ingredient or supply item."
              action={
                canManage ? (
                  <Button type="button" onClick={openCreateItem}>
                    <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    Add First Ingredient
                  </Button>
                ) : undefined
              }
            />
          ) : viewMode === 'grid' ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((item) => (
                <IngredientCard
                  key={item.id}
                  item={item}
                  categoryName={item.categoryId ? categoriesById.get(item.categoryId)?.name : null}
                  locationName={
                    item.defaultLocationId
                      ? locationsById.get(item.defaultLocationId)?.name
                      : null
                  }
                  imageUrl={item.imagePath ? signedUrls[item.imagePath] ?? null : null}
                  currency={currency}
                  showCosts={bundle.hasSensitiveCostingAccess}
                  canManage={canManage || canAdjust}
                  onEdit={canManage ? openEditItem : undefined}
                  onQuickMove={
                    canAdjust
                      ? (target) => {
                          setQuickMoveItem(target);
                          setQuickMoveUnitId(target.baseUnitId ?? '');
                          setQuickMoveLocId(target.defaultLocationId ?? '');
                          setQuickMoveQty('1');
                          setQuickMoveCostRupees(
                            target.currentUnitCostPaise > 0
                              ? String((target.currentUnitCostPaise / 100).toFixed(2))
                              : ''
                          );
                          setQuickMoveReason('');
                        }
                      : undefined
                  }
                  onArchiveToggle={canManage ? (t) => void handleArchiveToggle(t) : undefined}
                />
              ))}
            </div>
          ) : (
            <DataTable<InventoryItemRecord>
              rows={filteredItems}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'name',
                  header: 'Ingredient / SKU',
                  render: (row) => (
                    <div>
                      <p className="font-semibold text-foreground">{row.name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {row.sku} · {row.itemType}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'health',
                  header: 'Status',
                  render: (row) => (
                    <StockHealthBadge
                      currentQuantity={row.currentQuantity}
                      lowStockThreshold={row.lowStockThreshold}
                      isActive={row.isActive && !row.deletedAt}
                    />
                  ),
                },
                {
                  key: 'qty',
                  header: 'On Hand / Free',
                  align: 'right',
                  render: (row) => (
                    <span className="font-mono text-xs">
                      {row.currentQuantity} {row.unit} ({row.availableQuantity} free)
                    </span>
                  ),
                },
                {
                  key: 'cost',
                  header: 'Avg Cost',
                  align: 'right',
                  render: (row) =>
                    bundle.hasSensitiveCostingAccess
                      ? formatCurrencyFromPaise(
                          row.averageCostPaise || row.currentUnitCostPaise,
                          currency
                        )
                      : 'Restricted',
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'right',
                  render: (row) => (
                    <div className="flex justify-end gap-1.5">
                      {canManage ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditItem(row)}
                        >
                          Edit
                        </Button>
                      ) : null}
                    </div>
                  ),
                },
              ]}
            />
          )}
        </div>
      ) : null}

      {section === 'categories' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <BentoCard
              title={editingCat ? 'Edit Category' : 'Add Inventory Category'}
              description="Separate food ingredients from packaging and cleaning supplies."
            >
              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await mutations.upsertCategory.mutateAsync({
                      id: editingCat?.id,
                      name: catName.trim(),
                      itemType: catType,
                      description: catDesc.trim() || null,
                    });
                    setEditingCat(null);
                    setCatName('');
                    setCatDesc('');
                    setToast({ title: 'Category saved', tone: 'success' });
                  } catch (err) {
                    setToast({
                      title: 'Category save failed',
                      description: err instanceof Error ? err.message : 'Error',
                      tone: 'error',
                    });
                  }
                }}
              >
                <LabeledInput
                  label="Category Name"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                  placeholder="e.g., Fresh Spices"
                />
                <SelectControl
                  label="Classification Type"
                  value={catType}
                  onChange={(v) => setCatType(v as InventoryItemType)}
                  options={INVENTORY_ITEM_TYPES.map((t) => ({ value: t, label: t }))}
                />
                <LabeledInput
                  label="Description"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Optional usage notes"
                />
                <div className="flex gap-2">
                  <Button type="submit" disabled={!canManage || !catName.trim()}>
                    {editingCat ? 'Update Category' : 'Create Category'}
                  </Button>
                  {editingCat ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setEditingCat(null);
                        setCatName('');
                        setCatDesc('');
                      }}
                    >
                      Cancel
                    </Button>
                  ) : null}
                </div>
              </form>
            </BentoCard>
          </div>
          <div className="lg:col-span-7">
            <DataTable<InventoryCategoryRecord>
              rows={bundle.categories}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'name',
                  header: 'Category',
                  render: (row) => (
                    <div>
                      <p className="font-semibold text-foreground">{row.name}</p>
                      <p className="text-xs text-muted-foreground">{row.description ?? row.slug}</p>
                    </div>
                  ),
                },
                {
                  key: 'type',
                  header: 'Group',
                  render: (row) => <span className="text-xs font-medium">{row.itemType}</span>,
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'right',
                  render: (row) =>
                    canManage ? (
                      <div className="flex justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingCat(row);
                            setCatName(row.name);
                            setCatType(row.itemType);
                            setCatDesc(row.description ?? '');
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            void mutations.upsertCategory.mutateAsync({
                              id: row.id,
                              name: row.name,
                              archive: !row.deletedAt,
                              restore: Boolean(row.deletedAt),
                            })
                          }
                        >
                          {row.deletedAt ? 'Restore' : 'Archive'}
                        </Button>
                      </div>
                    ) : null,
                },
              ]}
            />
          </div>
        </div>
      ) : null}

      {section === 'units' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <BentoCard
              title="Custom Restaurant Unit"
              description="Define restaurant-specific containers while respecting Weight / Volume / Count families."
            >
              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await mutations.upsertUnit.mutateAsync({
                      code: unitCode.trim().toLowerCase(),
                      name: unitName.trim(),
                      symbol: unitSymbol.trim(),
                      unitFamily,
                      baseUnitCode: unitBaseCode.trim().toLowerCase(),
                      conversionFactorToBase: Number(unitFactor),
                    });
                    setUnitCode('');
                    setUnitName('');
                    setUnitSymbol('');
                    setToast({ title: 'Measurement unit saved', tone: 'success' });
                  } catch (err) {
                    setToast({
                      title: 'Unit rejected',
                      description: err instanceof Error ? err.message : 'Invalid unit',
                      tone: 'error',
                    });
                  }
                }}
              >
                <div className="grid grid-cols-2 gap-3">
                  <LabeledInput
                    label="Unit Code"
                    value={unitCode}
                    onChange={(e) => setUnitCode(e.target.value)}
                    placeholder="e.g., tin"
                    required
                  />
                  <LabeledInput
                    label="Symbol"
                    value={unitSymbol}
                    onChange={(e) => setUnitSymbol(e.target.value)}
                    placeholder="tin"
                    required
                  />
                </div>
                <LabeledInput
                  label="Display Name"
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  placeholder="15kg Cooking Tin"
                  required
                />
                <div className="grid grid-cols-3 gap-2">
                  <SelectControl
                    label="Family"
                    value={unitFamily}
                    onChange={(v) => setUnitFamily(v as InventoryUnitFamily)}
                    options={INVENTORY_UNIT_FAMILIES.map((f) => ({ value: f, label: f }))}
                  />
                  <LabeledInput
                    label="Family Base"
                    value={unitBaseCode}
                    onChange={(e) => setUnitBaseCode(e.target.value)}
                    placeholder="g / ml / pc"
                  />
                  <LabeledInput
                    label="Factor"
                    type="number"
                    step="0.0001"
                    value={unitFactor}
                    onChange={(e) => setUnitFactor(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={!canManage}>
                  <Scale className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Save Unit
                </Button>
              </form>
            </BentoCard>

            <BentoCard
              title="Ingredient-Specific Package Conversion"
              description="Safely define verified Weight/Volume/Count package conversions per ingredient (e.g. 1 bottle = 750 ml)."
            >
              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await mutations.upsertItemConversion.mutateAsync({
                      inventoryItemId: convItemId,
                      fromUnitId: convFromUnitId,
                      toUnitId: convToUnitId,
                      factor: Number(convFactor),
                      notes: convNotes.trim() || null,
                    });
                    setToast({ title: 'Ingredient conversion saved', tone: 'success' });
                  } catch (err) {
                    setToast({
                      title: 'Conversion rejected',
                      description: err instanceof Error ? err.message : 'Error',
                      tone: 'error',
                    });
                  }
                }}
              >
                <SelectControl
                  label="Ingredient"
                  value={convItemId}
                  onChange={setConvItemId}
                  options={[
                    { value: '', label: 'Select ingredient…' },
                    ...bundle.items.map((i) => ({ value: i.id, label: `${i.name} (${i.unit})` })),
                  ]}
                />
                <div className="grid grid-cols-2 gap-3">
                  <SelectControl
                    label="From Unit"
                    value={convFromUnitId}
                    onChange={setConvFromUnitId}
                    options={[
                      { value: '', label: 'Select…' },
                      ...bundle.units.map((u) => ({
                        value: u.id,
                        label: `${u.name} (${u.code})`,
                      })),
                    ]}
                  />
                  <SelectControl
                    label="To Unit"
                    value={convToUnitId}
                    onChange={setConvToUnitId}
                    options={[
                      { value: '', label: 'Select…' },
                      ...bundle.units.map((u) => ({
                        value: u.id,
                        label: `${u.name} (${u.code})`,
                      })),
                    ]}
                  />
                </div>
                <LabeledInput
                  label="Exact Factor (1 From = X To)"
                  type="number"
                  step="0.0001"
                  value={convFactor}
                  onChange={(e) => setConvFactor(e.target.value)}
                />
                <LabeledInput
                  label="Notes"
                  value={convNotes}
                  onChange={(e) => setConvNotes(e.target.value)}
                  placeholder="Measured yield per bottle/pack"
                />
                <Button
                  type="submit"
                  disabled={!canManage || !convItemId || !convFromUnitId || !convToUnitId}
                >
                  Save Verified Conversion
                </Button>
              </form>
            </BentoCard>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <DataTable
              rows={bundle.units}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'name',
                  header: 'Unit',
                  render: (row) => (
                    <span className="font-semibold">
                      {row.name} ({row.code})
                    </span>
                  ),
                },
                {
                  key: 'family',
                  header: 'Family',
                  render: (row) => <span className="font-mono text-xs">{row.unitFamily}</span>,
                },
                {
                  key: 'factor',
                  header: 'Base Conversion',
                  render: (row) => (
                    <span className="font-mono text-xs">
                      1 {row.code} = {row.conversionFactorToBase} {row.baseUnitCode}
                    </span>
                  ),
                },
              ]}
            />

            <BentoCard title="Verified Package Conversions">
              {bundle.itemConversions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No custom ingredient conversions saved yet. Standard family conversions (kg↔g, L↔ml) work automatically.
                </p>
              ) : (
                <div className="space-y-2">
                  {bundle.itemConversions.map((conv) => {
                    const item = bundle.items.find((i) => i.id === conv.inventoryItemId);
                    const from = unitsById.get(conv.fromUnitId);
                    const to = unitsById.get(conv.toUnitId);
                    return (
                      <div
                        key={conv.id}
                        className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-foreground">{item?.name ?? 'Ingredient'}</span>
                        <span className="font-mono text-muted-foreground">
                          1 {from?.code ?? '?'} = {conv.factor} {to?.code ?? '?'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </BentoCard>
          </div>
        </div>
      ) : null}

      {section === 'locations' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <BentoCard title="Create Storage Location">
              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await mutations.upsertLocation.mutateAsync({
                      name: locName.trim(),
                      code: locCode.trim().toUpperCase(),
                      locationType: locType,
                      description: locDesc.trim() || null,
                      isDefault: locDefault,
                    });
                    setLocName('');
                    setLocCode('');
                    setLocDesc('');
                    setToast({ title: 'Storage location saved', tone: 'success' });
                  } catch (err) {
                    setToast({
                      title: 'Location save failed',
                      description: err instanceof Error ? err.message : 'Error',
                      tone: 'error',
                    });
                  }
                }}
              >
                <div className="grid grid-cols-2 gap-3">
                  <LabeledInput
                    label="Location Name"
                    value={locName}
                    onChange={(e) => setLocName(e.target.value)}
                    placeholder="Walk-in Cooler"
                    required
                  />
                  <LabeledInput
                    label="Short Code"
                    value={locCode}
                    onChange={(e) => setLocCode(e.target.value)}
                    placeholder="COOLER-1"
                    required
                  />
                </div>
                <SelectControl
                  label="Zone Type"
                  value={locType}
                  onChange={(v) => setLocType(v as InventoryLocationType)}
                  options={INVENTORY_LOCATION_TYPES.map((t) => ({ value: t, label: t }))}
                />
                <LabeledInput
                  label="Description"
                  value={locDesc}
                  onChange={(e) => setLocDesc(e.target.value)}
                />
                <label className="flex items-center gap-2 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={locDefault}
                    onChange={(e) => setLocDefault(e.target.checked)}
                  />
                  Set as primary restaurant default location
                </label>
                <Button type="submit" disabled={!canManage}>
                  <Warehouse className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Save Location
                </Button>
              </form>
            </BentoCard>
          </div>
          <div className="lg:col-span-7">
            <DataTable
              rows={bundle.locations}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'name',
                  header: 'Storage Zone',
                  render: (row) => (
                    <div>
                      <p className="font-semibold text-foreground">
                        {row.name} {row.isDefault ? '(Default)' : ''}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">{row.code}</p>
                    </div>
                  ),
                },
                {
                  key: 'type',
                  header: 'Type',
                  render: (row) => <span className="text-xs">{row.locationType}</span>,
                },
              ]}
            />
          </div>
        </div>
      ) : null}

      <SideDrawer
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
        title={editingItem ? `Edit ${editingItem.name}` : 'Create Ingredient / Supply'}
        description="Configure SKU, measurement units, batch/expiry tracking, and tenant-isolated image."
      >
        <form onSubmit={(e) => void handleSaveItem(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <LabeledInput
              label="Ingredient / Supply Name"
              value={itemForm.name}
              onChange={(e) => setItemForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <LabeledInput
              label="SKU / Code"
              value={itemForm.sku}
              onChange={(e) => setItemForm((p) => ({ ...p, sku: e.target.value }))}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <SelectControl
              label="Category"
              value={itemForm.categoryId}
              onChange={(v) => setItemForm((p) => ({ ...p, categoryId: v }))}
              options={[
                { value: '', label: 'Uncategorized' },
                ...bundle.categories
                  .filter((c) => !c.deletedAt)
                  .map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <SelectControl
              label="Item Type"
              value={itemForm.itemType}
              onChange={(v) => setItemForm((p) => ({ ...p, itemType: v as InventoryItemType }))}
              options={INVENTORY_ITEM_TYPES.map((t) => ({ value: t, label: t }))}
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <SelectControl
              label="Base Unit"
              value={itemForm.baseUnitId}
              onChange={(v) => setItemForm((p) => ({ ...p, baseUnitId: v }))}
              options={bundle.units.map((u) => ({ value: u.id, label: `${u.name} (${u.code})` }))}
            />
            <SelectControl
              label="Purchase Unit"
              value={itemForm.purchaseUnitId}
              onChange={(v) => setItemForm((p) => ({ ...p, purchaseUnitId: v }))}
              options={bundle.units.map((u) => ({ value: u.id, label: `${u.name} (${u.code})` }))}
            />
            <LabeledInput
              label="Pkg Factor"
              type="number"
              step="0.0001"
              value={itemForm.purchaseToBaseFactor}
              onChange={(e) =>
                setItemForm((p) => ({ ...p, purchaseToBaseFactor: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <SelectControl
              label="Default Storage"
              value={itemForm.defaultLocationId}
              onChange={(v) => setItemForm((p) => ({ ...p, defaultLocationId: v }))}
              options={bundle.locations
                .filter((l) => !l.deletedAt)
                .map((l) => ({ value: l.id, label: l.name }))}
            />
            {bundle.suppliers.length > 0 ? (
              <SelectControl
                label="Preferred Supplier"
                value={itemForm.preferredSupplierId}
                onChange={(v) => setItemForm((p) => ({ ...p, preferredSupplierId: v }))}
                options={[
                  { value: '', label: 'None assigned' },
                  ...bundle.suppliers
                    .filter((s) => !s.deletedAt)
                    .map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
            ) : (
              <div />
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <LabeledInput
              label="Reorder Level"
              type="number"
              step="0.01"
              value={itemForm.lowStockThreshold}
              onChange={(e) => setItemForm((p) => ({ ...p, lowStockThreshold: e.target.value }))}
            />
            <LabeledInput
              label="Max Stock Level"
              type="number"
              step="0.01"
              value={itemForm.maxStockLevel}
              onChange={(e) => setItemForm((p) => ({ ...p, maxStockLevel: e.target.value }))}
            />
            {bundle.hasSensitiveCostingAccess ? (
              <LabeledInput
                label={`Unit Cost (${currency})`}
                type="number"
                step="0.01"
                value={itemForm.currentUnitCostRupees}
                onChange={(e) =>
                  setItemForm((p) => ({ ...p, currentUnitCostRupees: e.target.value }))
                }
              />
            ) : (
              <div />
            )}
          </div>

          {!editingItem ? (
            <LabeledInput
              label="Opening Stock Quantity (Base Unit)"
              type="number"
              step="0.01"
              value={itemForm.openingQuantity}
              onChange={(e) => setItemForm((p) => ({ ...p, openingQuantity: e.target.value }))}
            />
          ) : null}

          <div className="space-y-2 rounded-xl border border-border/70 bg-muted/40 p-3 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={itemForm.trackBatches}
                onChange={(e) => setItemForm((p) => ({ ...p, trackBatches: e.target.checked }))}
              />
              Enable batch / lot tracking (FEFO/FIFO)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={itemForm.trackExpiry}
                onChange={(e) => setItemForm((p) => ({ ...p, trackExpiry: e.target.checked }))}
              />
              Track batch expiry dates & automated warnings
            </label>
            {itemForm.trackExpiry ? (
              <LabeledInput
                label="Expiry Warning Lead Days"
                type="number"
                min={1}
                max={365}
                value={itemForm.expiryWarningDays}
                onChange={(e) =>
                  setItemForm((p) => ({ ...p, expiryWarningDays: e.target.value }))
                }
              />
            ) : null}
          </div>

          <div className="space-y-2 rounded-xl border border-border/70 bg-muted/40 p-3">
            <p className="text-xs font-semibold text-foreground">Ingredient Photo</p>
            {itemForm.imagePath && signedUrls[itemForm.imagePath] ? (
              <div className="flex items-center gap-3">
                <img
                  src={signedUrls[itemForm.imagePath]}
                  alt={itemForm.name || 'Preview'}
                  className="h-14 w-14 rounded-lg object-cover"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => void handleRemoveImage()}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  Remove Image
                </Button>
              </div>
            ) : null}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {uploadingImage ? 'Uploading…' : 'Upload Image (JPEG/PNG/WEBP, max 5MB)'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="sr-only"
                onChange={(e) => void handleUploadImage(e.target.files?.[0])}
                disabled={uploadingImage}
              />
            </label>
          </div>

          <LabeledInput
            label="Notes"
            value={itemForm.notes}
            onChange={(e) => setItemForm((p) => ({ ...p, notes: e.target.value }))}
          />

          <div className="flex justify-end gap-2 border-t border-border/60 pt-3">
            <Button type="button" variant="ghost" onClick={() => setItemDrawerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.upsertItem.isPending}>
              {editingItem ? 'Save Changes' : 'Create Ingredient'}
            </Button>
          </div>
        </form>
      </SideDrawer>

      <ResponsiveModal
        open={Boolean(quickMoveItem)}
        onClose={() => setQuickMoveItem(null)}
        title={`Quick Stock Operation: ${quickMoveItem?.name ?? ''}`}
        description={`Current on-hand: ${quickMoveItem?.currentQuantity ?? 0} ${quickMoveItem?.unit ?? ''}`}
      >
        <form onSubmit={(e) => void handleQuickMoveSubmit(e)} className="space-y-3">
          <SelectControl
            label="Operation Type"
            value={quickMoveType}
            onChange={(v) => setQuickMoveType(v as typeof quickMoveType)}
            options={[
              { value: 'IN', label: 'Direct Stock IN (Purchase)' },
              { value: 'OUT', label: 'Manual Stock OUT' },
              { value: 'ADJUSTMENT', label: 'Signed Adjustment (+/- Base Unit)' },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <LabeledInput
              label={quickMoveType === 'ADJUSTMENT' ? 'Signed Delta (+/-)' : 'Quantity'}
              type="number"
              step="0.001"
              value={quickMoveQty}
              onChange={(e) => setQuickMoveQty(e.target.value)}
              required
            />
            <SelectControl
              label="Location"
              value={quickMoveLocId}
              onChange={setQuickMoveLocId}
              options={bundle.locations
                .filter((l) => !l.deletedAt)
                .map((l) => ({ value: l.id, label: l.name }))}
            />
          </div>
          {quickMoveType !== 'ADJUSTMENT' && bundle.hasSensitiveCostingAccess ? (
            <LabeledInput
              label={`Unit Cost (${currency})`}
              type="number"
              step="0.01"
              value={quickMoveCostRupees}
              onChange={(e) => setQuickMoveCostRupees(e.target.value)}
            />
          ) : null}
          <LabeledInput
            label="Reason"
            value={quickMoveReason}
            onChange={(e) => setQuickMoveReason(e.target.value)}
            placeholder="Cycle check, kitchen prep transfer, emergency buy…"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setQuickMoveItem(null)}>
              Cancel
            </Button>
            <Button type="submit">Post Movement</Button>
          </div>
        </form>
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
