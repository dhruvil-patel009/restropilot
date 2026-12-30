import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  acknowledgeNotificationsRpc,
  confirmKitchenFoodDeliveryRpc,
  createRestroPilotSupabaseClient,
  recordStaffAttendanceRpc,
  transitionServiceRequestRpc,
  updateStaffAvailabilityRpc,
} from '@restropilot/api-client';
import { useAuth, useTenant } from '@restropilot/auth';
import { getSupabaseEnv } from '@restropilot/config';
import type {
  KitchenReadyDeliveryItem,
  OrderStatus,
  StaffAttendanceRecord,
  StaffAvailabilityStatus,
  StaffProfileRecord,
  StaffSettingsRecord,
  StaffShiftAssignmentRecord,
} from '@restropilot/types';
import { playNewOrderAlertChime } from '@restropilot/utils';
import {
  fetchWaiterWorkspaceBundle,
  waiterCloseSession,
  waiterOpenSession,
  waiterSubmitManualOrder,
  waiterTransitionOrder,
} from '../services/waiterOrderService';

export type WaiterRealtimeState = 'CONNECTED' | 'RECONNECTING' | 'POLLING';

export interface WaiterOperationsBundle {
  myProfile: StaffProfileRecord | null;
  assignedTableIds: string[];
  backupTableIds: string[];
  assignedSectionIds: string[];
  myShifts: StaffShiftAssignmentRecord[];
  myAttendance: StaffAttendanceRecord[];
  readyDeliveryItems: KitchenReadyDeliveryItem[];
  staffSettings: StaffSettingsRecord;
  notifications: Array<{
    id: string;
    title: string;
    body: string;
    type: string;
    createdAt: string;
    isRead: boolean;
  }>;
}

