import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  advanceKitchenItemStatusRpc,
  archiveOrRestoreKitchenStationRpc,
  assignKitchenTicketChefRpc,
  createRestroPilotSupabaseClient,
  dispatchKotPrint,
  fetchKitchenStudioBundle,
  setKitchenStationMembersRpc,
  setMenuCategoryKitchenStationRpc,
  setMenuItemStationRoutesRpc,
  transitionKitchenTicketStatusRpc,
  updateKitchenSettingsRpc,
  updateKitchenTicketPriorityRpc,
  upsertKitchenStationRpc,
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

export type KitchenRealtimeState = 'CONNECTED' | 'RECONNECTING' | 'POLLING';

export function useKitchenStudioBundle() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const supabaseEnv = getSupabaseEnv(import.meta.env);
  const [realtimeState, setRealtimeState] = React.useState<KitchenRealtimeState>(
    supabaseEnv.isConfigured ? 'RECONNECTING' : 'POLLING'
  );
  const [lastSyncedAt, setLastSyncedAt] = React.useState<string | null>(null);

  const queryKey = React.useMemo(
    () => ['kitchen-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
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
    enabled: Boolean(user?.id && activeRestaurantId),
    refetchInterval: realtimeState === 'CONNECTED' ? 45_000 : 12_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // Track newly received QUEUED tickets or newly cancelled PREPARING tickets to emit chimes safely
  const prevTicketSnapshotRef = React.useRef<{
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
      if (prevTicketSnapshotRef.current.initialized) {
        const prevStatus = prevTicketSnapshotRef.current.ticketStatuses.get(kt.id);
        if (!prevStatus && kt.status === 'QUEUED') {
          shouldChime = true;
        } else if (prevStatus === 'PREPARING' && kt.status === 'CANCELLED') {
          shouldChime = true;
        }
      }
    }

    if (shouldChime && bundle.settings.soundAlertsEnabled) {
      playNewOrderAlertChime(true);
    }

    prevTicketSnapshotRef.current = {
      initialized: true,
      ticketStatuses: nextMap,
    };
  }, [query.data]);

  // Scoped Realtime subscriptions with event deduplication & automatic reconnect recovery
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
    const scheduleRefresh = () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        void qc.invalidateQueries({ queryKey });
      }, 220);
    };

    const channel = client
      .channel(`kitchen-studio-${activeRestaurantId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kitchen_tickets', filter: `restaurant_id=eq.${activeRestaurantId}` },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kitchen_ticket_items', filter: `restaurant_id=eq.${activeRestaurantId}` },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kitchen_stations', filter: `restaurant_id=eq.${activeRestaurantId}` },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kitchen_station_members', filter: `restaurant_id=eq.${activeRestaurantId}` },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kitchen_settings', filter: `restaurant_id=eq.${activeRestaurantId}` },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menu_item_station_routes', filter: `restaurant_id=eq.${activeRestaurantId}` },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `restaurant_id=eq.${activeRestaurantId}` },
        scheduleRefresh
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeState('CONNECTED');
          // Recover any missed events immediately upon reconnect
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
  };
}

export function useKitchenMutations() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const supabaseEnv = getSupabaseEnv(import.meta.env);

  const requireClient = () => {
    const client = createRestroPilotSupabaseClient(supabaseEnv);
    if (!client) throw new Error('Supabase credentials are not configured.');
    return client;
  };

  const invalidateAll = async () => {
    await Promise.all([
      qc.invalidateQueries({
        queryKey: ['kitchen-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
      }),
      qc.invalidateQueries({
        queryKey: ['order-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
      }),
      qc.invalidateQueries({
        queryKey: ['menu-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
      }),
      qc.invalidateQueries({
        queryKey: ['settings', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
      }),
    ]);
  };

  return {
    upsertStation: useMutation({
      mutationFn: (values: Parameters<typeof upsertKitchenStationRpc>[2]) =>
        upsertKitchenStationRpc(requireClient(), activeRestaurantId!, values),
      onSuccess: invalidateAll,
    }),
    archiveOrRestoreStation: useMutation({
      mutationFn: (args: {
        stationId: string;
        action: 'ARCHIVE' | 'RESTORE';
        reassignToStationId?: string | null;
      }) =>
        archiveOrRestoreKitchenStationRpc(
          requireClient(),
          activeRestaurantId!,
          args.stationId,
          args.action,
          args.reassignToStationId
        ),
      onSuccess: invalidateAll,
    }),
    setStationMembers: useMutation({
      mutationFn: (args: { stationId: string; members: Array<{ userId: string; isLead: boolean }> }) =>
        setKitchenStationMembersRpc(requireClient(), activeRestaurantId!, args.stationId, args.members),
      onSuccess: invalidateAll,
    }),
    setCategoryStation: useMutation({
      mutationFn: (args: { categoryId: string; stationId: string | null }) =>
        setMenuCategoryKitchenStationRpc(
          requireClient(),
          activeRestaurantId!,
          args.categoryId,
          args.stationId
        ),
      onSuccess: invalidateAll,
    }),
    setItemRoutes: useMutation({
      mutationFn: (args: {
        menuItemId: string;
        routes: Parameters<typeof setMenuItemStationRoutesRpc>[3];
      }) =>
        setMenuItemStationRoutesRpc(requireClient(), activeRestaurantId!, args.menuItemId, args.routes),
      onSuccess: invalidateAll,
    }),
    updateSettings: useMutation({
      mutationFn: (values: Parameters<typeof updateKitchenSettingsRpc>[2]) =>
        updateKitchenSettingsRpc(requireClient(), activeRestaurantId!, values),
      onSuccess: invalidateAll,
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
      onSuccess: invalidateAll,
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
      onSuccess: invalidateAll,
    }),
    advanceItem: useMutation({
      mutationFn: (args: {
        ticketItemId: string;
        targetStatus: Extract<KitchenItemStatus, 'PREPARING' | 'READY'>;
        deltaQuantity?: number;
        expectedVersion?: number;
        reason?: string;
      }) =>
        advanceKitchenItemStatusRpc(
          requireClient(),
          activeRestaurantId!,
          args.ticketItemId,
          args.targetStatus,
          args.deltaQuantity,
          args.expectedVersion,
          args.reason
        ),
      onSuccess: invalidateAll,
    }),
    transitionTicket: useMutation({
      mutationFn: (args: {
        ticketId: string;
        targetStatus: KitchenTicketStatus;
        expectedVersion?: number;
        reason?: string;
      }) =>
        transitionKitchenTicketStatusRpc(
          requireClient(),
          activeRestaurantId!,
          args.ticketId,
          args.targetStatus,
          args.expectedVersion,
          args.reason
        ),
      onSuccess: invalidateAll,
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
      onSuccess: invalidateAll,
    }),
  };
}
