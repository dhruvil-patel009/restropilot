import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  advanceKitchenItemStatusRpc,
  assignKitchenTicketChefRpc,
  createRestroPilotSupabaseClient,
  dispatchKotPrint,
  fetchKitchenStudioBundle,
  transitionKitchenTicketStatusRpc,
  updateKitchenTicketPriorityRpc,
  type KitchenStudioBundle,
} from '@restropilot/api-client';
import { useAuth, useTenant } from '@restropilot/auth';
import { getSupabaseEnv } from '@restropilot/config';
import type {
  KitchenItemStatus,
  KitchenPaperSize,
  KitchenPriority,
  KitchenTicketRecord,
  KitchenTicketStatus,
} from '@restropilot/types';
import { playNewOrderAlertChime } from '@restropilot/utils';

export type KitchenDisplayRealtimeState = 'CONNECTED' | 'RECONNECTING' | 'POLLING';

export function useKitchenDisplayBundle() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const supabaseEnv = React.useMemo(() => getSupabaseEnv(import.meta.env), []);
  const channelInstanceId = React.useId();
  const [realtimeState, setRealtimeState] = React.useState<KitchenDisplayRealtimeState>(
    supabaseEnv.isConfigured ? 'RECONNECTING' : 'POLLING'
  );
  const [lastSyncedAt, setLastSyncedAt] = React.useState<string | null>(null);

  const queryKey = React.useMemo(
    () => ['kitchen-display-live', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
    [user?.id, activeRestaurantId]
  );

  const query = useQuery<KitchenStudioBundle>({
    queryKey,
    queryFn: async () => {
      const client = createRestroPilotSupabaseClient(supabaseEnv);
      if (!client) throw new Error('Supabase credentials are not configured');
      const bundle = await fetchKitchenStudioBundle(client, activeRestaurantId!);
      setLastSyncedAt(new Date().toISOString());
      return bundle;
    },
    enabled: Boolean(user?.id && activeRestaurantId && supabaseEnv.isConfigured),
    refetchInterval: realtimeState === 'CONNECTED' ? 45_000 : 12_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // Alert sound on newly arrived QUEUED KOTs or cancelled PREPARING KOTs
  const prevSnapshotRef = React.useRef<{
    initialized: boolean;
    ticketStatuses: Map<string, KitchenTicketStatus>;
  }>({
    initialized: false,
    ticketStatuses: new Map(),
  });

  React.useEffect(() => {
    const bundle = query.data;
    if (!bundle) return;

    const nextMap = new Map<string, KitchenTicketStatus>();
    let shouldChime = false;
    for (const kt of bundle.tickets) {
      nextMap.set(kt.id, kt.status);
      if (prevSnapshotRef.current.initialized) {
        const prev = prevSnapshotRef.current.ticketStatuses.get(kt.id);
        if (!prev && kt.status === 'QUEUED') shouldChime = true;
        else if (prev === 'PREPARING' && kt.status === 'CANCELLED') shouldChime = true;
      }
    }

    if (shouldChime && bundle.settings.soundAlertsEnabled) {
      playNewOrderAlertChime(true);
    }

    prevSnapshotRef.current = {
      initialized: true,
      ticketStatuses: nextMap,
    };
  }, [query.data]);

  // Tenant-scoped Realtime subscription + automatic reconnect recovery
  React.useEffect(() => {
    if (!activeRestaurantId || !user?.id || !supabaseEnv.isConfigured) {
      setRealtimeState('POLLING');
      return;
    }
    const client = createRestroPilotSupabaseClient(supabaseEnv);
    if (!client) {
      setRealtimeState('POLLING');
      return;
    }

    let debounceTimer: number | null = null;
    const refresh = () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        void qc.invalidateQueries({ queryKey });
      }, 200);
    };

    const channel = client
      .channel(`kds-terminal-${activeRestaurantId}-${channelInstanceId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'kitchen_tickets',
          filter: `restaurant_id=eq.${activeRestaurantId}`,
        },
        refresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'kitchen_ticket_items',
          filter: `restaurant_id=eq.${activeRestaurantId}`,
        },
        refresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'kitchen_stations',
          filter: `restaurant_id=eq.${activeRestaurantId}`,
        },
        refresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'kitchen_settings',
          filter: `restaurant_id=eq.${activeRestaurantId}`,
        },
        refresh
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeState('CONNECTED');
          void qc.invalidateQueries({ queryKey });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtimeState('RECONNECTING');
        }
      });

    return () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      void client.removeChannel(channel);
    };
  }, [activeRestaurantId, user?.id, supabaseEnv, qc, queryKey]);

  return {
    ...query,
    realtimeState,
    lastSyncedAt,
    isConfigured: supabaseEnv.isConfigured,
  };
}

export function useKitchenDisplayMutations() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const supabaseEnv = React.useMemo(() => getSupabaseEnv(import.meta.env), []);

  const requireClient = () => {
    const client = createRestroPilotSupabaseClient(supabaseEnv);
    if (!client) throw new Error('Supabase credentials are not configured.');
    return client;
  };

  const invalidate = () =>
    qc.invalidateQueries({
      queryKey: ['kitchen-display-live', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
    });

  return {
    advanceItem: useMutation({
      mutationFn: (args: {
        ticketItemId: string;
        targetStatus: Extract<KitchenItemStatus, 'PREPARING' | 'READY'>;
        deltaQuantity?: number;
        expectedVersion?: number;
      }) =>
        advanceKitchenItemStatusRpc(
          requireClient(),
          activeRestaurantId!,
          args.ticketItemId,
          args.targetStatus,
          args.deltaQuantity,
          args.expectedVersion
        ),
      onSuccess: invalidate,
    }),
    transitionTicket: useMutation({
      mutationFn: (args: {
        ticketId: string;
        targetStatus: KitchenTicketStatus;
        expectedVersion?: number;
      }) =>
        transitionKitchenTicketStatusRpc(
          requireClient(),
          activeRestaurantId!,
          args.ticketId,
          args.targetStatus,
          args.expectedVersion
        ),
      onSuccess: invalidate,
    }),
    assignChef: useMutation({
      mutationFn: (args: { ticketId: string; chefUserId: string | null; expectedVersion?: number }) =>
        assignKitchenTicketChefRpc(
          requireClient(),
          activeRestaurantId!,
          args.ticketId,
          args.chefUserId,
          args.expectedVersion
        ),
      onSuccess: invalidate,
    }),
    updatePriority: useMutation({
      mutationFn: (args: {
        ticketId: string;
        priority: KitchenPriority;
        reason?: string | null;
        expectedVersion?: number;
      }) =>
        updateKitchenTicketPriorityRpc(
          requireClient(),
          activeRestaurantId!,
          args.ticketId,
          args.priority,
          args.reason,
          args.expectedVersion
        ),
      onSuccess: invalidate,
    }),
    printTicket: useMutation({
      mutationFn: (args: {
        restaurantName: string;
        ticket: KitchenTicketRecord;
        paperSize: KitchenPaperSize;
      }) =>
        dispatchKotPrint(
          requireClient(),
          activeRestaurantId!,
          args.restaurantName,
          args.ticket,
          args.paperSize
        ),
      onSuccess: invalidate,
    }),
  };
}
