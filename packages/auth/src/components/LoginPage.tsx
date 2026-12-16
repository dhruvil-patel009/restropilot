import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Loader } from '@restropilot/ui';
import { cn } from '@restropilot/utils';
import { useAuth } from '../AuthProvider';
import { getSafeRedirectPath } from '../redirect';
import { loginSchema, type LoginFormValues } from '../schemas';
import type { AuthPortalConfig } from '../types';
import { AuthSplitLayout } from './AuthSplitLayout';

export interface LoginPageProps {
  portal: AuthPortalConfig;
  forgotPasswordPath?: string;
  defaultRedirectPath?: string;
}

export function LoginPage({
  portal,
  forgotPasswordPath = '/forgot-password',
  defaultRedirectPath = '/dashboard',
}: LoginPageProps) {
  const { signIn, isConfigured, authError, clearAuthError } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [showPassword, setShowPassword] = React.useState(false);
  const submittingRef = React.useRef(false);

  const resetSuccess = searchParams.get('reset') === 'success';
  const isTouchLarge = portal.variant === 'waiter' || portal.variant === 'kitchen';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    clearAuthError();

    try {
      const { error } = await signIn(values.email, values.password);
      if (!error) {
        const target = getSafeRedirectPath(searchParams.get('redirect'), defaultRedirectPath);
        navigate(target, { replace: true });
      }
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <AuthSplitLayout
      portal={portal}
      title={portal.welcomeHeading}
      description={portal.welcomeDescription}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {resetSuccess ? (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
          >
            Your password has been updated. Sign in with your new password.
          </div>
        ) : null}

        {!isConfigured ? (
          <div
            role="alert"
            className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
          >
            Supabase credentials are not configured in <code>.env.local</code>. Set{' '}
            <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to sign in.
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
          <label htmlFor="login-email" className="block text-xs font-semibold text-foreground">
            Work Email
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="staff@restaurant.com"
              aria-invalid={Boolean(errors.email)}
              className={cn(
                'w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                isTouchLarge ? 'h-12 text-base' : 'h-10',
                errors.email && 'border-destructive'
              )}
              {...register('email')}
            />
          </div>
          {errors.email ? (
            <p className="text-xs font-medium text-destructive">{errors.email.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-semibold text-foreground">
              Password
            </label>
            <Link
              to={forgotPasswordPath}
              className="text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              aria-invalid={Boolean(errors.password)}
              className={cn(
                'w-full rounded-lg border bg-background pl-9 pr-10 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                isTouchLarge ? 'h-12 text-base' : 'h-10',
                errors.password && 'border-destructive'
              )}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password ? (
            <p className="text-xs font-medium text-destructive">{errors.password.message}</p>
          ) : null}
        </div>

        <Button
          type="submit"
          size={isTouchLarge ? 'lg' : 'default'}
          disabled={isSubmitting || !isConfigured}
          className={cn('w-full font-semibold', isTouchLarge && 'h-12 text-base')}
        >
          {isSubmitting ? <Loader size="sm" label="Signing in..." className="text-primary-foreground" /> : 'Sign in to workspace'}
        </Button>
      </form>
    </AuthSplitLayout>
  );
}
