import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@restropilot/ui';
import { useAuth } from '../AuthProvider';
import type { AuthPortalConfig } from '../types';
import { AuthSplitLayout } from './AuthSplitLayout';

export interface AccessDeniedPageProps {
  portal: AuthPortalConfig;
  dashboardPath?: string;
  loginPath?: string;
}

export function AccessDeniedPage({
  portal,
  dashboardPath = '/dashboard',
  loginPath = '/login',
}: AccessDeniedPageProps) {
  const { isAuthenticated, signOut } = useAuth();

  return (
    <AuthSplitLayout
      portal={portal}
      title="Access restricted"
      description="Your account does not currently have permission to view this resource."
    >
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-sm text-muted-foreground">
          Role-based authorization and tenant membership checks are enforced on the backend. Contact your administrator if you believe this is an error.
        </p>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row">
          <Link
            to={isAuthenticated ? dashboardPath : loginPath}
            className="inline-flex h-10 flex-1 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-dark"
          >
            {isAuthenticated ? 'Return to workspace' : 'Go to sign in'}
          </Link>
          {isAuthenticated ? (
            <Button variant="outline" onClick={() => void signOut()} className="flex-1">
              Sign out
            </Button>
          ) : null}
        </div>
      </div>
    </AuthSplitLayout>
  );
}
