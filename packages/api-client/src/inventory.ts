import type {
  GoodsReceiptItemRecord,
  GoodsReceiptRecord,
  InventoryAlertRecord,
  InventoryAlertStatus,
  InventoryBatchRecord,
  InventoryCategoryRecord,
  InventoryCommandBundle,
  InventoryConsumptionRecord,
  InventoryItemRecord,
  InventoryLocationRecord,
  InventorySettingsRecord,
  InventoryStockBalanceRecord,
  InventoryStockCountItemRecord,
  InventoryStockCountRecord,
  InventoryUnitConversionRecord,
  InventoryUnitRecord,
  InventoryWastageReason,
  InventoryWastageRecord,
  Json,
  PurchaseOrderItemRecord,
  PurchaseOrderRecord,
  RecipeIngredientRecord,
  RecipeRecord,
  StockMovementRecord,
  StockMovementType,
  SupplierRecord,
} from '@restropilot/types';
import type { RestroPilotSupabaseClient } from './index';

export interface FetchInventoryBundleOptions {
  includeSensitiveCosting?: boolean;
  includeSuppliersPurchases?: boolean;
  movementLimit?: number;
  consumptionLimit?: number;
}

function toNum(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function toNullableNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function fetchInventoryCommandBundle(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  options?: FetchInventoryBundleOptions
): Promise<InventoryCommandBundle> {
  const includeSensitiveCosting = options?.includeSensitiveCosting ?? true;
  const includeSuppliersPurchases = options?.includeSuppliersPurchases ?? true;
  const movementLimit = options?.movementLimit ?? 250;
  const consumptionLimit = options?.consumptionLimit ?? 200;

  const [
    catRes,
    unitRes,
    locRes,
    convRes,
    itemRes,
    balRes,
    batchRes,
    movRes,
    supRes,
    poRes,
    poItemRes,
    grnRes,
    grnItemRes,
    recRes,
    recIngRes,
    consRes,
    wasteRes,
    countRes,
    countItemRes,
    alertRes,
    setRes,
  ] = await Promise.all([
    client
      .from('inventory_categories')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true }),
    client
      .from('inventory_units')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('unit_family', { ascending: true }),
    client
      .from('inventory_locations')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('is_default', { ascending: false }),
    client
      .from('inventory_item_unit_conversions')
      .select('*')
      .eq('restaurant_id', restaurantId),
    client
      .from('inventory_items')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('name', { ascending: true }),
    client
      .from('inventory_stock_balances')
      .select('*')
      .eq('restaurant_id', restaurantId),
    client
      .from('inventory_batches')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('expiry_date', { ascending: true, nullsFirst: false }),
    client
      .from('stock_movements')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(movementLimit),
    includeSuppliersPurchases
      ? client
          .from('suppliers')
          .select('*')
          .eq('restaurant_id', restaurantId)
          .order('name', { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    includeSuppliersPurchases
      ? client
          .from('purchase_orders')
          .select('*')
          .eq('restaurant_id', restaurantId)
          .order('created_at', { ascending: false })
          .limit(120)
      : Promise.resolve({ data: [], error: null }),
    includeSuppliersPurchases
      ? client
          .from('purchase_order_items')
          .select('*')
          .eq('restaurant_id', restaurantId)
      : Promise.resolve({ data: [], error: null }),
    includeSuppliersPurchases
      ? client
          .from('goods_receipts')
          .select('*')
          .eq('restaurant_id', restaurantId)
          .order('received_at', { ascending: false })
          .limit(120)
      : Promise.resolve({ data: [], error: null }),
    includeSuppliersPurchases
      ? client
          .from('goods_receipt_items')
          .select('*')
          .eq('restaurant_id', restaurantId)
      : Promise.resolve({ data: [], error: null }),
    client
      .from('recipes')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .order('version_number', { ascending: false }),
    client
      .from('recipe_ingredients')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true }),
    client
      .from('inventory_consumptions')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(consumptionLimit),
    client
      .from('inventory_wastage')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('recorded_at', { ascending: false })
      .limit(150),
    client
      .from('inventory_stock_counts')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('started_at', { ascending: false })
      .limit(60),
    client
      .from('inventory_stock_count_items')
      .select('*')
      .eq('restaurant_id', restaurantId),
    client
      .from('inventory_alerts')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(150),
    client
      .from('inventory_settings')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .maybeSingle(),
  ]);

  const errors = [
    catRes.error,
    unitRes.error,
    locRes.error,
    convRes.error,
    itemRes.error,
    balRes.error,
    batchRes.error,
    movRes.error,
    supRes.error,
    poRes.error,
    poItemRes.error,
    grnRes.error,
    grnItemRes.error,
    recRes.error,
    recIngRes.error,
    consRes.error,
    wasteRes.error,
    countRes.error,
    countItemRes.error,
    alertRes.error,
    setRes.error,
  ].filter(Boolean);

  if (errors.length > 0 && errors[0]) {
    throw new Error(errors[0].message);
  }

  const categories: InventoryCategoryRecord[] = (catRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    itemType: row.item_type,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const units: InventoryUnitRecord[] = (unitRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    code: row.code,
    name: row.name,
    symbol: row.symbol,
    unitFamily: row.unit_family,
    isBaseUnit: row.is_base_unit,
    baseUnitCode: row.base_unit_code,
    conversionFactorToBase: toNum(row.conversion_factor_to_base, 1),
    isSystem: row.is_system,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const locations: InventoryLocationRecord[] = (locRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    name: row.name,
    code: row.code,
    locationType: row.location_type as InventoryLocationRecord['locationType'],
    description: row.description,
    isDefault: row.is_default,
    isActive: row.is_active,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const itemConversions: InventoryUnitConversionRecord[] = (convRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    inventoryItemId: row.inventory_item_id,
    fromUnitId: row.from_unit_id,
    toUnitId: row.to_unit_id,
    factor: toNum(row.factor, 1),
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const items: InventoryItemRecord[] = (itemRes.data ?? []).map((row) => {
    const currentQuantity = toNum(row.current_quantity, 0);
    const reservedQuantity = toNum(row.reserved_quantity, 0);
    const availableQuantity = Math.max(
      0,
      Number((currentQuantity - reservedQuantity).toFixed(4))
    );
    const unitCost = includeSensitiveCosting ? toNum(row.current_unit_cost_paise, 0) : 0;
    const avgCost = includeSensitiveCosting ? toNum(row.average_cost_paise, 0) : 0;
    const lastCost = includeSensitiveCosting ? toNum(row.last_purchase_cost_paise, 0) : 0;
    const valuation = includeSensitiveCosting
      ? Math.round(currentQuantity * (avgCost > 0 ? avgCost : unitCost))
      : 0;
    return {
      id: row.id,
      restaurantId: row.restaurant_id,
      sku: row.sku,
      name: row.name,
      categoryId: row.category_id,
      itemType: row.item_type,
      imagePath: row.image_path,
      unit: row.unit,
      baseUnitId: row.base_unit_id,
      purchaseUnitId: row.purchase_unit_id,
      purchaseUnit: row.purchase_unit,
      purchaseToBaseFactor: toNum(row.purchase_to_base_factor, 1),
      currentQuantity,
      reservedQuantity,
      availableQuantity,
      lowStockThreshold: toNum(row.low_stock_threshold, 0),
      maxStockLevel: toNullableNum(row.max_stock_level),
      preferredSupplierId: row.preferred_supplier_id,
      defaultLocationId: row.default_location_id,
      trackBatches: row.track_batches,
      trackExpiry: row.track_expiry,
      expiryWarningDays: row.expiry_warning_days,
      currentUnitCostPaise: unitCost,
      averageCostPaise: avgCost,
      lastPurchaseCostPaise: lastCost,
      estimatedValuationPaise: valuation,
      notes: row.notes,
      isActive: row.is_active,
      deletedAt: row.deleted_at,
      version: row.version,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });

  const stockBalances: InventoryStockBalanceRecord[] = (balRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    inventoryItemId: row.inventory_item_id,
    locationId: row.location_id,
    onHandQuantity: toNum(row.on_hand_quantity, 0),
    reservedQuantity: toNum(row.reserved_quantity, 0),
    updatedAt: row.updated_at,
  }));

  const batches: InventoryBatchRecord[] = (batchRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    inventoryItemId: row.inventory_item_id,
    locationId: row.location_id,
    supplierId: row.supplier_id,
    goodsReceiptId: row.goods_receipt_id,
    batchNumber: row.batch_number,
    manufacturingDate: row.manufacturing_date,
    receivedDate: row.received_date,
    expiryDate: row.expiry_date,
    originalQuantity: toNum(row.original_quantity, 0),
    remainingQuantity: toNum(row.remaining_quantity, 0),
    reservedQuantity: toNum(row.reserved_quantity, 0),
    unitCostPaise: includeSensitiveCosting ? toNum(row.unit_cost_paise, 0) : 0,
    status: row.status,
    notes: row.notes,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const movements: StockMovementRecord[] = (movRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    inventoryItemId: row.inventory_item_id,
    movementType: row.movement_type as StockMovementType,
    quantityDelta: toNum(row.quantity_delta, 0),
    balanceAfter: toNum(row.balance_after, 0),
    previousBalance: toNullableNum(row.previous_balance),
    unitCode: row.unit_code,
    originalQuantity: toNullableNum(row.original_quantity),
    unitCostPaise: includeSensitiveCosting ? toNullableNum(row.unit_cost_paise) : null,
    totalCostPaise: includeSensitiveCosting ? toNullableNum(row.total_cost_paise) : null,
    locationId: row.location_id,
    targetLocationId: row.target_location_id,
    batchId: row.batch_id,
    referenceType: row.reference_type,
    referenceId: row.reference_id,
    idempotencyKey: row.idempotency_key,
    reason: row.reason,
    notes: row.notes,
    recordedBy: row.recorded_by,
    createdAt: row.created_at,
  }));

  const suppliers: SupplierRecord[] = (supRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    name: row.name,
    contactName: row.contact_name,
    phone: row.phone,
    email: row.email,
    address: row.address,
    gstin: row.gstin,
    suppliedCategories: row.supplied_categories ?? [],
    paymentTerms: row.payment_terms,
    leadTimeDays: row.lead_time_days,
    notes: row.notes,
    isActive: row.is_active,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const poItemsByOrder = new Map<string, PurchaseOrderItemRecord[]>();
  for (const line of poItemRes.data ?? []) {
    const mapped: PurchaseOrderItemRecord = {
      id: line.id,
      restaurantId: line.restaurant_id,
      purchaseOrderId: line.purchase_order_id,
      inventoryItemId: line.inventory_item_id,
      orderedQuantity: toNum(line.ordered_quantity, 0),
      receivedQuantity: toNum(line.received_quantity, 0),
      purchaseUnitCode: line.purchase_unit_code,
      baseConversionFactor: toNum(line.base_conversion_factor, 1),
      unitCostPaise: includeSensitiveCosting ? toNum(line.unit_cost_paise, 0) : 0,
      taxRateBps: line.tax_rate_bps,
      lineTotalPaise: includeSensitiveCosting ? toNum(line.line_total_paise, 0) : 0,
      notes: line.notes,
      createdAt: line.created_at,
      updatedAt: line.updated_at,
    };
    const arr = poItemsByOrder.get(line.purchase_order_id) ?? [];
    arr.push(mapped);
    poItemsByOrder.set(line.purchase_order_id, arr);
  }

  const purchaseOrders: PurchaseOrderRecord[] = (poRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    poNumber: row.po_number,
    supplierId: row.supplier_id,
    destinationLocationId: row.destination_location_id,
    status: row.status,
    currency: row.currency,
    subtotalPaise: includeSensitiveCosting ? toNum(row.subtotal_paise, 0) : 0,
    taxPaise: includeSensitiveCosting ? toNum(row.tax_paise, 0) : 0,
    totalPaise: includeSensitiveCosting ? toNum(row.total_paise, 0) : 0,
    expectedDeliveryDate: row.expected_delivery_date,
    orderedAt: row.ordered_at,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    receivedAt: row.received_at,
    cancelledBy: row.cancelled_by,
    cancelledAt: row.cancelled_at,
    cancellationReason: row.cancellation_reason,
    notes: row.notes,
    createdBy: row.created_by,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: poItemsByOrder.get(row.id) ?? [],
  }));

  const grnItemsByReceipt = new Map<string, GoodsReceiptItemRecord[]>();
  for (const line of grnItemRes.data ?? []) {
    const mapped: GoodsReceiptItemRecord = {
      id: line.id,
      restaurantId: line.restaurant_id,
      goodsReceiptId: line.goods_receipt_id,
      purchaseOrderItemId: line.purchase_order_item_id,
      inventoryItemId: line.inventory_item_id,
      locationId: line.location_id,
      batchId: line.batch_id,
      batchNumber: line.batch_number,
      manufacturingDate: line.manufacturing_date,
      expiryDate: line.expiry_date,
      receivedQuantity: toNum(line.received_quantity, 0),
      baseQuantity: toNum(line.base_quantity, 0),
      unitCostPaise: includeSensitiveCosting ? toNum(line.unit_cost_paise, 0) : 0,
      lineTotalPaise: includeSensitiveCosting ? toNum(line.line_total_paise, 0) : 0,
      createdAt: line.created_at,
    };
    const arr = grnItemsByReceipt.get(line.goods_receipt_id) ?? [];
    arr.push(mapped);
    grnItemsByReceipt.set(line.goods_receipt_id, arr);
  }

  const goodsReceipts: GoodsReceiptRecord[] = (grnRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    purchaseOrderId: row.purchase_order_id,
    supplierId: row.supplier_id,
    grnNumber: row.grn_number,
    totalCostPaise: includeSensitiveCosting ? toNum(row.total_cost_paise, 0) : 0,
    idempotencyKey: row.idempotency_key,
    notes: row.notes,
    receivedBy: row.received_by,
    receivedAt: row.received_at,
    createdAt: row.created_at,
    items: grnItemsByReceipt.get(row.id) ?? [],
  }));

  const recipeIngsByRecipe = new Map<string, RecipeIngredientRecord[]>();
  for (const ing of recIngRes.data ?? []) {
    const mapped: RecipeIngredientRecord = {
      id: ing.id,
      restaurantId: ing.restaurant_id,
      recipeId: ing.recipe_id,
      inventoryItemId: ing.inventory_item_id,
      scopeType: ing.scope_type as RecipeIngredientRecord['scopeType'],
      variantId: ing.variant_id,
      addonId: ing.addon_id,
      overrideMode: ing.override_mode as RecipeIngredientRecord['overrideMode'],
      replacesInventoryItemId: ing.replaces_inventory_item_id,
      quantity: toNum(ing.quantity, 0),
      unitId: ing.unit_id,
      unitCode: ing.unit_code,
      conversionFactorToBase: toNum(ing.conversion_factor_to_base, 1),
      wastageFactorPct: toNum(ing.wastage_factor_pct, 0),
      notes: ing.notes,
      sortOrder: ing.sort_order,
      createdAt: ing.created_at,
    };
    const arr = recipeIngsByRecipe.get(ing.recipe_id) ?? [];
    arr.push(mapped);
    recipeIngsByRecipe.set(ing.recipe_id, arr);
  }

  const recipes: RecipeRecord[] = (recRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    menuItemId: row.menu_item_id,
    recipeName: row.recipe_name,
    versionNumber: row.version_number,
    isActive: row.is_active,
    yieldQuantity: toNum(row.yield_quantity, 1),
    yieldUnit: row.yield_unit,
    expectedPrepMinutes: row.expected_prep_minutes,
    preparationNotes: row.preparation_notes,
    estimatedCostPaise: includeSensitiveCosting ? toNum(row.estimated_cost_paise, 0) : 0,
    createdBy: row.created_by,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ingredients: recipeIngsByRecipe.get(row.id) ?? [],
  }));

  const consumptions: InventoryConsumptionRecord[] = (consRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    orderId: row.order_id,
    orderItemId: row.order_item_id,
    kitchenTicketItemId: row.kitchen_ticket_item_id,
    menuItemId: row.menu_item_id,
    recipeId: row.recipe_id,
    recipeVersion: row.recipe_version,
    inventoryItemId: row.inventory_item_id,
    locationId: row.location_id,
    batchId: row.batch_id,
    eventStage: row.event_stage as InventoryConsumptionRecord['eventStage'],
    idempotencyKey: row.idempotency_key,
    requiredBaseQuantity: toNum(row.required_base_quantity, 0),
    consumedBaseQuantity: toNum(row.consumed_base_quantity, 0),
    shortageQuantity: toNum(row.shortage_quantity, 0),
    unitCostPaiseSnapshot: includeSensitiveCosting ? toNum(row.unit_cost_paise_snapshot, 0) : 0,
    totalCostPaiseSnapshot: includeSensitiveCosting ? toNum(row.total_cost_paise_snapshot, 0) : 0,
    stockMovementId: row.stock_movement_id,
    notes: row.notes,
    createdBy: row.created_by,
    createdAt: row.created_at,
  }));

  const wastage: InventoryWastageRecord[] = (wasteRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    inventoryItemId: row.inventory_item_id,
    batchId: row.batch_id,
    locationId: row.location_id,
    orderId: row.order_id,
    quantity: toNum(row.quantity, 0),
    unitCode: row.unit_code,
    baseQuantity: toNum(row.base_quantity, 0),
    unitCostPaiseSnapshot: includeSensitiveCosting ? toNum(row.unit_cost_paise_snapshot, 0) : 0,
    estimatedCostPaise: includeSensitiveCosting ? toNum(row.estimated_cost_paise, 0) : 0,
    reason: row.reason,
    notes: row.notes,
    alreadyConsumedInPrep: row.already_consumed_in_prep,
    stockMovementId: row.stock_movement_id,
    recordedBy: row.recorded_by,
    recordedAt: row.recorded_at,
    createdAt: row.created_at,
  }));

  const countItemsByCount = new Map<string, InventoryStockCountItemRecord[]>();
  for (const line of countItemRes.data ?? []) {
    const mapped: InventoryStockCountItemRecord = {
      id: line.id,
      restaurantId: line.restaurant_id,
      stockCountId: line.stock_count_id,
      inventoryItemId: line.inventory_item_id,
      expectedQuantity: toNum(line.expected_quantity, 0),
      countedQuantity: toNum(line.counted_quantity, 0),
      varianceQuantity: toNum(line.variance_quantity, 0),
      unitCostPaiseSnapshot: includeSensitiveCosting ? toNum(line.unit_cost_paise_snapshot, 0) : 0,
      itemVersionSnapshot: line.item_version_snapshot,
      adjustmentReason: line.adjustment_reason,
      stockMovementId: line.stock_movement_id,
      updatedAt: line.updated_at,
    };
    const arr = countItemsByCount.get(line.stock_count_id) ?? [];
    arr.push(mapped);
    countItemsByCount.set(line.stock_count_id, arr);
  }

  const stockCounts: InventoryStockCountRecord[] = (countRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    countNumber: row.count_number,
    locationId: row.location_id,
    status: row.status,
    notes: row.notes,
    startedBy: row.started_by,
    startedAt: row.started_at,
    submittedBy: row.submitted_by,
    submittedAt: row.submitted_at,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: countItemsByCount.get(row.id) ?? [],
  }));

  const alerts: InventoryAlertRecord[] = (alertRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    alertType: row.alert_type,
    status: row.status,
    inventoryItemId: row.inventory_item_id,
    batchId: row.batch_id,
    purchaseOrderId: row.purchase_order_id,
    menuItemId: row.menu_item_id,
    title: row.title,
    message: row.message,
    dedupKey: row.dedup_key,
    acknowledgedBy: row.acknowledged_by,
    acknowledgedAt: row.acknowledged_at,
    resolvedBy: row.resolved_by,
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const settingsRow = setRes.data;
  const settings: InventorySettingsRecord | null = settingsRow
    ? {
        id: settingsRow.id,
        restaurantId: settingsRow.restaurant_id,
        defaultLocationId: settingsRow.default_location_id,
        defaultValuationMethod: settingsRow.default_valuation_method,
        lowStockThresholdMultiplier: toNum(settingsRow.low_stock_threshold_multiplier, 1),
        expiryWarningDays: settingsRow.expiry_warning_days,
        autoConsumptionEnabled: settingsRow.auto_consumption_enabled,
        consumptionTrigger: settingsRow.consumption_trigger,
        reserveStockOnOrderAccept: settingsRow.reserve_stock_on_order_accept,
        insufficientStockPolicy: settingsRow.insufficient_stock_policy,
        batchTrackingDefault: settingsRow.batch_tracking_default,
        purchaseApprovalRequired: settingsRow.purchase_approval_required,
        notifyLowStockEnabled: settingsRow.notify_low_stock_enabled,
        notifyExpiryEnabled: settingsRow.notify_expiry_enabled,
        notifyUnmappedRecipeEnabled: settingsRow.notify_unmapped_recipe_enabled,
        version: settingsRow.version,
        createdAt: settingsRow.created_at,
        updatedAt: settingsRow.updated_at,
      }
    : null;

  return {
    categories,
    units,
    locations,
    itemConversions,
    items,
    stockBalances,
    batches,
    movements,
    suppliers,
    purchaseOrders,
    goodsReceipts,
    recipes,
    consumptions,
    wastage,
    stockCounts,
    alerts,
    settings,
    hasSensitiveCostingAccess: includeSensitiveCosting,
  };
}

