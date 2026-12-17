import * as React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import {
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  type Permission,
} from '@restropilot/permissions';
import type { UserRole } from '@restropilot/types';
import { useAuth } from './AuthProvider';
import { AuthLoadingScreen } from './AuthLoadingScreen';
import { getSafeRedirectPath } from './redirect';
import { useTenant } from './TenantProvider';

export interface PermissionGuardProps {
  permission?: Permission;
  anyOf?: readonly Permission[];
  allOf?: readonly Permission[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function PermissionGuard({
  permission,
  anyOf,
  allOf,
  fallback = null,
  children,
}: PermissionGuardProps) {
  const { permissions } = useTenant();

  const allowed =
    (permission ? hasPermission(permissions, permission) : true) &&
    (anyOf ? hasAnyPermission(permissions, anyOf) : true) &&
    (allOf ? hasAllPermissions(permissions, allOf) : true);

  return <>{allowed ? children : fallback}</>;
}

export interface RoleGuardProps {
  allowedRoles: readonly UserRole[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function RoleGuard({ allowedRoles, fallback = null, children }: RoleGuardProps) {
  const { role } = useTenant();
  if (!role || !allowedRoles.includes(role)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}

export interface TenantGuardProps {
  children: React.ReactNode;
  selectWorkspacePath?: string;
  noWorkspacePath?: string;
  accessDeniedPath?: string;
}

export function TenantGuard({
  children,
  selectWorkspacePath = '/select-workspace',
  noWorkspacePath = '/no-workspace',
  accessDeniedPath = '/access-denied',
}: TenantGuardProps) {
  const { tenantStatus, isLoading, activeMembership } = useTenant();

  if (isLoading || tenantStatus === 'idle') {
    return <AuthLoadingScreen message="Loading authorized workspace..." />;
  }

  if (tenantStatus === 'no-workspace') {
    return <Navigate to={noWorkspacePath} replace />;
  }

  if (tenantStatus === 'inactive-membership') {
    return <Navigate to={accessDeniedPath} state={{ reason: 'inactive-membership' }} replace />;
  }

  if (tenantStatus === 'selection-required' || !activeMembership) {
    return <Navigate to={selectWorkspacePath} replace />;
  }

  if (tenantStatus === 'error') {
    return <Navigate to={accessDeniedPath} state={{ reason: 'workspace-unavailable' }} replace />;
  }

  return <>{children}</>;
}

export interface RequirePlatformAdminProps {
  children: React.ReactNode;
  accessDeniedPath?: string;
}

export function RequirePlatformAdmin({
  children,
  accessDeniedPath = '/access-denied',
}: RequirePlatformAdminProps) {
  const { isLoading, isAuthenticated } = useAuth();
  const { isPlatformAdmin, isLoading: tenantLoading } = useTenant();
  const location = useLocation();

  if (isLoading || tenantLoading) {
    return <AuthLoadingScreen message="Verifying platform administrator access..." />;
  }

  if (!isAuthenticated) {
    const safeReturn = getSafeRedirectPath(
      `${location.pathname}${location.search}${location.hash}`,
      '/dashboard'
    );
    return <Navigate to={`/login?redirect=${encodeURIComponent(safeReturn)}`} replace />;
  }

  if (!isPlatformAdmin) {
    return <Navigate to={accessDeniedPath} state={{ reason: 'platform-admin-required' }} replace />;
  }

  return <>{children}</>;
}

export interface AuthorizedRouteProps {
  children: React.ReactNode;
  allowedRoles?: readonly UserRole[];
  requiredPermission?: Permission;
  requirePlatformAdmin?: boolean;
  accessDeniedPath?: string;
}

/**
 * Combined UI route guard enforcing authentication, tenant selection,
 * and optional role/permission/platform-admin checks.
 * Note: Always backed by PostgreSQL RLS; UI guards are not security boundaries.
 */
export function AuthorizedRoute({
  children,
  allowedRoles,
  requiredPermission,
  requirePlatformAdmin = false,
  accessDeniedPath = '/access-denied',
}: AuthorizedRouteProps) {
  const { isLoading: authLoading, isAuthenticated } = useAuth();
  const { role, permissions, isPlatformAdmin, isLoading: tenantLoading } = useTenant();
  const location = useLocation();

  if (authLoading) {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated) {
    const safeReturn = getSafeRedirectPath(
      `${location.pathname}${location.search}${location.hash}`,
      '/dashboard'
    );
    return <Navigate to={`/login?redirect=${encodeURIComponent(safeReturn)}`} replace />;
  }

  if (requirePlatformAdmin) {
    return <RequirePlatformAdmin accessDeniedPath={accessDeniedPath}>{children}</RequirePlatformAdmin>;
  }

  return (
    <TenantGuard accessDeniedPath={accessDeniedPath}>
      {(() => {
        if (tenantLoading) {
          return <AuthLoadingScreen message="Checking permissions..." />;
        }
        if (allowedRoles && (!role || !allowedRoles.includes(role))) {
          return <Navigate to={accessDeniedPath} replace />;
        }
        if (requiredPermission && !hasPermission(permissions, requiredPermission)) {
          return <Navigate to={accessDeniedPath} replace />;
        }
        if (requirePlatformAdmin && !isPlatformAdmin) {
          return <Navigate to={accessDeniedPath} replace />;
        }
        return <>{children}</>;
      })()}
    </TenantGuard>
  );
}
