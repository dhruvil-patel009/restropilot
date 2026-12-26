import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KitchenStudioBundle } from '@restropilot/api-client';
import type { Permission } from '@restropilot/permissions';
import { ThemeProvider } from '@restropilot/ui';
import type { MenuStudioBundle } from './services/menuService';
import type { useOrderStudioBundle } from './hooks/useOrderData';
import type { useSettingsBundle } from './hooks/useSettingsData';
import { KitchenCommandCenterPage } from './pages/kitchen/KitchenCommandCenterPage';
import { KitchenStationsPage } from './pages/kitchen/KitchenStationsPage';
import { MenuStationRoutingPage } from './pages/kitchen/MenuStationRoutingPage';
import { KitchenHistoryPage } from './pages/kitchen/KitchenHistoryPage';
import { KitchenPerformancePage } from './pages/kitchen/KitchenPerformancePage';
import { FoodReadyPreviewPage } from './pages/kitchen/FoodReadyPreviewPage';
import { SettingsStudioPage } from './pages/SettingsStudioPage';

type OrderStudioData = NonNullable<ReturnType<typeof useOrderStudioBundle>['data']>;
type SettingsStudioData = NonNullable<ReturnType<typeof useSettingsBundle>['data']>;

const REST_ID = '11111111-1111-4111-8111-111111111111';
const STATION_INDIAN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001';
const STATION_TANDOOR_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002';
const NOW = new Date('2026-12-26T12:00:00Z');
const FIVE_MIN_AGO = new Date(NOW.getTime() - 5 * 60_000).toISOString();
const TWO_MIN_AGO = new Date(NOW.getTime() - 2 * 60_000).toISOString();

