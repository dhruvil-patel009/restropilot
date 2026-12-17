import * as React from 'react';
import type { RestroPilotSupabaseClient } from '@restropilot/api-client';
import type { Permission } from '@restropilot/permissions';
import type { UserRole } from '@restropilot/types';
import { useAuth } from './AuthProvider';

export interface TenantMembership {
  membershipId: string;
  restaurantId: string;
  restaurantName: string;
  restaurantSlug: string;
  currency: string;
  timezone: string;
  restaurantIsActive: boolean;
  role: UserRole;
  membershipIsActive: boolean;
}

export type TenantStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'selection-required'
  | 'no-workspace'
  | 'inactive-membership'
  | 'error';

export interface TenantContextValue {
  memberships: TenantMembership[];
  eligibleMemberships: TenantMembership[];
  activeMembership: TenantMembership | null;
  activeRestaurantId: string | null;
  role: UserRole | null;
  permissions: readonly Permission[];
  isPlatformAdmin: boolean;
  tenantStatus: TenantStatus;
  isLoading: boolean;
  selectWorkspace: (restaurantId: string) => Promise<boolean>;
  refreshMemberships: () => Promise<void>;
}

const TenantContext = React.createContext<TenantContextValue | undefined>(undefined);

function getStorageKey(userId: string): string {
  return `restropilot:workspace:${userId}`;
}

export interface TenantProviderProps {
  client: RestroPilotSupabaseClient | null;
  allowedRoles?: readonly UserRole[];
  onTenantChange?: () => void;
  children: React.ReactNode;
}

