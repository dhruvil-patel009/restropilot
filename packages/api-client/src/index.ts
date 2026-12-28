import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseEnvConfig } from '@restropilot/config';
import type { Database } from '@restropilot/types/database';

export { createClient };
export type RestroPilotSupabaseClient = SupabaseClient<Database>;

let cachedClient: RestroPilotSupabaseClient | null = null;
let cachedKey: string | null = null;

/**
 * Creates or returns the singleton browser-safe Supabase client for the current runtime.
 * Uses PKCE flow, persistent sessions, and automatic token refresh.
 * Returns null when credentials are missing or invalid.
 */
export function createRestroPilotSupabaseClient(
  config: SupabaseEnvConfig
): RestroPilotSupabaseClient | null {
  if (!config.isConfigured) {
    return null;
  }

  const cacheSignature = `${config.url}::${config.publishableKey}`;
  if (cachedClient && cachedKey === cacheSignature) {
    return cachedClient;
  }

  cachedClient = createClient<Database>(config.url, config.publishableKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedKey = cacheSignature;

  return cachedClient;
}

export * from './kitchen';
export * from './staff';
export * from './inventory';
export * from './billing';
