import type { MappedAuthError } from './types';

function extractMessage(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message: unknown }).message ?? '');
  }
  return '';
}

function extractStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error) {
    const val = (error as { status: unknown }).status;
    return typeof val === 'number' ? val : undefined;
  }
  return undefined;
}

/**
 * Maps Supabase Auth / network errors into clear user-facing messages
 * without exposing internal stack traces, tokens, or infrastructure details.
 */
export function mapAuthError(error: unknown): MappedAuthError {
  const raw = extractMessage(error).toLowerCase();
  const status = extractStatus(error);

  if (raw.includes('not configured') || raw.includes('missing supabase')) {
    return {
      code: 'NOT_CONFIGURED',
      message:
        'Authentication service is not configured for this environment. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
    };
  }

  if (status === 429 || raw.includes('rate limit') || raw.includes('too many requests')) {
    return {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please wait a moment before trying again.',
    };
  }

  if (
    raw.includes('failed to fetch') ||
    raw.includes('networkerror') ||
    raw.includes('network request failed') ||
    raw.includes('fetch')
  ) {
    return {
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the authentication server. Check your internet connection and try again.',
    };
  }

  if (raw.includes('email not confirmed')) {
    return {
      code: 'EMAIL_NOT_CONFIRMED',
      message: 'Please verify your email address before signing in, or contact your administrator.',
    };
  }

  if (
    raw.includes('invalid login credentials') ||
    raw.includes('invalid credentials') ||
    raw.includes('wrong password')
  ) {
    return {
      code: 'INVALID_CREDENTIALS',
      message: 'Incorrect email or password. Please check your credentials and try again.',
    };
  }

  if (
    raw.includes('expired') ||
    raw.includes('invalid grant') ||
    raw.includes('otp') ||
    raw.includes('code verifier') ||
    raw.includes('token')
  ) {
    return {
      code: 'RECOVERY_INVALID_OR_EXPIRED',
      message: 'This authentication or recovery link is invalid, expired, or has already been used.',
    };
  }

  return {
    code: 'UNKNOWN',
    message: 'Authentication could not be completed. Please try again or contact your administrator.',
  };
}
