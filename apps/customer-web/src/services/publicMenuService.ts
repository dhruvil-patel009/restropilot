import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type { PublicCustomerMenuPayload } from '@restropilot/types';

export interface PublicMenuFetchOutcome {
  payload: PublicCustomerMenuPayload;
  isStaleCache: boolean;
  isNetworkFailure: boolean;
}

const MENU_CACHE_PREFIX = 'restropilot_pub_menu_cache_v1:';

function getTokenCacheKey(token: string): string {
  // Use last 16 chars only for local browser cache indexing
  return `${MENU_CACHE_PREFIX}${token.slice(-16)}`;
}

export function readCachedPublicMenu(token: string): PublicCustomerMenuPayload | null {
  if (typeof window === 'undefined' || !token) return null;
  try {
    const raw = window.localStorage.getItem(getTokenCacheKey(token));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PublicCustomerMenuPayload;
    if (parsed && parsed.status === 'VALID' && parsed.restaurant) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeCachedPublicMenu(token: string, payload: PublicCustomerMenuPayload): void {
  if (typeof window === 'undefined' || !token || payload.status !== 'VALID') return;
  try {
    window.localStorage.setItem(getTokenCacheKey(token), JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export async function fetchPublicCustomerMenu(
  token: string,
  envRecord: Record<string, string | undefined> = import.meta.env
): Promise<PublicMenuFetchOutcome> {
  const cleanToken = token.trim();
  if (!cleanToken || cleanToken.length < 16 || !/^[A-Za-z0-9_-]+$/.test(cleanToken)) {
    return {
      payload: {
        status: 'INVALID',
        message: 'This QR code appears incomplete or malformed. Please ask restaurant staff for assistance.',
      },
      isStaleCache: false,
      isNetworkFailure: false,
    };
  }

  const supabaseEnv = getSupabaseEnv(envRecord);
  if (!supabaseEnv.isConfigured) {
    const cached = readCachedPublicMenu(cleanToken);
    if (cached) {
      return { payload: cached, isStaleCache: true, isNetworkFailure: false };
    }
    return {
      payload: {
        status: 'INVALID',
        message:
          'Public QR menu resolution requires configured Supabase environment variables.',
      },
      isStaleCache: false,
      isNetworkFailure: false,
    };
  }

  // Primary: Scoped Edge Function (IP rate-limiting, batch signed asset URLs, stripped storage keys)
  try {
    const endpoint = `${supabaseEnv.url.replace(/\/+$/, '')}/functions/v1/public-menu?token=${encodeURIComponent(cleanToken)}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: supabaseEnv.publishableKey,
      },
    });
    const json = (await response.json()) as Partial<PublicCustomerMenuPayload>;
    if (json && typeof json.status === 'string' && typeof json.message === 'string') {
      const payload = json as PublicCustomerMenuPayload;
      if (payload.status === 'VALID') {
        writeCachedPublicMenu(cleanToken, payload);
      }
      return { payload, isStaleCache: false, isNetworkFailure: false };
    }
  } catch {
    // Fall back gracefully to scoped PostgreSQL RPC when Edge Function isn't reachable locally
  }

  const client = createRestroPilotSupabaseClient(supabaseEnv);
  if (client) {
    try {
      const { data, error } = await client.rpc('get_public_customer_menu_by_token', {
        p_token: cleanToken,
      });

      if (!error && data && typeof data === 'object' && !Array.isArray(data)) {
        const rpcPayload = data as unknown as PublicCustomerMenuPayload;
        if (rpcPayload.status === 'VALID') {
          writeCachedPublicMenu(cleanToken, rpcPayload);
        }
        return { payload: rpcPayload, isStaleCache: false, isNetworkFailure: false };
      }
    } catch {
      // Fall through to stale cache / network error handling
    }
  }

  // Safe stale cache fallback on network outages — UI clearly labels as stale read-only
  const cached = readCachedPublicMenu(cleanToken);
  if (cached) {
    return {
      payload: cached,
      isStaleCache: true,
      isNetworkFailure: true,
    };
  }

  return {
    payload: {
      status: 'INVALID',
      message: 'Unable to reach the restaurant menu service right now. Check your connection and try again.',
    },
    isStaleCache: false,
    isNetworkFailure: true,
  };
}

export const publicMenuTransport = {
  fetch: fetchPublicCustomerMenu,
};

export function usePublicCustomerMenu(token: string) {
  const queryClient = useQueryClient();
  const supabaseEnv = getSupabaseEnv(import.meta.env);

  const query = useQuery({
    queryKey: ['public-customer-menu', token],
    queryFn: () => publicMenuTransport.fetch(token),
    enabled: Boolean(token),
    staleTime: 20_000,
    retry: 1,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  const syncChannelKey = query.data?.payload.syncChannelKey;

  // Scoped public Realtime projection subscription (zero private tenant tables exposed!)
  React.useEffect(() => {
    if (!syncChannelKey || !supabaseEnv.isConfigured) {
      return;
    }

    const client = createRestroPilotSupabaseClient(supabaseEnv);
    if (!client) {
      return;
    }

    const channel = client
      .channel(`public-menu-sync-${syncChannelKey}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'public_menu_sync_signals',
          filter: `channel_key=eq.${syncChannelKey}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['public-customer-menu', token] });
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [syncChannelKey, supabaseEnv, queryClient, token]);

  return query;
}
