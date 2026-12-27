import type { StockMovementType } from './index';

export const INVENTORY_UNIT_FAMILIES = ['WEIGHT', 'VOLUME', 'COUNT'] as const;
export type InventoryUnitFamily = (typeof INVENTORY_UNIT_FAMILIES)[number];

export const INVENTORY_ITEM_TYPES = [
  'INGREDIENT',
  'BEVERAGE',
  'PACKAGING',
  'CLEANING',
  'SUPPLY',
] as const;
export type InventoryItemType = (typeof INVENTORY_ITEM_TYPES)[number];

export const INVENTORY_VALUATION_METHODS = [
  'WEIGHTED_AVERAGE',
  'FIFO',
  'FEFO',
] as const;
export type InventoryValuationMethod =
  (typeof INVENTORY_VALUATION_METHODS)[number];

export const INVENTORY_CONSUMPTION_TRIGGERS = [
  'ON_PREP_START',
  'ON_ORDER_ACCEPT',
] as const;
export type InventoryConsumptionTrigger =
  (typeof INVENTORY_CONSUMPTION_TRIGGERS)[number];

export const INVENTORY_SHORTAGE_POLICIES = [
  'ALLOW_SHORTAGE_WARNING',
  'DEDUCT_AVAILABLE_ONLY',
  'STRICT_BLOCK',
] as const;
export type InventoryShortagePolicy =
  (typeof INVENTORY_SHORTAGE_POLICIES)[number];

export const PURCHASE_ORDER_STATUSES = [
  'DRAFT',
  'ORDERED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'CANCELLED',
] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

export const INVENTORY_BATCH_STATUSES = [
  'AVAILABLE',
  'EXPIRING_SOON',
  'EXPIRED',
  'QUARANTINED',
  'DEPLETED',
] as const;
export type InventoryBatchStatus = (typeof INVENTORY_BATCH_STATUSES)[number];

export const INVENTORY_WASTAGE_REASONS = [
  'EXPIRED',
  'DAMAGED',
  'SPOILAGE',
  'PREP_WASTE',
  'CANCELLED_FOOD',
  'DISCREPANCY',
  'OTHER',
] as const;
export type InventoryWastageReason =
  (typeof INVENTORY_WASTAGE_REASONS)[number];

export const INVENTORY_COUNT_STATUSES = [
  'DRAFT',
  'IN_PROGRESS',
  'PENDING_APPROVAL',
  'APPROVED',
  'CANCELLED',
] as const;
export type InventoryCountStatus =
  (typeof INVENTORY_COUNT_STATUSES)[number];

export const INVENTORY_ALERT_TYPES = [
  'LOW_STOCK',
  'OUT_OF_STOCK',
  'EXPIRING_SOON',
  'EXPIRED_BATCH',
  'PENDING_DELIVERY',
  'STOCK_DISCREPANCY',
  'UNMAPPED_RECIPE',
] as const;
export type InventoryAlertType = (typeof INVENTORY_ALERT_TYPES)[number];

export const INVENTORY_ALERT_STATUSES = [
  'OPEN',
  'ACKNOWLEDGED',
  'RESOLVED',
] as const;
export type InventoryAlertStatus =
  (typeof INVENTORY_ALERT_STATUSES)[number];

export const INVENTORY_LOCATION_TYPES = [
  'MAIN_KITCHEN',
  'DRY_STORAGE',
  'REFRIGERATOR',
  'FREEZER',
  'BEVERAGE_STATION',
  'CUSTOM',
] as const;
export type InventoryLocationType =
  (typeof INVENTORY_LOCATION_TYPES)[number];

export const RECIPE_SCOPE_TYPES = ['BASE', 'VARIANT', 'ADDON'] as const;
export type RecipeScopeType = (typeof RECIPE_SCOPE_TYPES)[number];

export const RECIPE_OVERRIDE_MODES = ['ADD', 'REPLACE_BASE_INGREDIENT'] as const;
export type RecipeOverrideMode = (typeof RECIPE_OVERRIDE_MODES)[number];