export async function upsertInventoryCategoryRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('upsert_inventory_category', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertInventoryUnitRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('upsert_inventory_unit', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertInventoryItemConversionRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  inventoryItemId: string,
  fromUnitId: string,
  toUnitId: string,
  factor: number,
  notes?: string | null
) {
  const { data, error } = await client.rpc('upsert_inventory_item_conversion', {
    p_restaurant_id: restaurantId,
    p_inventory_item_id: inventoryItemId,
    p_from_unit_id: fromUnitId,
    p_to_unit_id: toUnitId,
    p_factor: factor,
    p_notes: notes ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertInventoryLocationRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('upsert_inventory_location', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertSupplierRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('upsert_supplier', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertInventoryItemRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('upsert_inventory_item', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function archiveOrRestoreInventoryItemRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  itemId: string,
  action: 'ARCHIVE' | 'RESTORE'
) {
  const { data, error } = await client.rpc('archive_or_restore_inventory_item', {
    p_restaurant_id: restaurantId,
    p_item_id: itemId,
    p_action: action,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function recordManualStockMovementRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  input: {
    inventoryItemId: string;
    movementType: StockMovementType;
    quantity: number;
    unitId?: string | null;
    locationId?: string | null;
    batchId?: string | null;
    unitCostPaise?: number | null;
    reason?: string | null;
    idempotencyKey?: string | null;
  }
) {
  const { data, error } = await client.rpc('record_manual_stock_movement', {
    p_restaurant_id: restaurantId,
    p_inventory_item_id: input.inventoryItemId,
    p_movement_type: input.movementType,
    p_quantity: input.quantity,
    p_unit_id: input.unitId ?? undefined,
    p_location_id: input.locationId ?? undefined,
    p_batch_id: input.batchId ?? undefined,
    p_unit_cost_paise: input.unitCostPaise ?? undefined,
    p_reason: input.reason ?? undefined,
    p_idempotency_key: input.idempotencyKey ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function adjustInventoryStockSignedRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  input: {
    inventoryItemId: string;
    signedDelta: number;
    locationId?: string | null;
    reason?: string | null;
    idempotencyKey?: string | null;
  }
) {
  const { data, error } = await client.rpc('adjust_inventory_stock_signed', {
    p_restaurant_id: restaurantId,
    p_inventory_item_id: input.inventoryItemId,
    p_signed_delta: input.signedDelta,
    p_location_id: input.locationId ?? undefined,
    p_reason: input.reason ?? undefined,
    p_idempotency_key: input.idempotencyKey ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function transferInventoryStockRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  input: {
    inventoryItemId: string;
    fromLocationId: string;
    toLocationId: string;
    quantity: number;
    unitId?: string | null;
    reason?: string | null;
    idempotencyKey?: string | null;
  }
) {
  const { data, error } = await client.rpc('transfer_inventory_stock', {
    p_restaurant_id: restaurantId,
    p_inventory_item_id: input.inventoryItemId,
    p_from_location_id: input.fromLocationId,
    p_to_location_id: input.toLocationId,
    p_quantity: input.quantity,
    p_unit_id: input.unitId ?? undefined,
    p_reason: input.reason ?? undefined,
    p_idempotency_key: input.idempotencyKey ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertPurchaseOrderRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('upsert_purchase_order', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function receivePurchaseOrderGoodsRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  input: {
    purchaseOrderId: string;
    items: Array<Record<string, unknown>>;
    notes?: string | null;
    idempotencyKey?: string | null;
  }
) {
  const { data, error } = await client.rpc('receive_purchase_order_goods', {
    p_restaurant_id: restaurantId,
    p_purchase_order_id: input.purchaseOrderId,
    p_items: input.items as Json,
    p_notes: input.notes ?? undefined,
    p_idempotency_key: input.idempotencyKey ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function syncInventoryBatchStatusesRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string
) {
  const { data, error } = await client.rpc('sync_inventory_batch_statuses', {
    p_restaurant_id: restaurantId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function quarantineOrRestoreBatchRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  batchId: string,
  action: 'QUARANTINE' | 'RESTORE'
) {
  const { data, error } = await client.rpc('quarantine_or_restore_batch', {
    p_restaurant_id: restaurantId,
    p_batch_id: batchId,
    p_action: action,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertRecipeVersionRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('upsert_recipe_version', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function reverseOrderConsumptionRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  input: {
    consumptionId: string;
    reason: string;
    idempotencyKey?: string | null;
  }
) {
  const { data, error } = await client.rpc('reverse_order_consumption', {
    p_restaurant_id: restaurantId,
    p_consumption_id: input.consumptionId,
    p_reason: input.reason,
    p_idempotency_key: input.idempotencyKey ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function retryPendingOrderConsumptionRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  orderId: string,
  orderItemId: string
) {
  const { data, error } = await client.rpc('retry_pending_order_consumption', {
    p_restaurant_id: restaurantId,
    p_order_id: orderId,
    p_order_item_id: orderItemId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function recordInventoryWastageRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  input: {
    inventoryItemId: string;
    quantity: number;
    unitId?: string | null;
    batchId?: string | null;
    locationId?: string | null;
    orderId?: string | null;
    reason: InventoryWastageReason;
    notes?: string | null;
    alreadyConsumedInPrep?: boolean;
    idempotencyKey?: string | null;
  }
) {
  const { data, error } = await client.rpc('record_inventory_wastage', {
    p_restaurant_id: restaurantId,
    p_inventory_item_id: input.inventoryItemId,
    p_quantity: input.quantity,
    p_unit_id: input.unitId ?? undefined,
    p_batch_id: input.batchId ?? undefined,
    p_location_id: input.locationId ?? undefined,
    p_order_id: input.orderId ?? undefined,
    p_reason: input.reason,
    p_notes: input.notes ?? undefined,
    p_already_consumed_in_prep: input.alreadyConsumedInPrep ?? false,
    p_idempotency_key: input.idempotencyKey ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function createInventoryStockCountRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  input: {
    locationId?: string | null;
    notes?: string | null;
    items: Array<{
      inventoryItemId: string;
      countedQuantity: number;
      adjustmentReason?: string | null;
    }>;
    submitForApproval?: boolean;
  }
) {
  const { data, error } = await client.rpc('create_inventory_stock_count', {
    p_restaurant_id: restaurantId,
    p_location_id: input.locationId ?? undefined,
    p_notes: input.notes ?? undefined,
    p_items: input.items as Json,
    p_submit_for_approval: input.submitForApproval ?? false,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function approveInventoryStockCountRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  stockCountId: string,
  action: 'SUBMIT' | 'APPROVE' | 'CANCEL' = 'APPROVE'
) {
  const { data, error } = await client.rpc('approve_inventory_stock_count', {
    p_restaurant_id: restaurantId,
    p_stock_count_id: stockCountId,
    p_action: action,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateInventoryAlertStatusRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  alertId: string,
  status: InventoryAlertStatus
) {
  const { data, error } = await client.rpc('update_inventory_alert_status', {
    p_restaurant_id: restaurantId,
    p_alert_id: alertId,
    p_status: status,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateInventorySettingsRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('update_inventory_settings', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export type { CsvReportPayload } from '@restropilot/types';
