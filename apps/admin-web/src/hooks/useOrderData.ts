import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { useAuth, useTenant } from '@restropilot/auth';
import { getSupabaseEnv } from '@restropilot/config';
import { playNewOrderAlertChime } from '@restropilot/utils';
import {
  closeTableSession,
  fetchOrderStudioBundle,
  markRestaurantNotificationsRead,
  openTableSession,
  submitManualOrder,
  transitionOrderStatus,
  transitionServiceRequest,
  updateTableSessionPin,
} from '../services/orderService';

export function useOrderStudioBundle() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const supabaseEnv = React.useMemo(() => getSupabaseEnv(import.meta.env), []);
  const channelInstanceId = React.useId();

  const queryKey = React.useMemo(
    () => ['order-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
    [user?.id, activeRestaurantId]
  );

  const query = useQuery({
    queryKey,
    queryFn: () => fetchOrderStudioBundle(activeRestaurantId!),
    enabled: Boolean(user?.id && activeRestaurantId),
    refetchInterval: 45_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // Track latest counts after first hydration to trigger optional sound chimes cleanly
  const prevPendingRef = React.useRef<{ initialized: boolean; orderIds: Set<string>; reqIds: Set<string> }>({
    initialized: false,
    orderIds: new Set(),
    reqIds: new Set(),
  });

  React.useEffect(() => {
    const bundle = query.data;
    if (!bundle) return;

    const currentOrderIds = new Set(bundle.orders.map((o) => o.id));
    const currentReqIds = new Set(bundle.serviceRequests.map((r) => r.id));

    if (!prevPendingRef.current.initialized) {
      prevPendingRef.current = {
        initialized: true,
        orderIds: currentOrderIds,
        reqIds: currentReqIds,
      };
      return;
    }

    const hasNewOrder = bundle.orders.some(
      (o) => !prevPendingRef.current.orderIds.has(o.id) && (o.status === 'PENDING' || o.status === 'NEW')
    );
    const hasNewRequest = bundle.serviceRequests.some(
      (r) => !prevPendingRef.current.reqIds.has(r.id) && r.status === 'PENDING'
    );

    if (
      (hasNewOrder || hasNewRequest) &&
      bundle.notificationPrefs.soundEnabled &&
      bundle.orderingSettings.soundAlertNewOrder
    ) {
      playNewOrderAlertChime(true);
    }

    prevPendingRef.current = {
      initialized: true,
      orderIds: currentOrderIds,
      reqIds: currentReqIds,
    };
  }, [query.data]);

  // Scoped authenticated Realtime subscriptions across orders, sessions, service requests & notifications
  React.useEffect(() => {
    if (!activeRestaurantId || !user?.id || !supabaseEnv.isConfigured) return;
    const client = createRestroPilotSupabaseClient(supabaseEnv);
    if (!client) return;

    let refreshTimer: number | null = null;
    const scheduleInvalidate = () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        void qc.invalidateQueries({ queryKey });
      }, 250);
    };

    const channel = client
      .channel(`order-studio-${activeRestaurantId}-${channelInstanceId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${activeRestaurantId}` },
        scheduleInvalidate
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'table_sessions', filter: `restaurant_id=eq.${activeRestaurantId}` },
        scheduleInvalidate
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'service_requests', filter: `restaurant_id=eq.${activeRestaurantId}` },
        scheduleInvalidate
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `restaurant_id=eq.${activeRestaurantId}` },
        scheduleInvalidate
      )
      .subscribe();

    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      void client.removeChannel(channel);
    };
  }, [activeRestaurantId, user?.id, supabaseEnv, qc, queryKey]);

  return query;
}

export function useOrderMutations() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();

  const invalidateAll = async () => {
    await Promise.all([
      qc.invalidateQueries({
        queryKey: ['order-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
      }),
      qc.invalidateQueries({
        queryKey: ['table-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
      }),
    ]);
  };

  return {
    openSession: useMutation({
      mutationFn: (values: Parameters<typeof openTableSession>[1]) =>
        openTableSession(activeRestaurantId!, values),
      onSuccess: invalidateAll,
    }),
    updateSessionPin: useMutation({
      mutationFn: (args: { sessionId: string; pin: string | null; assignedStaffId?: string | null }) =>
        updateTableSessionPin(activeRestaurantId!, args.sessionId, args.pin, args.assignedStaffId),
      onSuccess: invalidateAll,
    }),
    closeSession: useMutation({
      mutationFn: (args: { sessionId: string; releaseStatus: 'AVAILABLE' | 'CLEANING'; notes?: string }) =>
        closeTableSession(activeRestaurantId!, args.sessionId, args.releaseStatus, args.notes),
      onSuccess: invalidateAll,
    }),
    submitManualOrder: useMutation({
      mutationFn: (values: Parameters<typeof submitManualOrder>[1]) =>
        submitManualOrder(activeRestaurantId!, values),
      onSuccess: invalidateAll,
    }),
    transitionOrder: useMutation({
      mutationFn: (values: Parameters<typeof transitionOrderStatus>[1]) =>
        transitionOrderStatus(activeRestaurantId!, values),
      onSuccess: invalidateAll,
    }),
    transitionRequest: useMutation({
      mutationFn: (args: {
        requestId: string;
        toStatus: 'ACKNOWLEDGED' | 'RESOLVED' | 'CANCELLED';
        assignedStaffId?: string | null;
      }) =>
        transitionServiceRequest(
          activeRestaurantId!,
          args.requestId,
          args.toStatus,
          args.assignedStaffId
        ),
      onSuccess: invalidateAll,
    }),
    markNotificationsRead: useMutation({
      mutationFn: (ids?: string[]) => markRestaurantNotificationsRead(activeRestaurantId!, ids),
      onSuccess: invalidateAll,
    }),
  };
}
