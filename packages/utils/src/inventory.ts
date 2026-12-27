export type InventoryUnitFamilyLike = 'WEIGHT' | 'VOLUME' | 'COUNT';
export type InventoryValuationMethodLike = 'WEIGHTED_AVERAGE' | 'FIFO' | 'FEFO';
export type InventoryConsumptionTriggerLike = 'ON_PREP_START' | 'ON_ORDER_ACCEPT';
export type InventoryShortagePolicyLike =
  | 'ALLOW_SHORTAGE_WARNING'
  | 'DEDUCT_AVAILABLE_ONLY'
  | 'STRICT_BLOCK';
export type InventoryBatchStatusLike =
  | 'AVAILABLE'
  | 'EXPIRING_SOON'
  | 'EXPIRED'
  | 'QUARANTINED'
  | 'DEPLETED';
export type RecipeScopeTypeLike = 'BASE' | 'VARIANT' | 'ADDON';
export type RecipeOverrideModeLike = 'ADD' | 'REPLACE_BASE_INGREDIENT';

export interface InventoryUnitLike {
  id: string;
  code: string;
  unitFamily: InventoryUnitFamilyLike;
  conversionFactorToBase: number;
}

export interface InventoryUnitConversionLike {
  fromUnitId: string;
  toUnitId: string;
  factor: number;
}

export interface RecipeIngredientLike {
  inventoryItemId: string;
  scopeType: RecipeScopeTypeLike;
  variantId: string | null;
  addonId: string | null;
  overrideMode: RecipeOverrideModeLike;
  replacesInventoryItemId: string | null;
  quantity: number;
  unitCode: string;
  conversionFactorToBase: number;
  wastageFactorPct: number;
}

export interface RecipeLike {
  id: string;
  yieldQuantity: number;
  ingredients: readonly RecipeIngredientLike[];
}

export interface EffectiveRecipeCostLineLike {
  inventoryItemId: string;
  ingredientName: string;
  baseUnitCode: string;
  scopeType: RecipeScopeTypeLike;
  grossBaseQuantity: number;
  wastageAdjustedBaseQuantity: number;
  unitCostPaise: number;
  lineCostPaise: number;
}

export interface EffectiveRecipeCostBreakdownLike {
  recipeId: string | null;
  yieldQuantity: number;
  totalBatchCostPaise: number;
  costPerServingPaise: number;
  lines: EffectiveRecipeCostLineLike[];
}

export interface InventoryBatchLike {
  id: string;
  batchNumber: string;
  remainingQuantity: number;
  reservedQuantity: number;
  unitCostPaise: number;
  status: InventoryBatchStatusLike;
  expiryDate: string | null;
  receivedDate: string;
  createdAt: string;
}

export const DEFAULT_INVENTORY_SETTINGS: {
  defaultLocationId: string | null;
  defaultValuationMethod: InventoryValuationMethodLike;
  lowStockThresholdMultiplier: number;
  expiryWarningDays: number;
  autoConsumptionEnabled: boolean;
  consumptionTrigger: InventoryConsumptionTriggerLike;
  reserveStockOnOrderAccept: boolean;
  insufficientStockPolicy: InventoryShortagePolicyLike;
  batchTrackingDefault: boolean;
  purchaseApprovalRequired: boolean;
  notifyLowStockEnabled: boolean;
  notifyExpiryEnabled: boolean;
  notifyUnmappedRecipeEnabled: boolean;
  version: number;
} = {
  defaultLocationId: null,
  defaultValuationMethod: 'WEIGHTED_AVERAGE',
  lowStockThresholdMultiplier: 1,
  expiryWarningDays: 7,
  autoConsumptionEnabled: true,
  consumptionTrigger: 'ON_PREP_START',
  reserveStockOnOrderAccept: false,
  insufficientStockPolicy: 'ALLOW_SHORTAGE_WARNING',
  batchTrackingDefault: false,
  purchaseApprovalRequired: false,
  notifyLowStockEnabled: true,
  notifyExpiryEnabled: true,
  notifyUnmappedRecipeEnabled: true,
  version: 1,
};

export interface UnitConversionResult {
  ok: boolean;
  factor: number;
  convertedQuantity: number;
  error?: string;
}

/**
 * Resolves exact unit conversions using verified per-ingredient custom conversions first,
 * and otherwise same-family conversion factors (`WEIGHT`, `VOLUME`, `COUNT`).
 * Never converts across incompatible families (e.g. kg -> ml) without an explicit ingredient conversion.
 */
