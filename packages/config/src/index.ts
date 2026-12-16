export const BRAND = {
  name: 'RestroPilot',
  tagline: 'Scan. Order. Serve. Pay.',
  colors: {
    primary: '#16A34A',
    darkGreen: '#14532D',
    sidebar: '#052E16',
    background: '#F8FAFC',
    white: '#FFFFFF',
    text: '#0F172A',
  },
} as const;

export const APP_PORTS = {
  adminWeb: 3000,
  customerWeb: 3001,
  waiterPwa: 3002,
  kitchenDisplay: 3003,
  superAdmin: 3004,
} as const;

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  isConfigured: boolean;
}

/**
 * Reads public Supabase client configuration from Vite-compatible environment variables.
 * Never reads or exposes service-role credentials.
 */
export function getSupabaseEnv(env: Record<string, string | undefined>): SupabaseEnvConfig {
  const url = (env.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();

  return {
    url,
    anonKey,
    isConfigured: url.length > 0 && anonKey.length > 0,
  };
}
