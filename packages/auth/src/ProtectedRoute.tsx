import * as React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { AuthLoadingScreen } from './AuthLoadingScreen';
import { getSafeRedirectPath } from './redirect';

export interface ProtectedRouteProps {
  children: React.ReactNode;
  loginPath?: string;
}

/**
 * UI-level route guard that redirects unauthenticated users to login
 * while preserving only safe internal return paths.
 * Note: Route guards are UI controls, never database security boundaries.
 */
export function ProtectedRoute({ children, loginPath = '/login' }: ProtectedRouteProps) {
  const { isLoading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated) {
    const candidate = `${location.pathname}${location.search}${location.hash}`;
    const safeReturn = getSafeRedirectPath(candidate, '/dashboard');
    const target = `${loginPath}?redirect=${encodeURIComponent(safeReturn)}`;
    return <Navigate to={target} replace />;
  }

  return <>{children}</>;
}