export function convertInventoryUnit(params: {
  quantity: number;
  fromUnit: InventoryUnitLike;
  toUnit: InventoryUnitLike;
  itemConversions?: readonly InventoryUnitConversionLike[];
}): UnitConversionResult {
  const { quantity, fromUnit, toUnit, itemConversions = [] } = params;

  if (!Number.isFinite(quantity) || quantity < 0) {
    return {
      ok: false,
      factor: 0,
      convertedQuantity: 0,
      error: 'Quantity must be a valid non-negative number.',
    };
  }

  if (fromUnit.id === toUnit.id || fromUnit.code.toLowerCase() === toUnit.code.toLowerCase()) {
    return {
      ok: true,
      factor: 1,
      convertedQuantity: Number(quantity.toFixed(4)),
    };
  }

  const directCustom = itemConversions.find(
    (c) => c.fromUnitId === fromUnit.id && c.toUnitId === toUnit.id
  );
  if (directCustom && directCustom.factor > 0) {
    return {
      ok: true,
      factor: directCustom.factor,
      convertedQuantity: Number((quantity * directCustom.factor).toFixed(4)),
    };
  }

  const inverseCustom = itemConversions.find(
    (c) => c.fromUnitId === toUnit.id && c.toUnitId === fromUnit.id
  );
  if (inverseCustom && inverseCustom.factor > 0) {
    const factor = 1 / inverseCustom.factor;
    return {
      ok: true,
      factor: Number(factor.toFixed(6)),
      convertedQuantity: Number((quantity * factor).toFixed(4)),
    };
  }

  if (fromUnit.unitFamily !== toUnit.unitFamily) {
    return {
      ok: false,
      factor: 0,
      convertedQuantity: 0,
      error: `Incompatible unit conversion between ${fromUnit.code} (${fromUnit.unitFamily}) and ${toUnit.code} (${toUnit.unitFamily}). Configure an ingredient-specific conversion first.`,
    };
  }

  const rawFactor =
    fromUnit.conversionFactorToBase / Math.max(toUnit.conversionFactorToBase, 0.000001);
  return {
    ok: true,
    factor: Number(rawFactor.toFixed(6)),
    convertedQuantity: Number((quantity * rawFactor).toFixed(4)),
  };
}

/**
 * Calculates integer minor-unit (paise) weighted average unit cost after receiving stock.
 */
export function calculateWeightedAverageCostPaise(params: {
  currentQuantity: number;
  currentAverageCostPaise: number;
  receivedQuantity: number;
  receivedUnitCostPaise: number;
}): number {
  const {
    currentQuantity,
    currentAverageCostPaise,
    receivedQuantity,
    receivedUnitCostPaise,
  } = params;

  const safeCurrentQty = Math.max(0, currentQuantity);
  const safeReceivedQty = Math.max(0, receivedQuantity);
  const totalQty = safeCurrentQty + safeReceivedQty;

  if (totalQty <= 0) {
    return Math.max(0, Math.round(receivedUnitCostPaise));
  }

  if (safeCurrentQty === 0) {
    return Math.max(0, Math.round(receivedUnitCostPaise));
  }

  const totalCost =
    safeCurrentQty * Math.max(0, currentAverageCostPaise) +
    safeReceivedQty * Math.max(0, receivedUnitCostPaise);
  return Math.max(0, Math.round(totalCost / totalQty));
}

/**
 * Computes effective recipe ingredient quantities and integer paise food cost.
 * Variant lines with `REPLACE_BASE_INGREDIENT` cleanly replace matching base ingredients
 * so base and variant ingredients are never double-counted.
 */
