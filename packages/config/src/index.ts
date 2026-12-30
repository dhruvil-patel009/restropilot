import { z } from 'zod';

export const BRAND = {
  name: 'RestroPilot',
  tagline: 'Scan. Order. Serve. Pay.',
  concept: 'Emerald Command Center',
  colors: {
    deepEmerald: '#082C24',
    primary: '#16A34A',
    brightAccent: '#4ADE80',
    lightCanvas: '#F3F6F4',
    surface: '#FFFFFF',
    text: '#0F172A',
    warning: '#F59E0B',
    error: '#DC2626',
    info: '#2563EB',
  },
} as const;

export const APP_PORTS = {
  adminWeb: 3000,
  customerWeb: 3001,
  waiterPwa: 3002,
  kitchenDisplay: 3003,
  superAdmin: 3004,
} as const;

export const rawSupabaseEnvSchema = z.object({
  VITE_SUPABASE_URL: z.string().trim().optional(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().trim().optional(),
  VITE_SUPABASE_ANON_KEY: z.string().trim().optional(),
  VITE_CUSTOMER_APP_URL: z.string().trim().optional(),
  VITE_ADMIN_APP_URL: z.string().trim().optional(),
  VITE_APP_ENV: z.enum(['development', 'staging', 'production', 'test']).optional(),
});

export const validatedSupabaseEnvSchema = z.object({
  url: z.string().url('VITE_SUPABASE_URL must be a valid URL'),
  publishableKey: z.string().min(1, 'Supabase publishable/anon key is required'),
});

export interface SupabaseEnvConfig {
  url: string;
  publishableKey: string;
  /** Backwards-compatible alias for publishableKey */
  anonKey: string;
  appEnv: 'development' | 'staging' | 'production' | 'test';
  isConfigured: boolean;
  validationErrors: string[];
}

/**
 * Reads and validates public Supabase client configuration from Vite environment variables.
 * Supports both VITE_SUPABASE_PUBLISHABLE_KEY and legacy VITE_SUPABASE_ANON_KEY.
 * Gracefully returns isConfigured: false instead of throwing when credentials are missing.
 */
export function getSupabaseEnv(env: Record<string, string | undefined>): SupabaseEnvConfig {
  const parsedRaw = rawSupabaseEnvSchema.safeParse(env);
  const raw = parsedRaw.success ? parsedRaw.data : {};

  const url = (raw.VITE_SUPABASE_URL ?? '').trim();
  const publishableKey = (
    raw.VITE_SUPABASE_PUBLISHABLE_KEY ||
    raw.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const appEnv = raw.VITE_APP_ENV ?? 'development';

  if (url.length === 0 && publishableKey.length === 0) {
    return {
      url: '',
      publishableKey: '',
      anonKey: '',
      appEnv,
      isConfigured: false,
      validationErrors: [],
    };
  }

  const check = validatedSupabaseEnvSchema.safeParse({ url, publishableKey });
  if (!check.success) {
    return {
      url,
      publishableKey,
      anonKey: publishableKey,
      appEnv,
      isConfigured: false,
      validationErrors: check.error.issues.map((issue) => issue.message),
    };
  }

  return {
    url: check.data.url,
    publishableKey: check.data.publishableKey,
    anonKey: check.data.publishableKey,
    appEnv,
    isConfigured: true,
    validationErrors: [],
  };
}

function isLocalhostHostname(urlValue: string): boolean {
  try {
    const parsed = new URL(urlValue);
    return (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '::1' ||
      parsed.hostname.endsWith('.local')
    );
  } catch {
    return false;
  }
}

export interface CustomerAppUrlResolution {
  baseUrl: string;
  isConfiguredForProduction: boolean;
  error?: string;
}

/**
 * Resolves the public Customer Web base URL used when encoding printable table QR codes.
 * In production, never hardcodes or permits localhost URLs.
 */
export function resolveCustomerAppBaseUrl(
  env: Record<string, string | undefined>,
  fallbackOrigin?: string
): CustomerAppUrlResolution {
  const parsed = rawSupabaseEnvSchema.safeParse(env);
  const appEnv = parsed.success ? (parsed.data.VITE_APP_ENV ?? 'development') : 'development';
  const configured = parsed.success ? (parsed.data.VITE_CUSTOMER_APP_URL ?? '').trim().replace(/\/+$/, '') : '';

  if (appEnv === 'production') {
    if (!configured) {
      return {
        baseUrl: '',
        isConfiguredForProduction: false,
        error: 'VITE_CUSTOMER_APP_URL must be configured in production so printed QR codes do not embed localhost.',
      };
    }
    try {
      const parsedUrl = new URL(configured);
      if (parsedUrl.protocol !== 'https:' || isLocalhostHostname(configured)) {
        return {
          baseUrl: '',
          isConfiguredForProduction: false,
          error: 'Production VITE_CUSTOMER_APP_URL must use a public HTTPS domain.',
        };
      }
      return { baseUrl: configured, isConfiguredForProduction: true };
    } catch {
      return {
        baseUrl: '',
        isConfiguredForProduction: false,
        error: 'VITE_CUSTOMER_APP_URL is not a valid URL.',
      };
    }
  }

  if (configured) {
    try {
      new URL(configured);
      return { baseUrl: configured, isConfiguredForProduction: !isLocalhostHostname(configured) };
    } catch {
      // Fall back cleanly in non-production
    }
  }

  const devFallback = fallbackOrigin?.trim().replace(/\/+$/, '') || `http://localhost:${APP_PORTS.customerWeb}`;
  return {
    baseUrl: devFallback,
    isConfiguredForProduction: false,
  };
}

/**
 * Constructs a minimal, opaque public QR landing URL: `<baseUrl>/q/<opaque-token>`.
 * Excludes database primary keys, sequential IDs, and internal tenant metadata.
 */
export function buildPublicTableQrUrl(
  opaqueToken: string,
  env: Record<string, string | undefined>,
  fallbackOrigin?: string
): string {
  const token = opaqueToken.trim();
  const resolution = resolveCustomerAppBaseUrl(env, fallbackOrigin);
  if (!resolution.baseUrl) {
    throw new Error(resolution.error ?? 'Customer QR base URL is not configured.');
  }
  return `${resolution.baseUrl}/q/${encodeURIComponent(token)}`;
}

/**
 * Resolves the Restaurant Admin Web `/accept-invitation` URL for platform-generated
 * owner invitations without hardcoding localhost in production deployments.
 */
export function resolveAdminInvitationRedirectUrl(
  env: Record<string, string | undefined>,
  currentOrigin?: string
): string | undefined {
  const parsed = rawSupabaseEnvSchema.safeParse(env);
  const appEnv = parsed.success ? (parsed.data.VITE_APP_ENV ?? 'development') : 'development';
  const configured = parsed.success
    ? (parsed.data.VITE_ADMIN_APP_URL ?? '').trim().replace(/\/+$/, '')
    : '';

  if (configured) {
    try {
      const parsedUrl = new URL(configured);
      const validProd =
        appEnv !== 'production' ||
        (parsedUrl.protocol === 'https:' && !isLocalhostHostname(configured));
      if (validProd) {
        return `${configured}/accept-invitation`;
      }
    } catch {
      // Ignore malformed env value and fall through to origin inference
    }
  }

  const normalizedOrigin = (currentOrigin ?? '').trim().replace(/\/+$/, '');
  if (!normalizedOrigin) return undefined;

  try {
    const parsedOrigin = new URL(normalizedOrigin);
    if (parsedOrigin.hostname === 'restropilot-superadmin.vercel.app') {
      return 'https://restropilot-admin.vercel.app/accept-invitation';
    }
    if (isLocalhostHostname(normalizedOrigin)) {
      return `http://${parsedOrigin.hostname}:${APP_PORTS.adminWeb}/accept-invitation`;
    }
  } catch {
    return undefined;
  }

  return undefined;
}
