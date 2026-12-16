import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorState, Loader } from '@restropilot/ui';
import { useAuth } from '../AuthProvider';
import { mapAuthError } from '../errors';
import { getSafeRedirectPath } from '../redirect';
import type { AuthPortalConfig } from '../types';
import { AuthSplitLayout } from './AuthSplitLayout';

export interface AuthCallbackPageProps {
  portal: AuthPortalConfig;
  loginPath?: string;
  defaultRedirectPath?: string;
}

export function AuthCallbackPage({
  portal,
  loginPath = '/login',
  defaultRedirectPath = '/dashboard',
}: AuthCallbackPageProps) {
  const { exchangeCodeForSession, isAuthenticated, isRecoveryMode, isLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [callbackError, setCallbackError] = React.useState<string | null>(null);
  const [processing, setProcessing] = React.useState(true);
  const processedRef = React.useRef(false);

  React.useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    const run = async () => {
      const errorParam = searchParams.get('error') || searchParams.get('error_description');
      const code = searchParams.get('code');
      const nextParam = getSafeRedirectPath(searchParams.get('next'), defaultRedirectPath);

      // Strip sensitive callback parameters from the browser address bar immediately
      if (window.location.search || window.location.hash) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      if (errorParam) {
        setCallbackError(mapAuthError(errorParam).message);
        setProcessing(false);
        return;
      }

      if (code) {
        const { error } = await exchangeCodeForSession(code);
        if (error) {
          setCallbackError(error.message);
          setProcessing(false);
          return;
        }
        navigate(nextParam, { replace: true });
        return;
      }

      setProcessing(false);
    };

    void run();
  }, [searchParams, exchangeCodeForSession, navigate, defaultRedirectPath]);

  React.useEffect(() => {
    if (processing || isLoading || callbackError) return;

    if (isRecoveryMode) {
      navigate('/reset-password', { replace: true });
    } else if (isAuthenticated) {
      navigate(defaultRedirectPath, { replace: true });
    }
  }, [processing, isLoading, callbackError, isRecoveryMode, isAuthenticated, navigate, defaultRedirectPath]);

  return (
    <AuthSplitLayout
      portal={portal}
      title="Completing authentication"
      description="Verifying your secure authentication callback..."
    >
      {callbackError ? (
        <div className="space-y-4">
          <ErrorState title="Authentication link invalid" description={callbackError} />
          <div className="text-center">
            <Link to={loginPath} className="text-xs font-semibold text-primary hover:underline">
              Return to sign in
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 py-6">
          <Loader label="Processing authentication callback..." />
          {!processing && !isAuthenticated ? (
            <Link to={loginPath} className="text-xs font-semibold text-primary hover:underline">
              Continue to sign in
            </Link>
          ) : null}
        </div>
      )}
    </AuthSplitLayout>
  );
}
