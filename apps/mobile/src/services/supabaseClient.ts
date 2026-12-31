import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import type { Database } from '@restropilot/types/database';
import { secureStorageAdapter } from './secureStorage';

export type MobileSupabaseClient = SupabaseClient<Database>;

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? extra.supabaseUrl ?? '';
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? extra.supabasePublishableKey ?? '';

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
