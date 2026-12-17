import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { Session, User } from '@supabase/supabase-js';
import type { RestroPilotSupabaseClient } from '@restropilot/api-client';
import { ThemeProvider } from '@restropilot/ui';
import {
  AccessDeniedPage,
  AuthProvider,
  AuthorizedRoute,
  NoWorkspacePage,
  PermissionGuard,
  RequirePlatformAdmin,
  RoleGuard,
  TenantProvider,
  WorkspaceSelectorPage,
  useTenant,
  type AuthPortalConfig,
} from './index';

const PORTAL: AuthPortalConfig = {
  variant: 'admin',
  portalLabel: 'Restaurant Management Workspace',
  welcomeHeading: 'Sign in',
  welcomeDescription: 'Test portal',
};

function makeSession(userId = 'user-1'): Session {
  const user: User = {
    id: userId,
    email: 'staff@restropilot.test',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-12-16T00:00:00.000Z',
  };
  return {
    access_token: 'tok',
    refresh_token: 'ref',
    expires_in: 3600,
    token_type: 'bearer',
    user,
  };
}

function createTenantMockClient({
  isPlatformAdmin = false,
  memberships = [] as Array<{
    membership_id: string;
    restaurant_id: string;
    restaurant_name: string;
    restaurant_slug: string;
    currency: string;
    timezone: string;
    restaurant_is_active: boolean;
    role: string;
    membership_is_active: boolean;
  }>,
  permissionsByRestaurant = {} as Record<string, string[]>,
} = {}) {
  const client = {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: makeSession() }, error: null }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    }),
    rpc: vi.fn().mockImplementation((fnName: string, args?: { p_restaurant_id?: string }) => {
      if (fnName === 'is_platform_admin') {
        return Promise.resolve({ data: isPlatformAdmin, error: null });
      }
      if (fnName === 'get_my_memberships') {
        return Promise.resolve({ data: memberships, error: null });
      }
      if (fnName === 'get_my_permissions') {
        const perms = (args?.p_restaurant_id ? permissionsByRestaurant[args.p_restaurant_id] : []) ?? [];
        return Promise.resolve({
          data: perms.map((permission) => ({ permission })),
          error: null,
        });
      }
      return Promise.resolve({ data: null, error: null });
    }),
  } as unknown as RestroPilotSupabaseClient;

  return client;
}

