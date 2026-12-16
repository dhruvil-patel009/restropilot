import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseEnvConfig } from '@restropilot/config';

export type RestroPilotSupabaseClient = SupabaseClient;

/**
 * Creates a browser-safe Supabase client using only public anon credentials.
 * Returns null when credentials are not yet configured (e.g. Day 1 local setup).
 */
export function createRestroPilotSupabaseClient(
  config: SupabaseEnvConfig
): RestroPilotSupabaseClient | null {
  if (!config.isConfigured) {
    return null;
  }

  return createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}