export function TenantProvider({
  client,
  allowedRoles,
  onTenantChange,
  children,
}: TenantProviderProps) {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [memberships, setMemberships] = React.useState<TenantMembership[]>([]);
  const [activeRestaurantId, setActiveRestaurantId] = React.useState<string | null>(null);
  const [permissions, setPermissions] = React.useState<readonly Permission[]>([]);
  const [isPlatformAdmin, setIsPlatformAdmin] = React.useState(false);
  const [tenantStatus, setTenantStatus] = React.useState<TenantStatus>('idle');

  const switchSeqRef = React.useRef(0);
  const onTenantChangeRef = React.useRef(onTenantChange);
  onTenantChangeRef.current = onTenantChange;
  const allowedRolesRef = React.useRef(allowedRoles);
  allowedRolesRef.current = allowedRoles;

  const loadPermissionsForRestaurant = React.useCallback(
    async (restaurantId: string, seq: number): Promise<boolean> => {
      if (!client) return false;
      const { data, error } = await client.rpc('get_my_permissions', {
        p_restaurant_id: restaurantId,
      });
      if (seq !== switchSeqRef.current) return false;
      if (error || !Array.isArray(data)) {
        setPermissions([]);
        return false;
      }
      setPermissions(data.map((row) => row.permission as Permission));
      return true;
    },
    [client]
  );

  const loadTenantContext = React.useCallback(async () => {
    if (authLoading) {
      setTenantStatus('loading');
      return;
    }

    if (!client || !isAuthenticated || !user?.id) {
      switchSeqRef.current += 1;
      setMemberships([]);
      setActiveRestaurantId(null);
      setPermissions([]);
      setIsPlatformAdmin(false);
      setTenantStatus('idle');
      return;
    }

    const seq = ++switchSeqRef.current;
    setTenantStatus('loading');

    try {
      const [adminRes, membershipRes] = await Promise.all([
        client.rpc('is_platform_admin'),
        client.rpc('get_my_memberships'),
      ]);

      if (seq !== switchSeqRef.current) return;

      const platformAdmin = Boolean(adminRes.data === true && !adminRes.error);
      setIsPlatformAdmin(platformAdmin);

      if (membershipRes.error) {
        setMemberships([]);
        setActiveRestaurantId(null);
        setPermissions([]);
        setTenantStatus('error');
        return;
      }

      const mapped: TenantMembership[] = (membershipRes.data ?? []).map((row) => ({
        membershipId: row.membership_id,
        restaurantId: row.restaurant_id,
        restaurantName: row.restaurant_name,
        restaurantSlug: row.restaurant_slug,
        currency: row.currency,
        timezone: row.timezone,
        restaurantIsActive: row.restaurant_is_active,
        role: row.role,
        membershipIsActive: row.membership_is_active,
      }));

      setMemberships(mapped);

      const roleFilter = allowedRolesRef.current;
      const roleMatched = roleFilter
        ? mapped.filter((m) => roleFilter.includes(m.role))
        : mapped;

      const activeEligible = roleMatched.filter(
        (m) => m.membershipIsActive && m.restaurantIsActive
      );

      if (activeEligible.length === 0) {
        setActiveRestaurantId(null);
        setPermissions([]);
        setTenantStatus(roleMatched.length > 0 ? 'inactive-membership' : 'no-workspace');
        return;
      }

      // Restore previous workspace preference ONLY if it remains valid and active
      const savedId =
        typeof window !== 'undefined' ? window.localStorage.getItem(getStorageKey(user.id)) : null;
      const restored = savedId ? activeEligible.find((m) => m.restaurantId === savedId) : undefined;

      if (restored) {
        const ok = await loadPermissionsForRestaurant(restored.restaurantId, seq);
        if (seq !== switchSeqRef.current) return;
        if (ok) {
          setActiveRestaurantId(restored.restaurantId);
          setTenantStatus('ready');
          return;
        }
      }

      if (activeEligible.length === 1) {
        const single = activeEligible[0]!;
        const ok = await loadPermissionsForRestaurant(single.restaurantId, seq);
        if (seq !== switchSeqRef.current) return;
        if (ok) {
          setActiveRestaurantId(single.restaurantId);
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(getStorageKey(user.id), single.restaurantId);
          }
          setTenantStatus('ready');
          return;
        }
      }

      setActiveRestaurantId(null);
      setPermissions([]);
      setTenantStatus('selection-required');
    } catch {
      if (seq !== switchSeqRef.current) return;
      setTenantStatus('error');
    }
  }, [authLoading, client, isAuthenticated, user?.id, loadPermissionsForRestaurant]);

  React.useEffect(() => {
    void loadTenantContext();
  }, [loadTenantContext]);

  const eligibleMemberships = React.useMemo(() => {
    const roleFilter = allowedRoles;
    return memberships.filter(
      (m) =>
        m.membershipIsActive &&
        m.restaurantIsActive &&
        (!roleFilter || roleFilter.includes(m.role))
    );
  }, [memberships, allowedRoles]);

  const activeMembership = React.useMemo(
    () => eligibleMemberships.find((m) => m.restaurantId === activeRestaurantId) ?? null,
    [eligibleMemberships, activeRestaurantId]
  );

  const selectWorkspace = React.useCallback(
    async (restaurantId: string): Promise<boolean> => {
      if (!client || !user?.id) return false;

      // Reject arbitrary restaurant IDs not present in verified eligible memberships
      const target = eligibleMemberships.find((m) => m.restaurantId === restaurantId);
      if (!target) {
        return false;
      }

      const seq = ++switchSeqRef.current;
      onTenantChangeRef.current?.();
      setTenantStatus('loading');

      const ok = await loadPermissionsForRestaurant(target.restaurantId, seq);
      if (seq !== switchSeqRef.current) return false;

      if (!ok) {
        setActiveRestaurantId(null);
        setTenantStatus('error');
        return false;
      }

      setActiveRestaurantId(target.restaurantId);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(getStorageKey(user.id), target.restaurantId);
      }
      setTenantStatus('ready');
      return true;
    },
    [client, user?.id, eligibleMemberships, loadPermissionsForRestaurant]
  );

  const value = React.useMemo<TenantContextValue>(
    () => ({
      memberships,
      eligibleMemberships,
      activeMembership,
      activeRestaurantId,
      role: activeMembership?.role ?? null,
      permissions,
      isPlatformAdmin,
      tenantStatus,
      isLoading: authLoading || tenantStatus === 'loading',
      selectWorkspace,
      refreshMemberships: loadTenantContext,
    }),
    [
      memberships,
      eligibleMemberships,
      activeMembership,
      activeRestaurantId,
      permissions,
      isPlatformAdmin,
      tenantStatus,
      authLoading,
      selectWorkspace,
      loadTenantContext,
    ]
  );

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant(): TenantContextValue {
  const ctx = React.useContext(TenantContext);
  if (!ctx) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return ctx;
}

export function usePermissions(): readonly Permission[] {
  return useTenant().permissions;
}

export function useRole(): UserRole | null {
  return useTenant().role;
}

export function useRestaurantMemberships() {
  const { memberships, eligibleMemberships, activeMembership } = useTenant();
  return { memberships, eligibleMemberships, activeMembership };
}
