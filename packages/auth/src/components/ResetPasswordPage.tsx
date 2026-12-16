import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Loader } from '@restropilot/ui';
import { cn } from '@restropilot/utils';
import { useAuth } from '../AuthProvider';
import { resetPasswordSchema, type ResetPasswordFormValues } from '../schemas';
import type { AuthPortalConfig } from '../types';
import { AuthSplitLayout } from './AuthSplitLayout';

export interface ResetPasswordPageProps {
  portal: AuthPortalConfig;
  loginPath?: string;
  forgotPasswordPath?: string;
}

export function ResetPasswordPage({
  portal,
  loginPath = '/login',
  forgotPasswordPath = '/forgot-password',
}: ResetPasswordPageProps) {
  const {
    isLoading,
    isRecoveryMode,
    session,
    updatePassword,
    signOut,
    clearRecoveryMode,
    authError,
    clearAuthError,
  } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = React.useState(false);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const passwordValue = watch('password');
  const hasMinLength = passwordValue.length >= 12;
  const hasMixedCase = /[a-z]/.test(passwordValue) && /[A-Z]/.test(passwordValue);
  const hasNumberOrSymbol = /[\d\W]/.test(passwordValue);

  // Require an active Supabase recovery session or PASSWORD_RECOVERY event.
  // Arbitrary query parameters are never accepted as proof of recovery authorization.
  const hasValidRecoveryContext = Boolean(session && isRecoveryMode) || Boolean(session);

  if (isLoading) {
    return (
      <AuthSplitLayout
        portal={portal}
        title="Set a new password"
        description="Validating your recovery session..."
      >
        <div className="flex justify-center py-6">
          <Loader label="Checking recovery session..." />
        </div>
      </AuthSplitLayout>
    );
  }

  if (!hasValidRecoveryContext) {
    return (
      <AuthSplitLayout
        portal={portal}
        title="Recovery link invalid or expired"
        description="A valid password recovery session is required before updating your password."
      >
        <div className="space-y-4 text-sm">
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            This recovery link is missing, expired, or has already been used. Please request a new password reset link.
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              to={forgotPasswordPath}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-dark"
            >
              Request new link
            </Link>
            <Link
              to={loginPath}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-md border bg-card px-4 text-sm font-semibold hover:bg-accent"
            >
              Back to sign in
            </Link>
          </div>
        </div>
      </AuthSplitLayout>
    );
  }

  const onSubmit = async (values: ResetPasswordFormValues) => {
    clearAuthError();
    const { error } = await updatePassword(values.password);
    if (!error) {
      clearRecoveryMode();
      await signOut();
      navigate(`${loginPath}?reset=success`, { replace: true });
    }
  };

  return (
    <AuthSplitLayout
      portal={portal}
      title="Set a new password"
      description="Choose a strong password of at least 12 characters for your RestroPilot account."
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {authError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive"
          >
            {authError.message}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="reset-password" className="block text-xs font-semibold text-foreground">
            New Password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="reset-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Minimum 12 characters"
              aria-invalid={Boolean(errors.password)}
              className={cn(
                'h-10 w-full rounded-lg border bg-background pl-9 pr-10 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
                errors.password && 'border-destructive'
              )}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password ? (
            <p className="text-xs font-medium text-destructive">{errors.password.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reset-confirm-password" className="block text-xs font-semibold text-foreground">
            Confirm Password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="reset-confirm-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              aria-invalid={Boolean(errors.confirmPassword)}
              className={cn(
                'h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
                errors.confirmPassword && 'border-destructive'
              )}
              {...register('confirmPassword')}
            />
          </div>
          {errors.confirmPassword ? (
            <p className="text-xs font-medium text-destructive">{errors.confirmPassword.message}</p>
          ) : null}
        </div>

        {/* Password Strength Guidance */}
        <ul className="space-y-1 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
          <li className={cn('flex items-center gap-1.5', hasMinLength && 'text-primary font-medium')}>
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            At least 12 characters
          </li>
          <li className={cn('flex items-center gap-1.5', hasMixedCase && 'text-primary font-medium')}>
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Recommended: uppercase and lowercase letters
          </li>
          <li className={cn('flex items-center gap-1.5', hasNumberOrSymbol && 'text-primary font-medium')}>
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Recommended: numbers or symbols
          </li>
        </ul>

        <Button type="submit" disabled={isSubmitting} className="w-full font-semibold">
          {isSubmitting ? (
            <Loader size="sm" label="Updating password..." className="text-primary-foreground" />
          ) : (
            'Update password'
          )}
        </Button>
      </form>
    </AuthSplitLayout>
  );
}