const mockKitchenBundle: KitchenStudioBundle = {
  restaurant: {
    id: REST_ID,
    name: 'Emerald Spice Kitchen',
    slug: 'emerald-spice-kitchen',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
  },
  settings: {
    id: 'kset-1',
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
    foodReadyDisplayEnabled: true,
    foodReadyToken: 'PublicFoodReadyToken_32Chars_01',
    foodReadyChannelKey: 'f'.repeat(64),
    kitchenThemePreference: 'orbit-dark',
    version: 1,
  },
  stations: [
    {
      id: STATION_INDIAN_ID,
      restaurantId: REST_ID,
      name: 'Indian Kitchen',
      code: 'INDIAN',
      description: 'Main curries and breads',
      colorHex: '#FF7849',
      displayOrder: 1,
      defaultPrepMinutes: 18,
      isActive: true,
      isDefaultFallback: false,
      deletedAt: null,
      version: 1,
      createdAt: FIVE_MIN_AGO,
      updatedAt: FIVE_MIN_AGO,
    },
    {
      id: STATION_TANDOOR_ID,
      restaurantId: REST_ID,
      name: 'Tandoor',
      code: 'TANDOOR',
      description: 'Clay oven',
      colorHex: '#EA580C',
      displayOrder: 2,
      defaultPrepMinutes: 14,
      isActive: true,
      isDefaultFallback: false,
      deletedAt: null,
      version: 1,
      createdAt: FIVE_MIN_AGO,
      updatedAt: FIVE_MIN_AGO,
    },
  ],
  stationMembers: [
    {
      id: 'sm-1',
      restaurantId: REST_ID,
      stationId: STATION_INDIAN_ID,
      userId: 'chef-1',
      fullName: 'Chef Aarav',
      role: 'KITCHEN_STAFF',
      isLead: true,
      isActive: true,
      assignedBy: 'admin-1',
      createdAt: FIVE_MIN_AGO,
      updatedAt: FIVE_MIN_AGO,
    },
  ],
  staffMembers: [
    { userId: 'chef-1', fullName: 'Chef Aarav', role: 'KITCHEN_STAFF' },
    { userId: 'mgr-1', fullName: 'Priya Manager', role: 'MANAGER' },
  ],
  menuItemRoutes: [
    {
      id: 'route-1',
      restaurantId: REST_ID,
      menuItemId: 'item-1',
      stationId: STATION_INDIAN_ID,
      isPrimary: true,
      prepTimeOverrideMinutes: 18,
      sortOrder: 0,
    },
  ],
  tickets: [
    {
      id: 'kt-1',
      restaurantId: REST_ID,
      orderId: 'ord-1',
      tableId: 'tbl-1',
      sessionId: 'ses-1',
      stationId: STATION_INDIAN_ID,
      ticketNumber: 'KOT-000201',
      orderNumberSnapshot: 'ORD-000020',
      tableLabelSnapshot: 'T01',
      floorSectionSnapshot: 'Ground Floor / AC Dining',
      stationNameSnapshot: 'Indian Kitchen',
      stationColorSnapshot: '#FF7849',
      orderSource: 'CUSTOMER_QR',
      status: 'PREPARING',
      priority: 'NORMAL',
      priorityReason: null,
      assignedChefId: 'chef-1',
      assignedChefName: 'Chef Aarav',
      isFallbackUnassigned: false,
      expectedPrepMinutes: 18,
      acceptedAt: FIVE_MIN_AGO,
      prepStartedAt: TWO_MIN_AGO,
      readyAt: null,
      completedAt: null,
      cancelledAt: null,
      cancellationReason: null,
      reprintCount: 0,
      lastPrintedAt: null,
      version: 1,
      createdAt: FIVE_MIN_AGO,
      updatedAt: TWO_MIN_AGO,
      items: [
        {
          id: 'kti-1',
          restaurantId: REST_ID,
          ticketId: 'kt-1',
          orderId: 'ord-1',
          orderItemId: 'oi-1',
          menuItemId: 'item-1',
          stationId: STATION_INDIAN_ID,
          itemNameSnapshot: 'Paneer Tikka Masala',
          variantNameSnapshot: 'Full Bowl',
          addonsSummary: [{ groupName: 'Toppings', addonName: 'Extra Butter' }],
          allergens: ['Dairy'],
          allergenNotes: null,
          dietaryTags: ['VEG'],
          specialInstructions: 'Medium spice',
          orderedQuantity: 2,
          preparingQuantity: 2,
          readyQuantity: 0,
          cancelledQuantity: 0,
          status: 'PREPARING',
          expectedPrepMinutes: 18,
          startedAt: TWO_MIN_AGO,
          readyAt: null,
          cancelledAt: null,
          cancellationReason: null,
          updatedBy: 'chef-1',
          version: 1,
          createdAt: FIVE_MIN_AGO,
          updatedAt: TWO_MIN_AGO,
        },
      ],
    },
    {
      id: 'kt-2',
      restaurantId: REST_ID,
      orderId: 'ord-2',
      tableId: 'tbl-2',
      sessionId: 'ses-2',
      stationId: STATION_TANDOOR_ID,
      ticketNumber: 'KOT-000202',
      orderNumberSnapshot: 'ORD-000021',
      tableLabelSnapshot: 'T02',
      floorSectionSnapshot: null,
      stationNameSnapshot: 'Tandoor',
      stationColorSnapshot: '#EA580C',
      orderSource: 'WAITER',
      status: 'READY',
      priority: 'HIGH',
      priorityReason: 'VIP guest',
      assignedChefId: null,
      assignedChefName: null,
      isFallbackUnassigned: false,
      expectedPrepMinutes: 14,
      acceptedAt: new Date(NOW.getTime() - 12 * 60_000).toISOString(),
      prepStartedAt: new Date(NOW.getTime() - 10 * 60_000).toISOString(),
      readyAt: TWO_MIN_AGO,
      completedAt: null,
      cancelledAt: null,
      cancellationReason: null,
      reprintCount: 1,
      lastPrintedAt: TWO_MIN_AGO,
      version: 2,
      createdAt: FIVE_MIN_AGO,
      updatedAt: TWO_MIN_AGO,
      items: [
        {
          id: 'kti-2',
          restaurantId: REST_ID,
          ticketId: 'kt-2',
          orderId: 'ord-2',
          orderItemId: 'oi-2',
          menuItemId: 'item-2',
          stationId: STATION_TANDOOR_ID,
          itemNameSnapshot: 'Garlic Naan',
          variantNameSnapshot: null,
          addonsSummary: [],
          allergens: ['Gluten'],
          allergenNotes: null,
          dietaryTags: ['VEG'],
          specialInstructions: null,
          orderedQuantity: 3,
          preparingQuantity: 0,
          readyQuantity: 3,
          cancelledQuantity: 0,
          status: 'READY',
          expectedPrepMinutes: 14,
          startedAt: FIVE_MIN_AGO,
          readyAt: TWO_MIN_AGO,
          cancelledAt: null,
          cancellationReason: null,
          updatedBy: 'chef-1',
          version: 1,
          createdAt: FIVE_MIN_AGO,
          updatedAt: TWO_MIN_AGO,
        },
      ],
    },
  ],
  history: [
    {
      id: 'hist-1',
      restaurantId: REST_ID,
      ticketId: 'kt-1',
      ticketItemId: null,
      eventKind: 'TICKET_GENERATED',
      fromStatus: null,
      toStatus: 'QUEUED',
      quantityDelta: null,
      fromPriority: null,
      toPriority: null,
      changedBy: 'admin-1',
      changedByName: 'Priya Manager',
      reason: 'Order ORD-000020 accepted',
      metadata: {},
      createdAt: FIVE_MIN_AGO,
    },
  ],
  printJobs: [],
  notifications: [
    {
      id: 'notif-1',
      title: 'KOT-000202 Ready · T02',
      body: 'Garlic Naan ready at Tandoor pass',
      isRead: false,
      createdAt: TWO_MIN_AGO,
    },
  ],
};

