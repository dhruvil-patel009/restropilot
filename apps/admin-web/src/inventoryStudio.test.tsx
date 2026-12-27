import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InventoryCommandBundle } from '@restropilot/types';
import type { Permission } from '@restropilot/permissions';
import { ThemeProvider } from '@restropilot/ui';
import type { useSettingsBundle } from './hooks/useSettingsData';
import type { useMenuStudioBundle } from './hooks/useMenuData';
import { InventoryCommandCenterPage } from './pages/inventory/InventoryCommandCenterPage';
import { IngredientStudioPage } from './pages/inventory/IngredientStudioPage';
import { StockOperationsPage } from './pages/inventory/StockOperationsPage';
import { BatchesExpiryPage } from './pages/inventory/BatchesExpiryPage';
import { SuppliersPurchasingPage } from './pages/inventory/SuppliersPurchasingPage';
import { RecipeCostingStudioPage } from './pages/inventory/RecipeCostingStudioPage';
import { InventoryReportsPage } from './pages/inventory/InventoryReportsPage';
import { SettingsStudioPage } from './pages/SettingsStudioPage';

type SettingsStudioData = NonNullable<ReturnType<typeof useSettingsBundle>['data']>;
type MenuStudioData = NonNullable<ReturnType<typeof useMenuStudioBundle>['data']>;

const REST_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '99999999-9999-4999-8999-000000000001';
const CAT_VEG_ID = '22222222-2222-4222-8222-000000000001';
const UNIT_KG_ID = '33333333-3333-4333-8333-000000000001';
const UNIT_G_ID = '33333333-3333-4333-8333-000000000002';
const UNIT_L_ID = '33333333-3333-4333-8333-000000000003';
const LOC_MAIN_ID = '44444444-4444-4444-8444-000000000001';
const LOC_COOL_ID = '44444444-4444-4444-8444-000000000002';
const ITEM_PANEER_ID = '55555555-5555-4555-8555-000000000001';
const ITEM_TOFU_ID = '55555555-5555-4555-8555-000000000002';
const SUP_ID = '66666666-6666-4666-8666-000000000001';
const PO_ID = '77777777-7777-4777-8777-000000000001';
const PO_ITEM_ID = '77777777-7777-4777-8777-000000000002';
const MENU_ITEM_ID = '88888888-8888-4888-8888-000000000001';
const VARIANT_ID = '88888888-8888-4888-8888-000000000002';
const ADDON_GROUP_ID = '88888888-8888-4888-8888-000000000003';
const ADDON_ID = '88888888-8888-4888-8888-000000000004';
const NOW_ISO = new Date().toISOString();

