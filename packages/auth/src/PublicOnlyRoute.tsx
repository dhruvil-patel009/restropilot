import * as React from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { AuthLoadingScreen } from './AuthLoadingScreen';
import { getSafeRedirectPath } from './redirect';

export interface PublicOnlyRouteProps {
  children: React.ReactNode;
  authenticatedRedirect?: string;
}

/**
 * Redirects already-authenticated users away from ordinary login pages
 * without interrupting active password recovery or callback flows.
 */
export function PublicOnlyRoute({
  children,
  authenticatedRedirect = '/dashboard',
}: PublicOnlyRouteProps) {
  const { isLoading, isAuthenticated, isRecoveryMode } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  const isRecoveryOrCallback =
    isRecoveryMode ||
    location.pathname.startsWith('/reset-password') ||
    location.pathname.startsWith('/auth/callback') ||
    location.pathname.startsWith('/accept-invitation');

  if (isAuthenticated && !isRecoveryOrCallback) {
    const safeTarget = getSafeRedirectPath(searchParams.get('redirect'), authenticatedRedirect);
    return <Navigate to={safeTarget} replace />;
  }

  return <>{children}</>;
}