export function computeRecipeCostSummary(params: {
  recipe: RecipeLike | null;
  inventoryItemsById: ReadonlyMap<
    string,
    {
      id: string;
      name: string;
      unit: string;
      averageCostPaise: number;
      currentUnitCostPaise: number;
    }
  >;
  selectedVariantId?: string | null;
  selectedAddonIds?: readonly string[];
}): EffectiveRecipeCostBreakdownLike {
  const { recipe, inventoryItemsById, selectedVariantId = null, selectedAddonIds = [] } = params;
  if (!recipe) {
    return {
      recipeId: null,
      yieldQuantity: 1,
      totalBatchCostPaise: 0,
      costPerServingPaise: 0,
      lines: [],
    };
  }

  const replacedBaseItemIds = new Set<string>();
  if (selectedVariantId) {
    for (const line of recipe.ingredients) {
      if (
        line.scopeType === 'VARIANT' &&
        line.variantId === selectedVariantId &&
        line.overrideMode === 'REPLACE_BASE_INGREDIENT' &&
        line.replacesInventoryItemId
      ) {
        replacedBaseItemIds.add(line.replacesInventoryItemId);
      }
    }
  }

  const addonSet = new Set(selectedAddonIds);
  const lines: EffectiveRecipeCostLineLike[] = [];

  for (const line of recipe.ingredients) {
    if (line.scopeType === 'BASE') {
      if (replacedBaseItemIds.has(line.inventoryItemId)) {
        continue;
      }
    } else if (line.scopeType === 'VARIANT') {
      if (!selectedVariantId || line.variantId !== selectedVariantId) {
        continue;
      }
    } else if (line.scopeType === 'ADDON') {
      if (!line.addonId || !addonSet.has(line.addonId)) {
        continue;
      }
    }

    const item = inventoryItemsById.get(line.inventoryItemId);
    const grossBaseQuantity = Number(
      (line.quantity * Math.max(line.conversionFactorToBase, 0.000001)).toFixed(4)
    );
    const wastageAdjustedBaseQuantity = Number(
      (grossBaseQuantity * (1 + Math.max(0, line.wastageFactorPct) / 100)).toFixed(4)
    );
    const unitCostPaise = item
      ? item.averageCostPaise > 0
        ? item.averageCostPaise
        : item.currentUnitCostPaise
      : 0;
    const lineCostPaise = Math.max(
      0,
      Math.round(wastageAdjustedBaseQuantity * unitCostPaise)
    );

    lines.push({
      inventoryItemId: line.inventoryItemId,
      ingredientName: item?.name ?? 'Unknown Ingredient',
      baseUnitCode: item?.unit ?? line.unitCode,
      scopeType: line.scopeType,
      grossBaseQuantity,
      wastageAdjustedBaseQuantity,
      unitCostPaise,
      lineCostPaise,
    });
  }

  const totalBatchCostPaise = lines.reduce((sum, l) => sum + l.lineCostPaise, 0);
  const yieldQty = recipe.yieldQuantity > 0 ? recipe.yieldQuantity : 1;
  const costPerServingPaise = Math.max(0, Math.round(totalBatchCostPaise / yieldQty));

  return {
    recipeId: recipe.id,
    yieldQuantity: yieldQty,
    totalBatchCostPaise,
    costPerServingPaise,
    lines,
  };
}

export interface MenuMarginMetrics {
  sellingExclTaxPaise: number;
  ingredientGrossMarginPaise: number;
  ingredientGrossMarginPct: number | null;
  foodCostPct: number | null;
}

/**
 * Calculates ingredient-level gross margin using integer paise.
 * Clearly represents ingredient-level gross margin only (not full labor/rent net profit).
 */
export function computeMenuMarginMetrics(params: {
  sellingPricePaise: number;
  taxRateBps?: number;
  pricesTaxInclusive?: boolean;
  ingredientCostPaise: number;
}): MenuMarginMetrics {
  const {
    sellingPricePaise,
    taxRateBps = 0,
    pricesTaxInclusive = false,
    ingredientCostPaise,
  } = params;

  const safeSelling = Math.max(0, Math.round(sellingPricePaise));
  const safeCost = Math.max(0, Math.round(ingredientCostPaise));

  const sellingExclTaxPaise =
    pricesTaxInclusive && taxRateBps > 0
      ? Math.round((safeSelling * 10000) / (10000 + taxRateBps))
      : safeSelling;

  const ingredientGrossMarginPaise = sellingExclTaxPaise - safeCost;

  if (sellingExclTaxPaise <= 0) {
    return {
      sellingExclTaxPaise: 0,
      ingredientGrossMarginPaise,
      ingredientGrossMarginPct: null,
      foodCostPct: null,
    };
  }

  const foodCostPct = Number(((safeCost / sellingExclTaxPaise) * 100).toFixed(2));
  const ingredientGrossMarginPct = Number(
    ((ingredientGrossMarginPaise / sellingExclTaxPaise) * 100).toFixed(2)
  );

  return {
    sellingExclTaxPaise,
    ingredientGrossMarginPaise,
    ingredientGrossMarginPct,
    foodCostPct,
  };
}

function toIsoUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Classifies batch expiry status purely from dates, quantities, and quarantine state.
 */