async function fetchWaiterOperationsBundle(
  restaurantId: string,
  userId: string
): Promise<WaiterOperationsBundle> {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase client is not configured');
  }

  const [
    profRes,
    tblAssignRes,
    secAssignRes,
    shiftsRes,
    attRes,
    ssRes,
    ktiRes,
    ktRes,
    ordRes,
    tblRes,
    notifRes,
  ] = await Promise.all([
    client
      .from('staff_profiles')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('user_id', userId)
      .maybeSingle(),
    client
      .from('staff_table_assignments')
      .select('table_id, assignment_role')
      .eq('restaurant_id', restaurantId)
      .eq('user_id', userId)
      .eq('is_active', true),
    client
      .from('staff_section_assignments')
      .select('section_id, assignment_role')
      .eq('restaurant_id', restaurantId)
      .eq('user_id', userId)
      .eq('is_active', true),
    client
      .from('staff_shift_assignments')
      .select('*, staff_shifts(shift_name, shift_type, start_time, end_time, color_hex)')
      .eq('restaurant_id', restaurantId)
      .eq('user_id', userId)
      .neq('status', 'CANCELLED')
      .order('shift_date', { ascending: true })
      .limit(30),
    client
      .from('staff_attendance')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('user_id', userId)
      .order('check_in_at', { ascending: false })
      .limit(20),
    client
      .from('staff_settings')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .maybeSingle(),
    client
      .from('kitchen_ticket_items')
      .select(
        'id, ticket_id, order_id, item_name_snapshot, variant_name_snapshot, special_instructions, allergens_snapshot, ordered_quantity, ready_quantity, served_quantity, ready_at'
      )
      .eq('restaurant_id', restaurantId)
      .gt('ready_quantity', 0)
      .order('ready_at', { ascending: true })
      .limit(120),
    client
      .from('kitchen_tickets')
      .select('id, ticket_number, station_name_snapshot')
      .eq('restaurant_id', restaurantId)
      .in('status', ['QUEUED', 'PREPARING', 'READY'])
      .limit(120),
    client
      .from('orders')
      .select('id, order_number, table_id')
      .eq('restaurant_id', restaurantId)
      .in('status', ['ACCEPTED', 'PREPARING', 'READY'])
      .limit(120),
    client
      .from('restaurant_tables')
      .select('id, display_name')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null),
    client
      .from('notifications')
      .select('id, title, body, notification_type, created_at, is_read')
      .eq('restaurant_id', restaurantId)
      .or(`recipient_user_id.is.null,recipient_user_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .limit(35),
  ]);

  const sp = profRes.data;
  const myProfile: StaffProfileRecord | null = sp
    ? {
        id: sp.id,
        restaurantId: sp.restaurant_id,
        userId: sp.user_id,
        membershipId: sp.id,
        email: null,
        role: 'WAITER',
        isMembershipActive: sp.employment_status === 'ACTIVE',
        employeeCode: sp.employee_code,
        displayName: sp.display_name,
        phone: sp.phone,
        avatarPath: sp.avatar_path,
        department: sp.department,
        jobTitle: sp.job_title,
        joiningDate: sp.joining_date,
        employmentStatus: sp.employment_status,
        availabilityStatus: sp.availability_status,
        availabilityNote: sp.availability_note,
        availabilityUpdatedAt: sp.availability_updated_at,
        defaultStationId: sp.default_station_id,
        defaultSectionId: sp.default_section_id,
        preferredLanguage: sp.preferred_language as StaffProfileRecord['preferredLanguage'],
        version: sp.version,
        createdAt: sp.created_at,
        updatedAt: sp.updated_at,
      }
    : null;

  const assignedTableIds = (tblAssignRes.data ?? [])
    .filter((ta) => ta.assignment_role === 'PRIMARY')
    .map((ta) => ta.table_id);
  const backupTableIds = (tblAssignRes.data ?? [])
    .filter((ta) => ta.assignment_role === 'BACKUP')
    .map((ta) => ta.table_id);
  const assignedSectionIds = (secAssignRes.data ?? []).map((sa) => sa.section_id);

  const myShifts: StaffShiftAssignmentRecord[] = (shiftsRes.data ?? []).map((row) => {
    const joined = row.staff_shifts as unknown as
      | {
          shift_name: string;
          shift_type: StaffShiftAssignmentRecord['shiftType'];
          start_time: string;
          end_time: string;
          color_hex: string;
        }
      | null;
    return {
      id: row.id,
      restaurantId: row.restaurant_id,
      shiftId: row.shift_id,
      shiftName: joined?.shift_name,
      shiftType: joined?.shift_type,
      startTime: joined?.start_time,
      endTime: joined?.end_time,
      colorHex: joined?.color_hex,
      userId: row.user_id,
      shiftDate: row.shift_date,
      department: row.department,
      startsAtUtc: row.starts_at_utc,
      endsAtUtc: row.ends_at_utc,
      isOvernight: row.is_overnight,
      plannedBreakMinutes: row.planned_break_minutes,
      status: row.status,
      notes: row.notes,
      assignedBy: row.assigned_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });

  const myAttendance: StaffAttendanceRecord[] = (attRes.data ?? []).map((att) => ({
    id: att.id,
    restaurantId: att.restaurant_id,
    userId: att.user_id,
    shiftAssignmentId: att.shift_assignment_id,
    shiftDate: att.shift_date,
    status: att.status,
    checkInAt: att.check_in_at,
    checkOutAt: att.check_out_at,
    breakStartedAt: att.break_started_at,
    totalBreakMinutes: att.total_break_minutes,
    totalWorkedMinutes: att.total_worked_minutes,
    notes: att.notes,
    correctedBy: att.corrected_by,
    correctionReason: att.correction_reason,
    correctedAt: att.corrected_at,
    createdAt: att.created_at,
    updatedAt: att.updated_at,
  }));

  const ktById = new Map((ktRes.data ?? []).map((kt) => [kt.id, kt]));
  const ordById = new Map((ordRes.data ?? []).map((o) => [o.id, o]));
  const tblNameById = new Map((tblRes.data ?? []).map((t) => [t.id, t.display_name]));
  const myAssignedSet = new Set([...assignedTableIds, ...backupTableIds]);

  const readyDeliveryItems: KitchenReadyDeliveryItem[] = (ktiRes.data ?? [])
    .map((item) => {
      const ord = ordById.get(item.order_id);
      const kt = ktById.get(item.ticket_id);
      const servedQty = Number(item.served_quantity ?? 0);
      return {
        ticketItemId: item.id,
        ticketId: item.ticket_id,
        ticketNumber: kt?.ticket_number ?? 'KOT',
        orderId: item.order_id,
        orderNumber: ord?.order_number ?? 'ORDER',
        tableId: ord?.table_id ?? '',
        tableDisplayName: (ord && tblNameById.get(ord.table_id)) ?? 'Table',
        stationName: kt?.station_name_snapshot ?? 'Kitchen',
        assignedWaiterId: ord && myAssignedSet.has(ord.table_id) ? userId : null,
        itemName: item.item_name_snapshot,
        variantName: item.variant_name_snapshot,
        specialInstructions: item.special_instructions,
        allergens: item.allergens_snapshot,
        orderedQuantity: item.ordered_quantity,
        readyQuantity: item.ready_quantity,
        servedQuantity: servedQty,
        pendingDeliveryQuantity: Math.max(0, item.ready_quantity - servedQty),
        readyAt: item.ready_at,
      };
    })
    .filter((it) => it.pendingDeliveryQuantity > 0);

  const ss = ssRes.data;
  const staffSettings: StaffSettingsRecord = {
    id: ss?.id ?? null,
    restaurantId,
    autoRouteRequestsToAssignedWaiter: ss?.auto_route_requests_to_assigned_waiter ?? true,
    fallbackUnassignedToManagers: ss?.fallback_unassigned_to_managers ?? true,
    allowWaiterSelfAvailability: ss?.allow_waiter_self_availability ?? true,
    allowStaffSelfCheckIn: ss?.allow_staff_self_check_in ?? true,
    allowMultiPrimaryTableAssignment: ss?.allow_multi_primary_table_assignment ?? false,
    defaultShiftHours: ss?.default_shift_hours ?? 8,
    breakGraceMinutes: ss?.break_grace_minutes ?? 15,
    soundAlertsWaiterEnabled: ss?.sound_alerts_waiter_enabled ?? true,
    waiterThemePreference: (ss?.waiter_theme_preference ??
      'system') as StaffSettingsRecord['waiterThemePreference'],
    version: ss?.version ?? 1,
  };

  return {
    myProfile,
    assignedTableIds,
    backupTableIds,
    assignedSectionIds,
    myShifts,
    myAttendance,
    readyDeliveryItems,
    staffSettings,
    notifications: (notifRes.data ?? []).map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      type: n.notification_type ?? 'SYSTEM',
      createdAt: n.created_at,
      isRead: n.is_read,
    })),
  };
}

export function useWaiterWorkspaceData(soundChimeEnabled: boolean) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const supabaseEnv = React.useMemo(() => getSupabaseEnv(import.meta.env), []);
  const channelInstanceId = React.useId();

  const [realtimeState, setRealtimeState] = React.useState<WaiterRealtimeState>(
    supabaseEnv.isConfigured ? 'RECONNECTING' : 'POLLING'
  );

  const ordersQueryKey = React.useMemo(
    () => ['waiter-orders', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
    [user?.id, activeRestaurantId]
  );
  const opsQueryKey = React.useMemo(
    () => ['waiter-ops', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
    [user?.id, activeRestaurantId]
  );

  const ordersQuery = useQuery({
    queryKey: ordersQueryKey,
    queryFn: () => fetchWaiterWorkspaceBundle(activeRestaurantId!),
    enabled: Boolean(user?.id && activeRestaurantId),
    refetchInterval: realtimeState === 'CONNECTED' ? 40_000 : 12_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  const opsQuery = useQuery({
    queryKey: opsQueryKey,
    queryFn: () => fetchWaiterOperationsBundle(activeRestaurantId!, user!.id),
    enabled: Boolean(user?.id && activeRestaurantId),
    refetchInterval: realtimeState === 'CONNECTED' ? 40_000 : 12_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // Track unseen food-ready & service-request IDs to ring optional alert chime cleanly
  const seenRef = React.useRef<{ ready: Set<string>; reqs: Set<string>; booted: boolean }>({
    ready: new Set(),
    reqs: new Set(),
    booted: false,
  });

  React.useEffect(() => {
    const reqs = ordersQuery.data?.serviceRequests ?? [];
    const ready = opsQuery.data?.readyDeliveryItems ?? [];
    if (!ordersQuery.data || !opsQuery.data) return;

    const currentReqIds = new Set(reqs.filter((r) => r.status === 'PENDING').map((r) => r.id));
    const currentReadyIds = new Set(ready.map((r) => r.ticketItemId));

    if (!seenRef.current.booted) {
      seenRef.current = { reqs: currentReqIds, ready: currentReadyIds, booted: true };
      return;
    }

    const hasNewReq = Array.from(currentReqIds).some((id) => !seenRef.current.reqs.has(id));
    const hasNewReady = Array.from(currentReadyIds).some((id) => !seenRef.current.ready.has(id));
    seenRef.current.reqs = currentReqIds;
    seenRef.current.ready = currentReadyIds;

    if (
      soundChimeEnabled &&
      opsQuery.data.staffSettings.soundAlertsWaiterEnabled &&
      (hasNewReq || hasNewReady)
    ) {
      try {
        playNewOrderAlertChime();
      } catch {
        // Ignore AudioContext block prior to user gesture
      }
    }
  }, [ordersQuery.data, opsQuery.data, soundChimeEnabled]);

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

    let timer: number | null = null;
    const scheduleRefresh = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ordersQueryKey });
        void qc.invalidateQueries({ queryKey: opsQueryKey });
      }, 220);
    };

    const tables = [
      'orders',
      'table_sessions',
      'service_requests',
      'kitchen_ticket_items',
      'notifications',
      'staff_table_assignments',
      'staff_section_assignments',
      'staff_shift_assignments',
      'staff_attendance',
      'staff_profiles',
    ];

    let channel = client.channel(`waiter-workspace-${activeRestaurantId}-${user.id}-${channelInstanceId}`);
    for (const table of tables) {
      channel = channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          filter: `restaurant_id=eq.${activeRestaurantId}`,
        },
        scheduleRefresh
      );
    }

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        setRealtimeState('CONNECTED');
        scheduleRefresh();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        setRealtimeState('RECONNECTING');
      }
    });

    return () => {
      if (timer) window.clearTimeout(timer);
      void client.removeChannel(channel);
    };
  }, [activeRestaurantId, user?.id, supabaseEnv, qc, ordersQueryKey, opsQueryKey]);

  return {
    ordersBundle: ordersQuery.data ?? null,
    opsBundle: opsQuery.data ?? null,
    isLoading: ordersQuery.isLoading || opsQuery.isLoading,
    error: ordersQuery.error ?? opsQuery.error,
    realtimeState,
    refetchAll: async () => {
      await Promise.all([ordersQuery.refetch(), opsQuery.refetch()]);
    },
  };
}

export function useWaiterWorkspaceMutations() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const supabaseEnv = React.useMemo(() => getSupabaseEnv(import.meta.env), []);

  const requireClient = () => {
    const client = createRestroPilotSupabaseClient(supabaseEnv);
    if (!client) throw new Error('Supabase client is not configured');
    return client;
  };

  const invalidateAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['waiter-orders'] }),
      qc.invalidateQueries({ queryKey: ['waiter-ops'] }),
    ]);
  };

  return {
    openSession: useMutation({
      mutationFn: (args: { tableId: string; guestCount: number; pin?: string }) =>
        waiterOpenSession(activeRestaurantId!, args.tableId, args.guestCount, args.pin),
      onSuccess: invalidateAll,
    }),
    closeSession: useMutation({
      mutationFn: (args: { sessionId: string; releaseStatus?: 'CLEANING' | 'AVAILABLE' }) =>
        waiterCloseSession(activeRestaurantId!, args.sessionId, args.releaseStatus),
      onSuccess: invalidateAll,
    }),
    transitionOrder: useMutation({
      mutationFn: (args: {
        orderId: string;
        toStatus: OrderStatus;
        expectedVersion: number;
        reason?: string;
      }) =>
        waiterTransitionOrder(
          activeRestaurantId!,
          args.orderId,
          args.toStatus,
          args.expectedVersion,
          args.reason
        ),
      onSuccess: invalidateAll,
    }),
    transitionRequest: useMutation({
      mutationFn: (args: {
        requestId: string;
        toStatus: 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' | 'CANCELLED';
      }) =>
        transitionServiceRequestRpc(
          requireClient(),
          activeRestaurantId!,
          args.requestId,
          args.toStatus
        ),
      onSuccess: invalidateAll,
    }),
    submitOrder: useMutation({
      mutationFn: (payload: Parameters<typeof waiterSubmitManualOrder>[1]) =>
        waiterSubmitManualOrder(activeRestaurantId!, payload),
      onSuccess: invalidateAll,
    }),
    updateAvailability: useMutation({
      mutationFn: (args: { status: StaffAvailabilityStatus; note?: string }) =>
        updateStaffAvailabilityRpc(
          requireClient(),
          activeRestaurantId!,
          user!.id,
          args.status,
          args.note
        ),
      onSuccess: invalidateAll,
    }),
    recordAttendance: useMutation({
      mutationFn: (args: {
        action: 'CHECK_IN' | 'BREAK_START' | 'BREAK_END' | 'CHECK_OUT';
        shiftAssignmentId?: string | null;
        notes?: string;
      }) =>
        recordStaffAttendanceRpc(
          requireClient(),
          activeRestaurantId!,
          args.action,
          args.shiftAssignmentId,
          args.notes
        ),
      onSuccess: invalidateAll,
    }),
    confirmDelivery: useMutation({
      mutationFn: (args: {
        orderId: string;
        ticketItemId?: string | null;
        serveQuantity?: number | null;
        notes?: string;
      }) =>
        confirmKitchenFoodDeliveryRpc(
          requireClient(),
          activeRestaurantId!,
          args.orderId,
          args.ticketItemId,
          args.serveQuantity,
          args.notes
        ),
      onSuccess: invalidateAll,
    }),
    acknowledgeNotifications: useMutation({
      mutationFn: (ids?: string[]) =>
        acknowledgeNotificationsRpc(requireClient(), activeRestaurantId!, ids),
      onSuccess: invalidateAll,
    }),
  };
}
