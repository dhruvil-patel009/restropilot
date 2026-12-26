import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StaffCommandBundle } from '@restropilot/api-client';
import type { Permission } from '@restropilot/permissions';
import { ThemeProvider } from '@restropilot/ui';
import type { useSettingsBundle } from './hooks/useSettingsData';
import { StaffCommandCenterPage } from './pages/staff/StaffCommandCenterPage';
import { TableAssignmentStudioPage } from './pages/staff/TableAssignmentStudioPage';
import { ShiftPlannerPage } from './pages/staff/ShiftPlannerPage';
import { AttendanceDashboardPage } from './pages/staff/AttendanceDashboardPage';
import { ManagerOperationsPage } from './pages/staff/ManagerOperationsPage';
import {
  StaffActivityHistoryPage,
  StaffPerformanceOverviewPage,
} from './pages/staff/StaffActivityPerformancePage';
import { SettingsStudioPage } from './pages/SettingsStudioPage';

type SettingsStudioData = NonNullable<ReturnType<typeof useSettingsBundle>['data']>;

const REST_ID = '11111111-1111-4111-8111-111111111111';
const ADMIN_ID = '99999999-9999-4999-8999-000000000001';
const WAITER_ID = '99999999-9999-4999-8999-000000000002';
const FLOOR_ID = '22222222-2222-4222-8222-000000000001';
const SEC_ID = '33333333-3333-4333-8333-000000000001';
const TABLE_1_ID = '44444444-4444-4444-8444-000000000001';
const TABLE_2_ID = '44444444-4444-4444-8444-000000000002';
const SHIFT_ID = '55555555-5555-4555-8555-000000000001';
const TODAY_YMD = new Date().toISOString().slice(0, 10);
const NOW_ISO = new Date().toISOString();