describe('@restropilot/auth TenantProvider, RBAC guards & workspace flows', () => {
  it('auto-selects a single eligible restaurant and enforces PermissionGuard / RoleGuard', async () => {
    window.localStorage.clear();
    const client = createTenantMockClient({
      memberships: [
        {
          membership_id: 'm1',
          restaurant_id: 'rest-a',
          restaurant_name: 'Emerald Spice Kitchen',
          restaurant_slug: 'emerald-spice',
          currency: 'INR',
          timezone: 'Asia/Kolkata',
          restaurant_is_active: true,
          role: 'CASHIER',
          membership_is_active: true,
        },
      ],
      permissionsByRestaurant: {
        'rest-a': ['restaurant.read', 'invoice.read', 'payment.confirm'],
      },
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ThemeProvider defaultTheme="light">
          <AuthProvider client={client}>
            <TenantProvider client={client} allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
              <Routes>
                <Route
                  path="/dashboard"
                  element={
                    <AuthorizedRoute allowedRoles={['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']}>
                      <div>
                        <PermissionGuard permission="invoice.read">
                          <span>Billing Visible</span>
                        </PermissionGuard>
                        <PermissionGuard permission="payment.settings.manage">
                          <span>UPI Settings Hidden</span>
                        </PermissionGuard>
                        <RoleGuard allowedRoles={['RESTAURANT_ADMIN']}>
                          <span>Admin Only Hidden</span>
                        </RoleGuard>
                      </div>
                    </AuthorizedRoute>
                  }
                />
              </Routes>
            </TenantProvider>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Billing Visible')).toBeInTheDocument();
    });
    expect(screen.queryByText('UPI Settings Hidden')).not.toBeInTheDocument();
    expect(screen.queryByText('Admin Only Hidden')).not.toBeInTheDocument();
  });

  it('redirects multi-restaurant users to /select-workspace and clears cache on switch', async () => {
    window.localStorage.clear();
    const onTenantChange = vi.fn();
    const client = createTenantMockClient({
      memberships: [
        {
          membership_id: 'm1',
          restaurant_id: 'rest-a',
          restaurant_name: 'Emerald Spice Kitchen',
          restaurant_slug: 'emerald-spice',
          currency: 'INR',
          timezone: 'Asia/Kolkata',
          restaurant_is_active: true,
          role: 'WAITER',
          membership_is_active: true,
        },
        {
          membership_id: 'm2',
          restaurant_id: 'rest-b',
          restaurant_name: 'Saffron Courtyard',
          restaurant_slug: 'saffron-courtyard',
          currency: 'INR',
          timezone: 'Asia/Kolkata',
          restaurant_is_active: true,
          role: 'MANAGER',
          membership_is_active: true,
        },
      ],
      permissionsByRestaurant: {
        'rest-a': ['restaurant.read', 'order.create'],
        'rest-b': ['restaurant.read', 'invoice.read'],
      },
    });

    function RejectArbitraryTest() {
      const { selectWorkspace } = useTenant();
      return (
        <button type="button" onClick={() => void selectWorkspace('unauthorized-id')}>
          Try Fake Switch
        </button>
      );
    }

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ThemeProvider defaultTheme="light">
          <AuthProvider client={client}>
            <TenantProvider client={client} onTenantChange={onTenantChange}>
              <Routes>
                <Route path="/select-workspace" element={<WorkspaceSelectorPage portal={PORTAL} />} />
                <Route
                  path="/dashboard"
                  element={
                    <AuthorizedRoute>
                      <div>
                        <span>Dashboard Entered</span>
                        <RejectArbitraryTest />
                      </div>
                    </AuthorizedRoute>
                  }
                />
              </Routes>
            </TenantProvider>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Choose a restaurant workspace')).toBeInTheDocument();
    });

    const enterButtons = screen.getAllByRole('button', { name: /enter workspace/i });
    fireEvent.click(enterButtons[1]!);

    await waitFor(() => {
      expect(screen.getByText('Dashboard Entered')).toBeInTheDocument();
    });
    expect(onTenantChange).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Try Fake Switch' }));
    expect(onTenantChange).toHaveBeenCalledTimes(1);
  });

  it('redirects users with no memberships to /no-workspace and inactive memberships to /access-denied', async () => {
    window.localStorage.clear();
    const noMemberClient = createTenantMockClient({ memberships: [] });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ThemeProvider defaultTheme="light">
          <AuthProvider client={noMemberClient}>
            <TenantProvider client={noMemberClient}>
              <Routes>
                <Route path="/no-workspace" element={<NoWorkspacePage portal={PORTAL} />} />
                <Route
                  path="/dashboard"
                  element={
                    <AuthorizedRoute>
                      <div>Dashboard</div>
                    </AuthorizedRoute>
                  }
                />
              </Routes>
            </TenantProvider>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('No authorized workspace')).toBeInTheDocument();
    });

    const inactiveClient = createTenantMockClient({
      memberships: [
        {
          membership_id: 'm1',
          restaurant_id: 'rest-a',
          restaurant_name: 'Emerald Spice Kitchen',
          restaurant_slug: 'emerald-spice',
          currency: 'INR',
          timezone: 'Asia/Kolkata',
          restaurant_is_active: true,
          role: 'MANAGER',
          membership_is_active: false,
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ThemeProvider defaultTheme="light">
          <AuthProvider client={inactiveClient}>
            <TenantProvider client={inactiveClient}>
              <Routes>
                <Route path="/access-denied" element={<AccessDeniedPage portal={PORTAL} />} />
                <Route
                  path="/dashboard"
                  element={
                    <AuthorizedRoute>
                      <div>Dashboard</div>
                    </AuthorizedRoute>
                  }
                />
              </Routes>
            </TenantProvider>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Membership inactive or suspended')).toBeInTheDocument();
    });
  });

  it('blocks ordinary staff from RequirePlatformAdmin routes', async () => {
    window.localStorage.clear();
    const staffClient = createTenantMockClient({ isPlatformAdmin: false });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ThemeProvider defaultTheme="light">
          <AuthProvider client={staffClient}>
            <TenantProvider client={staffClient}>
              <Routes>
                <Route path="/access-denied" element={<AccessDeniedPage portal={PORTAL} />} />
                <Route
                  path="/dashboard"
                  element={
                    <RequirePlatformAdmin>
                      <div>Super Admin Secret</div>
                    </RequirePlatformAdmin>
                  }
                />
              </Routes>
            </TenantProvider>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Platform administrator required')).toBeInTheDocument();
    });
    expect(screen.queryByText('Super Admin Secret')).not.toBeInTheDocument();
  });
});
