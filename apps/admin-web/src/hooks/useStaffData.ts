import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  acknowledgeNotificationsRpc,
  assignStaffSectionRpc,
  assignStaffShiftRpc,
  assignStaffTablesRpc,
  cancelShiftAssignmentRpc,
  confirmKitchenFoodDeliveryRpc,
  correctStaffAttendanceRpc,
  createRestroPilotSupabaseClient,
  fetchStaffCommandBundle,
  manageStaffInvitationApi,
  recordStaffAttendanceRpc,
  sendManagerAnnouncementRpc,
  transitionServiceRequestRpc,
  updateStaffAvailabilityRpc,
  updateStaffMemberRoleRpc,
  updateStaffSettingsRpc,
  upsertStaffProfileRpc,
  upsertStaffShiftRpc,
  type StaffCommandBundle,
} from '@restropilot/api-client';
import { useAuth, usePermissions, useTenant } from '@restropilot/auth';
import { getSupabaseEnv } from '@restropilot/config';
import { hasPermission } from '@restropilot/permissions';
import type {
  AssignmentRoleType,
  StaffAvailabilityStatus,
  StaffDepartment,
  UserRole,
} from '@restropilot/types';

export type StaffRealtimeState = 'CONNECTED' | 'RECONNECTING' | 'POLLING';

