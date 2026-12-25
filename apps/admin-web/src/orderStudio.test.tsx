import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrderStudioBundle } from './services/orderService';
import type { MenuStudioBundle } from './services/menuService';
import { ThemeProvider } from '@restropilot/ui';
import { OrderCommandCenterPage } from './pages/orders/OrderCommandCenterPage';
import { ManualOrderStudioPage } from './pages/orders/ManualOrderStudioPage';
import { TableSessionsPage } from './pages/orders/TableSessionsPage';
import { ServiceRequestsPage } from './pages/orders/ServiceRequestsPage';
import { SettingsStudioPage } from './pages/SettingsStudioPage';

const mockTransitionOrder = vi.fn().mockResolvedValue(undefined);
const mockSubmitManualOrder = vi.fn().mockResolvedValue({
  idempotentReplay: false,
  order: {
    id: 'ord-new-1',
    order_number: 'ORD-000012',
    status: 'ACCEPTED',
    subtotal_paise: 32000,
    estimated_tax_paise: 1600,
    total_paise: 33600,
  },
});
const mockOpenSession = vi.fn().mockResolvedValue({ session: { id: 'sess-new' }, rawPin: '4821' });
const mockCloseSession = vi.fn().mockResolvedValue(undefined);
const mockTransitionRequest = vi.fn().mockResolvedValue(undefined);
const mockSaveOrdersPolicy = vi.fn().mockResolvedValue(undefined);
const mockRefetchOrders = vi.fn();

const NOW_ISO = new Date().toISOString();

