import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { UserRole } from '@restropilot/types';
import { getMobileSupabaseClient, isMobileSupabaseConfigured } from '../services/supabaseClient';
import { removePushTokenOnLogout } from '../services/notifications';

export interface RestaurantMembershipSummary {
  restaurantId: string;
  restaurantName: string;
  slug: string;
  role: UserRole;
  currencyCode: string;
  upiVpa: string | null;
}

export type WorkspaceTabKey =
  | 'owner'
  | 'manager'
  | 'waiter'
  | 'kitchen'
  | 'pos'
  | 'inventory'
  | 'notifications'
  | 'scanner'
  | 'settings';

export function resolveAllowedWorkspaces(role: UserRole | null): WorkspaceTabKey[] {
  const common: WorkspaceTabKey[] = ['notifications', 'scanner', 'settings'];
  switch (role) {
    case 'SUPER_ADMIN':
    case 'RESTAURANT_ADMIN':
      return ['owner', 'manager', 'waiter', 'kitchen', 'pos', 'inventory', ...common];
    case 'MANAGER':
      return ['manager', 'waiter', 'kitchen', 'pos', 'inventory', ...common];
    case 'WAITER':
      return ['waiter', 'pos', ...common];
    case 'KITCHEN_STAFF':
      return ['kitchen', ...common];
    case 'CASHIER':
      return ['pos', 'waiter', ...common];
    case 'INVENTORY_MANAGER':
      return ['inventory', ...common];
    default:
      return common;
  }
}

interface AuthContextValue {
  isConfigured: boolean;
  isLoading: boolean;
  session: Session | null;
  user: User | null;
  memberships: RestaurantMembershipSummary[];
  activeRestaurant: RestaurantMembershipSummary | null;
  allowedWorkspaces: WorkspaceTabKey[];
  isOnline: boolean;
  lastRefreshedAt: string | null;
  setActiveRestaurantId: (restaurantId: string) => void;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  sendPasswordReset: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshMemberships: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  isConfigured: isMobileSupabaseConfigured,
  isLoading: true,
  session: null,
  user: null,
  memberships: [],
  activeRestaurant: null,
  allowedWorkspaces: ['notifications', 'scanner', 'settings'],
  isOnline: true,
  lastRefreshedAt: null,
  setActiveRestaurantId: () => {},
  signIn: async () => ({ error: 'Not initialized' }),
  sendPasswordReset: async () => ({ error: 'Not initialized' }),
  signOut: async () => {},
  refreshMemberships: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const client = useMemo(() => getMobileSupabaseClient(), []);
  const [isLoading, setIsLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [memberships, setMemberships] = useState<RestaurantMembershipSummary[]>([]);
  const [activeRestaurantId, setActiveRestaurantId] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);

  const loadMemberships = useCallback(
    async (userId: string) => {
      if (!client) return;
      try {
        const { data, error } = await client
          .from('restaurant_members')
          .select(
            'restaurant_id, role, restaurants:restaurant_id (id, name, slug, currency)'
          )
          .eq('user_id', userId)
          .eq('is_active', true);

        if (error) {
          setIsOnline(false);
          return;
        }
        setIsOnline(true);
        setLastRefreshedAt(new Date().toISOString());

        const restaurantIds = (data ?? []).map((r) => r.restaurant_id);
        const upiMap = new Map<string, string | null>();
        if (restaurantIds.length > 0) {
          const { data: paySettings } = await client
            .from('restaurant_payment_settings')
            .select('restaurant_id, merchant_upi_id')
            .in('restaurant_id', restaurantIds);
          for (const ps of paySettings ?? []) {
            upiMap.set(ps.restaurant_id, ps.merchant_upi_id ?? null);
          }
        }

        const mapped: RestaurantMembershipSummary[] = (data ?? [])
          .map((row) => {
            const rest = Array.isArray(row.restaurants) ? row.restaurants[0] : row.restaurants;
            if (!rest) return null;
            return {
              restaurantId: row.restaurant_id,
              restaurantName: rest.name,
              slug: rest.slug,
              role: row.role,
              currencyCode: rest.currency || 'INR',
              upiVpa: upiMap.get(row.restaurant_id) ?? null,
            };
          })
          .filter((item): item is RestaurantMembershipSummary => item !== null);

        setMemberships(mapped);
        setActiveRestaurantId((prev) =>
          prev && mapped.some((m) => m.restaurantId === prev)
            ? prev
            : mapped[0]?.restaurantId ?? null
        );
      } catch {
        setIsOnline(false);
      }
    },
    [client]
  );

  useEffect(() => {
    if (!client) {
      setIsLoading(false);
      return;
    }

    let mounted = true;
    client.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      if (data.session?.user?.id) {
        await loadMemberships(data.session.user.id);
      }
      if (mounted) setIsLoading(false);
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user?.id) {
        void loadMemberships(nextSession.user.id);
      } else {
        setMemberships([]);
        setActiveRestaurantId(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [client, loadMemberships]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!client) {
        return { error: 'Supabase environment variables are not configured.' };
      }
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      return { error: error ? error.message : null };
    },
    [client]
  );

  const sendPasswordReset = useCallback(
    async (email: string) => {
      if (!client) {
        return { error: 'Supabase environment variables are not configured.' };
      }
      const { error } = await client.auth.resetPasswordForEmail(email.trim());
      return { error: error ? error.message : null };
    },
    [client]
  );

  const signOut = useCallback(async () => {
    if (!client) return;
    await removePushTokenOnLogout(client, session?.user?.id ?? null);
    await client.auth.signOut();
    setMemberships([]);
    setActiveRestaurantId(null);
  }, [client, session?.user?.id]);

  const refreshMemberships = useCallback(async () => {
    if (session?.user?.id) {
      await loadMemberships(session.user.id);
    }
  }, [loadMemberships, session?.user?.id]);

  const activeRestaurant = useMemo(
    () => memberships.find((m) => m.restaurantId === activeRestaurantId) ?? memberships[0] ?? null,
    [memberships, activeRestaurantId]
  );

  const allowedWorkspaces = useMemo(
    () => resolveAllowedWorkspaces(activeRestaurant?.role ?? null),
    [activeRestaurant?.role]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured: isMobileSupabaseConfigured,
      isLoading,
      session,
      user: session?.user ?? null,
      memberships,
      activeRestaurant,
      allowedWorkspaces,
      isOnline,
      lastRefreshedAt,
      setActiveRestaurantId,
      signIn,
      sendPasswordReset,
      signOut,
      refreshMemberships,
    }),
    [
      isLoading,
      session,
      memberships,
      activeRestaurant,
      allowedWorkspaces,
      isOnline,
      lastRefreshedAt,
      signIn,
      sendPasswordReset,
      signOut,
      refreshMemberships,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useMobileAuth() {
  return useContext(AuthContext);
}