export function useStaffCommandBundle() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const permissions = usePermissions();
  const supabaseEnv = getSupabaseEnv(import.meta.env);

  const includeHrPrivate = hasPermission(permissions, 'staff.read');
  const includeActivity = hasPermission(permissions, 'staff.activity.read');

  const [realtimeState, setRealtimeState] = React.useState<StaffRealtimeState>(
    supabaseEnv.isConfigured ? 'RECONNECTING' : 'POLLING'
  );
  const [lastSyncedAt, setLastSyncedAt] = React.useState<string | null>(null);

  const queryKey = React.useMemo(
    () => [
      'staff-command',
      user?.id ?? 'anon',
      activeRestaurantId ?? 'none',
      includeHrPrivate,
      includeActivity,
    ],
    [user?.id, activeRestaurantId, includeHrPrivate, includeActivity]
  );

  const query = useQuery<StaffCommandBundle>({
    queryKey,
    queryFn: async () => {
      const client = createRestroPilotSupabaseClient(supabaseEnv);
      if (!client) throw new Error('Supabase credentials are not configured');
      const bundle = await fetchStaffCommandBundle(client, activeRestaurantId!, {
        includeHrPrivate,
        includeActivity,
      });
      setLastSyncedAt(new Date().toISOString());
      return bundle;
    },
    enabled: Boolean(user?.id && activeRestaurantId),
    refetchInterval: realtimeState === 'CONNECTED' ? 45_000 : 12_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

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

    const tables = [
      'staff_profiles',
      'restaurant_members',
      'restaurant_invitations',
      'staff_shifts',
      'staff_shift_assignments',
      'staff_attendance',
      'staff_table_assignments',
      'staff_section_assignments',
      'staff_activity_logs',
      'staff_settings',
      'service_requests',
      'kitchen_ticket_items',
      'notifications',
    ];

    let channel = client.channel(`staff-command-${activeRestaurantId}`);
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

export function useStaffMutations() {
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
      qc.invalidateQueries({ queryKey: ['staff-command'] }),
      qc.invalidateQueries({
        queryKey: ['order-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
      }),
      qc.invalidateQueries({
        queryKey: ['kitchen-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
      }),
      qc.invalidateQueries({
        queryKey: ['table-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
      }),
      qc.invalidateQueries({
        queryKey: ['settings', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
      }),
    ]);
  };

  return {
    inviteStaff: useMutation({
      mutationFn: (payload: {
        email: string;
        recipientName: string;
        intendedRole: Exclude<UserRole, 'SUPER_ADMIN' | 'CUSTOMER'>;
        department: StaffDepartment;
        jobTitle?: string;
        employeeCodeDraft?: string;
        phone?: string;
        invitationNotes?: string;
      }) =>
        manageStaffInvitationApi(requireClient(), supabaseEnv, {
          action: 'invite',
          restaurantId: activeRestaurantId!,
          invitationRedirectUrl: `${window.location.origin}/accept-invitation`,
          ...payload,
        }),
      onSuccess: invalidateAll,
    }),
    resendInvitation: useMutation({
      mutationFn: (invitationId: string) =>
        manageStaffInvitationApi(requireClient(), supabaseEnv, {
          action: 'resend',
          restaurantId: activeRestaurantId!,
          invitationId,
          invitationRedirectUrl: `${window.location.origin}/accept-invitation`,
        }),
      onSuccess: invalidateAll,
    }),
    revokeInvitation: useMutation({
      mutationFn: (args: { invitationId: string; reason?: string }) =>
        manageStaffInvitationApi(requireClient(), supabaseEnv, {
          action: 'revoke',
          restaurantId: activeRestaurantId!,
          invitationId: args.invitationId,
          reason: args.reason,
        }),
      onSuccess: invalidateAll,
    }),
    upsertProfile: useMutation({
      mutationFn: (args: { userId: string; payload: Record<string, unknown> }) =>
        upsertStaffProfileRpc(requireClient(), activeRestaurantId!, args.userId, args.payload),
      onSuccess: invalidateAll,
    }),
    updateRole: useMutation({
      mutationFn: (args: { userId: string; role: UserRole }) =>
        updateStaffMemberRoleRpc(requireClient(), activeRestaurantId!, args.userId, args.role),
      onSuccess: invalidateAll,
    }),
    updateAvailability: useMutation({
      mutationFn: (args: {
        targetUserId: string;
        status: StaffAvailabilityStatus;
        note?: string;
      }) =>
        updateStaffAvailabilityRpc(
          requireClient(),
          activeRestaurantId!,
          args.targetUserId,
          args.status,
          args.note
        ),
      onSuccess: invalidateAll,
    }),
    assignTables: useMutation({
      mutationFn: (args: {
        tableIds: string[];
        waiterUserId: string | null;
        assignmentRole?: AssignmentRoleType;
        shiftAssignmentId?: string | null;
        notes?: string;
      }) =>
        assignStaffTablesRpc(
          requireClient(),
          activeRestaurantId!,
          args.tableIds,
          args.waiterUserId,
          args.assignmentRole,
          args.shiftAssignmentId,
          args.notes
        ),
      onSuccess: invalidateAll,
    }),
    assignSection: useMutation({
      mutationFn: (args: {
        sectionId: string;
        waiterUserId: string | null;
        assignmentRole?: AssignmentRoleType;
        applyToSectionTables?: boolean;
        notes?: string;
      }) =>
        assignStaffSectionRpc(
          requireClient(),
          activeRestaurantId!,
          args.sectionId,
          args.waiterUserId,
          args.assignmentRole,
          args.applyToSectionTables,
          args.notes
        ),
      onSuccess: invalidateAll,
    }),
    upsertShift: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        upsertStaffShiftRpc(requireClient(), activeRestaurantId!, payload),
      onSuccess: invalidateAll,
    }),
    assignShift: useMutation({
      mutationFn: (args: {
        shiftId: string;
        userId: string;
        shiftDate: string;
        department?: StaffDepartment;
        notes?: string;
      }) =>
        assignStaffShiftRpc(
          requireClient(),
          activeRestaurantId!,
          args.shiftId,
          args.userId,
          args.shiftDate,
          args.department,
          args.notes
        ),
      onSuccess: invalidateAll,
    }),
    cancelShiftAssignment: useMutation({
      mutationFn: (args: { assignmentId: string; reason?: string }) =>
        cancelShiftAssignmentRpc(
          requireClient(),
          activeRestaurantId!,
          args.assignmentId,
          args.reason
        ),
      onSuccess: invalidateAll,
    }),
    recordAttendance: useMutation({
      mutationFn: (args: {
        action: 'CHECK_IN' | 'BREAK_START' | 'BREAK_END' | 'CHECK_OUT';
        shiftAssignmentId?: string | null;
        notes?: string;
        targetUserId?: string;
      }) =>
        recordStaffAttendanceRpc(
          requireClient(),
          activeRestaurantId!,
          args.action,
          args.shiftAssignmentId,
          args.notes,
          args.targetUserId
        ),
      onSuccess: invalidateAll,
    }),
    correctAttendance: useMutation({
      mutationFn: (args: {
        attendanceId: string;
        checkInAt: string;
        checkOutAt: string | null;
        breakMinutes: number;
        reason: string;
      }) =>
        correctStaffAttendanceRpc(
          requireClient(),
          activeRestaurantId!,
          args.attendanceId,
          args.checkInAt,
          args.checkOutAt,
          args.breakMinutes,
          args.reason
        ),
      onSuccess: invalidateAll,
    }),
    transitionServiceRequest: useMutation({
      mutationFn: (args: {
        requestId: string;
        toStatus: 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' | 'CANCELLED';
        assignedStaffId?: string;
      }) =>
        transitionServiceRequestRpc(
          requireClient(),
          activeRestaurantId!,
          args.requestId,
          args.toStatus,
          args.assignedStaffId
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
    sendAnnouncement: useMutation({
      mutationFn: (args: { title: string; body: string; targetRoles?: UserRole[] | null }) =>
        sendManagerAnnouncementRpc(
          requireClient(),
          activeRestaurantId!,
          args.title,
          args.body,
          args.targetRoles
        ),
      onSuccess: invalidateAll,
    }),
    acknowledgeNotifications: useMutation({
      mutationFn: (notificationIds?: string[]) =>
        acknowledgeNotificationsRpc(requireClient(), activeRestaurantId!, notificationIds),
      onSuccess: invalidateAll,
    }),
    updateSettings: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        updateStaffSettingsRpc(requireClient(), activeRestaurantId!, payload),
      onSuccess: invalidateAll,
    }),
  };
}
