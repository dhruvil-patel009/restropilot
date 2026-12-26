import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createRestroPilotSupabaseClient,
  fetchPublicFoodReadyDisplay,
} from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type { PublicFoodReadyPayload } from '@restropilot/types';

export async function fetchPublicFoodReadyBoard(
  token: string,
  envRecord: Record<string, string | undefined> = import.meta.env
): Promise<PublicFoodReadyPayload> {
  const cleanToken = token.trim();
  if (!cleanToken || cleanToken.length < 16 || !/^[A-Za-z0-9_-]+$/.test(cleanToken)) {
    return {
      status: 'INVALID',
      message: 'This Food Ready display token appears incomplete or invalid.',
    };
  }

  const supabaseEnv = getSupabaseEnv(envRecord);
  try {
    return await fetchPublicFoodReadyDisplay(supabaseEnv, cleanToken);
  } catch {
    return {
      status: 'UNAVAILABLE',
      message: 'Unable to reach the live Food Ready display feed right now.',
    };
  }
}

export const publicFoodReadyTransport = {
  fetch: fetchPublicFoodReadyBoard,
};

export function usePublicFoodReadyDisplay(token: string) {
  const queryClient = useQueryClient();
  const supabaseEnv = getSupabaseEnv(import.meta.env);
  const [isRealtimeConnected, setIsRealtimeConnected] = React.useState(false);

  const query = useQuery({
    queryKey: ['public-food-ready-display', token],
    queryFn: () => publicFoodReadyTransport.fetch(token),
    enabled: Boolean(token),
    staleTime: 5_000,
    retry: 1,
    refetchInterval: isRealtimeConnected ? 30_000 : 10_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  const channelKey = query.data?.channelKey ?? null;
  const activeStatus = query.data?.status;

  React.useEffect(() => {
    if (activeStatus !== 'ACTIVE' || !channelKey || !supabaseEnv.isConfigured) {
      setIsRealtimeConnected(false);
      return;
    }

    const client = createRestroPilotSupabaseClient(supabaseEnv);
    if (!client) {
      setIsRealtimeConnected(false);
      return;
    }

    const channel = client
      .channel(`food-ready-public-${channelKey}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'public_food_ready_signals',
          filter: `channel_key=eq.${channelKey}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ['public-food-ready-display', token],
          });
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      setIsRealtimeConnected(false);
      void client.removeChannel(channel);
    };
  }, [activeStatus, channelKey, supabaseEnv, queryClient, token]);

  return {
    ...query,
    isRealtimeConnected,
  };
}