const mockOrderBundle: OrderStudioBundle = {
  restaurant: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Emerald Spice Kitchen',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
  },
  orderingSettings: {
    dineInEnabled: true,
    takeawayEnabled: false,
    qrOrderingEnabled: true,
    diningAuthPolicy: 'STAFF_ACTIVATED_SESSION',
    requireWaiterApproval: true,
    requireTablePinForSession: true,
    sessionCredentialTtlMinutes: 120,
    allowAdditionalOrders: true,
    customerCancelWindowMinutes: 5,
    customerCanCancelAccepted: false,
    maxQuantityPerItem: 20,
    maxItemsPerOrder: 40,
    allowSpecialInstructions: true,
    allowCallWaiter: true,
    allowBillRequest: true,
    requireCancelApproval: true,
    defaultPrepMinutes: 15,
    showPrepTimeEstimates: true,
    soundAlertNewOrder: true,
  },
  notificationPrefs: {
    soundEnabled: true,
    notifyNewOrder: true,
    notifyWaiterRequest: true,
    notifyFoodReady: true,
    notifyBillRequest: true,
  },
  floors: [{ id: 'aaaa1111-1111-4111-8111-000000000001', name: 'Ground Floor' }],
  sections: [{ id: 'bbbb1111-1111-4111-8111-000000000001', floorId: 'aaaa1111-1111-4111-8111-000000000001', name: 'AC Dining' }],
  tables: [
    {
      id: '11111111-1111-4111-8111-000000000001',
      tableCode: 'T01',
      displayName: 'Table 01',
      capacity: 4,
      status: 'OCCUPIED',
      floorId: 'aaaa1111-1111-4111-8111-000000000001',
      floorName: 'Ground Floor',
      sectionId: 'bbbb1111-1111-4111-8111-000000000001',
      sectionName: 'AC Dining',
    },
    {
      id: '11111111-1111-4111-8111-000000000002',
      tableCode: 'T02',
      displayName: 'Table 02',
      capacity: 2,
      status: 'AVAILABLE',
      floorId: 'aaaa1111-1111-4111-8111-000000000001',
      floorName: 'Ground Floor',
      sectionId: 'bbbb1111-1111-4111-8111-000000000001',
      sectionName: 'AC Dining',
    },
  ],
  staffMembers: [
    { userId: 'cccc1111-1111-4111-8111-000000000001', fullName: 'Rohan Patel', role: 'WAITER' },
  ],
  sessions: [
    {
      id: '99999999-9999-4999-8999-000000000001',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      tableId: '11111111-1111-4111-8111-000000000001',
      tableCode: 'T01',
      tableDisplayName: 'Table 01',
      floorName: 'Ground Floor',
      sectionName: 'AC Dining',
      sessionCode: 'SES-000007',
      openedBy: 'cccc1111-1111-4111-8111-000000000001',
      openedByName: 'Rohan Patel',
      assignedStaffId: 'cccc1111-1111-4111-8111-000000000001',
      assignedStaffName: 'Rohan Patel',
      guestCount: 4,
      status: 'ACTIVE',
      activationPolicy: 'STAFF_ACTIVATED_SESSION',
      hasPin: true,
      notes: 'Corner family table',
      openedAt: NOW_ISO,
      lastActivityAt: NOW_ISO,
      closedAt: null,
      closedBy: null,
      version: 1,
    },
  ],
  orders: [
    {
      id: '22222222-2222-4222-8222-000000000001',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      sessionId: '99999999-9999-4999-8999-000000000001',
      sessionCode: 'SES-000007',
      tableId: '11111111-1111-4111-8111-000000000001',
      tableCode: 'T01',
      tableDisplayName: 'Table 01',
      floorId: 'aaaa1111-1111-4111-8111-000000000001',
      floorName: 'Ground Floor',
      sectionId: 'bbbb1111-1111-4111-8111-000000000001',
      sectionName: 'AC Dining',
      orderNumber: 'ORD-000010',
      source: 'CUSTOMER_QR',
      status: 'PENDING',
      currency: 'INR',
      subtotalPaise: 32000,
      estimatedTaxPaise: 1600,
      totalPaise: 33600,
      customerInstructions: 'Serve starters first',
      staffNotes: null,
      placedBy: null,
      acceptedBy: null,
      acceptedAt: null,
      rejectedBy: null,
      rejectedAt: null,
      rejectionReason: null,
      cancelledBy: null,
      cancelledAt: null,
      cancellationReason: null,
      cancelledByActor: null,
      estimatedPrepMinutes: 15,
      version: 1,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      items: [
        {
          id: 'oi-1',
          orderId: '22222222-2222-4222-8222-000000000001',
          menuItemId: '33333333-3333-4333-8333-000000000001',
          variantId: null,
          itemNameSnapshot: 'Paneer Tikka Masala',
          variantNameSnapshot: null,
          unitBasePricePaise: 32000,
          addonsUnitTotalPaise: 0,
          unitPricePaise: 32000,
          quantity: 1,
          lineTotalPaise: 32000,
          specialInstructions: null,
          taxRateBpsSnapshot: 500,
          categoryNameSnapshot: 'Main Course',
          prepTimeMinutesSnapshot: 15,
          addons: [],
        },
      ],
      history: [],
    },
    {
      id: '22222222-2222-4222-8222-000000000002',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      sessionId: '99999999-9999-4999-8999-000000000001',
      sessionCode: 'SES-000007',
      tableId: '11111111-1111-4111-8111-000000000001',
      tableCode: 'T01',
      tableDisplayName: 'Table 01',
      floorId: 'aaaa1111-1111-4111-8111-000000000001',
      floorName: 'Ground Floor',
      sectionId: 'bbbb1111-1111-4111-8111-000000000001',
      sectionName: 'AC Dining',
      orderNumber: 'ORD-000011',
      source: 'WAITER',
      status: 'READY',
      currency: 'INR',
      subtotalPaise: 14000,
      estimatedTaxPaise: 700,
      totalPaise: 14700,
      customerInstructions: null,
      staffNotes: null,
      placedBy: 'cccc1111-1111-4111-8111-000000000001',
      placedByName: 'Rohan Patel',
      acceptedBy: 'cccc1111-1111-4111-8111-000000000001',
      acceptedAt: NOW_ISO,
      rejectedBy: null,
      rejectedAt: null,
      rejectionReason: null,
      cancelledBy: null,
      cancelledAt: null,
      cancellationReason: null,
      cancelledByActor: null,
      estimatedPrepMinutes: 10,
      version: 2,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      items: [
        {
          id: 'oi-2',
          orderId: '22222222-2222-4222-8222-000000000002',
          menuItemId: '33333333-3333-4333-8333-000000000002',
          variantId: null,
          itemNameSnapshot: 'Masala Chaas',
          variantNameSnapshot: null,
          unitBasePricePaise: 7000,
          addonsUnitTotalPaise: 0,
          unitPricePaise: 7000,
          quantity: 2,
          lineTotalPaise: 14000,
          specialInstructions: null,
          taxRateBpsSnapshot: 500,
          categoryNameSnapshot: 'Beverages',
          prepTimeMinutesSnapshot: 5,
          addons: [],
        },
      ],
      history: [],
    },
  ],
  serviceRequests: [
    {
      id: '44444444-4444-4444-8444-000000000001',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      sessionId: '99999999-9999-4999-8999-000000000001',
      sessionCode: 'SES-000007',
      tableId: '11111111-1111-4111-8111-000000000001',
      tableCode: 'T01',
      tableDisplayName: 'Table 01',
      requestType: 'REQUEST_BILL',
      status: 'PENDING',
      notes: 'Table requests check summary',
      assignedStaffId: null,
      acknowledgedBy: null,
      acknowledgedAt: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  notifications: [],
};

const mockMenuBundle: MenuStudioBundle = {
  restaurant: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Emerald Spice Kitchen',
    slug: 'emerald-spice',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    tagline: 'Seasonal wood-fired Indian cuisine',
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
  specialHours: [],
  categories: [
    {
      id: 'cat-main',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      parentCategoryId: null,
      name: 'Main Course',
      slug: 'main-course',
      description: null,
      imagePath: null,
      imageUrl: null,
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
      id: '33333333-3333-4333-8333-000000000001',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      categoryId: 'cat-main',
      subcategoryId: null,
      name: 'Paneer Tikka Masala',
      slug: 'paneer-tikka-masala',
      description: 'Chargrilled cottage cheese curry',
      basePricePaise: 32000,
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
      isChefRecommended: false,
      isFeatured: true,
      availabilityStatus: 'AVAILABLE',
      sortOrder: 0,
      taxCategoryName: null,
      taxRateBpsOverride: null,
      imagePath: null,
      version: 1,
      deletedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      images: [],
      variants: [],
      addonGroupLinks: [],
      scheduleIds: [],
    },
  ],
  addonGroups: [],
  schedules: [],
  weeklyHours: [],
};

const mockOrderBundleResult = {
  isLoading: false,
  isFetching: false,
  error: null,
  refetch: mockRefetchOrders,
  data: mockOrderBundle,
};

const mockOrderMutationsResult = {
  openSession: { isPending: false, mutateAsync: mockOpenSession },
  updateSessionPin: { isPending: false, mutateAsync: vi.fn() },
  closeSession: { isPending: false, mutateAsync: mockCloseSession },
  submitManualOrder: { isPending: false, mutateAsync: mockSubmitManualOrder },
  transitionOrder: { isPending: false, mutateAsync: mockTransitionOrder },
  transitionRequest: { isPending: false, mutateAsync: mockTransitionRequest },
  markNotificationsRead: { isPending: false, mutateAsync: vi.fn() },
};

const mockMenuBundleResult = {
  isLoading: false,
  error: null,
  refetch: vi.fn(),
  data: mockMenuBundle,
};

const mockSettingsBundleResult = {
  isLoading: false,
  error: null,
  refetch: vi.fn(),
  data: {
    restaurant: {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Emerald Spice Kitchen',
      slug: 'emerald-spice',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      business_type: 'RESTAURANT',
      version: 2,
      social_links: {},
    },
    settings: {
      logo_path: null,
      cover_path: null,
      primary_color: '#16A34A',
      accent_color: '#D97706',
      menu_theme: 'emerald',
      default_language: 'en',
      date_format: 'DD/MM/YYYY',
      time_format: '12h',
      gst_enabled: true,
      tax_rate_bps: 500,
      service_charge_bps: 0,
      tax_inclusive: false,
      invoice_prefix: 'INV',
      paper_size: '80mm',
      a4_invoice_enabled: true,
      show_logo_on_receipt: true,
      show_contact_on_receipt: true,
      show_tax_on_receipt: true,
      dine_in_enabled: true,
      takeaway_enabled: false,
      allow_customer_self_order: false,
      require_waiter_approval: true,
      allow_call_waiter: true,
      allow_bill_request: true,
      allow_special_instructions: true,
      require_cancel_approval: true,
      default_prep_minutes: 15,
      ordering_settings: {
        qrOrderingEnabled: false,
        diningAuthPolicy: 'DISABLED',
      },
    },
    logoUrl: null,
    coverUrl: null,
    weeklyHours: [],
    specialHours: [],
    subscription: null,
    paymentSettingsSummary: null,
  },
};

const mockSettingsMutationsResult = {
  saveBusinessProfile: { isPending: false, mutateAsync: vi.fn() },
  saveBranding: { isPending: false, mutateAsync: vi.fn() },
  saveOperatingHours: { isPending: false, mutateAsync: vi.fn() },
  saveSpecialHours: { isPending: false, mutateAsync: vi.fn() },
  removeSpecialHours: { isPending: false, mutateAsync: vi.fn() },
  saveRegional: { isPending: false, mutateAsync: vi.fn() },
  saveTax: { isPending: false, mutateAsync: vi.fn() },
  saveInvoice: { isPending: false, mutateAsync: vi.fn() },
  saveOrders: { isPending: false, mutateAsync: mockSaveOrdersPolicy },
  saveNotifications: { isPending: false, mutateAsync: vi.fn() },
  saveOnboardingProgress: { isPending: false, mutateAsync: vi.fn() },
  saveCustomerMenu: { isPending: false, mutateAsync: vi.fn() },
};

vi.mock('@restropilot/auth', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/auth')>('@restropilot/auth');
  return {
    ...actual,
    usePermissions: () => [
      'restaurant.read',
      'restaurant.update',
      'order.read',
      'order.create',
      'order.approve',
      'order.status.update',
      'order.cancel',
      'service_request.manage',
      'table.status.update',
    ],
  };
});