const mockMenuBundle: MenuStudioBundle = {
  restaurant: {
    id: REST_ID,
    name: 'Emerald Spice Kitchen',
    slug: 'emerald-spice-kitchen',
    tagline: null,
    currency: 'INR',
    timezone: 'Asia/Kolkata',
  },
  branding: {
    logoUrl: null,
    coverUrl: null,
    primaryColor: '#065F46',
    accentColor: '#D97706',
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
      id: 'cat-main',
      restaurantId: REST_ID,
      parentCategoryId: null,
      defaultKitchenStationId: STATION_INDIAN_ID,
      name: 'Main Course',
      slug: 'main-course',
      description: 'Curries and bowls',
      imagePath: null,
      imageUrl: null,
      iconName: null,
      sortOrder: 1,
      isActive: true,
      version: 1,
      deletedAt: null,
      createdAt: FIVE_MIN_AGO,
      updatedAt: FIVE_MIN_AGO,
    },
    {
      id: 'cat-unmapped',
      restaurantId: REST_ID,
      parentCategoryId: null,
      defaultKitchenStationId: null,
      name: 'Seasonal Sweets',
      slug: 'seasonal-sweets',
      description: null,
      imagePath: null,
      imageUrl: null,
      iconName: null,
      sortOrder: 2,
      isActive: true,
      version: 1,
      deletedAt: null,
      createdAt: FIVE_MIN_AGO,
      updatedAt: FIVE_MIN_AGO,
    },
  ],
  items: [
    {
      id: 'item-1',
      restaurantId: REST_ID,
      categoryId: 'cat-main',
      subcategoryId: null,
      name: 'Paneer Tikka Masala',
      slug: 'paneer-tikka-masala',
      description: 'Rich spiced cottage cheese curry',
      basePricePaise: 32000,
      promoPricePaise: null,
      dietaryTags: ['VEG'],
      allergens: ['Dairy'],
      allergenNotes: null,
      prepTimeMinutes: 18,
      spiceLevel: 'MEDIUM',
      isVeg: true,
      isAvailable: true,
      isPopular: true,
      isBestseller: true,
      isChefRecommended: false,
      isFeatured: true,
      availabilityStatus: 'AVAILABLE',
      sortOrder: 1,
      taxCategoryName: null,
      taxRateBpsOverride: null,
      imagePath: null,
      primaryImageUrl: null,
      version: 1,
      deletedAt: null,
      createdAt: FIVE_MIN_AGO,
      updatedAt: FIVE_MIN_AGO,
      variants: [],
      addonGroupLinks: [],
      images: [],
      scheduleIds: [],
    },
    {
      id: 'item-2',
      restaurantId: REST_ID,
      categoryId: 'cat-unmapped',
      subcategoryId: null,
      name: 'Gulab Jamun Platter',
      slug: 'gulab-jamun-platter',
      description: 'Warm cardamom milk dumplings',
      basePricePaise: 14000,
      promoPricePaise: null,
      dietaryTags: ['VEG'],
      allergens: ['Dairy'],
      allergenNotes: null,
      prepTimeMinutes: 10,
      spiceLevel: 'NONE',
      isVeg: true,
      isAvailable: true,
      isPopular: false,
      isBestseller: false,
      isChefRecommended: false,
      isFeatured: false,
      availabilityStatus: 'AVAILABLE',
      sortOrder: 2,
      taxCategoryName: null,
      taxRateBpsOverride: null,
      imagePath: null,
      primaryImageUrl: null,
      version: 1,
      deletedAt: null,
      createdAt: FIVE_MIN_AGO,
      updatedAt: FIVE_MIN_AGO,
      variants: [],
      addonGroupLinks: [],
      images: [],
      scheduleIds: [],
    },
  ],
  addonGroups: [],
  schedules: [],
  kitchenStations: mockKitchenBundle.stations,
};

