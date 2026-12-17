import * as React from 'react';
import { CheckCircle2, MailCheck, ShieldAlert } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { getSupabaseEnv } from '@restropilot/config';
import { Button, Loader, StatusBadge } from '@restropilot/ui';
import { useAuth } from '../AuthProvider';
import type { AuthPortalConfig } from '../types';
import { AuthSplitLayout } from './AuthSplitLayout';

export interface AcceptInvitationPageProps {
  portal: AuthPortalConfig;
  loginPath?: string;
  dashboardPath?: string;
}

type InvitationPreviewState =
  | { state: 'loading' }
  | {
      state: 'valid';
      restaurantName: string;
      recipientName: string;
      intendedRole: string;
      expiresAt: string;
    }
  | { state: 'accepted'; restaurantName: string }
  | { state: 'expired'; restaurantName?: string }
  | { state: 'invalid'; message: string };

export function AcceptInvitationPage({
  portal,
  loginPath = '/login',
  dashboardPath = '/dashboard',
}: AcceptInvitationPageProps) {
  const { isAuthenticated, user, session, signOut } = useAuth();
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') ?? '').trim();
  const [preview, setPreview] = React.useState<InvitationPreviewState>({ state: 'loading' });
  const [accepting, setAccepting] = React.useState(false);
  const [acceptError, setAcceptError] = React.useState<string | null>(null);
  const [completedRestaurant, setCompletedRestaurant] = React.useState<string | null>(null);

  const env = getSupabaseEnv(
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}
  );

  React.useEffect(() => {
    if (!token) {
      setPreview({ state: 'invalid', message: 'No invitation token was provided in the link.' });
      return;
    }
    if (!env.isConfigured) {
      setPreview({
        state: 'invalid',
        message: 'Supabase environment is not configured for invitation verification.',
      });
      return;
    }

    let active = true;
    const load = async () => {
      try {
        const res = await fetch(
          `${env.url}/functions/v1/accept-invitation?token=${encodeURIComponent(token)}`,
          {
            headers: { apikey: env.publishableKey },
          }
        );
        const data = (await res.json()) as {
          status?: string;
          restaurantName?: string;
          recipientName?: string;
          intendedRole?: string;
          expiresAt?: string;
          error?: string;
        };
        if (!active) return;

        if (!res.ok || data.status === 'INVALID') {
          setPreview({
            state: 'invalid',
            message: data.error ?? 'This invitation link is invalid or has been revoked.',
          });
          return;
        }
        if (data.status === 'EXPIRED') {
          setPreview({ state: 'expired', restaurantName: data.restaurantName });
          return;
        }
        if (data.status === 'ACCEPTED') {
          setPreview({
            state: 'accepted',
            restaurantName: data.restaurantName ?? 'RestroPilot Restaurant',
          });
          return;
        }
        setPreview({
          state: 'valid',
          restaurantName: data.restaurantName ?? 'RestroPilot Restaurant',
          recipientName: data.recipientName ?? 'Administrator',
          intendedRole: data.intendedRole ?? 'RESTAURANT_ADMIN',
          expiresAt: data.expiresAt ?? '',
        });
      } catch {
        if (!active) return;
        setPreview({
          state: 'invalid',
          message: 'Unable to verify invitation right now. Please try again shortly.',
        });
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [token, env.isConfigured, env.url, env.publishableKey]);

  const handleAccept = async () => {
    if (!session?.access_token || !token) return;
    setAccepting(true);
    setAcceptError(null);

    try {
      const res = await fetch(`${env.url}/functions/v1/accept-invitation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: env.publishableKey,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as { restaurantName?: string; error?: string };
      if (!res.ok) {
        setAcceptError(data.error ?? 'Could not accept invitation.');
        return;
      }
      setCompletedRestaurant(data.restaurantName ?? 'your restaurant workspace');
    } catch {
      setAcceptError('Network error while accepting invitation.');
    } finally {
      setAccepting(false);
    }
  };

  const returnToInvite = `/accept-invitation?token=${encodeURIComponent(token)}`;

  return (
    <AuthSplitLayout
      portal={portal}
      title="Restaurant Invitation"
      description="Verify your invitation and activate your restaurant administrator workspace."
    >
      {preview.state === 'loading' ? (
        <div className="flex justify-center py-6">
          <Loader label="Verifying invitation..." />
        </div>
      ) : completedRestaurant ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-heading text-lg font-bold">Membership Activated</h2>
          <p className="text-sm text-muted-foreground">
            You now have access to <span className="font-semibold text-foreground">{completedRestaurant}</span>.
          </p>
          <Link
            to={dashboardPath}
            className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-dark"
          >
            Open workspace
          </Link>
        </div>
      ) : preview.state === 'invalid' || preview.state === 'expired' ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-heading text-lg font-bold">
            {preview.state === 'expired' ? 'Invitation Expired' : 'Invalid Invitation'}
          </h2>
          <p className="text-sm text-muted-foreground">
            {preview.state === 'expired'
              ? `Your invitation${preview.restaurantName ? ` for ${preview.restaurantName}` : ''} has expired. Ask your platform administrator to resend it.`
              : preview.message}
          </p>
          <Link
            to={loginPath}
            className="inline-flex h-10 w-full items-center justify-center rounded-md border bg-card px-4 text-sm font-semibold hover:bg-accent"
          >
            Go to sign in
          </Link>
        </div>
      ) : preview.state === 'accepted' ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-heading text-lg font-bold">Invitation Already Accepted</h2>
          <p className="text-sm text-muted-foreground">
            The invitation for <span className="font-semibold text-foreground">{preview.restaurantName}</span> has already been accepted.
          </p>
          <Link
            to={isAuthenticated ? dashboardPath : loginPath}
            className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-dark"
          >
            {isAuthenticated ? 'Continue to workspace' : 'Sign in'}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border bg-muted/40 p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">Restaurant</span>
              <StatusBadge label={preview.intendedRole} tone="emerald" dot={false} />
            </div>
            <p className="mt-1 font-heading text-base font-bold text-foreground">
              {preview.restaurantName}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Invited recipient: <span className="font-medium text-foreground">{preview.recipientName}</span>
            </p>
          </div>

          {acceptError ? (
            <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {acceptError}
            </div>
          ) : null}

          {isAuthenticated ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Signed in as <span className="font-semibold text-foreground">{user?.email}</span>. Click below to accept and activate your role.
              </p>
              <Button onClick={() => void handleAccept()} disabled={accepting} className="w-full">
                {accepting ? 'Activating membership...' : 'Accept Invitation & Activate'}
              </Button>
              <Button variant="outline" onClick={() => void signOut()} className="w-full">
                Sign out and use another account
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Sign in with your invited email address (or complete your initial password setup from the email link) to activate this workspace.
              </p>
              <Link
                to={`${loginPath}?redirect=${encodeURIComponent(returnToInvite)}`}
                className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-dark"
              >
                Sign in to accept invitation
              </Link>
            </div>
          )}
        </div>
      )}
    </AuthSplitLayout>
  );
}