vi.mock('./hooks/useOrderData', () => ({
  useOrderStudioBundle: () => mockOrderBundleResult,
  useOrderMutations: () => mockOrderMutationsResult,
}));

vi.mock('./hooks/useMenuData', async () => {
  const actual = await vi.importActual<typeof import('./hooks/useMenuData')>('./hooks/useMenuData');
  return {
    ...actual,
    useMenuStudioBundle: () => mockMenuBundleResult,
  };
});

vi.mock('./hooks/useSettingsData', () => ({
  useSettingsBundle: () => mockSettingsBundleResult,
  useSettingsMutations: () => mockSettingsMutationsResult,
}));

function renderWithProviders(ui: React.ReactElement, initialPath = '/orders') {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialPath]}>
        <ThemeProvider defaultTheme="light">{ui}</ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Day 10 Admin Live Order Studio & Dining Session Management', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders Live Order Command Center Kanban/List/Tables views and enforces optimistic status transitions', async () => {
    renderWithProviders(<OrderCommandCenterPage />, '/orders');

    expect(screen.getByText('ORD-000010')).toBeInTheDocument();
    expect(screen.getByText('ORD-000011')).toBeInTheDocument();
    expect(screen.getByText('1x Paneer Tikka Masala')).toBeInTheDocument();

    // Accept pending order with optimistic concurrency version
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
    await waitFor(() => {
      expect(mockTransitionOrder).toHaveBeenCalledWith({
        orderId: '22222222-2222-4222-8222-000000000001',
        toStatus: 'ACCEPTED',
        expectedVersion: 1,
        reason: '',
      });
    });

    // Switch to List & Tables views
    fireEvent.click(screen.getByRole('button', { name: /List/i }));
    expect(screen.getByText('ORD-000010')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /By Table/i }));
    expect(screen.getAllByText(/Table 01/).length).toBeGreaterThan(0);
  });

  it('submits manual waiter order via single trusted POS service', async () => {
    renderWithProviders(<ManualOrderStudioPage />, '/orders/manual');

    expect(screen.getByText('Manual Order Studio')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Paneer Tikka Masala/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Submit Accepted Order/i })).not.toBeDisabled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Accepted Order/i }));
    await waitFor(() => {
      expect(mockSubmitManualOrder).toHaveBeenCalledTimes(1);
    });
    expect(mockSubmitManualOrder.mock.calls[0]?.[0]?.items).toHaveLength(1);
  });

  it('aggregates active table session totals and enforces explicit session closure', () => {
    renderWithProviders(<TableSessionsPage />, '/orders/sessions');

    expect(screen.getAllByText(/SES-000007/).length).toBeGreaterThan(0);
    // Aggregated total for ORD-000010 (336.00) + ORD-000011 (147.00) = 483.00
    expect(screen.getAllByText(/₹483\.00/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('button', { name: /Close Session/i })).toBeInTheDocument();
  });

  it('manages incoming table service requests without premature billing invoice', async () => {
    renderWithProviders(<ServiceRequestsPage />, '/orders/requests');

    expect(screen.getByText(/Request Bill/i)).toBeInTheDocument();
    expect(screen.getByText(/Day 14 Billing/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Acknowledge/i }));
    await waitFor(() => {
      expect(mockTransitionRequest).toHaveBeenCalledWith({
        requestId: '44444444-4444-4444-8444-000000000001',
        toStatus: 'ACKNOWLEDGED',
      });
    });
  });

  it('enforces secure ordering policy selection in Settings Studio when enabling QR self-ordering', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/settings/orders']}>
          <ThemeProvider defaultTheme="light">
            <Routes>
              <Route path="/settings/:section" element={<SettingsStudioPage />} />
            </Routes>
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(
      screen.getByRole('heading', { name: 'Order & Dining Session Preferences' })
    ).toBeInTheDocument();

    // Toggling Enable Customer QR Ordering automatically switches from DISABLED -> STAFF_ACTIVATED_SESSION
    const qrToggleLabel = screen.getByText('Enable Customer QR Ordering');
    fireEvent.click(qrToggleLabel);

    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    await waitFor(() => {
      expect(mockSaveOrdersPolicy).toHaveBeenCalledTimes(1);
    });
    expect(mockSaveOrdersPolicy.mock.calls[0]?.[0]?.qrOrderingEnabled).toBe(true);
    expect(mockSaveOrdersPolicy.mock.calls[0]?.[0]?.diningAuthPolicy).toBe(
      'STAFF_ACTIVATED_SESSION'
    );
  });
});
