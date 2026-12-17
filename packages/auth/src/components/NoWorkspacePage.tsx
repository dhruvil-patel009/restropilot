import { Building2, LogOut, RefreshCw } from 'lucide-react';
import { Button } from '@restropilot/ui';
import { useAuth } from '../AuthProvider';
import { useTenant } from '../TenantProvider';
import type { AuthPortalConfig } from '../types';
import { AuthSplitLayout } from './AuthSplitLayout';

export interface NoWorkspacePageProps {
  portal: AuthPortalConfig;
}

export function NoWorkspacePage({ portal }: NoWorkspacePageProps) {
  const { user, signOut } = useAuth();
  const { refreshMemberships, isLoading } = useTenant();

  return (
    <AuthSplitLayout
      portal={portal}
      title="No authorized workspace"
      description="Your account is signed in, but no eligible restaurant membership is assigned for this portal."
    >
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary">
          <Building2 className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-1 text-sm">
          <p className="font-medium text-foreground">{user?.email}</p>
          <p className="text-xs text-muted-foreground">
            Ask your restaurant administrator to assign an active role for this workspace, then refresh your memberships.
          </p>
        </div>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row">
          <Button
            variant="default"
            onClick={() => void refreshMemberships()}
            disabled={isLoading}
            className="flex-1"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Check again</span>
          </Button>
          <Button variant="outline" onClick={() => void signOut()} className="flex-1">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </Button>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
