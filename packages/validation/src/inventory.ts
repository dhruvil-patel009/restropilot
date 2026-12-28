import { z } from 'zod';
import {
  INVENTORY_CONSUMPTION_TRIGGERS,
  INVENTORY_ITEM_TYPES,
  INVENTORY_LOCATION_TYPES,
  INVENTORY_SHORTAGE_POLICIES,
  INVENTORY_UNIT_FAMILIES,
  INVENTORY_VALUATION_METHODS,
  INVENTORY_WASTAGE_REASONS,
  RECIPE_OVERRIDE_MODES,
  RECIPE_SCOPE_TYPES,
  STOCK_MOVEMENT_TYPES,
} from '@restropilot/types';

const SKU_REGEX = /^[A-Z0-9_-]{2,40}$/;
const UNIT_CODE_REGEX = /^[a-z0-9_-]{1,24}$/;
const LOC_CODE_REGEX = /^[A-Z0-9_-]{2,24}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_INVENTORY_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_INVENTORY_IMAGE_BYTES = 5 * 1024 * 1024;

export function validateInventoryImageFile(file: {
  type: string;
  size: number;
  name?: string;
}): { valid: boolean; error?: string } {
  if (!ALLOWED_INVENTORY_IMAGE_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'Unsupported image type. Upload JPG, PNG, or WEBP up to 5 MB.',
    };
  }
  if (file.size <= 0 || file.size > MAX_INVENTORY_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'Image size must be between 1 byte and 5 MB.',
    };
  }
  return { valid: true };
}

export const inventoryCategoryFormSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1, 'Category name is required').max(80),
  slug: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(300).optional().default(''),
  itemType: z.enum(INVENTORY_ITEM_TYPES).default('INGREDIENT'),
  sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
  isActive: z.boolean().default(true),
});

export type InventoryCategoryFormValues = z.infer<typeof inventoryCategoryFormSchema>;

export const inventoryUnitFormSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(UNIT_CODE_REGEX, 'Use 1-24 lowercase letters, numbers, or underscores'),
  name: z.string().trim().min(1, 'Unit name is required').max(60),
  symbol: z.string().trim().min(1, 'Symbol is required').max(16),
  unitFamily: z.enum(INVENTORY_UNIT_FAMILIES).default('COUNT'),
  baseUnitCode: z
    .string()
    .trim()
    .toLowerCase()
    .regex(UNIT_CODE_REGEX, 'Invalid base unit code'),
  conversionFactorToBase: z.coerce
    .number()
    .positive('Conversion factor must be greater than zero')
    .max(1000000),
  isActive: z.boolean().default(true),
});

export type InventoryUnitFormValues = z.infer<typeof inventoryUnitFormSchema>;

export const inventoryItemConversionSchema = z
  .object({
    inventoryItemId: z.string().uuid('Select an ingredient'),
    fromUnitId: z.string().uuid('Select source unit'),
    toUnitId: z.string().uuid('Select target unit'),
    factor: z.coerce.number().positive('Conversion factor must be positive').max(1000000),
    notes: z.string().trim().max(240).optional().default(''),
  })
  .refine((d) => d.fromUnitId !== d.toUnitId, {
    message: 'Source and target units must differ',
    path: ['toUnitId'],
  });

export type InventoryItemConversionFormValues = z.infer<typeof inventoryItemConversionSchema>;

export const inventoryLocationFormSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1, 'Location name is required').max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(LOC_CODE_REGEX, 'Location code must be 2-24 uppercase alphanumeric characters'),
  locationType: z.enum(INVENTORY_LOCATION_TYPES).default('CUSTOM'),
  description: z.string().trim().max(300).optional().default(''),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export type InventoryLocationFormValues = z.infer<typeof inventoryLocationFormSchema>;