const mockOrderBundle: OrderStudioData = {
  restaurant: {
    id: REST_ID,
    name: 'Emerald Spice Kitchen',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
  },
  floors: [],
  sections: [],
  tables: [],
  sessions: [],
  orders: [
    {
      id: 'ord-1',
      restaurantId: REST_ID,
      sessionId: 'ses-1',
      sessionCode: 'SES-000010',
      tableId: 'tbl-1',
      tableCode: 'T01',
      tableDisplayName: 'Table 01',
      floorId: null,
      floorName: 'Ground Floor',
      sectionId: null,
      sectionName: 'AC Dining',
      orderNumber: 'ORD-000020',
      source: 'CUSTOMER_QR',
      status: 'PREPARING',
      currency: 'INR',
      subtotalPaise: 64000,
      estimatedTaxPaise: 3200,
      totalPaise: 67200,
      customerInstructions: null,
      staffNotes: null,
      placedBy: null,
      acceptedBy: 'mgr-1',
      acceptedAt: FIVE_MIN_AGO,
      rejectedBy: null,
      rejectedAt: null,
      rejectionReason: null,
      cancelledBy: null,
      cancelledAt: null,
      cancellationReason: null,
      cancelledByActor: null,
      estimatedPrepMinutes: 18,
      version: 1,
      createdAt: FIVE_MIN_AGO,
      updatedAt: TWO_MIN_AGO,
      items: [],
      history: [],
    },
    {
      id: 'ord-2',
      restaurantId: REST_ID,
      sessionId: 'ses-2',
      sessionCode: 'SES-000011',
      tableId: 'tbl-2',
      tableCode: 'T02',
      tableDisplayName: 'Table 02',
      floorId: null,
      floorName: 'Ground Floor',
      sectionId: null,
      sectionName: 'AC Dining',
      orderNumber: 'ORD-000021',
      source: 'WAITER',
      status: 'READY',
      currency: 'INR',
      subtotalPaise: 18000,
      estimatedTaxPaise: 900,
      totalPaise: 18900,
      customerInstructions: null,
      staffNotes: null,
      placedBy: 'waiter-1',
      acceptedBy: 'mgr-1',
      acceptedAt: FIVE_MIN_AGO,
      rejectedBy: null,
      rejectedAt: null,
      rejectionReason: null,
      cancelledBy: null,
      cancelledAt: null,
      cancellationReason: null,
      cancelledByActor: null,
      estimatedPrepMinutes: 14,
      version: 2,
      createdAt: FIVE_MIN_AGO,
      updatedAt: TWO_MIN_AGO,
      items: [],
      history: [],
    },
  ],
  serviceRequests: [],
  staffMembers: [],
  orderingSettings: {
    dineInEnabled: true,
    takeawayEnabled: true,
    qrOrderingEnabled: true,
    diningAuthPolicy: 'SHORT_LIVED_QR_TOKEN',
    requireWaiterApproval: false,
    requireTablePinForSession: false,
    sessionCredentialTtlMinutes: 120,
    allowAdditionalOrders: true,
    customerCancelWindowMinutes: 5,
    customerCanCancelAccepted: false,
    maxQuantityPerItem: 20,
    maxItemsPerOrder: 40,
    allowSpecialInstructions: true,
    allowCallWaiter: true,
    allowBillRequest: true,
    requireCancelApproval: false,
    defaultPrepMinutes: 15,
    showPrepTimeEstimates: true,
    soundAlertNewOrder: true,
  },
  notifications: [],
  notificationPrefs: {
    soundEnabled: true,
    notifyNewOrder: true,
    notifyWaiterRequest: true,
    notifyFoodReady: true,
    notifyBillRequest: true,
  },
};