export function classifyBatchExpiryStatus(params: {
  remainingQuantity: number;
  currentStatus: InventoryBatchStatusLike;
  expiryDate: string | null;
  warningDays?: number;
  referenceDate?: Date;
}): InventoryBatchStatusLike {
  const {
    remainingQuantity,
    currentStatus,
    expiryDate,
    warningDays = 7,
    referenceDate = new Date(),
  } = params;

  if (currentStatus === 'QUARANTINED') {
    return 'QUARANTINED';
  }
  if (remainingQuantity <= 0) {
    return 'DEPLETED';
  }
  if (!expiryDate) {
    return 'AVAILABLE';
  }

  const todayIso = toIsoUtcDate(referenceDate);
  if (expiryDate < todayIso) {
    return 'EXPIRED';
  }

  const warningDate = new Date(referenceDate.getTime());
  warningDate.setUTCDate(warningDate.getUTCDate() + Math.max(1, warningDays));
  const warningIso = toIsoUtcDate(warningDate);

  if (expiryDate <= warningIso) {
    return 'EXPIRING_SOON';
  }
  return 'AVAILABLE';
}

export interface BatchAllocationLine {
  batchId: string;
  batchNumber: string;
  allocatedQuantity: number;
  unitCostPaise: number;
  expiryDate: string | null;
}

/**
 * Simulates FEFO / FIFO batch allocation for kitchen preparation or costing.
 * Expired, quarantined, and depleted batches are NEVER auto-allocated.
 */
export function allocateBatchesFefoFifo(params: {
  batches: readonly InventoryBatchLike[];
  requiredQuantity: number;
  method?: InventoryValuationMethodLike;
  warningDays?: number;
  referenceDate?: Date;
}): {
  allocations: BatchAllocationLine[];
  totalAllocated: number;
  shortageQuantity: number;
} {
  const {
    batches,
    requiredQuantity,
    method = 'FEFO',
    warningDays = 7,
    referenceDate = new Date(),
  } = params;

  if (requiredQuantity <= 0) {
    return { allocations: [], totalAllocated: 0, shortageQuantity: 0 };
  }

  const eligible = batches
    .map((b) => ({
      batch: b,
      effectiveStatus: classifyBatchExpiryStatus({
        remainingQuantity: b.remainingQuantity - b.reservedQuantity,
        currentStatus: b.status,
        expiryDate: b.expiryDate,
        warningDays,
        referenceDate,
      }),
      freeQty: Math.max(0, b.remainingQuantity - b.reservedQuantity),
    }))
    .filter(
      (entry) =>
        entry.freeQty > 0 &&
        entry.effectiveStatus !== 'EXPIRED' &&
        entry.effectiveStatus !== 'QUARANTINED' &&
        entry.effectiveStatus !== 'DEPLETED'
    );

  eligible.sort((a, b) => {
    if (method === 'FEFO' || method === 'WEIGHTED_AVERAGE') {
      const expA = a.batch.expiryDate ?? '9999-12-31';
      const expB = b.batch.expiryDate ?? '9999-12-31';
      if (expA !== expB) return expA.localeCompare(expB);
    }
    const recCompare = a.batch.receivedDate.localeCompare(b.batch.receivedDate);
    if (recCompare !== 0) return recCompare;
    return a.batch.createdAt.localeCompare(b.batch.createdAt);
  });

  let remainingNeed = requiredQuantity;
  const allocations: BatchAllocationLine[] = [];

  for (const { batch, freeQty } of eligible) {
    if (remainingNeed <= 0) break;
    const take = Number(Math.min(remainingNeed, freeQty).toFixed(4));
    if (take <= 0) continue;
    allocations.push({
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      allocatedQuantity: take,
      unitCostPaise: batch.unitCostPaise,
      expiryDate: batch.expiryDate,
    });
    remainingNeed = Number((remainingNeed - take).toFixed(4));
  }

  const totalAllocated = Number((requiredQuantity - remainingNeed).toFixed(4));
  return {
    allocations,
    totalAllocated,
    shortageQuantity: Math.max(0, remainingNeed),
  };
}

export function computeInventoryValuationPaise(
  items: readonly {
    currentQuantity: number;
    averageCostPaise: number;
    currentUnitCostPaise: number;
    deletedAt: string | null;
  }[]
): number {
  let total = 0;
  for (const item of items) {
    if (item.deletedAt) continue;
    const unitCost = item.averageCostPaise > 0 ? item.averageCostPaise : item.currentUnitCostPaise;
    total += Math.max(0, Math.round(item.currentQuantity * unitCost));
  }
  return total;
}

/**
 * Escapes CSV fields cleanly and neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`).
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(payload: {
  headers: readonly string[];
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null>>;
}): string {
  const lines = [
    payload.headers.map((h) => escapeCsvCell(h)).join(','),
    ...payload.rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')),
  ];
  return `${lines.join('\r\n')}\r\n`;
}

