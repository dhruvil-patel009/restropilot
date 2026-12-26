import * as React from 'react';
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KitchenStudioBundle } from '@restropilot/api-client';
import { hasPermission, type Permission } from '@restropilot/permissions';
import type { UserRole } from '@restropilot/types';
import { ThemeProvider } from '@restropilot/ui';
import App, { LiveKitchenDisplayScreen } from './App';

const mockBundle: KitchenStudioBundle = {
  restaurant: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Emerald Spice Kitchen',
    slug: 'emerald-spice-kitchen',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
  },
  stations: [
    {
      id: 'st-indian',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      name: 'Indian Kitchen',
      code: 'INDIAN',
      description: 'Main curries and breads',
      colorHex: '#FF7849',
      displayOrder: 1,
      defaultPrepMinutes: 18,
      isActive: true,
      isDefaultFallback: true,
      deletedAt: null,
      version: 1,
      createdAt: '2026-12-26T00:00:00Z',
      updatedAt: '2026-12-26T00:00:00Z',
    },
    {
      id: 'st-bev',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      name: 'Beverages',
      code: 'BEV',
      description: 'Cold bar',
      colorHex: '#10B981',
      displayOrder: 2,
      defaultPrepMinutes: 5,
      isActive: true,
      isDefaultFallback: false,
      deletedAt: null,
      version: 1,
      createdAt: '2026-12-26T00:00:00Z',
      updatedAt: '2026-12-26T00:00:00Z',
    },
  ],
  stationMembers: [],
  menuItemRoutes: [],
  staffMembers: [
    { userId: 'chef-1', fullName: 'Chef Aarav', role: 'KITCHEN_STAFF' },
  ],
  settings: {
    id: 'kset-1',
    restaurantId: '11111111-1111-4111-8111-111111111111',
    defaultStationId: 'st-indian',
    ticketDisplayDensity: 'COMFORTABLE',
    defaultPrepMinutes: 15,
    delayWarningMinutes: 15,
    urgentDelayMinutes: 25,
    soundAlertsEnabled: true,
    autoPrintOnAccept: false,
    defaultPaperSize: '80mm',
    routingMode: 'ITEM_THEN_CATEGORY_THEN_FALLBACK',
    foodReadyDisplayEnabled: true,
    foodReadyToken: 'PublicToken1234567890',
    foodReadyChannelKey: 'chan-key-01',
    kitchenThemePreference: 'orbit-dark',
    version: 1,
  },
  tickets: [
    {
      id: 'kt-1',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      orderId: 'ord-1',
      tableId: 'tbl-1',
      sessionId: 'ses-1',
      stationId: 'st-indian',
      ticketNumber: 'KOT-000101',
      orderNumberSnapshot: 'ORD-000010',
      tableLabelSnapshot: 'T01',
      floorSectionSnapshot: 'Ground Floor / AC',
      stationNameSnapshot: 'Indian Kitchen',
      stationColorSnapshot: '#FF7849',
      orderSource: 'CUSTOMER_QR',
      status: 'QUEUED',
      priority: 'NORMAL',
      priorityReason: null,
      assignedChefId: null,
      assignedChefName: null,
      isFallbackUnassigned: false,
      expectedPrepMinutes: 18,
      acceptedAt: new Date(Date.now() - 4 * 60_000).toISOString(),
      prepStartedAt: null,
      readyAt: null,
      completedAt: null,
      cancelledAt: null,
      cancellationReason: null,
      reprintCount: 0,
      lastPrintedAt: null,
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      items: [
        {
          id: 'kti-1',
          restaurantId: '11111111-1111-4111-8111-111111111111',
          ticketId: 'kt-1',
          orderId: 'ord-1',
          orderItemId: 'oi-1',
          menuItemId: 'mi-1',
          stationId: 'st-indian',
          itemNameSnapshot: 'Paneer Tikka Masala',
          variantNameSnapshot: 'Full Bowl',
          addonsSummary: [{ groupName: 'Bread', addonName: 'Garlic Naan' }],
          allergens: ['Dairy', 'Gluten'],
          allergenNotes: 'Severe nut-free prep requested',
          dietaryTags: ['VEG'],
          specialInstructions: 'Less oil please',
          orderedQuantity: 2,
          preparingQuantity: 0,
          readyQuantity: 0,
          cancelledQuantity: 0,
          status: 'QUEUED',
          expectedPrepMinutes: 18,
          startedAt: null,
          readyAt: null,
          cancelledAt: null,
          cancellationReason: null,
          updatedBy: null,
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    },
    {
      id: 'kt-2',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      orderId: 'ord-2',
      tableId: 'tbl-2',
      sessionId: 'ses-2',
      stationId: 'st-bev',
      ticketNumber: 'KOT-000102',
      orderNumberSnapshot: 'ORD-000011',
      tableLabelSnapshot: 'T04',
      floorSectionSnapshot: null,
      stationNameSnapshot: 'Beverages',
      stationColorSnapshot: '#10B981',
      orderSource: 'WAITER',
      status: 'PREPARING',
      priority: 'HIGH',
      priorityReason: 'VIP table',
      assignedChefId: 'chef-1',
      assignedChefName: 'Chef Aarav',
      isFallbackUnassigned: false,
      expectedPrepMinutes: 5,
      acceptedAt: new Date(Date.now() - 3 * 60_000).toISOString(),
      prepStartedAt: new Date(Date.now() - 2 * 60_000).toISOString(),
      readyAt: null,
      completedAt: null,
      cancelledAt: null,
      cancellationReason: null,
      reprintCount: 0,
      lastPrintedAt: null,
      version: 2,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      items: [
        {
          id: 'kti-2',
          restaurantId: '11111111-1111-4111-8111-111111111111',
          ticketId: 'kt-2',
          orderId: 'ord-2',
          orderItemId: 'oi-2',
          menuItemId: 'mi-2',
          stationId: 'st-bev',
          itemNameSnapshot: 'Classic Cold Coffee',
          variantNameSnapshot: null,
          addonsSummary: [],
          allergens: ['Dairy'],
          allergenNotes: null,
          dietaryTags: ['VEG'],
          specialInstructions: null,
          orderedQuantity: 1,
          preparingQuantity: 1,
          readyQuantity: 0,
          cancelledQuantity: 0,
          status: 'PREPARING',
          expectedPrepMinutes: 5,
          startedAt: new Date().toISOString(),
          readyAt: null,
          cancelledAt: null,
          cancellationReason: null,
          updatedBy: null,
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    },
  ],
  history: [],
  printJobs: [],
  notifications: [],
};

const mockAdvanceItem = vi.fn().mockResolvedValue({ ticketStatus: 'PREPARING' });
const mockTransitionTicket = vi.fn().mockResolvedValue({ ticketStatus: 'PREPARING' });
const mockAssignChef = vi.fn().mockResolvedValue({});
const mockUpdatePriority = vi.fn().mockResolvedValue({});
const mockPrintTicket = vi.fn().mockResolvedValue(undefined);

let currentRole: UserRole | null = 'KITCHEN_STAFF';
let currentPermissions: readonly Permission[] = [
  'kitchen.read',
  'kitchen.update',
  'kitchen.assign',
  'kitchen.priority.update',
  'kitchen.print',
];

vi.mock('@restropilot/auth', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/auth')>('@restropilot/auth');
  return {
    ...actual,
    useAuth: () => ({
      user: { id: 'chef-1', email: 'chef@emerald.example' },
      profile: { id: 'chef-1', fullName: 'Chef Aarav', email: 'chef@emerald.example', isPlatformAdmin: false, createdAt: '', updatedAt: '' },
      isLoading: false,
      isAuthenticated: true,
      signOut: vi.fn(),
    }),
    useTenant: () => ({
      role: currentRole,
      permissions: currentPermissions,
      isPlatformAdmin: false,
      isLoading: false,
      tenantStatus: 'ready',
      activeRestaurantId: '11111111-1111-4111-8111-111111111111',
      activeMembership: { id: 'mem-1', restaurantId: '11111111-1111-4111-8111-111111111111', role: currentRole },
    }),
    usePermissions: () => currentPermissions,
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
      if (allowedRoles && (!currentRole || !allowedRoles.includes(currentRole))) {
        return <Navigate to={accessDeniedPath} replace />;
      }
      if (requiredPermission && !hasPermission(currentPermissions, requiredPermission)) {
        return <Navigate to={accessDeniedPath} replace />;
      }
      return <>{children}</>;
    },
    AccessDeniedPage: () => <div>Access Denied: Authorized Kitchen Personnel Only</div>,
  };
});

vi.mock('./hooks/useKitchenDisplayData', () => ({
  useKitchenDisplayBundle: () => ({
    data: mockBundle,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    realtimeState: 'CONNECTED' as const,
    lastSyncedAt: '2026-12-26T10:00:00Z',
    isConfigured: true,
  }),
  useKitchenDisplayMutations: () => ({
    advanceItem: { isPending: false, mutateAsync: mockAdvanceItem },
    transitionTicket: { isPending: false, mutateAsync: mockTransitionTicket },
    assignChef: { isPending: false, mutateAsync: mockAssignChef },
    updatePriority: { isPending: false, mutateAsync: mockUpdatePriority },
    printTicket: { isPending: false, mutateAsync: mockPrintTicket },
  }),
}));

function wrap(ui: React.ReactNode, initialPath = '/kds') {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialPath]}>
        <ThemeProvider defaultTheme="dark">{ui}</ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Day 11 Live Kitchen Display System App', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    currentRole = 'KITCHEN_STAFF';
    currentPermissions = [
      'kitchen.read',
      'kitchen.update',
      'kitchen.assign',
      'kitchen.priority.update',
      'kitchen.print',
    ];
  });

  it('renders live station KOT cards, allergens, instructions, and station filtering', () => {
    wrap(
      <Routes>
        <Route path="/kds" element={<LiveKitchenDisplayScreen />} />
      </Routes>
    );

    expect(screen.getByText('Emerald Spice Kitchen')).toBeInTheDocument();
    expect(screen.getByText('KOT-000101')).toBeInTheDocument();
    expect(screen.getByText('KOT-000102')).toBeInTheDocument();
    expect(screen.getByText(/Paneer Tikka Masala/i)).toBeInTheDocument();
    expect(screen.getByText(/Dairy · Gluten/i)).toBeInTheDocument();
    expect(screen.getByText(/Less oil please/i)).toBeInTheDocument();

    // Filter to Beverages station only
    fireEvent.click(screen.getByRole('button', { name: /Beverages/i }));
    expect(screen.getByText('KOT-000102')).toBeInTheDocument();
    expect(screen.queryByText('KOT-000101')).not.toBeInTheDocument();
  });

  it('triggers partial quantity item advancement and enforces escalation reason for URGENT priority', async () => {
    wrap(
      <Routes>
        <Route path="/kds" element={<LiveKitchenDisplayScreen />} />
      </Routes>
    );

    const plusOneReadyBtn = screen.getByRole('button', { name: /\+1 Ready/i });
    fireEvent.click(plusOneReadyBtn);
    await waitFor(() => {
      expect(mockAdvanceItem).toHaveBeenCalledWith(
        expect.objectContaining({
          ticketItemId: 'kti-1',
          targetStatus: 'READY',
          deltaQuantity: 1,
        })
      );
    });

    // Open Priority modal on KOT-000101
    const priorityBtns = screen.getAllByRole('button', { name: /Priority/i });
    fireEvent.click(priorityBtns[0]!);
    await waitFor(() => {
      expect(screen.getByText(/Ticket Priority/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'URGENT' }));
    fireEvent.click(screen.getByRole('button', { name: 'Update Priority' }));
    expect(mockUpdatePriority).not.toHaveBeenCalled();

    fireEvent.change(
      screen.getByPlaceholderText(/Guest delayed from earlier batch/i),
      { target: { value: 'Table has waited 20m' } }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Update Priority' }));
    await waitFor(() => {
      expect(mockUpdatePriority).toHaveBeenCalledWith(
        expect.objectContaining({
          ticketId: 'kt-1',
          priority: 'URGENT',
          reason: 'Table has waited 20m',
        })
      );
    });
  });

  it('blocks unauthorized roles cleanly via AuthorizedRoute redirect to /access-denied', () => {
    currentRole = 'WAITER';
    currentPermissions = ['order.read'];
    wrap(<App />, '/kds');
    expect(screen.queryByText('KOT-000101')).not.toBeInTheDocument();
    expect(screen.getByText(/Access Denied/i)).toBeInTheDocument();
  });
});
