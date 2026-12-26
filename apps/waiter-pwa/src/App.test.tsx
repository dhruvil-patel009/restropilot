import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthorizedRoute } from '@restropilot/auth';
import { hasPermission, type Permission } from '@restropilot/permissions';
import type { UserRole } from '@restropilot/types';
import { ThemeProvider } from '@restropilot/ui';
import { WaiterWorkspace } from './App';
import type { WaiterOperationsBundle } from './hooks/useWaiterWorkspaceData';
import type { WaiterWorkspaceBundle } from './services/waiterOrderService';

const REST_ID = '11111111-1111-4111-8111-111111111111';
const WAITER_ID = '99999999-9999-4999-8999-000000000002';
const TABLE_1_ID = '44444444-4444-4444-8444-000000000001';
const TABLE_2_ID = '44444444-4444-4444-8444-000000000002';
const ORDER_1_ID = '66666666-6666-4666-8666-000000000001';
const TODAY_YMD = new Date().toISOString().slice(0, 10);
const NOW_ISO = new Date().toISOString();

const mockOrdersBundle: WaiterWorkspaceBundle = {
  restaurant: {
    id: REST_ID,
    name: 'Emerald Spice Dining',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    soundEnabled: true,
  },
  tables: [
    {
      id: TABLE_1_ID,
      tableCode: 'T01',
      displayName: 'Table 01',
      capacity: 4,
      status: 'OCCUPIED',
      floorName: 'Ground Floor',
    },
    {
      id: TABLE_2_ID,
      tableCode: 'T02',
      displayName: 'Table 02',
      capacity: 4,
      status: 'AVAILABLE',
      floorName: 'Ground Floor',
    },
  ],
  sessions: [
    {
      id: 'sess-1',
      restaurantId: REST_ID,
      tableId: TABLE_1_ID,
      tableCode: 'T01',
      tableDisplayName: 'Table 01',
      floorName: 'Ground Floor',
      sectionName: null,
      sessionCode: 'S-101',
      openedBy: WAITER_ID,
      assignedStaffId: WAITER_ID,
      guestCount: 3,
      status: 'ACTIVE',
      activationPolicy: 'STAFF_OPEN_OR_QR_TOKEN',
      hasPin: false,
      notes: null,
      openedAt: NOW_ISO,
      lastActivityAt: NOW_ISO,
      closedAt: null,
      closedBy: null,
      version: 1,
      totalPaise: 32000,
      orderCount: 1,
    },
  ],
  orders: [
    {
      id: ORDER_1_ID,
      restaurantId: REST_ID,
      sessionId: 'sess-1',
      sessionCode: 'S-101',
      tableId: TABLE_1_ID,
      tableCode: 'T01',
      tableDisplayName: 'Table 01',
      orderNumber: 'ORD-000088',
      source: 'CUSTOMER_QR',
      status: 'READY',
      currency: 'INR',
      subtotalPaise: 32000,
      estimatedTaxPaise: 1600,
      totalPaise: 33600,
      customerInstructions: 'Less oil please',
      staffNotes: null,
      placedBy: null,
      acceptedBy: WAITER_ID,
      acceptedAt: NOW_ISO,
      rejectedBy: null,
      rejectedAt: null,
      rejectionReason: null,
      cancelledBy: null,
      cancelledAt: null,
      cancellationReason: null,
      cancelledByActor: null,
      estimatedPrepMinutes: 12,
      version: 2,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      items: [],
      history: [],
    },
  ],
  serviceRequests: [
    {
      id: 'req-1',
      restaurantId: REST_ID,
      sessionId: 'sess-1',
      tableId: TABLE_1_ID,
      tableCode: 'T01',
      tableDisplayName: 'Table 01',
      requestType: 'REQUEST_WATER',
      status: 'PENDING',
      notes: '2 warm water glasses',
      assignedStaffId: WAITER_ID,
      acknowledgedBy: null,
      acknowledgedAt: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  notifications: [
    {
      id: 'n-1',
      title: 'Food Ready · Table 01',
      body: '2x Masala Papad ready on pass',
      isRead: false,
      createdAt: NOW_ISO,
    },
  ],
  categories: [{ id: 'cat-1', name: 'Starters', sortOrder: 1 }],
  items: [
    {
      id: 'item-1',
      categoryId: 'cat-1',
      name: 'Masala Papad',
      basePricePaise: 8000,
      promoPricePaise: null,
      availabilityStatus: 'AVAILABLE',
      variants: [],
      addonGroupLinks: [],
    },
  ],
  addonGroups: [],
};

const mockOpsBundle: WaiterOperationsBundle = {
  myProfile: {
    id: 'sp-2',
    restaurantId: REST_ID,
    userId: WAITER_ID,
    membershipId: 'mem-2',
    email: null,
    role: 'WAITER',
    isMembershipActive: true,
    employeeCode: 'EMP-002',
    displayName: 'Arjun Patel',
    phone: null,
    avatarPath: null,
    department: 'SERVICE',
    jobTitle: 'Captain',
    joiningDate: '2026-02-01',
    employmentStatus: 'ACTIVE',
    availabilityStatus: 'AVAILABLE',
    availabilityNote: null,
    availabilityUpdatedAt: NOW_ISO,
    defaultStationId: null,
    defaultSectionId: null,
    preferredLanguage: 'en',
    version: 1,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  assignedTableIds: [TABLE_1_ID],
  backupTableIds: [],
  assignedSectionIds: [],
  myShifts: [
    {
      id: 'sa-1',
      restaurantId: REST_ID,
      shiftId: 'sh-1',
      shiftName: 'Dinner Shift',
      shiftType: 'EVENING',
      startTime: '17:00',
      endTime: '23:30',
      colorHex: '#8B5CF6',
      userId: WAITER_ID,
      shiftDate: TODAY_YMD,
      department: 'SERVICE',
      startsAtUtc: `${TODAY_YMD}T11:30:00Z`,
      endsAtUtc: `${TODAY_YMD}T18:00:00Z`,
      isOvernight: false,
      plannedBreakMinutes: 30,
      status: 'SCHEDULED',
      notes: null,
      assignedBy: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  myAttendance: [],
  readyDeliveryItems: [
    {
      ticketItemId: 'kti-1',
      ticketId: 'kt-1',
      ticketNumber: 'KOT-000010',
      orderId: ORDER_1_ID,
      orderNumber: 'ORD-000088',
      tableId: TABLE_1_ID,
      tableDisplayName: 'Table 01',
      stationName: 'Starters',
      assignedWaiterId: WAITER_ID,
      itemName: 'Masala Papad',
      variantName: null,
      specialInstructions: null,
      allergens: [],
      orderedQuantity: 2,
      readyQuantity: 2,
      servedQuantity: 0,
      pendingDeliveryQuantity: 2,
      readyAt: NOW_ISO,
    },
  ],
  staffSettings: {
    id: 'ss-1',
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
  notifications: [
    {
      id: 'n-1',
      title: 'Food Ready · Table 01',
      body: '2x Masala Papad ready on pass',
      type: 'FOOD_READY',
      createdAt: NOW_ISO,
      isRead: false,
    },
  ],
};

let currentRole: UserRole = 'WAITER';
let currentPermissions: readonly Permission[] = [
  'restaurant.read',
  'order.read',
  'order.create',
  'order.approve',
  'order.status.update',
  'service_request.manage',
  'kitchen.delivery.confirm',
  'staff.self.availability',
  'staff.self.attendance',
];

const mockUpdateAvailability = vi.fn().mockResolvedValue({});
const mockRecordAttendance = vi.fn().mockResolvedValue({});
const mockTransitionRequest = vi.fn().mockResolvedValue({});
const mockConfirmDelivery = vi.fn().mockResolvedValue({});

vi.mock('@restropilot/auth', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/auth')>('@restropilot/auth');
  return {
    ...actual,
    useAuth: () => ({
      user: { id: WAITER_ID, email: 'arjun@emerald.example' },
      profile: {
        id: WAITER_ID,
        fullName: 'Arjun Patel',
        email: 'arjun@emerald.example',
        isPlatformAdmin: false,
        createdAt: NOW_ISO,
        updatedAt: NOW_ISO,
      },
      isLoading: false,
      isAuthenticated: true,
      signOut: vi.fn(),
    }),
    useRole: () => currentRole,
    usePermissions: () => currentPermissions,
    useTenant: () => ({
      activeRestaurantId: REST_ID,
      activeMembership: {
        restaurantId: REST_ID,
        restaurantName: 'Emerald Spice Dining',
        role: currentRole,
      },
      eligibleMemberships: [
        { restaurantId: REST_ID, restaurantName: 'Emerald Spice Dining', role: currentRole },
      ],
      selectWorkspace: vi.fn(),
    }),
    AuthorizedRoute: ({
      children,
      allowedRoles,
      requiredPermission,
      accessDeniedPath = '/access-denied',
    }: {
      children: React.ReactNode;
      allowedRoles?: readonly UserRole[];
      requiredPermission?: Permission;
      accessDeniedPath?: string;
    }) => {
      if (allowedRoles && !allowedRoles.includes(currentRole)) {
        return <Navigate to={accessDeniedPath} replace />;
      }
      if (requiredPermission && !hasPermission(currentPermissions, requiredPermission)) {
        return <Navigate to={accessDeniedPath} replace />;
      }
      return <>{children}</>;
    },
  };
});

vi.mock('@restropilot/config', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/config')>('@restropilot/config');
  return {
    ...actual,
    getSupabaseEnv: () => ({
      url: 'https://demo.supabase.co',
      publishableKey: 'pk_test_demo',
      isConfigured: true,
    }),
  };
});

vi.mock('./hooks/useWaiterWorkspaceData', () => ({
  useWaiterWorkspaceData: () => ({
    ordersBundle: mockOrdersBundle,
    opsBundle: mockOpsBundle,
    isLoading: false,
    error: null,
    realtimeState: 'CONNECTED' as const,
    refetchAll: vi.fn(),
  }),
  useWaiterWorkspaceMutations: () => ({
    openSession: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    closeSession: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    transitionOrder: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    transitionRequest: { isPending: false, mutateAsync: mockTransitionRequest },
    submitOrder: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    updateAvailability: { isPending: false, mutateAsync: mockUpdateAvailability },
    recordAttendance: { isPending: false, mutateAsync: mockRecordAttendance },
    confirmDelivery: { isPending: false, mutateAsync: mockConfirmDelivery },
    acknowledgeNotifications: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
  }),
}));

function renderWaiter(initialPath = '/dashboard') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <AuthorizedRoute
                  allowedRoles={['WAITER', 'MANAGER', 'RESTAURANT_ADMIN']}
                  requiredPermission="order.read"
                >
                  <WaiterWorkspace />
                </AuthorizedRoute>
              }
            />
            <Route path="/access-denied" element={<div>Waiter Access Denied</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

describe('Day 12 Mobile-First Waiter Workspace PWA', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    currentRole = 'WAITER';
    currentPermissions = [
      'restaurant.read',
      'order.read',
      'order.create',
      'order.approve',
      'order.status.update',
      'service_request.manage',
      'kitchen.delivery.confirm',
      'staff.self.availability',
      'staff.self.attendance',
    ];
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Waiter Home with shift, self availability, and check-in controls', async () => {
    renderWaiter();

    expect(screen.getByText('Emerald Spice Dining')).toBeInTheDocument();
    expect(screen.getByText(/Dinner Shift/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Busy$/i }));
    await waitFor(() =>
      expect(mockUpdateAvailability).toHaveBeenCalledWith({ status: 'BUSY' })
    );

    fireEvent.click(screen.getByRole('button', { name: /^Check In$/i }));
    await waitFor(() =>
      expect(mockRecordAttendance).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CHECK_IN', shiftAssignmentId: 'sa-1' })
      )
    );
  });

  it('supports Service Request progression and Kitchen Ready partial dish delivery confirmation', async () => {
    renderWaiter();

    fireEvent.click(screen.getAllByRole('button', { name: /Requests/i })[0]!);
    expect(screen.getByText('Your Table')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /On My Way/i }));
    await waitFor(() =>
      expect(mockTransitionRequest).toHaveBeenCalledWith({
        requestId: 'req-1',
        toStatus: 'IN_PROGRESS',
      })
    );

    fireEvent.click(screen.getAllByRole('button', { name: /Kitchen Ready/i })[0]!);
    expect(screen.getByText(/2x Masala Papad/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /\+1 Delivered/i }));
    await waitFor(() =>
      expect(mockConfirmDelivery).toHaveBeenCalledWith({
        orderId: ORDER_1_ID,
        ticketItemId: 'kti-1',
        serveQuantity: 1,
      })
    );
  });

  it('switches persisted waiter UI language across English, Hindi, and Gujarati', () => {
    renderWaiter();

    fireEvent.click(screen.getAllByRole('button', { name: /^Profile$/i })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText('मेरी टेबल')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'ગુજરાતી' }));
    expect(screen.getByText('મારી ટેબલ')).toBeInTheDocument();
  });

  it('blocks unauthorized non-waiter roles (e.g. KITCHEN_STAFF) from Waiter Workspace', () => {
    currentRole = 'KITCHEN_STAFF';
    currentPermissions = ['restaurant.read', 'kitchen.read', 'kitchen.update'];
    renderWaiter();

    expect(screen.getByText('Waiter Access Denied')).toBeInTheDocument();
  });
});
