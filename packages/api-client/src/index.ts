import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseEnvConfig } from '@restropilot/config';
import type { Database } from '@restropilot/types/database';

export type RestroPilotSupabaseClient = SupabaseClient<Database>;

/**
 * Creates a browser-safe typed Supabase client using only public publishable/anon credentials.
 * Returns null when credentials are missing or invalid (development preview mode).
 */
export function createRestroPilotSupabaseClient(
  config: SupabaseEnvConfig
): RestroPilotSupabaseClient | null {
  if (!config.isConfigured) {
    return null;
  }

  return createClient<Database>(config.url, config.publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}
