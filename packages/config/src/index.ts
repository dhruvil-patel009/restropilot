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