const mockStaffBundle: StaffCommandBundle = {
  restaurant: {
    id: REST_ID,
    name: 'Emerald Spice Dining',
    slug: 'emerald-spice-dining',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
  },
  profiles: [
    {
      id: 'sp-1',
      restaurantId: REST_ID,
      userId: ADMIN_ID,
      membershipId: 'mem-1',
      email: 'priya@emerald.example',
      role: 'RESTAURANT_ADMIN',
      isMembershipActive: true,
      employeeCode: 'EMP-001',
      displayName: 'Priya Sharma',
      phone: '+91 9825011111',
      avatarPath: null,
      department: 'MANAGEMENT',
      jobTitle: 'General Manager',
      joiningDate: '2026-01-10',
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
    {
      id: 'sp-2',
      restaurantId: REST_ID,
      userId: WAITER_ID,
      membershipId: 'mem-2',
      email: 'arjun@emerald.example',
      role: 'WAITER',
      isMembershipActive: true,
      employeeCode: 'EMP-002',
      displayName: 'Arjun Patel',
      phone: '+91 9825022222',
      avatarPath: null,
      department: 'SERVICE',
      jobTitle: 'Floor Captain',
      joiningDate: '2026-02-01',
      employmentStatus: 'ACTIVE',
      availabilityStatus: 'AVAILABLE',
      availabilityNote: null,
      availabilityUpdatedAt: NOW_ISO,
      defaultStationId: null,
      defaultSectionId: SEC_ID,
      preferredLanguage: 'en',
      version: 1,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  invitations: [
    {
      id: 'inv-1',
      restaurantId: REST_ID,
      email: 'neha@emerald.example',
      recipientName: 'Neha Desai',
      intendedRole: 'CASHIER',
      department: 'CASHIER',
      jobTitle: 'Billing Lead',
      employeeCodeDraft: 'EMP-003',
      phone: '+91 9825033333',
      invitationNotes: 'Day shift counter',
      status: 'PENDING',
      deliveryStatus: 'SENT',
      deliveryAttemptCount: 1,
      lastDeliveryAttemptAt: NOW_ISO,
      deliveryError: null,
      expiresAt: NOW_ISO,
      acceptedAt: null,
      revokedAt: null,
      revokeReason: null,
      createdAt: NOW_ISO,
    },
  ],
  shifts: [
    {
      id: SHIFT_ID,
      restaurantId: REST_ID,
      shiftName: 'Evening Dinner',
      shiftType: 'EVENING',
      startTime: '17:00',
      endTime: '23:30',
      breakMinutes: 30,
      isOvernight: false,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      colorHex: '#8B5CF6',
      notes: 'Main dinner peak',
      isActive: true,
      deletedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  shiftAssignments: [
    {
      id: 'sa-1',
      restaurantId: REST_ID,
      shiftId: SHIFT_ID,
      shiftName: 'Evening Dinner',
      shiftType: 'EVENING',
      startTime: '17:00',
      endTime: '23:30',
      colorHex: '#8B5CF6',
      userId: WAITER_ID,
      staffName: 'Arjun Patel',
      shiftDate: TODAY_YMD,
      department: 'SERVICE',
      startsAtUtc: `${TODAY_YMD}T11:30:00.000Z`,
      endsAtUtc: `${TODAY_YMD}T18:00:00.000Z`,
      isOvernight: false,
      plannedBreakMinutes: 30,
      status: 'SCHEDULED',
      notes: null,
      assignedBy: ADMIN_ID,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  attendance: [
    {
      id: 'att-1',
      restaurantId: REST_ID,
      userId: WAITER_ID,
      staffName: 'Arjun Patel',
      department: 'SERVICE',
      shiftAssignmentId: 'sa-1',
      shiftDate: TODAY_YMD,
      status: 'CHECKED_IN',
      checkInAt: NOW_ISO,
      checkOutAt: null,
      breakStartedAt: null,
      totalBreakMinutes: 0,
      totalWorkedMinutes: null,
      notes: null,
      correctedBy: null,
      correctionReason: null,
      correctedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  tableAssignments: [
    {
      id: 'ta-1',
      restaurantId: REST_ID,
      tableId: TABLE_1_ID,
      userId: WAITER_ID,
      staffName: 'Arjun Patel',
      assignmentRole: 'PRIMARY',
      shiftAssignmentId: 'sa-1',
      effectiveFrom: NOW_ISO,
      effectiveUntil: null,
      isActive: true,
      notes: null,
      assignedBy: ADMIN_ID,
      unassignedBy: null,
      unassignedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  sectionAssignments: [],
  activityLogs: [
    {
      id: 'act-1',
      restaurantId: REST_ID,
      userId: WAITER_ID,
      staffName: 'Arjun Patel',
      actorUserId: ADMIN_ID,
      actorName: 'Priya Sharma',
      activityType: 'TABLES_ASSIGNED',
      entityType: 'staff_table_assignment',
      entityId: TABLE_1_ID,
      summary: 'Assigned T01 to Arjun Patel (PRIMARY)',
      metadata: {},
      createdAt: NOW_ISO,
    },
    {
      id: 'act-2',
      restaurantId: REST_ID,
      userId: WAITER_ID,
      staffName: 'Arjun Patel',
      actorUserId: WAITER_ID,
      actorName: 'Arjun Patel',
      activityType: 'FOOD_DELIVERY_CONFIRMED',
      entityType: 'kitchen_ticket_item',
      entityId: 'kti-1',
      summary: 'Delivered 1x Paneer Tikka to T01',
      metadata: {},
      createdAt: NOW_ISO,
    },
  ],
  settings: {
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
  floors: [{ id: FLOOR_ID, name: 'Ground Floor' }],
  sections: [{ id: SEC_ID, floorId: FLOOR_ID, name: 'AC Dining', colorHex: '#10B981' }],
  tables: [
    {
      id: TABLE_1_ID,
      tableCode: 'T01',
      displayName: 'Table 01',
      floorId: FLOOR_ID,
      sectionId: SEC_ID,
      capacity: 4,
      status: 'OCCUPIED',
      shape: 'SQUARE',
      positionX: 40,
      positionY: 40,
      width: 96,
      height: 96,
      rotationDeg: 0,
    },
    {
      id: TABLE_2_ID,
      tableCode: 'T02',
      displayName: 'Table 02',
      floorId: FLOOR_ID,
      sectionId: null,
      capacity: 4,
      status: 'AVAILABLE',
      shape: 'ROUND',
      positionX: 180,
      positionY: 40,
      width: 96,
      height: 96,
      rotationDeg: 0,
    },
  ],
  stations: [{ id: 'st-1', name: 'Indian Kitchen', code: 'INDIAN' }],
  readyDeliveryItems: [
    {
      ticketItemId: 'kti-ready-1',
      ticketId: 'kt-1',
      ticketNumber: 'KOT-000105',
      orderId: '66666666-6666-4666-8666-000000000001',
      orderNumber: 'ORD-000051',
      tableId: TABLE_1_ID,
      tableDisplayName: 'Table 01',
      stationName: 'Indian Kitchen',
      assignedWaiterId: WAITER_ID,
      itemName: 'Butter Garlic Naan',
      variantName: 'Combo of 2',
      specialInstructions: 'Extra crisp',
      allergens: ['DAIRY', 'GLUTEN'],
      orderedQuantity: 2,
      readyQuantity: 2,
      servedQuantity: 0,
      pendingDeliveryQuantity: 2,
      readyAt: NOW_ISO,
    },
  ],
  pendingServiceRequestsCount: 1,
  activeSessionsCount: 1,
  recentOrders: [
    {
      id: '66666666-6666-4666-8666-000000000001',
      orderNumber: 'ORD-000051',
      status: 'READY',
      placedBy: WAITER_ID,
      acceptedBy: ADMIN_ID,
      createdAt: NOW_ISO,
    },
  ],
  serviceRequests: [
    {
      id: '77777777-7777-4777-8777-000000000001',
      tableId: TABLE_2_ID,
      requestType: 'REQUEST_BILL',
      status: 'PENDING',
      assignedStaffId: null,
      acknowledgedBy: null,
      acknowledgedAt: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: NOW_ISO,
    },
  ],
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
  staffSettings: mockStaffBundle.settings,
};

const mockInviteStaff = vi.fn().mockResolvedValue({});
const mockAssignTables = vi.fn().mockResolvedValue({});
const mockAssignSection = vi.fn().mockResolvedValue({});
const mockAssignShift = vi.fn().mockResolvedValue({});
const mockRecordAttendance = vi.fn().mockResolvedValue({});
const mockConfirmDelivery = vi.fn().mockResolvedValue({});
const mockTransitionServiceRequest = vi.fn().mockResolvedValue({});
const mockSaveStaffSettings = vi.fn().mockResolvedValue({});

let currentPermissions: readonly Permission[] = [
  'restaurant.read',
  'restaurant.update',
  'staff.read',
  'staff.manage',
  'staff.invite',
  'staff.roles.manage',
  'staff.assign',
  'staff.shifts.manage',
  'staff.attendance.manage',
  'staff.settings.manage',
  'staff.activity.read',
  'staff.self.availability',
  'staff.self.attendance',
  'service_request.manage',
  'kitchen.delivery.confirm',
];

vi.mock('@restropilot/auth', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/auth')>('@restropilot/auth');
  return {
    ...actual,
    useAuth: () => ({
      user: { id: ADMIN_ID, email: 'priya@emerald.example' },
      profile: {
        id: ADMIN_ID,
        fullName: 'Priya Sharma',
        email: 'priya@emerald.example',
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
        role: 'RESTAURANT_ADMIN',
      },
      eligibleMemberships: [],
      selectWorkspace: vi.fn(),
    }),
  };
});

vi.mock('./hooks/useStaffData', () => ({
  useStaffCommandBundle: () => ({
    data: mockStaffBundle,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    realtimeState: 'CONNECTED' as const,
    lastSyncedAt: NOW_ISO,
  }),
  useStaffMutations: () => ({
    inviteStaff: { isPending: false, mutateAsync: mockInviteStaff },
    resendInvitation: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    revokeInvitation: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    upsertProfile: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    updateRole: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    updateAvailability: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    assignTables: { isPending: false, mutateAsync: mockAssignTables },
    assignSection: { isPending: false, mutateAsync: mockAssignSection },
    upsertShift: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    assignShift: { isPending: false, mutateAsync: mockAssignShift },
    cancelShiftAssignment: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    recordAttendance: { isPending: false, mutateAsync: mockRecordAttendance },
    correctAttendance: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    transitionServiceRequest: {
      isPending: false,
      mutateAsync: mockTransitionServiceRequest,
    },
    confirmDelivery: { isPending: false, mutateAsync: mockConfirmDelivery },
    sendAnnouncement: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    acknowledgeNotifications: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
    updateSettings: { isPending: false, mutateAsync: vi.fn().mockResolvedValue({}) },
  }),
}));

vi.mock('./hooks/useSettingsData', async () => {
  const actual = await vi.importActual<typeof import('./hooks/useSettingsData')>(
    './hooks/useSettingsData'
  );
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
      saveKitchenSettings: { isPending: false, mutateAsync: vi.fn() },
      saveStaffSettings: { isPending: false, mutateAsync: mockSaveStaffSettings },
    }),
  };
});

function renderAt(path: string, element: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const routePattern = path.startsWith('/settings/') ? '/settings/:section' : path;
  return render(
    <ThemeProvider>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={routePattern} element={element} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

describe('Day 12 Staff & Waiter Management Studio (admin-web)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = [
      'restaurant.read',
      'restaurant.update',
      'staff.read',
      'staff.manage',
      'staff.invite',
      'staff.roles.manage',
      'staff.assign',
      'staff.shifts.manage',
      'staff.attendance.manage',
      'staff.settings.manage',
      'staff.activity.read',
      'staff.self.availability',
      'staff.self.attendance',
      'service_request.manage',
      'kitchen.delivery.confirm',
    ];
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Staff Command Center, filters roster, opens Invite modal, and blocks SUPER_ADMIN invitation', async () => {
    renderAt('/staff', <StaffCommandCenterPage />);

    expect(screen.getByText('Staff & Waiter Command Center')).toBeInTheDocument();
    expect(screen.getByText('Arjun Patel')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Invite Staff/i }));
    expect(screen.getByText('Invite Staff Member')).toBeInTheDocument();

    // Ensure Super Admin and Customer options are never exposed in Restaurant Admin invite role dropdown
    expect(screen.queryByRole('option', { name: /Super Admin/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Customer/i })).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('e.g. Rohan Mehta'), {
      target: { value: 'Rohan Mehta' },
    });
    fireEvent.change(screen.getByPlaceholderText('rohan@restaurant.in'), {
      target: { value: 'rohan@emerald.example' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Secure Invite/i }));

    await waitFor(() => expect(mockInviteStaff).toHaveBeenCalledTimes(1));
  });

  it('renders Interactive Table Assignment Studio and assigns unassigned Table 02', async () => {
    renderAt('/staff/assignments', <TableAssignmentStudioPage />);

    expect(
      screen.getByRole('heading', { name: 'Interactive Table & Section Assignment Studio' })
    ).toBeInTheDocument();
    expect(
      screen.getByText((_, node) => node?.tagName === 'SPAN' && (node.textContent?.includes('lack a primary waiter') ?? false))
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Target Captain / Waiter'), {
      target: { value: WAITER_ID },
    });
    fireEvent.click(screen.getByRole('button', { name: /Select Unassigned/i }));
    fireEvent.click(screen.getByRole('button', { name: /Assign 1 Selected/i }));

    await waitFor(() =>
      expect(mockAssignTables).toHaveBeenCalledWith(
        expect.objectContaining({
          tableIds: [TABLE_2_ID],
          waiterUserId: WAITER_ID,
          assignmentRole: 'PRIMARY',
        })
      )
    );
  });

  it('renders Shift Planner and warns on overlapping shift assignments', () => {
    renderAt('/staff/shifts', <ShiftPlannerPage />);

    expect(
      screen.getByRole('heading', { name: 'Shift Templates & Weekly Roster Planner' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /^Assign Shift$/i })[0]!);
    fireEvent.change(screen.getByLabelText('Employee *'), {
      target: { value: WAITER_ID },
    });

    expect(screen.getByText(/Overlapping shift detected/i)).toBeInTheDocument();
  });

  it('renders Attendance Dashboard and records trusted check-in punch', async () => {
    renderAt('/staff/attendance', <AttendanceDashboardPage />);

    expect(
      screen.getByRole('heading', { name: 'Staff Attendance & Break Logs' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Check In$/i }));

    await waitFor(() =>
      expect(mockRecordAttendance).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CHECK_IN' })
      )
    );
  });

  it('renders Manager Live Operations with unassigned table alerts, bill alert notice, and ready dish confirmation', async () => {
    renderAt('/staff/operations', <ManagerOperationsPage />);

    expect(
      screen.getByRole('heading', { name: 'Manager Live Floor & Service Operations' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Bill alert only — final invoice & payment settlement arrives in Day 14/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/2x Butter Garlic Naan/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /\+1 Delivered/i }));
    await waitFor(() =>
      expect(mockConfirmDelivery).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId: '66666666-6666-4666-8666-000000000001',
          ticketItemId: 'kti-ready-1',
          serveQuantity: 1,
        })
      )
    );
  });

  it('renders Activity Timeline & real Performance Breakdown', () => {
    renderAt('/staff/activity', <StaffActivityHistoryPage />);
    expect(
      screen.getByRole('heading', { name: 'Staff Operational Activity Timeline' })
    ).toBeInTheDocument();
    expect(screen.getByText('Assigned T01 to Arjun Patel (PRIMARY)')).toBeInTheDocument();

    cleanup();
    renderAt('/staff/performance', <StaffPerformanceOverviewPage />);
    expect(
      screen.getByRole('heading', { name: 'Staff Operational Performance' })
    ).toBeInTheDocument();
    expect(screen.getByText('Priya Sharma')).toBeInTheDocument();
  });

  it('renders and saves /settings/staff inside Business Studio', async () => {
    renderAt('/settings/staff', <SettingsStudioPage />);

    expect(screen.getByText('Staff, Shift & Waiter Operations')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Allow Multiple Primary Waiters Per Table'));
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => expect(mockSaveStaffSettings).toHaveBeenCalledTimes(1));
  });
});
