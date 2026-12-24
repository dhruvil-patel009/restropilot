import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type { PublicQrResolutionResult } from '@restropilot/types';

export async function resolvePublicQrToken(
  token: string,
  envRecord: Record<string, string | undefined> = import.meta.env
): Promise<PublicQrResolutionResult> {
  const cleanToken = token.trim();
  if (!cleanToken || cleanToken.length < 16 || !/^[A-Za-z0-9_-]+$/.test(cleanToken)) {
    return {
      status: 'INVALID',
      message: 'This QR link appears incomplete or invalid. Please ask your server for assistance.',
    };
  }

  const supabaseEnv = getSupabaseEnv(envRecord);
  if (!supabaseEnv.isConfigured) {
    return {
      status: 'INVALID',
      message:
        'Public QR resolution requires configured Supabase environment variables (VITE_SUPABASE_URL & publishable key).',
    };
  }

  try {
    const endpoint = `${supabaseEnv.url.replace(/\/+$/, '')}/functions/v1/resolve-qr-token?token=${encodeURIComponent(cleanToken)}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: supabaseEnv.publishableKey,
      },
    });
    const json = (await response.json()) as Partial<PublicQrResolutionResult>;
    if (json && typeof json.status === 'string' && typeof json.message === 'string') {
      return json as PublicQrResolutionResult;
    }
  } catch {
    // Fall back gracefully to scoped DB RPC if Edge Function isn't reachable locally
  }

  const client = createRestroPilotSupabaseClient(supabaseEnv);
  if (!client) {
    return {
      status: 'INVALID',
      message: 'Unable to connect to table QR verification service.',
    };
  }

  const { data, error } = await client.rpc('resolve_public_table_qr', {
    p_token: cleanToken,
  });

  if (error || !data || typeof data !== 'object') {
    return {
      status: 'INVALID',
      message: 'Unable to verify this QR code right now. Please try scanning again.',
    };
  }

  const payload = data as {
    status: PublicQrResolutionResult['status'];
    message: string;
    restaurant?: {
      publicName: string;
      tagline?: string | null;
      primaryColor: string;
      accentColor: string;
      menuTheme: string;
    };
    table?: PublicQrResolutionResult['table'];
  };

  return {
    status: payload.status,
    message: payload.message,
    restaurant: payload.restaurant
      ? {
          publicName: payload.restaurant.publicName,
          tagline: payload.restaurant.tagline ?? null,
          logoUrl: null,
          primaryColor: payload.restaurant.primaryColor,
          accentColor: payload.restaurant.accentColor,
          menuTheme: payload.restaurant.menuTheme,
        }
      : undefined,
    table: payload.table,
  };
}
