import type { Session, User } from '@supabase/supabase-js';
import type { UserProfile } from '@restropilot/types';

export type AuthProfileStatus = 'idle' | 'loading' | 'loaded' | 'denied' | 'missing' | 'error';

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_NOT_CONFIRMED'
  | 'RATE_LIMITED'
  | 'NETWORK_ERROR'
  | 'RECOVERY_INVALID_OR_EXPIRED'
  | 'NOT_CONFIGURED'
  | 'UNKNOWN';

export interface MappedAuthError {
  code: AuthErrorCode;
  message: string;
}

export type AuthPortalVariant = 'admin' | 'super-admin' | 'waiter' | 'kitchen';

export type AuthLanguage = 'en' | 'gu' | 'hi';

export interface AuthPortalConfig {
  variant: AuthPortalVariant;
  portalLabel: string;
  welcomeHeading: string;
  welcomeDescription: string;
  adminContactHint?: string;
}

export interface AuthState {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isConfigured: boolean;
  isRecoveryMode: boolean;
  authError: MappedAuthError | null;
  profileStatus: AuthProfileStatus;
}

export interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<{ error: MappedAuthError | null }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (
    email: string,
    redirectUrl: string
  ) => Promise<{ error: MappedAuthError | null }>;
  updatePassword: (password: string) => Promise<{ error: MappedAuthError | null }>;
  exchangeCodeForSession: (code: string) => Promise<{ error: MappedAuthError | null }>;
  clearAuthError: () => void;
  clearRecoveryMode: () => void;
  refreshProfile: () => Promise<void>;
}
