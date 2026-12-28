import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@restropilot/types/database';
import { secureStorageAdapter } from './secureStorage';

export type MobileSupabaseClient = SupabaseClient<Database>;

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

export const isMobileSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabasePublishableKey) &&
  supabaseUrl.startsWith('https://');

let cachedClient: MobileSupabaseClient | null = null;

export function getMobileSupabaseClient(): MobileSupabaseClient | null {
  if (!supabaseUrl || !supabasePublishableKey) {
    return null;
  }

  if (cachedClient) {
    return cachedClient;
  }

  cachedClient = createClient<Database>(supabaseUrl, supabasePublishableKey, {
    auth: {
      storage: secureStorageAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });

  return cachedClient;
}