export const supplierFormSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(2, 'Supplier name is required').max(120),
  contactName: z.string().trim().max(100).optional().default(''),
  phone: z.string().trim().max(24).optional().default(''),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .optional()
    .or(z.literal(''))
    .default(''),
  address: z.string().trim().max(300).optional().default(''),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .max(20)
    .optional()
    .default(''),
  suppliedCategories: z.array(z.string().trim().min(1).max(60)).default([]),
  paymentTerms: z.string().trim().max(120).optional().default(''),
  leadTimeDays: z.coerce.number().int().min(0).max(365).nullable().optional().default(null),
  notes: z.string().trim().max(500).optional().default(''),
  isActive: z.boolean().default(true),
});

export type SupplierFormValues = z.infer<typeof supplierFormSchema>;

export const inventoryItemFormSchema = z
  .object({
    id: z.string().uuid().optional().nullable(),
    name: z.string().trim().min(1, 'Ingredient name is required').max(120),
    sku: z
      .string()
      .trim()
      .toUpperCase()
      .regex(SKU_REGEX, 'SKU must be 2-40 uppercase letters, numbers, dashes, or underscores'),
    categoryId: z.string().uuid().nullable().optional().default(null),
    itemType: z.enum(INVENTORY_ITEM_TYPES).default('INGREDIENT'),
    imagePath: z.string().trim().max(500).nullable().optional().default(null),
    baseUnitId: z.string().uuid('Select a base measurement unit').nullable().optional().default(null),
    unit: z.string().trim().min(1).max(24).default('g'),
    purchaseUnitId: z.string().uuid().nullable().optional().default(null),
    openingQuantity: z.coerce.number().min(0, 'Opening stock cannot be negative').max(10000000).default(0),
    lowStockThreshold: z.coerce.number().min(0, 'Reorder level cannot be negative').max(10000000).default(0),
    maxStockLevel: z.coerce.number().min(0).max(10000000).nullable().optional().default(null),
    preferredSupplierId: z.string().uuid().nullable().optional().default(null),
    defaultLocationId: z.string().uuid().nullable().optional().default(null),
    trackBatches: z.boolean().default(false),
    trackExpiry: z.boolean().default(false),
    expiryWarningDays: z.coerce.number().int().min(1).max(365).default(7),
    currentUnitCostPaise: z.coerce.number().int().min(0, 'Unit cost cannot be negative').default(0),
    notes: z.string().trim().max(500).optional().default(''),
    isActive: z.boolean().default(true),
  })
  .refine(
    (d) =>
      d.maxStockLevel === null ||
      d.maxStockLevel === undefined ||
      d.maxStockLevel >= d.lowStockThreshold,
    {
      message: 'Maximum stock level must be greater than or equal to reorder level',
      path: ['maxStockLevel'],
    }
  );

export type InventoryItemFormValues = z.infer<typeof inventoryItemFormSchema>;