const mockInventoryBundle: InventoryCommandBundle = {
  categories: [
    {
      id: CAT_VEG_ID,
      restaurantId: REST_ID,
      name: 'Dairy',
      slug: 'dairy',
      description: 'Fresh milk & paneer',
      itemType: 'INGREDIENT',
      sortOrder: 1,
      isActive: true,
      deletedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  units: [
    {
      id: UNIT_G_ID,
      restaurantId: REST_ID,
      code: 'g',
      name: 'Gram',
      symbol: 'g',
      unitFamily: 'WEIGHT',
      isBaseUnit: true,
      baseUnitCode: 'g',
      conversionFactorToBase: 1,
      isSystem: true,
      isActive: true,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
    {
      id: UNIT_KG_ID,
      restaurantId: REST_ID,
      code: 'kg',
      name: 'Kilogram',
      symbol: 'kg',
      unitFamily: 'WEIGHT',
      isBaseUnit: false,
      baseUnitCode: 'g',
      conversionFactorToBase: 1000,
      isSystem: true,
      isActive: true,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
    {
      id: UNIT_L_ID,
      restaurantId: REST_ID,
      code: 'l',
      name: 'Liter',
      symbol: 'L',
      unitFamily: 'VOLUME',
      isBaseUnit: false,
      baseUnitCode: 'ml',
      conversionFactorToBase: 1000,
      isSystem: true,
      isActive: true,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  locations: [
    {
      id: LOC_MAIN_ID,
      restaurantId: REST_ID,
      name: 'Main Kitchen',
      code: 'MAIN',
      locationType: 'MAIN_KITCHEN',
      description: null,
      isDefault: true,
      isActive: true,
      deletedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
    {
      id: LOC_COOL_ID,
      restaurantId: REST_ID,
      name: 'Walk-in Chiller',
      code: 'COOL-1',
      locationType: 'REFRIGERATOR',
      description: null,
      isDefault: false,
      isActive: true,
      deletedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  itemConversions: [],
  items: [
    {
      id: ITEM_PANEER_ID,
      restaurantId: REST_ID,
      sku: 'DAI-PAN-01',
      name: 'Malai Paneer',
      categoryId: CAT_VEG_ID,
      itemType: 'INGREDIENT',
      imagePath: null,
      unit: 'kg',
      baseUnitId: UNIT_KG_ID,
      purchaseUnitId: UNIT_KG_ID,
      purchaseUnit: 'kg',
      purchaseToBaseFactor: 1,
      currentQuantity: 4,
      reservedQuantity: 1,
      availableQuantity: 3,
      lowStockThreshold: 5,
      maxStockLevel: 25,
      preferredSupplierId: SUP_ID,
      defaultLocationId: LOC_MAIN_ID,
      trackBatches: true,
      trackExpiry: true,
      expiryWarningDays: 5,
      currentUnitCostPaise: 32000,
      averageCostPaise: 32000,
      lastPurchaseCostPaise: 32000,
      estimatedValuationPaise: 128000,
      notes: null,
      isActive: true,
      deletedAt: null,
      version: 1,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
    {
      id: ITEM_TOFU_ID,
      restaurantId: REST_ID,
      sku: 'DAI-TOF-01',
      name: 'Firm Tofu Block',
      categoryId: CAT_VEG_ID,
      itemType: 'INGREDIENT',
      imagePath: null,
      unit: 'kg',
      baseUnitId: UNIT_KG_ID,
      purchaseUnitId: UNIT_KG_ID,
      purchaseUnit: 'kg',
      purchaseToBaseFactor: 1,
      currentQuantity: 12,
      reservedQuantity: 0,
      availableQuantity: 12,
      lowStockThreshold: 3,
      maxStockLevel: 20,
      preferredSupplierId: SUP_ID,
      defaultLocationId: LOC_COOL_ID,
      trackBatches: true,
      trackExpiry: true,
      expiryWarningDays: 5,
      currentUnitCostPaise: 24000,
      averageCostPaise: 24000,
      lastPurchaseCostPaise: 24000,
      estimatedValuationPaise: 288000,
      notes: null,
      isActive: true,
      deletedAt: null,
      version: 1,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  stockBalances: [
    {
      id: 'bal-1',
      restaurantId: REST_ID,
      inventoryItemId: ITEM_PANEER_ID,
      locationId: LOC_MAIN_ID,
      onHandQuantity: 4,
      reservedQuantity: 1,
      updatedAt: NOW_ISO,
    },
  ],
  batches: [
    {
      id: 'bat-1',
      restaurantId: REST_ID,
      inventoryItemId: ITEM_PANEER_ID,
      locationId: LOC_MAIN_ID,
      supplierId: SUP_ID,
      goodsReceiptId: null,
      batchNumber: 'LOT-PAN-2026',
      manufacturingDate: '2026-12-24',
      receivedDate: '2026-12-25',
      expiryDate: '2026-12-29',
      originalQuantity: 10,
      remainingQuantity: 4,
      reservedQuantity: 1,
      unitCostPaise: 32000,
      status: 'EXPIRING_SOON',
      notes: null,
      version: 1,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  movements: [
    {
      id: 'mov-1',
      restaurantId: REST_ID,
      inventoryItemId: ITEM_PANEER_ID,
      movementType: 'PURCHASE_RECEIPT',
      quantityDelta: 10,
      balanceAfter: 10,
      previousBalance: 0,
      unitCode: 'kg',
      originalQuantity: 10,
      unitCostPaise: 32000,
      totalCostPaise: 320000,
      locationId: LOC_MAIN_ID,
      targetLocationId: null,
      batchId: 'bat-1',
      referenceType: 'GRN',
      referenceId: null,
      idempotencyKey: null,
      reason: 'GRN-000001 delivery',
      notes: null,
      recordedBy: USER_ID,
      createdAt: NOW_ISO,
    },
  ],
  suppliers: [
    {
      id: SUP_ID,
      restaurantId: REST_ID,
      name: 'Sardar Dairy Co-op',
      contactName: 'Kiranbhai Desai',
      phone: '+91 9825099887',
      email: 'supply@sardardairy.example',
      address: 'Anand Milk Hub, GJ',
      gstin: '24AAAAA0000A1Z5',
      suppliedCategories: ['Dairy'],
      paymentTerms: 'Net 7',
      leadTimeDays: 1,
      notes: null,
      isActive: true,
      deletedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  purchaseOrders: [
    {
      id: PO_ID,
      restaurantId: REST_ID,
      poNumber: 'PO-000001',
      supplierId: SUP_ID,
      destinationLocationId: LOC_MAIN_ID,
      status: 'ORDERED',
      currency: 'INR',
      subtotalPaise: 320000,
      taxPaise: 16000,
      totalPaise: 336000,
      expectedDeliveryDate: '2026-12-28',
      orderedAt: NOW_ISO,
      approvedBy: USER_ID,
      approvedAt: NOW_ISO,
      receivedAt: null,
      cancelledBy: null,
      cancelledAt: null,
      cancellationReason: null,
      notes: 'Morning chilled delivery',
      createdBy: USER_ID,
      version: 1,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      items: [
        {
          id: PO_ITEM_ID,
          restaurantId: REST_ID,
          purchaseOrderId: PO_ID,
          inventoryItemId: ITEM_PANEER_ID,
          orderedQuantity: 10,
          receivedQuantity: 4,
          purchaseUnitCode: 'kg',
          baseConversionFactor: 1,
          unitCostPaise: 32000,
          taxRateBps: 500,
          lineTotalPaise: 336000,
          notes: null,
          createdAt: NOW_ISO,
          updatedAt: NOW_ISO,
        },
      ],
    },
  ],
  goodsReceipts: [],
  recipes: [
    {
      id: 'rec-1',
      restaurantId: REST_ID,
      menuItemId: MENU_ITEM_ID,
      recipeName: 'Paneer Tikka Standard',
      versionNumber: 1,
      isActive: true,
      yieldQuantity: 1,
      yieldUnit: 'serving',
      expectedPrepMinutes: 15,
      preparationNotes: 'Char-grilled cubes',
      estimatedCostPaise: 6400,
      createdBy: USER_ID,
      deletedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      ingredients: [
        {
          id: 'ri-1',
          restaurantId: REST_ID,
          recipeId: 'rec-1',
          inventoryItemId: ITEM_PANEER_ID,
          scopeType: 'BASE',
          variantId: null,
          addonId: null,
          overrideMode: 'ADD',
          replacesInventoryItemId: null,
          quantity: 0.2,
          unitId: UNIT_KG_ID,
          unitCode: 'kg',
          conversionFactorToBase: 1,
          wastageFactorPct: 0,
          notes: null,
          sortOrder: 0,
          createdAt: NOW_ISO,
        },
      ],
    },
  ],
  consumptions: [
    {
      id: 'con-1',
      restaurantId: REST_ID,
      orderId: 'ord-1',
      orderItemId: 'oi-1',
      kitchenTicketItemId: 'kti-1',
      menuItemId: MENU_ITEM_ID,
      recipeId: 'rec-1',
      recipeVersion: 1,
      inventoryItemId: ITEM_PANEER_ID,
      locationId: LOC_MAIN_ID,
      batchId: 'bat-1',
      eventStage: 'CONSUMED',
      idempotencyKey: 'con-key-1',
      requiredBaseQuantity: 0.4,
      consumedBaseQuantity: 0.2,
      shortageQuantity: 0.2,
      unitCostPaiseSnapshot: 32000,
      totalCostPaiseSnapshot: 6400,
      stockMovementId: 'mov-1',
      notes: 'Shortage recorded on kitchen prep',
      createdBy: USER_ID,
      createdAt: NOW_ISO,
    },
  ],
  wastage: [
    {
      id: 'was-1',
      restaurantId: REST_ID,
      inventoryItemId: ITEM_PANEER_ID,
      batchId: 'bat-1',
      locationId: LOC_MAIN_ID,
      orderId: null,
      quantity: 0.5,
      unitCode: 'kg',
      baseQuantity: 0.5,
      unitCostPaiseSnapshot: 32000,
      estimatedCostPaise: 16000,
      reason: 'SPOILAGE',
      notes: 'Trim waste',
      alreadyConsumedInPrep: false,
      stockMovementId: null,
      recordedBy: USER_ID,
      recordedAt: NOW_ISO,
      createdAt: NOW_ISO,
    },
  ],
  stockCounts: [
    {
      id: 'cnt-1',
      restaurantId: REST_ID,
      countNumber: 'CNT-000001',
      locationId: LOC_MAIN_ID,
      status: 'PENDING_APPROVAL',
      notes: 'Evening chiller count',
      startedBy: USER_ID,
      startedAt: NOW_ISO,
      submittedBy: USER_ID,
      submittedAt: NOW_ISO,
      approvedBy: null,
      approvedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      items: [
        {
          id: 'cnti-1',
          restaurantId: REST_ID,
          stockCountId: 'cnt-1',
          inventoryItemId: ITEM_PANEER_ID,
          expectedQuantity: 4,
          countedQuantity: 3.5,
          varianceQuantity: -0.5,
          unitCostPaiseSnapshot: 32000,
          itemVersionSnapshot: 1,
          adjustmentReason: 'Trim check',
          stockMovementId: null,
          updatedAt: NOW_ISO,
        },
      ],
    },
  ],
  alerts: [
    {
      id: 'alt-1',
      restaurantId: REST_ID,
      alertType: 'LOW_STOCK',
      status: 'OPEN',
      inventoryItemId: ITEM_PANEER_ID,
      batchId: null,
      purchaseOrderId: null,
      menuItemId: null,
      title: 'Low stock: Malai Paneer',
      message: '4 kg remaining (threshold 5 kg)',
      dedupKey: `low:${ITEM_PANEER_ID}`,
      acknowledgedBy: null,
      acknowledgedAt: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  settings: {
    id: 'inv-set-1',
    restaurantId: REST_ID,
    defaultLocationId: LOC_MAIN_ID,
    defaultValuationMethod: 'FEFO',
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
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  hasSensitiveCostingAccess: true,
};

const mockMenuBundle: MenuStudioData = {
  restaurant: {
    id: REST_ID,
    name: 'Emerald Spice Dining',
    slug: 'emerald-spice-dining',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    tagline: null,
  },
  branding: {
    logoUrl: null,
    coverUrl: null,
    primaryColor: '#16A34A',
    accentColor: '#4ADE80',
    menuTheme: 'emerald',
  },
  taxConfig: {
    gstEnabled: true,
    defaultTaxRateBps: 500,
    taxInclusive: false,
    taxCategories: [],
  },
  weeklyHours: [],
  specialHours: [],
  categories: [
    {
      id: 'mcat-1',
      restaurantId: REST_ID,
      parentCategoryId: null,
      name: 'Starters',
      slug: 'starters',
      description: null,
      imagePath: null,
      iconName: null,
      sortOrder: 0,
      isActive: true,
      version: 1,
      deletedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  items: [
    {
      id: MENU_ITEM_ID,
      restaurantId: REST_ID,
      categoryId: 'mcat-1',
      subcategoryId: null,
      name: 'Paneer Tikka Platter',
      slug: 'paneer-tikka-platter',
      description: null,
      basePricePaise: 31500,
      promoPricePaise: null,
      dietaryTags: ['VEG'],
      allergens: ['DAIRY'],
      allergenNotes: null,
      prepTimeMinutes: 15,
      spiceLevel: 'MEDIUM',
      isVeg: true,
      isAvailable: true,
      isPopular: true,
      isBestseller: true,
      isChefRecommended: true,
      isFeatured: false,
      availabilityStatus: 'AVAILABLE',
      sortOrder: 0,
      taxCategoryName: null,
      taxRateBpsOverride: null,
      imagePath: null,
      version: 1,
      deletedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      variants: [
        {
          id: VARIANT_ID,
          restaurantId: REST_ID,
          menuItemId: MENU_ITEM_ID,
          name: 'Tofu Vegan Option',
          pricePaise: 34000,
          isAvailable: true,
          sortOrder: 0,
          isDefault: false,
          skuCode: null,
        },
      ],
      addonGroupLinks: [],
      images: [],
      scheduleIds: [],
    },
  ],
  addonGroups: [
    {
      id: ADDON_GROUP_ID,
      restaurantId: REST_ID,
      name: 'Extra Toppings',
      description: null,
      isRequired: false,
      minSelections: 0,
      maxSelections: 2,
      sortOrder: 0,
      isActive: true,
      deletedAt: null,
      addons: [
        {
          id: ADDON_ID,
          restaurantId: REST_ID,
          addonGroupId: ADDON_GROUP_ID,
          name: 'Extra Paneer Cubes',
          pricePaise: 7000,
          isVeg: true,
          isAvailable: true,
          sortOrder: 0,
          deletedAt: null,
        },
      ],
    },
  ],
  schedules: [],
};

const mockSettingsBundle: SettingsStudioData = {
  restaurant: {
    id: REST_ID,
    name: 'Emerald Spice Dining',
    slug: 'emerald-spice-dining',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    is_active: true,
    cuisine_types: ['North Indian'],
  } as unknown as SettingsStudioData['restaurant'],
  settings: {
    restaurant_id: REST_ID,
    gst_enabled: true,
    tax_rate_bps: 500,
    version: 1,
  } as unknown as SettingsStudioData['settings'],
  logoUrl: null,
  coverUrl: null,
  weeklyHours: [],
  specialHours: [],
  subscription: null,
  paymentSettingsSummary: null,
  kitchenSettings: {
    id: null,
    restaurantId: REST_ID,
    defaultStationId: null,
    ticketDisplayDensity: 'COMFORTABLE',
    defaultPrepMinutes: 15,
    delayWarningMinutes: 12,
    urgentDelayMinutes: 20,
    soundAlertsEnabled: true,
    autoPrintOnAccept: false,
    defaultPaperSize: '80mm',
    routingMode: 'ITEM_THEN_CATEGORY_THEN_FALLBACK',
    foodReadyDisplayEnabled: false,
    foodReadyToken: null,
    foodReadyChannelKey: null,
    kitchenThemePreference: 'orbit-dark',
    version: 1,
  },
  kitchenStations: [],
  staffSettings: {
    id: null,
    restaurantId: REST_ID,
    autoRouteRequestsToAssignedWaiter: true,
    fallbackUnassignedToManagers: true,
    allowWaiterSelfAvailability: true,
    allowStaffSelfCheckIn: true,
    allowMultiPrimaryTableAssignment: false,
    defaultShiftHours: 8,
    breakGraceMinutes: 15,
    soundAlertsWaiterEnabled: true,
    waiterThemePreference: 'orbit-dark',
    version: 1,
  },
  inventorySettings: mockInventoryBundle.settings!,
  inventoryLocations: mockInventoryBundle.locations,
};

const mockUpdateAlertStatus = vi.fn().mockResolvedValue({});
const mockQuarantineBatch = vi.fn().mockResolvedValue({});
const mockReceiveGrn = vi.fn().mockResolvedValue({});
const mockUpsertRecipe = vi.fn().mockResolvedValue({});
const mockReverseConsumption = vi.fn().mockResolvedValue({});
const mockRetryConsumption = vi.fn().mockResolvedValue({});
const mockApproveAudit = vi.fn().mockResolvedValue({});
const mockSaveInventorySettings = vi.fn().mockResolvedValue({});

let currentPermissions: readonly Permission[] = [
  'restaurant.read',
  'restaurant.update',
  'inventory.read',
  'inventory.manage',
  'inventory.adjust',
  'inventory.suppliers.manage',
  'inventory.purchases.manage',
  'inventory.purchases.approve',
  'inventory.recipes.manage',
  'inventory.costing.read',
  'inventory.wastage.manage',
  'inventory.audit.manage',
  'inventory.reports.read',
  'inventory.settings.manage',
];

vi.mock('@restropilot/auth', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/auth')>('@restropilot/auth');
  return {
    ...actual,
    useAuth: () => ({
      user: { id: USER_ID, email: 'chef@emerald.example' },
      profile: {
        id: USER_ID,
        fullName: 'Vikram Mehta',
        email: 'chef@emerald.example',
        isPlatformAdmin: false,
        createdAt: NOW_ISO,
        updatedAt: NOW_ISO,
      },
      isLoading: false,
      isAuthenticated: true,
      signOut: vi.fn(),
    }),
    usePermissions: () => currentPermissions,
    useTenant: () => ({
      activeRestaurantId: REST_ID,
      activeMembership: {
        restaurantId: REST_ID,
        restaurantName: 'Emerald Spice Dining',
        role: 'INVENTORY_MANAGER',
      },
      eligibleMemberships: [],
      selectWorkspace: vi.fn(),
    }),
  };
});

vi.mock('./hooks/useInventoryData', () => ({
  useInventoryCommandBundle: () => ({
    data: mockInventoryBundle,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    realtimeState: 'CONNECTED',
    activeRestaurantId: REST_ID,
  }),
  useInventoryImageUrls: () => ({ data: {} }),
  uploadInventoryItemImage: vi.fn(),
  removeInventoryItemImage: vi.fn(),
  useInventoryMutations: () => ({
    upsertCategory: { isPending: false, mutateAsync: vi.fn() },
    upsertUnit: { isPending: false, mutateAsync: vi.fn() },
    upsertItemConversion: { isPending: false, mutateAsync: vi.fn() },
    upsertLocation: { isPending: false, mutateAsync: vi.fn() },
    upsertSupplier: { isPending: false, mutateAsync: vi.fn() },
    upsertItem: { isPending: false, mutateAsync: vi.fn() },
    archiveOrRestoreItem: { isPending: false, mutateAsync: vi.fn() },
    recordMovement: { isPending: false, mutateAsync: vi.fn() },
    adjustStockSigned: { isPending: false, mutateAsync: vi.fn() },
    transferStock: { isPending: false, mutateAsync: vi.fn() },
    upsertPurchaseOrder: { isPending: false, mutateAsync: vi.fn() },
    receivePurchaseOrderGoods: { isPending: false, mutateAsync: mockReceiveGrn },
    syncBatchStatuses: { isPending: false, mutateAsync: vi.fn() },
    quarantineOrRestoreBatch: { isPending: false, mutateAsync: mockQuarantineBatch },
    upsertRecipeVersion: { isPending: false, mutateAsync: mockUpsertRecipe },
    reverseOrderConsumption: { isPending: false, mutateAsync: mockReverseConsumption },
    retryPendingOrderConsumption: { isPending: false, mutateAsync: mockRetryConsumption },
    recordWastage: { isPending: false, mutateAsync: vi.fn() },
    createStockCount: { isPending: false, mutateAsync: vi.fn() },
    approveStockCount: { isPending: false, mutateAsync: mockApproveAudit },
    updateAlertStatus: { isPending: false, mutateAsync: mockUpdateAlertStatus },
    updateSettings: { isPending: false, mutateAsync: vi.fn() },
  }),
}));

vi.mock('./hooks/useMenuData', () => ({
  useMenuStudioBundle: () => ({
    data: mockMenuBundle,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('./hooks/useSettingsData', () => ({
  useSettingsBundle: () => ({
    data: mockSettingsBundle,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useSettingsMutations: () => ({
    saveBusinessProfile: { isPending: false, mutateAsync: vi.fn() },
    saveBranding: { isPending: false, mutateAsync: vi.fn() },
    saveOperatingHours: { isPending: false, mutateAsync: vi.fn() },
    saveSpecialHours: { isPending: false, mutateAsync: vi.fn() },
    removeSpecialHours: { isPending: false, mutateAsync: vi.fn() },
    saveRegional: { isPending: false, mutateAsync: vi.fn() },
    saveTax: { isPending: false, mutateAsync: vi.fn() },
    saveInvoice: { isPending: false, mutateAsync: vi.fn() },
    saveOrders: { isPending: false, mutateAsync: vi.fn() },
    saveNotifications: { isPending: false, mutateAsync: vi.fn() },
    saveCustomerMenu: { isPending: false, mutateAsync: vi.fn() },
    saveKitchenSettings: { isPending: false, mutateAsync: vi.fn() },
    saveStaffSettings: { isPending: false, mutateAsync: vi.fn() },
    saveInventorySettings: { isPending: false, mutateAsync: mockSaveInventorySettings },
  }),
}));

function renderWithRouter(ui: React.ReactNode, initialPath = '/inventory') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

describe('Day 13 Inventory Intelligence & Recipe Studio', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = [
      'restaurant.read',
      'restaurant.update',
      'inventory.read',
      'inventory.manage',
      'inventory.adjust',
      'inventory.suppliers.manage',
      'inventory.purchases.manage',
      'inventory.purchases.approve',
      'inventory.recipes.manage',
      'inventory.costing.read',
      'inventory.wastage.manage',
      'inventory.audit.manage',
      'inventory.reports.read',
      'inventory.settings.manage',
    ];
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Inventory Command Center with live metrics and resolves alerts', async () => {
    renderWithRouter(
      <InventoryCommandCenterPage restaurantName="Emerald Spice Dining" currency="INR" />
    );

    expect(screen.getByText('Inventory Command Center')).toBeInTheDocument();
    expect(screen.getByText('Low stock: Malai Paneer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));
    await waitFor(() => {
      expect(mockUpdateAlertStatus).toHaveBeenCalledWith({
        alertId: 'alt-1',
        status: 'RESOLVED',
      });
    });
  });

  it('filters Ingredients, switches to Units & Conversions, and handles storage views', () => {
    renderWithRouter(
      <IngredientStudioPage restaurantName="Emerald Spice Dining" currency="INR" />
    );

    expect(screen.getByText('Malai Paneer')).toBeInTheDocument();
    expect(screen.getByText('Firm Tofu Block')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Units & Conversions/i }));
    expect(screen.getByText('Custom Restaurant Unit')).toBeInTheDocument();
    expect(screen.getByText('Ingredient-Specific Package Conversion')).toBeInTheDocument();
  });

  it('handles Stock Audits approval and Consumption Retry / Reversal actions', async () => {
    renderWithRouter(
      <StockOperationsPage restaurantName="Emerald Spice Dining" currency="INR" />
    );

    fireEvent.click(screen.getByRole('tab', { name: /Physical Audits/i }));
    fireEvent.click(screen.getByRole('button', { name: /Approve & Post Variance/i }));
    await waitFor(() => {
      expect(mockApproveAudit).toHaveBeenCalledWith({
        stockCountId: 'cnt-1',
        action: 'APPROVE',
      });
    });

    fireEvent.click(screen.getByRole('tab', { name: /Auto Consumptions/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Retry Shortage' }));
    await waitFor(() => {
      expect(mockRetryConsumption).toHaveBeenCalledWith({
        orderId: 'ord-1',
        orderItemId: 'oi-1',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Reverse' }));
    await waitFor(() => {
      expect(mockReverseConsumption).toHaveBeenCalled();
    });
  });

  it('quarantines an expiring batch on Batches & Expiry page', async () => {
    renderWithRouter(
      <BatchesExpiryPage restaurantName="Emerald Spice Dining" currency="INR" />
    );

    expect(screen.getByText('LOT-PAN-2026')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quarantine Batch' }));
    await waitFor(() => {
      expect(mockQuarantineBatch).toHaveBeenCalledWith({
        batchId: 'bat-1',
        action: 'QUARANTINE',
      });
    });
  });

  it('submits partial/full GRN receiving on Suppliers & Purchasing page', async () => {
    renderWithRouter(
      <SuppliersPurchasingPage restaurantName="Emerald Spice Dining" currency="INR" />
    );

    expect(screen.getByText(/PO-000001/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Receive Goods \(GRN\)/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Post Goods Receipt' }));
    await waitFor(() => {
      expect(mockReceiveGrn).toHaveBeenCalled();
    });
  });

  it('saves versioned Recipe BOM and displays Ingredient Gross Margin disclaimer', async () => {
    renderWithRouter(
      <RecipeCostingStudioPage restaurantName="Emerald Spice Dining" currency="INR" />,
      `/inventory/recipes?menuItemId=${MENU_ITEM_ID}`
    );

    expect(screen.getByText(/Recipe Builder: Paneer Tikka Platter/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Ingredient gross margin reflects recipe ingredient cost only/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save Recipe Version' }));
    await waitFor(() => {
      expect(mockUpsertRecipe).toHaveBeenCalled();
    });
  });

  it('renders Menu Food Cost & Valuation Reports and Inventory Settings panel', async () => {
    renderWithRouter(
      <InventoryReportsPage restaurantName="Emerald Spice Dining" currency="INR" />
    );
    expect(
      screen.getByText(/Menu Food Cost & Ingredient Gross Margin Report/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Paneer Tikka Platter')).toBeInTheDocument();

    cleanup();
    renderWithRouter(
      <Routes>
        <Route path="/settings/:section" element={<SettingsStudioPage />} />
      </Routes>,
      '/settings/inventory'
    );
    expect(
      screen.getByText(/Inventory, Recipes & Automatic Stock Consumption/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Reserve Ingredients on Order Acceptance/i));
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => {
      expect(mockSaveInventorySettings).toHaveBeenCalled();
    });
  });

  it('hides Purchasing, Recipe Costing, and Inventory Settings controls when unauthorized', () => {
    currentPermissions = ['inventory.read'];
    renderWithRouter(
      <InventoryCommandCenterPage restaurantName="Emerald Spice Dining" currency="INR" />
    );

    expect(screen.queryByRole('tab', { name: /Suppliers & POs/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Recipe & Cost Studio/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Inventory Settings' })).not.toBeInTheDocument();
  });
});