const mockSettingsBundle: SettingsStudioData = {
  restaurant: {
    id: REST_ID,
    name: 'Emerald Spice Kitchen',
    slug: 'emerald-spice-kitchen',
    tagline: 'Seasonal Indian Kitchen',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    primary_color: '#065F46',
    accent_color: '#D97706',
    menu_theme: 'emerald',
    is_active: true,
    cuisine_types: ['North Indian'],
  } as unknown as SettingsStudioData['restaurant'],
  settings: {
    restaurant_id: REST_ID,
    gst_enabled: true,
    tax_rate_bps: 500,
    tax_inclusive: false,
    default_language: 'en',
    supported_languages: ['en', 'hi', 'gu'],
    welcome_screen_enabled: true,
    welcome_message: 'Namaste!',
    menu_display_style: 'GRID',
    show_featured_section: true,
    show_bestsellers_section: true,
    show_chef_recommended_section: true,
    promotional_banner_enabled: false,
    version: 1,
  } as unknown as SettingsStudioData['settings'],
  logoUrl: null,
  coverUrl: null,
  weeklyHours: [],
  specialHours: [],
  subscription: null,
  paymentSettingsSummary: null,
  kitchenSettings: mockKitchenBundle.settings,
  kitchenStations: mockKitchenBundle.stations,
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
    waiterThemePreference: 'system',
    version: 1,
  },
};

const mockUpsertStation = vi.fn().mockResolvedValue({});
const mockArchiveOrRestoreStation = vi.fn().mockResolvedValue({});
const mockSetStationMembers = vi.fn().mockResolvedValue({});
const mockSetCategoryStation = vi.fn().mockResolvedValue({});
const mockSetItemRoutes = vi.fn().mockResolvedValue({});
const mockUpdateSettings = vi.fn().mockResolvedValue({});
const mockAssignChef = vi.fn().mockResolvedValue({});
const mockUpdatePriority = vi.fn().mockResolvedValue({});
const mockAdvanceItem = vi.fn().mockResolvedValue({ ticketStatus: 'READY' });
const mockTransitionTicket = vi.fn().mockResolvedValue({});
const mockPrintTicket = vi.fn().mockResolvedValue(undefined);
const mockSaveKitchenSettings = vi.fn().mockResolvedValue({});

let currentPermissions: readonly Permission[] = [
  'restaurant.read',
  'restaurant.update',
  'menu.read',
  'menu.manage',
  'order.read',
  'kitchen.read',
  'kitchen.update',
  'kitchen.stations.manage',
  'kitchen.assign',
  'kitchen.priority.update',
  'kitchen.print',
  'kitchen.settings.manage',
];

vi.mock('@restropilot/auth', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/auth')>('@restropilot/auth');
  return {
    ...actual,
    useAuth: () => ({
      user: { id: 'admin-1', email: 'admin@emerald.example' },
      profile: {
        id: 'admin-1',
        fullName: 'Priya Manager',
        email: 'admin@emerald.example',
        isPlatformAdmin: false,
        createdAt: FIVE_MIN_AGO,
        updatedAt: FIVE_MIN_AGO,
      },
      isLoading: false,
      isAuthenticated: true,
      signOut: vi.fn(),
    }),
    usePermissions: () => currentPermissions,
  };
});