export const manualStockMovementSchema = z.object({
  inventoryItemId: z.string().uuid('Select an ingredient'),
  movementType: z.enum(STOCK_MOVEMENT_TYPES),
  quantity: z.coerce.number().positive('Quantity must be greater than zero').max(10000000),
  unitId: z.string().uuid().nullable().optional().default(null),
  locationId: z.string().uuid().nullable().optional().default(null),
  batchId: z.string().uuid().nullable().optional().default(null),
  unitCostPaise: z.coerce.number().int().min(0).nullable().optional().default(null),
  reason: z.string().trim().min(2, 'Provide a clear reason').max(240),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export type ManualStockMovementValues = z.infer<typeof manualStockMovementSchema>;

export const signedStockAdjustmentSchema = z.object({
  inventoryItemId: z.string().uuid('Select an ingredient'),
  signedDelta: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v !== 0, 'Adjustment delta cannot be zero'),
  locationId: z.string().uuid().nullable().optional().default(null),
  reason: z.string().trim().min(3, 'Provide an adjustment reason').max(240),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export type SignedStockAdjustmentValues = z.infer<typeof signedStockAdjustmentSchema>;

export const stockTransferSchema = z
  .object({
    inventoryItemId: z.string().uuid('Select an ingredient'),
    fromLocationId: z.string().uuid('Select source storage location'),
    toLocationId: z.string().uuid('Select destination storage location'),
    quantity: z.coerce.number().positive('Transfer quantity must be greater than zero'),
    unitId: z.string().uuid().nullable().optional().default(null),
    reason: z.string().trim().min(2).max(240).default('Location transfer'),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
  })
  .refine((d) => d.fromLocationId !== d.toLocationId, {
    message: 'Source and destination locations must be different',
    path: ['toLocationId'],
  });

export type StockTransferValues = z.infer<typeof stockTransferSchema>;

export const purchaseOrderLineInputSchema = z.object({
  inventoryItemId: z.string().uuid('Select an ingredient'),
  orderedQuantity: z.coerce.number().positive('Quantity must be greater than zero'),
  purchaseUnitCode: z.string().trim().min(1).max(24),
  baseConversionFactor: z.coerce.number().positive().default(1),
  unitCostPaise: z.coerce.number().int().min(0, 'Unit cost cannot be negative'),
  taxRateBps: z.coerce.number().int().min(0).max(10000).default(0),
  notes: z.string().trim().max(240).optional().default(''),
});

export const purchaseOrderFormSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  action: z.enum(['SAVE_DRAFT', 'SUBMIT_ORDER', 'CANCEL']).default('SAVE_DRAFT'),
  supplierId: z.string().uuid('Select a supplier'),
  destinationLocationId: z.string().uuid().nullable().optional().default(null),
  expectedDeliveryDate: z
    .string()
    .regex(ISO_DATE_REGEX, 'Use YYYY-MM-DD date format')
    .nullable()
    .optional()
    .or(z.literal('')),
  notes: z.string().trim().max(500).optional().default(''),
  cancellationReason: z.string().trim().max(240).optional().default(''),
  items: z.array(purchaseOrderLineInputSchema).min(1, 'Add at least one item to the purchase order'),
});

export type PurchaseOrderFormValues = z.infer<typeof purchaseOrderFormSchema>;

export const goodsReceiptLineInputSchema = z
  .object({
    purchaseOrderItemId: z.string().uuid(),
    receivedQuantity: z.coerce.number().positive('Received quantity must be positive'),
    unitCostPaise: z.coerce.number().int().min(0).optional(),
    locationId: z.string().uuid().nullable().optional(),
    batchNumber: z.string().trim().max(60).optional().default(''),
    manufacturingDate: z
      .string()
      .regex(ISO_DATE_REGEX)
      .nullable()
      .optional()
      .or(z.literal('')),
    expiryDate: z
      .string()
      .regex(ISO_DATE_REGEX)
      .nullable()
      .optional()
      .or(z.literal('')),
  })
  .refine(
    (d) =>
      !d.manufacturingDate ||
      !d.expiryDate ||
      d.expiryDate >= d.manufacturingDate,
    {
      message: 'Expiry date must be on or after manufacturing date',
      path: ['expiryDate'],
    }
  );

export const goodsReceiptFormSchema = z.object({
  purchaseOrderId: z.string().uuid(),
  notes: z.string().trim().max(500).optional().default(''),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  items: z.array(goodsReceiptLineInputSchema).min(1, 'Select at least one received line item'),
});

export type GoodsReceiptFormValues = z.infer<typeof goodsReceiptFormSchema>;

export const recipeIngredientLineInputSchema = z
  .object({
    inventoryItemId: z.string().uuid('Select an ingredient'),
    scopeType: z.enum(RECIPE_SCOPE_TYPES).default('BASE'),
    variantId: z.string().uuid().nullable().optional().default(null),
    addonId: z.string().uuid().nullable().optional().default(null),
    overrideMode: z.enum(RECIPE_OVERRIDE_MODES).default('ADD'),
    replacesInventoryItemId: z.string().uuid().nullable().optional().default(null),
    quantity: z.coerce.number().positive('Quantity must be greater than zero'),
    unitId: z.string().uuid().nullable().optional().default(null),
    unitCode: z.string().trim().min(1).max(24).optional(),
    wastageFactorPct: z.coerce.number().min(0).max(95).default(0),
    notes: z.string().trim().max(240).optional().default(''),
  })
  .refine(
    (d) =>
      (d.scopeType === 'BASE' && !d.variantId && !d.addonId) ||
      (d.scopeType === 'VARIANT' && Boolean(d.variantId) && !d.addonId) ||
      (d.scopeType === 'ADDON' && Boolean(d.addonId) && !d.variantId),
    {
      message: 'Scope type must match selected variant or add-on target',
      path: ['scopeType'],
    }
  );

export const recipeFormSchema = z.object({
  menuItemId: z.string().uuid('Select a menu item'),
  recipeName: z.string().trim().min(1, 'Recipe name is required').max(120),
  createNewVersion: z.boolean().default(true),
  yieldQuantity: z.coerce.number().positive('Yield quantity must be greater than zero').max(10000).default(1),
  yieldUnit: z.string().trim().min(1).max(40).default('serving'),
  expectedPrepMinutes: z.coerce.number().int().min(1).max(480).nullable().optional().default(null),
  preparationNotes: z.string().trim().max(1000).optional().default(''),
  ingredients: z.array(recipeIngredientLineInputSchema).min(1, 'Add at least one recipe ingredient'),
});

export type RecipeFormValues = z.infer<typeof recipeFormSchema>;

export const wastageFormSchema = z.object({
  inventoryItemId: z.string().uuid('Select an ingredient'),
  quantity: z.coerce.number().positive('Wastage quantity must be greater than zero'),
  reason: z.enum(INVENTORY_WASTAGE_REASONS),
  unitId: z.string().uuid().nullable().optional().default(null),
  locationId: z.string().uuid().nullable().optional().default(null),
  batchId: z.string().uuid().nullable().optional().default(null),
  orderId: z.string().uuid().nullable().optional().default(null),
  alreadyConsumedInPrep: z.boolean().default(false),
  notes: z.string().trim().max(300).optional().default(''),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export type WastageFormValues = z.infer<typeof wastageFormSchema>;

export const stockCountLineInputSchema = z.object({
  inventoryItemId: z.string().uuid(),
  countedQuantity: z.coerce.number().min(0, 'Counted quantity cannot be negative'),
  adjustmentReason: z.string().trim().max(240).optional().default(''),
});

export const stockCountFormSchema = z.object({
  locationId: z.string().uuid().nullable().optional().default(null),
  notes: z.string().trim().max(400).optional().default(''),
  submitForApproval: z.boolean().default(true),
  items: z.array(stockCountLineInputSchema).min(1, 'Include at least one counted item'),
});

export type StockCountFormValues = z.infer<typeof stockCountFormSchema>;

export const inventorySettingsFormSchema = z.object({
  defaultLocationId: z.string().uuid().nullable().optional().default(null),
  defaultValuationMethod: z.enum(INVENTORY_VALUATION_METHODS).default('WEIGHTED_AVERAGE'),
  lowStockThresholdMultiplier: z.coerce.number().min(0.1).max(5).default(1),
  expiryWarningDays: z.coerce.number().int().min(1).max(180).default(7),
  autoConsumptionEnabled: z.boolean().default(true),
  consumptionTrigger: z.enum(INVENTORY_CONSUMPTION_TRIGGERS).default('ON_PREP_START'),
  reserveStockOnOrderAccept: z.boolean().default(false),
  insufficientStockPolicy: z.enum(INVENTORY_SHORTAGE_POLICIES).default('ALLOW_SHORTAGE_WARNING'),
  batchTrackingDefault: z.boolean().default(false),
  purchaseApprovalRequired: z.boolean().default(false),
  notifyLowStockEnabled: z.boolean().default(true),
  notifyExpiryEnabled: z.boolean().default(true),
  notifyUnmappedRecipeEnabled: z.boolean().default(true),
});

export type InventorySettingsFormValues = z.infer<typeof inventorySettingsFormSchema>;

