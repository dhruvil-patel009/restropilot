import type { UserRole } from '@restropilot/types';

export { AuthProvider, useAuth, useSession, type AuthProviderProps } from './AuthProvider';
export {
  TenantProvider,
  usePermissions,
  useRestaurantMemberships,
  useRole,
  useTenant,
  type TenantContextValue,
  type TenantMembership,
  type TenantProviderProps,
  type TenantStatus,
} from './TenantProvider';
export {
  AuthorizedRoute,
  PermissionGuard,
  RequirePlatformAdmin,
  RoleGuard,
  TenantGuard,
  type AuthorizedRouteProps,
  type PermissionGuardProps,
  type RequirePlatformAdminProps,
  type RoleGuardProps,
  type TenantGuardProps,
} from './guards';
export { AuthLoadingScreen, type AuthLoadingScreenProps } from './AuthLoadingScreen';
export { ProtectedRoute, type ProtectedRouteProps } from './ProtectedRoute';
export { PublicOnlyRoute, type PublicOnlyRouteProps } from './PublicOnlyRoute';
export {
  exchangeCodeForSession,
  getCurrentUser,
  getSession,
  requestPasswordReset,
  signInWithEmailPassword,
  signOutSession,
  updatePassword,
} from './authService';
export { fetchOwnProfile, type ProfileFetchResult } from './profileService';
export { mapAuthError } from './errors';
export { getSafeRedirectPath } from './redirect';
export {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  type ForgotPasswordFormValues,
  type LoginFormValues,
  type ResetPasswordFormValues,
} from './schemas';
export {
  AccessDeniedPage,
  type AccessDeniedPageProps,
} from './components/AccessDeniedPage';
export {
  AcceptInvitationPage,
  type AcceptInvitationPageProps,
} from './components/AcceptInvitationPage';
export {
  AuthCallbackPage,
  type AuthCallbackPageProps,
} from './components/AuthCallbackPage';
export {
  AuthSplitLayout,
  type AuthSplitLayoutProps,
} from './components/AuthSplitLayout';
export {
  ForgotPasswordPage,
  type ForgotPasswordPageProps,
} from './components/ForgotPasswordPage';
export { LoginPage, type LoginPageProps } from './components/LoginPage';
export {
  NoWorkspacePage,
  type NoWorkspacePageProps,
} from './components/NoWorkspacePage';
export {
  ResetPasswordPage,
  type ResetPasswordPageProps,
} from './components/ResetPasswordPage';
export {
  WorkspaceSelectorPage,
  type WorkspaceSelectorPageProps,
} from './components/WorkspaceSelectorPage';
export type {
  AuthContextValue,
  AuthErrorCode,
  AuthLanguage,
  AuthPortalConfig,
  AuthPortalVariant,
  AuthProfileStatus,
  AuthState,
  MappedAuthError,
} from './types';

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  RESTAURANT_ADMIN: 'Restaurant Admin',
  MANAGER: 'Manager',
  CASHIER: 'Cashier',
  WAITER: 'Waiter',
  KITCHEN_STAFF: 'Kitchen Staff',
  INVENTORY_MANAGER: 'Inventory Manager',
  CUSTOMER: 'Customer',
};

export function hasAnyRole(currentRole: UserRole | null, allowedRoles: readonly UserRole[]): boolean {
  if (!currentRole) {
    return false;
  }
  return allowedRoles.includes(currentRole);
}