vi.mock('./hooks/useKitchenData', () => ({
  useKitchenStudioBundle: () => ({
    data: mockKitchenBundle,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    realtimeState: 'CONNECTED' as const,
    lastSyncedAt: TWO_MIN_AGO,
  }),
  useKitchenMutations: () => ({
    upsertStation: { isPending: false, mutateAsync: mockUpsertStation },
    archiveOrRestoreStation: { isPending: false, mutateAsync: mockArchiveOrRestoreStation },
    setStationMembers: { isPending: false, mutateAsync: mockSetStationMembers },
    setCategoryStation: { isPending: false, mutateAsync: mockSetCategoryStation },
    setItemRoutes: { isPending: false, mutateAsync: mockSetItemRoutes },
    updateSettings: { isPending: false, mutateAsync: mockUpdateSettings },
    assignChef: { isPending: false, mutateAsync: mockAssignChef },
    updatePriority: { isPending: false, mutateAsync: mockUpdatePriority },
    advanceItem: { isPending: false, mutateAsync: mockAdvanceItem },
    transitionTicket: { isPending: false, mutateAsync: mockTransitionTicket },
    printTicket: { isPending: false, mutateAsync: mockPrintTicket },
  }),
}));

vi.mock('./hooks/useMenuData', async () => {
  const actual = await vi.importActual<typeof import('./hooks/useMenuData')>('./hooks/useMenuData');
  return {
    ...actual,
    useMenuStudioBundle: () => ({
      data: mockMenuBundle,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    }),
  };
});

vi.mock('./hooks/useOrderData', async () => {
  const actual = await vi.importActual<typeof import('./hooks/useOrderData')>('./hooks/useOrderData');
  return {
    ...actual,
    useOrderStudioBundle: () => ({
      data: mockOrderBundle,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    }),
  };
});

vi.mock('./hooks/useSettingsData', async () => {
  const actual = await vi.importActual<typeof import('./hooks/useSettingsData')>('./hooks/useSettingsData');
  return {
    ...actual,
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
      saveOnboardingProgress: { isPending: false, mutateAsync: vi.fn() },
      saveCustomerMenu: { isPending: false, mutateAsync: vi.fn() },
      saveKitchenSettings: { isPending: false, mutateAsync: mockSaveKitchenSettings },
    }),
  };
});