export interface InventoryCategoryRecord {
  id: string;
  restaurantId: string;
  name: string;
  slug: string;
  description: string | null;
  itemType: InventoryItemType;
  sortOrder: number;
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryUnitRecord {
  id: string;
  restaurantId: string;
  code: string;
  name: string;
  symbol: string;
  unitFamily: InventoryUnitFamily;
  isBaseUnit: boolean;
  baseUnitCode: string;
  conversionFactorToBase: number;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryLocationRecord {
  id: string;
  restaurantId: string;
  name: string;
  code: string;
  locationType: InventoryLocationType;
  description: string | null;
  isDefault: boolean;
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryUnitConversionRecord {
  id: string;
  restaurantId: string;
  inventoryItemId: string;
  fromUnitId: string;
  toUnitId: string;
  factor: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItemRecord {
  id: string;
  restaurantId: string;
  sku: string;
  name: string;
  categoryId: string | null;
  itemType: InventoryItemType;
  imagePath: string | null;
  unit: string;
  baseUnitId: string | null;
  purchaseUnitId: string | null;
  purchaseUnit: string | null;
  purchaseToBaseFactor: number;
  currentQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  maxStockLevel: number | null;
  preferredSupplierId: string | null;
  defaultLocationId: string | null;
  trackBatches: boolean;
  trackExpiry: boolean;
  expiryWarningDays: number;
  currentUnitCostPaise: number;
  averageCostPaise: number;
  lastPurchaseCostPaise: number;
  estimatedValuationPaise: number;
  notes: string | null;
  isActive: boolean;
  deletedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryStockBalanceRecord {
  id: string;
  restaurantId: string;
  inventoryItemId: string;
  locationId: string;
  onHandQuantity: number;
  reservedQuantity: number;
  updatedAt: string;
}

export interface InventoryBatchRecord {
  id: string;
  restaurantId: string;
  inventoryItemId: string;
  locationId: string;
  supplierId: string | null;
  goodsReceiptId: string | null;
  batchNumber: string;
  manufacturingDate: string | null;
  receivedDate: string;
  expiryDate: string | null;
  originalQuantity: number;
  remainingQuantity: number;
  reservedQuantity: number;
  unitCostPaise: number;
  status: InventoryBatchStatus;
  notes: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovementRecord {
  id: string;
  restaurantId: string;
  inventoryItemId: string;
  movementType: StockMovementType;
  quantityDelta: number;
  balanceAfter: number;
  previousBalance: number | null;
  unitCode: string | null;
  originalQuantity: number | null;
  unitCostPaise: number | null;
  totalCostPaise: number | null;
  locationId: string | null;
  targetLocationId: string | null;
  batchId: string | null;
  referenceType: string | null;
  referenceId: string | null;
  idempotencyKey: string | null;
  reason: string | null;
  notes: string | null;
  recordedBy: string | null;
  createdAt: string;
}

export interface SupplierRecord {
  id: string;
  restaurantId: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  gstin: string | null;
  suppliedCategories: string[];
  paymentTerms: string | null;
  leadTimeDays: number | null;
  notes: string | null;
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrderItemRecord {
  id: string;
  restaurantId: string;
  purchaseOrderId: string;
  inventoryItemId: string;
  orderedQuantity: number;
  receivedQuantity: number;
  purchaseUnitCode: string;
  baseConversionFactor: number;
  unitCostPaise: number;
  taxRateBps: number;
  lineTotalPaise: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrderRecord {
  id: string;
  restaurantId: string;
  poNumber: string;
  supplierId: string;
  destinationLocationId: string | null;
  status: PurchaseOrderStatus;
  currency: string;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  expectedDeliveryDate: string | null;
  orderedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  receivedAt: string | null;
  cancelledBy: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  notes: string | null;
  createdBy: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  items: PurchaseOrderItemRecord[];
}

export interface GoodsReceiptItemRecord {
  id: string;
  restaurantId: string;
  goodsReceiptId: string;
  purchaseOrderItemId: string | null;
  inventoryItemId: string;
  locationId: string;
  batchId: string | null;
  batchNumber: string | null;
  manufacturingDate: string | null;
  expiryDate: string | null;
  receivedQuantity: number;
  baseQuantity: number;
  unitCostPaise: number;
  lineTotalPaise: number;
  createdAt: string;
}

export interface GoodsReceiptRecord {
  id: string;
  restaurantId: string;
  purchaseOrderId: string | null;
  supplierId: string;
  grnNumber: string;
  totalCostPaise: number;
  idempotencyKey: string | null;
  notes: string | null;
  receivedBy: string | null;
  receivedAt: string;
  createdAt: string;
  items: GoodsReceiptItemRecord[];
}

export interface RecipeIngredientRecord {
  id: string;
  restaurantId: string;
  recipeId: string;
  inventoryItemId: string;
  scopeType: RecipeScopeType;
  variantId: string | null;
  addonId: string | null;
  overrideMode: RecipeOverrideMode;
  replacesInventoryItemId: string | null;
  quantity: number;
  unitId: string | null;
  unitCode: string;
  conversionFactorToBase: number;
  wastageFactorPct: number;
  notes: string | null;
  sortOrder: number;
  createdAt: string;
}

export interface RecipeRecord {
  id: string;
  restaurantId: string;
  menuItemId: string;
  recipeName: string;
  versionNumber: number;
  isActive: boolean;
  yieldQuantity: number;
  yieldUnit: string;
  expectedPrepMinutes: number | null;
  preparationNotes: string | null;
  estimatedCostPaise: number;
  createdBy: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  ingredients: RecipeIngredientRecord[];
}

export interface EffectiveRecipeCostLine {
  inventoryItemId: string;
  ingredientName: string;
  baseUnitCode: string;
  scopeType: RecipeScopeType;
  grossBaseQuantity: number;
  wastageAdjustedBaseQuantity: number;
  unitCostPaise: number;
  lineCostPaise: number;
}

export interface EffectiveRecipeCostBreakdown {
  recipeId: string | null;
  yieldQuantity: number;
  totalBatchCostPaise: number;
  costPerServingPaise: number;
  lines: EffectiveRecipeCostLine[];
}

export interface InventoryConsumptionRecord {
  id: string;
  restaurantId: string;
  orderId: string;
  orderItemId: string;
  kitchenTicketItemId: string | null;
  menuItemId: string;
  recipeId: string | null;
  recipeVersion: number | null;
  inventoryItemId: string;
  locationId: string | null;
  batchId: string | null;
  eventStage: 'RESERVED' | 'CONSUMED' | 'RELEASED' | 'WASTED_AFTER_CANCEL' | 'REVERSED';
  idempotencyKey: string;
  requiredBaseQuantity: number;
  consumedBaseQuantity: number;
  shortageQuantity: number;
  unitCostPaiseSnapshot: number;
  totalCostPaiseSnapshot: number;
  stockMovementId: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface InventoryWastageRecord {
  id: string;
  restaurantId: string;
  inventoryItemId: string;
  batchId: string | null;
  locationId: string | null;
  orderId: string | null;
  quantity: number;
  unitCode: string;
  baseQuantity: number;
  unitCostPaiseSnapshot: number;
  estimatedCostPaise: number;
  reason: InventoryWastageReason;
  notes: string | null;
  alreadyConsumedInPrep: boolean;
  stockMovementId: string | null;
  recordedBy: string | null;
  recordedAt: string;
  createdAt: string;
}

export interface InventoryStockCountItemRecord {
  id: string;
  restaurantId: string;
  stockCountId: string;
  inventoryItemId: string;
  expectedQuantity: number;
  countedQuantity: number;
  varianceQuantity: number;
  unitCostPaiseSnapshot: number;
  itemVersionSnapshot: number;
  adjustmentReason: string | null;
  stockMovementId: string | null;
  updatedAt: string;
}

export interface InventoryStockCountRecord {
  id: string;
  restaurantId: string;
  countNumber: string;
  locationId: string | null;
  status: InventoryCountStatus;
  notes: string | null;
  startedBy: string | null;
  startedAt: string;
  submittedBy: string | null;
  submittedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: InventoryStockCountItemRecord[];
}

export interface InventoryAlertRecord {
  id: string;
  restaurantId: string;
  alertType: InventoryAlertType;
  status: InventoryAlertStatus;
  inventoryItemId: string | null;
  batchId: string | null;
  purchaseOrderId: string | null;
  menuItemId: string | null;
  title: string;
  message: string;
  dedupKey: string;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventorySettingsRecord {
  id: string;
  restaurantId: string;
  defaultLocationId: string | null;
  defaultValuationMethod: InventoryValuationMethod;
  lowStockThresholdMultiplier: number;
  expiryWarningDays: number;
  autoConsumptionEnabled: boolean;
  consumptionTrigger: InventoryConsumptionTrigger;
  reserveStockOnOrderAccept: boolean;
  insufficientStockPolicy: InventoryShortagePolicy;
  batchTrackingDefault: boolean;
  purchaseApprovalRequired: boolean;
  notifyLowStockEnabled: boolean;
  notifyExpiryEnabled: boolean;
  notifyUnmappedRecipeEnabled: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface MenuProfitabilityRow {
  menuItemId: string;
  itemName: string;
  categoryName: string;
  recipeId: string | null;
  recipeVersion: number | null;
  hasRecipe: boolean;
  sellingPricePaise: number;
  taxRateBps: number;
  sellingExclTaxPaise: number;
  ingredientCostPaise: number;
  ingredientGrossMarginPaise: number;
  ingredientGrossMarginPct: number | null;
  foodCostPct: number | null;
}

export interface CsvReportPayload {
  filename: string;
  headers: string[];
  rows: Array<Array<string | number | boolean | null>>;
}

export interface InventoryCommandBundle {
  categories: InventoryCategoryRecord[];
  units: InventoryUnitRecord[];
  locations: InventoryLocationRecord[];
  itemConversions: InventoryUnitConversionRecord[];
  items: InventoryItemRecord[];
  stockBalances: InventoryStockBalanceRecord[];
  batches: InventoryBatchRecord[];
  movements: StockMovementRecord[];
  suppliers: SupplierRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  goodsReceipts: GoodsReceiptRecord[];
  recipes: RecipeRecord[];
  consumptions: InventoryConsumptionRecord[];
  wastage: InventoryWastageRecord[];
  stockCounts: InventoryStockCountRecord[];
  alerts: InventoryAlertRecord[];
  settings: InventorySettingsRecord | null;
  hasSensitiveCostingAccess: boolean;
}
