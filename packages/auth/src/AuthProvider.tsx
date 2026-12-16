import * as React from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { RestroPilotSupabaseClient } from '@restropilot/api-client';
import type { UserProfile } from '@restropilot/types';
import {
  exchangeCodeForSession as exchangeCodeService,
  getSession as getSessionService,
  requestPasswordReset as requestPasswordResetService,
  signInWithEmailPassword,
  signOutSession,
  updatePassword as updatePasswordService,
} from './authService';
import { fetchOwnProfile } from './profileService';
import type { AuthContextValue, AuthProfileStatus, MappedAuthError } from './types';

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

export interface AuthProviderProps {
  client: RestroPilotSupabaseClient | null;
  onClearCache?: () => void;
  children: React.ReactNode;
}

export function AuthProvider({ client, onClearCache, children }: AuthProviderProps) {
  const [user, setUser] = React.useState<User | null>(null);
  const [session, setSession] = React.useState<Session | null>(null);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [profileStatus, setProfileStatus] = React.useState<AuthProfileStatus>('idle');
  const [isLoading, setIsLoading] = React.useState<boolean>(Boolean(client));
  const [isRecoveryMode, setIsRecoveryMode] = React.useState<boolean>(false);
  const [authError, setAuthError] = React.useState<MappedAuthError | null>(null);

  const previousUserIdRef = React.useRef<string | null>(null);
  const hasAuthUpdateRef = React.useRef(false);
  const onClearCacheRef = React.useRef(onClearCache);
  onClearCacheRef.current = onClearCache;

  const isConfigured = Boolean(client);

  // Initialize from existing session and subscribe to auth state changes.
  // Callback stays synchronous/lightweight (no awaited Supabase calls inside onAuthStateChange).
  React.useEffect(() => {
    if (!client) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    void getSessionService(client).then(({ session: initialSession, error }) => {
      if (!isMounted || hasAuthUpdateRef.current) {
        if (isMounted) setIsLoading(false);
        return;
      }
      if (error) {
        setAuthError(error);
      }
      setSession(initialSession);
      setUser(initialSession?.user ?? null);
      previousUserIdRef.current = initialSession?.user?.id ?? null;
      setIsLoading(false);
    });

    const { data: subscriptionData } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;
      hasAuthUpdateRef.current = true;

      const nextUser = nextSession?.user ?? null;
      const nextUserId = nextUser?.id ?? null;
      const prevUserId = previousUserIdRef.current;

      // Clear cached application data on logout or user switch
      if (event === 'SIGNED_OUT' || (prevUserId && prevUserId !== nextUserId)) {
        onClearCacheRef.current?.();
      }
      previousUserIdRef.current = nextUserId;

      setSession(nextSession);
      setUser(nextUser);

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
      } else if (event === 'SIGNED_OUT') {
        setIsRecoveryMode(false);
        setProfile(null);
        setProfileStatus('idle');
      }

      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      subscriptionData.subscription.unsubscribe();
    };
  }, [client]);

  const loadProfile = React.useCallback(async () => {
    if (!client || !user?.id) {
      setProfile(null);
      setProfileStatus('idle');
      return;
    }

    setProfileStatus('loading');
    const result = await fetchOwnProfile(client, user.id);
    setProfile(result.profile);
    setProfileStatus(result.status);
  }, [client, user?.id]);

  // Fetch profile separately whenever authenticated user ID changes.
  React.useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const signIn = React.useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      const result = await signInWithEmailPassword(client, email, password);
      if (result.error) {
        setAuthError(result.error);
        return { error: result.error };
      }
      hasAuthUpdateRef.current = true;
      setSession(result.session);
      setUser(result.user);
      return { error: null };
    },
    [client]
  );

  const signOut = React.useCallback(async () => {
    setAuthError(null);
    await signOutSession(client);
    setSession(null);
    setUser(null);
    setProfile(null);
    setProfileStatus('idle');
    setIsRecoveryMode(false);
    onClearCacheRef.current?.();
  }, [client]);

  const requestPasswordReset = React.useCallback(
    async (email: string, redirectUrl: string) => {
      setAuthError(null);
      const result = await requestPasswordResetService(client, email, redirectUrl);
      if (result.error) {
        setAuthError(result.error);
      }
      return result;
    },
    [client]
  );

  const updatePassword = React.useCallback(
    async (password: string) => {
      setAuthError(null);
      const result = await updatePasswordService(client, password);
      if (result.error) {
        setAuthError(result.error);
      }
      return result;
    },
    [client]
  );

  const exchangeCodeForSession = React.useCallback(
    async (code: string) => {
      setAuthError(null);
      const result = await exchangeCodeService(client, code);
      if (result.error) {
        setAuthError(result.error);
        return { error: result.error };
      }
      hasAuthUpdateRef.current = true;
      setSession(result.session);
      setUser(result.session?.user ?? null);
      return { error: null };
    },
    [client]
  );

  const clearAuthError = React.useCallback(() => setAuthError(null), []);
  const clearRecoveryMode = React.useCallback(() => setIsRecoveryMode(false), []);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      profile,
      isLoading,
      isAuthenticated: Boolean(session && user),
      isConfigured,
      isRecoveryMode,
      authError,
      profileStatus,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
      exchangeCodeForSession,
      clearAuthError,
      clearRecoveryMode,
      refreshProfile: loadProfile,
    }),
    [
      user,
      session,
      profile,
      isLoading,
      isConfigured,
      isRecoveryMode,
      authError,
      profileStatus,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
      exchangeCodeForSession,
      clearAuthError,
      clearRecoveryMode,
      loadProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export function useSession() {
  const { session, user, isLoading, isAuthenticated } = useAuth();
  return { session, user, isLoading, isAuthenticated };
}
