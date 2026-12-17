import { Building2, LogOut, ShieldAlert, UserX } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@restropilot/ui';
import { useAuth } from '../AuthProvider';
import { useTenant } from '../TenantProvider';
import type { AuthPortalConfig } from '../types';
import { AuthSplitLayout } from './AuthSplitLayout';

export interface AccessDeniedPageProps {
  portal: AuthPortalConfig;
  dashboardPath?: string;
  loginPath?: string;
  selectWorkspacePath?: string;
}

type DenialReason = 'inactive-membership' | 'workspace-unavailable' | 'platform-admin-required' | 'default';

export function AccessDeniedPage({
  portal,
  dashboardPath = '/dashboard',
  loginPath = '/login',
  selectWorkspacePath = '/select-workspace',
}: AccessDeniedPageProps) {
  const { isAuthenticated, signOut } = useAuth();
  const { eligibleMemberships, activeMembership } = useTenant();
  const location = useLocation();

  const stateReason = (location.state as { reason?: string } | null)?.reason;
  const reason: DenialReason =
    stateReason === 'inactive-membership' ||
    stateReason === 'workspace-unavailable' ||
    stateReason === 'platform-admin-required'
      ? stateReason
      : 'default';

  const copy = {
    'inactive-membership': {
      title: 'Membership inactive or suspended',
      description:
        'Your membership for this restaurant is currently inactive, or the restaurant workspace is suspended. Contact your administrator.',
      icon: UserX,
    },
    'workspace-unavailable': {
      title: 'Workspace unavailable',
      description:
        'We could not verify your authorized permissions for this workspace. Please retry or select another authorized workspace.',
      icon: Building2,
    },
    'platform-admin-required': {
      title: 'Platform administrator required',
      description:
        'This portal is restricted to verified platform administrators. Ordinary restaurant staff cannot access platform administration.',
      icon: ShieldAlert,
    },
    default: {
      title: 'Access restricted',
      description:
        'Your current role does not grant permission to view this route. Authorization is enforced server-side.',
      icon: ShieldAlert,
    },
  }[reason];

  const Icon = copy.icon;

  return (
    <AuthSplitLayout portal={portal} title={copy.title} description={copy.description}>
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <Icon className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="text-xs text-muted-foreground">
          {copy.description}
        </p>
        <div className="flex flex-col gap-2 pt-2">
          {isAuthenticated && activeMembership ? (
            <Link
              to={dashboardPath}
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-dark"
            >
              Return to workspace
            </Link>
          ) : null}

          {isAuthenticated && eligibleMemberships.length > 0 ? (
            <Link
              to={selectWorkspacePath}
              className="inline-flex h-10 items-center justify-center rounded-md border bg-card px-4 text-sm font-semibold hover:bg-accent"
            >
              Switch authorized workspace
            </Link>
          ) : null}

          {!isAuthenticated ? (
            <Link
              to={loginPath}
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-dark"
            >
              Go to sign in
            </Link>
          ) : (
            <Button variant="outline" onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </Button>
          )}
        </div>
      </div>
    </AuthSplitLayout>
  );
}
