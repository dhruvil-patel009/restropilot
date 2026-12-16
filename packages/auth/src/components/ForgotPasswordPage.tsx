import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Mail } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Button, Loader } from '@restropilot/ui';
import { cn } from '@restropilot/utils';
import { useAuth } from '../AuthProvider';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '../schemas';
import type { AuthPortalConfig } from '../types';
import { AuthSplitLayout } from './AuthSplitLayout';

export interface ForgotPasswordPageProps {
  portal: AuthPortalConfig;
  loginPath?: string;
  callbackPath?: string;
}

const RESEND_COOLDOWN_SECONDS = 60;

export function ForgotPasswordPage({
  portal,
  loginPath = '/login',
  callbackPath = '/auth/callback?next=/reset-password',
}: ForgotPasswordPageProps) {
  const { requestPasswordReset, isConfigured, authError, clearAuthError } = useAuth();
  const [submitted, setSubmitted] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    if (cooldown > 0) return;
    clearAuthError();
    const redirectUrl = `${window.location.origin}${callbackPath}`;
    const { error } = await requestPasswordReset(values.email, redirectUrl);
    if (!error) {
      setSubmitted(true);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    }
  };

  return (
    <AuthSplitLayout
      portal={portal}
      title="Reset your password"
      description="Enter your work email and we will request a recovery link if an account is registered."
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {submitted ? (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
          >
            If an account exists for that email address, a password recovery link has been requested. Delivery depends on your Supabase email provider and rate limits.
          </div>
        ) : null}

        {authError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive"
          >
            {authError.message}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="forgot-email" className="block text-xs font-semibold text-foreground">
            Work Email
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              placeholder="staff@restaurant.com"
              aria-invalid={Boolean(errors.email)}
              className={cn(
                'h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
                errors.email && 'border-destructive'
              )}
              {...register('email')}
            />
          </div>
          {errors.email ? (
            <p className="text-xs font-medium text-destructive">{errors.email.message}</p>
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={isSubmitting || !isConfigured || cooldown > 0}
          className="w-full font-semibold"
        >
          {isSubmitting ? (
            <Loader size="sm" label="Sending request..." className="text-primary-foreground" />
          ) : cooldown > 0 ? (
            `Resend available in ${cooldown}s`
          ) : (
            'Send recovery link'
          )}
        </Button>

        <div className="pt-1 text-center">
          <Link
            to={loginPath}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to sign in</span>
          </Link>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