function wrap(ui: React.ReactNode, initialPath = '/kitchen') {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialPath]}>
        <ThemeProvider defaultTheme="dark">{ui}</ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Day 11 Admin Kitchen Command Center & Management Suite', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = [
      'restaurant.read',
      'restaurant.update',
      'menu.read',
      'menu.manage',
      'order.read',
      'kitchen.read',
      'kitchen.update',
      'kitchen.stations.manage',
      'kitchen.assign',
      'kitchen.priority.update',
      'kitchen.print',
      'kitchen.settings.manage',
    ];
  });

  it('renders KitchenCommandCenterPage with partial prep controls and KOT Print Preview', async () => {
    wrap(<KitchenCommandCenterPage />);

    expect(screen.getByRole('heading', { name: 'Kitchen Command Center' })).toBeInTheDocument();
    expect(screen.getAllByText('KOT-000201').length).toBeGreaterThan(0);
    expect(screen.getAllByText('KOT-000202').length).toBeGreaterThan(0);

    // Trigger +1 Ready partial preparation update
    fireEvent.click(screen.getByRole('button', { name: /\+1 Ready/i }));
    await waitFor(() => {
      expect(mockAdvanceItem).toHaveBeenCalledWith(
        expect.objectContaining({
          ticketItemId: 'kti-1',
          targetStatus: 'READY',
          deltaQuantity: 1,
        })
      );
    });

    // Open KOT Print Preview modal for KOT-000201 and select 58mm thermal layout
    fireEvent.click(screen.getByRole('button', { name: 'Print KOT-000201' }));
    await waitFor(() => {
      expect(screen.getByText(/KOT Print Preview/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /58mm/i }));
    fireEvent.click(screen.getByRole('button', { name: /Print KOT \(58mm\)/i }));
    await waitFor(() => {
      expect(mockPrintTicket).toHaveBeenCalledWith(
        expect.objectContaining({
          paperSize: '58mm',
          restaurantName: 'Emerald Spice Kitchen',
        })
      );
    });
  });

  it('renders KitchenStationsPage, creates a new station, and requires reassignment to archive active station', async () => {
    wrap(<KitchenStationsPage />, '/kitchen/stations');

    expect(screen.getAllByText('Indian Kitchen').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Tandoor').length).toBeGreaterThan(0);

    // Open Create Kitchen Station modal
    fireEvent.click(screen.getByRole('button', { name: /New Station/i }));
    await waitFor(() => {
      expect(screen.getByText('Create Kitchen Station')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByPlaceholderText(/Tandoor Station/i), {
      target: { value: 'Juice Counter' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Station/i }));
    await waitFor(() => {
      expect(mockUpsertStation).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Juice Counter',
        })
      );
    });

    // Attempt archiving Indian Kitchen (which has 1 active ticket) -> opens Archive Station modal
    fireEvent.click(screen.getByRole('button', { name: 'Archive Indian Kitchen' }));
    await waitFor(() => {
      expect(screen.getByText(/Archive "Indian Kitchen"\?/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/active ticket\(s\) currently queued/i)).toBeInTheDocument();
  });

  it('renders MenuStationRoutingPage with unassigned fallback warning and category routing control', () => {
    wrap(<MenuStationRoutingPage />, '/kitchen/routing');

    expect(
      screen.getByRole('heading', { name: 'Menu-to-Station KOT Routing' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/1 menu dish\(es\) currently resolve to the Unassigned Fallback Queue/i)
    ).toBeInTheDocument();

    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[1]!, { target: { value: STATION_TANDOOR_ID } });
    expect(mockSetCategoryStation).toHaveBeenCalledWith({
      categoryId: 'cat-unmapped',
      stationId: STATION_TANDOOR_ID,
    });
  });

  it('renders KitchenHistoryPage, KitchenPerformancePage, and FoodReadyPreviewPage cleanly', () => {
    const histView = wrap(<KitchenHistoryPage />, '/kitchen/history');
    expect(
      screen.getByRole('heading', { name: 'Kitchen Ticket History & Reprints' })
    ).toBeInTheDocument();
    expect(screen.getAllByText('KOT-000201').length).toBeGreaterThan(0);
    expect(screen.getAllByText('KOT-000202').length).toBeGreaterThan(0);
    histView.unmount();

    const perfView = wrap(<KitchenPerformancePage />, '/kitchen/performance');
    expect(
      screen.getByRole('heading', { name: 'Kitchen Performance Overview' })
    ).toBeInTheDocument();
    expect(screen.getAllByText('Avg Accept → Ready').length).toBeGreaterThan(0);
    perfView.unmount();

    wrap(<FoodReadyPreviewPage />, '/kitchen/food-ready');
    expect(
      screen.getByRole('heading', { name: 'Food Ready Customer Display' })
    ).toBeInTheDocument();
    expect(screen.getByText('ORD-000020')).toBeInTheDocument();
    expect(screen.getByText('ORD-000021')).toBeInTheDocument();
  });

  it('renders Kitchen Settings panel at /settings/kitchen and saves configuration updates', async () => {
    wrap(
      <Routes>
        <Route path="/settings/:section" element={<SettingsStudioPage />} />
      </Routes>,
      '/settings/kitchen'
    );

    expect(
      screen.getByRole('heading', { name: 'Kitchen Display & Routing Preferences' })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue('12'), {
      target: { value: '14' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() => {
      expect(mockSaveKitchenSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          delayWarningMinutes: 14,
        })
      );
    });
  });
});
