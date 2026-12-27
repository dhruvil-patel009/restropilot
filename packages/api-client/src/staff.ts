import type { SupabaseEnvConfig } from '@restropilot/config';
import type {
  AssignmentRoleType,
  KitchenReadyDeliveryItem,
  OperationalWaiterSummary,
  StaffActivityLogRecord,
  StaffAttendanceRecord,
  StaffAvailabilityStatus,
  StaffDepartment,
  StaffInvitationRecord,
  StaffProfileRecord,
  StaffSectionAssignmentRecord,
  StaffSettingsRecord,
  StaffShiftAssignmentRecord,
  StaffShiftTemplate,
  StaffTableAssignmentRecord,
  UserRole,
} from '@restropilot/types';
import type { RestroPilotSupabaseClient } from './index';

export interface StaffCommandBundle {
  restaurant: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    timezone: string;
  };
  profiles: StaffProfileRecord[];
  invitations: StaffInvitationRecord[];
  shifts: StaffShiftTemplate[];
  shiftAssignments: StaffShiftAssignmentRecord[];
  attendance: StaffAttendanceRecord[];
  tableAssignments: StaffTableAssignmentRecord[];
  sectionAssignments: StaffSectionAssignmentRecord[];
  activityLogs: StaffActivityLogRecord[];
  settings: StaffSettingsRecord;
  floors: Array<{ id: string; name: string }>;
  sections: Array<{ id: string; floorId: string; name: string; colorHex: string }>;
  tables: Array<{
    id: string;
    tableCode: string;
    displayName: string;
    floorId: string | null;
    sectionId: string | null;
    capacity: number;
    status: string;
    shape: string;
    positionX: number;
    positionY: number;
    width: number;
    height: number;
    rotationDeg: number;
  }>;
  stations: Array<{ id: string; name: string; code: string }>;
  readyDeliveryItems: KitchenReadyDeliveryItem[];
  pendingServiceRequestsCount: number;
  activeSessionsCount: number;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    placedBy: string | null;
    acceptedBy: string | null;
    createdAt: string;
  }>;
  serviceRequests: Array<{
    id: string;
    tableId: string;
    requestType: string;
    status: string;
    assignedStaffId: string | null;
    acknowledgedBy: string | null;
    acknowledgedAt: string | null;
    resolvedBy: string | null;
    resolvedAt: string | null;
    createdAt: string;
  }>;
}

export async function fetchStaffCommandBundle(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  options?: { includeHrPrivate?: boolean; includeActivity?: boolean }
): Promise<StaffCommandBundle> {
  const [
    restRes,
    membersRes,
    profilesRes,
    invRes,
    shiftsRes,
    shiftAssignRes,
    attRes,
    tblAssignRes,
    secAssignRes,
    actRes,
    settingsRes,
    floorRes,
    sectionRes,
    tableRes,
    stationRes,
    readyKtiRes,
    orderRes,
    reqRes,
    sessRes,
  ] = await Promise.all([
    client
      .from('restaurants')
      .select('id, name, slug, currency, timezone')
      .eq('id', restaurantId)
      .maybeSingle(),
    client
      .from('restaurant_members')
      .select('id, user_id, role, is_active, created_at, updated_at')
      .eq('restaurant_id', restaurantId),
    client
      .from('staff_profiles')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('display_name', { ascending: true }),
    options?.includeHrPrivate === false
      ? Promise.resolve({ data: [], error: null })
      : client
          .from('restaurant_invitations')
          .select('*')
          .eq('restaurant_id', restaurantId)
          .order('created_at', { ascending: false })
          .limit(100),
    client
      .from('staff_shifts')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .order('start_time', { ascending: true }),
    client
      .from('staff_shift_assignments')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('starts_at_utc', { ascending: true })
      .limit(400),
    client
      .from('staff_attendance')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('check_in_at', { ascending: false })
      .limit(300),
    client
      .from('staff_table_assignments')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(500),
    client
      .from('staff_section_assignments')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(200),
    options?.includeActivity === false
      ? Promise.resolve({ data: [], error: null })
      : client
          .from('staff_activity_logs')
          .select('*')
          .eq('restaurant_id', restaurantId)
          .order('created_at', { ascending: false })
          .limit(200),
    client
      .from('staff_settings')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .maybeSingle(),
    client
      .from('restaurant_floors')
      .select('id, name')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .order('display_order', { ascending: true }),
    client
      .from('restaurant_sections')
      .select('id, floor_id, name, color_hex')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .order('display_order', { ascending: true }),
    client
      .from('restaurant_tables')
      .select(
        'id, table_code, display_name, floor_id, section_id, capacity, status, shape, position_x, position_y, width, height, rotation_deg'
      )
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .eq('is_active', true)
      .order('display_order', { ascending: true }),
    client
      .from('kitchen_stations')
      .select('id, name, code')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .eq('is_active', true),
    client
      .from('kitchen_ticket_items')
      .select(
        'id, ticket_id, order_id, item_name_snapshot, variant_name_snapshot, special_instructions, allergens_snapshot, ordered_quantity, ready_quantity, served_quantity, ready_at'
      )
      .eq('restaurant_id', restaurantId)
      .gt('ready_quantity', 0)
      .order('ready_at', { ascending: true })
      .limit(200),
    client
      .from('orders')
      .select('id, order_number, table_id, session_id, status, placed_by, accepted_by, created_at')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(300),
    client
      .from('service_requests')
      .select(
        'id, table_id, request_type, status, assigned_staff_id, acknowledged_by, acknowledged_at, resolved_by, resolved_at, created_at'
      )
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(300),
    client
      .from('table_sessions')
      .select('id, table_id, assigned_staff_id')
      .eq('restaurant_id', restaurantId)
      .in('status', ['ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING']),
  ]);

  if (restRes.error || !restRes.data) {
    throw new Error(restRes.error?.message ?? 'Restaurant workspace unavailable');
  }

  const memberIds = Array.from(new Set((membersRes.data ?? []).map((m) => m.user_id)));
  const profUserRes =
    memberIds.length > 0 && options?.includeHrPrivate !== false
      ? await client.from('profiles').select('id, email, full_name').in('id', memberIds)
      : { data: [] as Array<{ id: string; email: string | null; full_name: string }> };

  const userAuthMeta = new Map(
    (profUserRes.data ?? []).map((p) => [p.id, { email: p.email, fullName: p.full_name }])
  );
  const memberByUser = new Map((membersRes.data ?? []).map((m) => [m.user_id, m]));

  const profiles: StaffProfileRecord[] = (profilesRes.data ?? []).map((sp) => {
    const mem = memberByUser.get(sp.user_id);
    const meta = userAuthMeta.get(sp.user_id);
    return {
      id: sp.id,
      restaurantId: sp.restaurant_id,
      userId: sp.user_id,
      membershipId: mem?.id ?? sp.id,
      email: meta?.email ?? null,
      role: (mem?.role ?? 'WAITER') as UserRole,
      isMembershipActive: mem?.is_active ?? sp.employment_status === 'ACTIVE',
      employeeCode: sp.employee_code,
      displayName: sp.display_name || meta?.fullName || 'Team Member',
      phone: sp.phone,
      avatarPath: sp.avatar_path,
      department: sp.department as StaffDepartment,
      jobTitle: sp.job_title,
      joiningDate: sp.joining_date,
      employmentStatus: sp.employment_status,
      availabilityStatus: sp.availability_status as StaffAvailabilityStatus,
      availabilityNote: sp.availability_note,
      availabilityUpdatedAt: sp.availability_updated_at,
      defaultStationId: sp.default_station_id,
      defaultSectionId: sp.default_section_id,
      preferredLanguage: (sp.preferred_language === 'hi' || sp.preferred_language === 'gu'
        ? sp.preferred_language
        : 'en') as 'en' | 'hi' | 'gu',
      version: sp.version,
      createdAt: sp.created_at,
      updatedAt: sp.updated_at,
    };
  });

  const nameByUser = new Map(profiles.map((p) => [p.userId, p.displayName]));
  const deptByUser = new Map(profiles.map((p) => [p.userId, p.department]));
  const shiftMap = new Map((shiftsRes.data ?? []).map((s) => [s.id, s]));

  const invitations: StaffInvitationRecord[] = (invRes.data ?? []).map((inv) => ({
    id: inv.id,
    restaurantId: inv.restaurant_id,
    email: inv.email,
    recipientName: inv.recipient_name,
    intendedRole: inv.intended_role as UserRole,
    department: inv.department as StaffDepartment,
    jobTitle: inv.job_title,
    employeeCodeDraft: inv.employee_code_draft,
    phone: inv.phone,
    invitationNotes: inv.invitation_notes,
    status: inv.status,
    deliveryStatus: inv.delivery_status,
    deliveryAttemptCount: inv.delivery_attempt_count,
    lastDeliveryAttemptAt: inv.last_delivery_attempt_at,
    deliveryError: inv.delivery_error,
    expiresAt: inv.expires_at,
    acceptedAt: inv.accepted_at,
    revokedAt: inv.revoked_at,
    revokeReason: inv.revoke_reason,
    createdAt: inv.created_at,
  }));

  const shifts: StaffShiftTemplate[] = (shiftsRes.data ?? []).map((s) => ({
    id: s.id,
    restaurantId: s.restaurant_id,
    shiftName: s.shift_name,
    shiftType: s.shift_type,
    startTime: s.start_time.slice(0, 5),
    endTime: s.end_time.slice(0, 5),
    breakMinutes: s.break_minutes,
    isOvernight: s.is_overnight,
    daysOfWeek: s.days_of_week,
    colorHex: s.color_hex,
    notes: s.notes,
    isActive: s.is_active,
    deletedAt: s.deleted_at,
    createdAt: s.created_at,
    updatedAt: s.updated_at,
  }));

  const shiftAssignments: StaffShiftAssignmentRecord[] = (shiftAssignRes.data ?? []).map((a) => {
    const sh = shiftMap.get(a.shift_id);
    return {
      id: a.id,
      restaurantId: a.restaurant_id,
      shiftId: a.shift_id,
      shiftName: sh?.shift_name,
      shiftType: sh?.shift_type,
      startTime: sh?.start_time?.slice(0, 5),
      endTime: sh?.end_time?.slice(0, 5),
      colorHex: sh?.color_hex,
      userId: a.user_id,
      staffName: nameByUser.get(a.user_id) ?? 'Staff',
      shiftDate: a.shift_date,
      department: a.department as StaffDepartment,
      startsAtUtc: a.starts_at_utc,
      endsAtUtc: a.ends_at_utc,
      isOvernight: a.is_overnight,
      plannedBreakMinutes: a.planned_break_minutes,
      status: a.status,
      notes: a.notes,
      assignedBy: a.assigned_by,
      createdAt: a.created_at,
      updatedAt: a.updated_at,
    };
  });

  const attendance: StaffAttendanceRecord[] = (attRes.data ?? []).map((att) => ({
    id: att.id,
    restaurantId: att.restaurant_id,
    userId: att.user_id,
    staffName: nameByUser.get(att.user_id) ?? 'Staff',
    department: deptByUser.get(att.user_id),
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

  const tableAssignments: StaffTableAssignmentRecord[] = (tblAssignRes.data ?? []).map((ta) => ({
    id: ta.id,
    restaurantId: ta.restaurant_id,
    tableId: ta.table_id,
    userId: ta.user_id,
    staffName: nameByUser.get(ta.user_id) ?? 'Waiter',
    assignmentRole: ta.assignment_role as AssignmentRoleType,
    shiftAssignmentId: ta.shift_assignment_id,
    effectiveFrom: ta.effective_from,
    effectiveUntil: ta.effective_until,
    isActive: ta.is_active,
    notes: ta.notes,
    assignedBy: ta.assigned_by,
    unassignedBy: ta.unassigned_by,
    unassignedAt: ta.unassigned_at,
    createdAt: ta.created_at,
    updatedAt: ta.updated_at,
  }));

  const sectionAssignments: StaffSectionAssignmentRecord[] = (secAssignRes.data ?? []).map(
    (sa) => ({
      id: sa.id,
      restaurantId: sa.restaurant_id,
      floorId: sa.floor_id,
      sectionId: sa.section_id,
      userId: sa.user_id,
      staffName: nameByUser.get(sa.user_id) ?? 'Waiter',
      assignmentRole: sa.assignment_role as AssignmentRoleType,
      shiftAssignmentId: sa.shift_assignment_id,
      effectiveFrom: sa.effective_from,
      effectiveUntil: sa.effective_until,
      isActive: sa.is_active,
      notes: sa.notes,
      assignedBy: sa.assigned_by,
      unassignedBy: sa.unassigned_by,
      unassignedAt: sa.unassigned_at,
      createdAt: sa.created_at,
      updatedAt: sa.updated_at,
    })
  );

  const activityLogs: StaffActivityLogRecord[] = (actRes.data ?? []).map((act) => ({
    id: act.id,
    restaurantId: act.restaurant_id,
    userId: act.user_id,
    staffName: act.user_id ? (nameByUser.get(act.user_id) ?? null) : null,
    actorUserId: act.actor_user_id,
    actorName: act.actor_user_id ? (nameByUser.get(act.actor_user_id) ?? null) : null,
    activityType: act.activity_type,
    entityType: act.entity_type,
    entityId: act.entity_id,
    summary: act.summary,
    metadata:
      act.metadata && typeof act.metadata === 'object' && !Array.isArray(act.metadata)
        ? (act.metadata as Record<string, unknown>)
        : {},
    createdAt: act.created_at,
  }));

  const tables = (tableRes.data ?? []).map((t, idx) => ({
    id: t.id,
    tableCode: t.table_code,
    displayName: t.display_name,
    floorId: t.floor_id,
    sectionId: t.section_id,
    capacity: t.capacity,
    status: t.status,
    shape: t.shape,
    positionX: t.position_x ?? 60 + (idx % 4) * 160,
    positionY: t.position_y ?? 60 + Math.floor(idx / 4) * 130,
    width: t.width ?? 110,
    height: t.height ?? 85,
    rotationDeg: t.rotation_deg ?? 0,
  }));

  const tableMap = new Map(tables.map((t) => [t.id, t]));
  const orderMap = new Map((orderRes.data ?? []).map((o) => [o.id, o]));
  const primaryWaiterByTable = new Map(
    tableAssignments
      .filter((ta) => ta.isActive && ta.assignmentRole === 'PRIMARY')
      .map((ta) => [ta.tableId, ta.userId])
  );

  // Also load ticket numbers/station names cleanly if ready items exist
  const ticketIds = Array.from(new Set((readyKtiRes.data ?? []).map((r) => r.ticket_id)));
  const ticketRes =
    ticketIds.length > 0
      ? await client
          .from('kitchen_tickets')
          .select('id, ticket_number, station_name_snapshot, status')
          .in('id', ticketIds)
      : { data: [] as Array<{ id: string; ticket_number: string; station_name_snapshot: string; status: string }> };
  const ticketMap = new Map((ticketRes.data ?? []).map((t) => [t.id, t]));

  const readyDeliveryItems: KitchenReadyDeliveryItem[] = (readyKtiRes.data ?? [])
    .filter((kti) => kti.ready_quantity > (kti.served_quantity ?? 0))
    .map((kti) => {
      const ord = orderMap.get(kti.order_id);
      const tbl = ord ? tableMap.get(ord.table_id) : undefined;
      const kt = ticketMap.get(kti.ticket_id);
      const servedQty = kti.served_quantity ?? 0;
      return {
        ticketItemId: kti.id,
        ticketId: kti.ticket_id,
        ticketNumber: kt?.ticket_number ?? 'KOT',
        orderId: kti.order_id,
        orderNumber: ord?.order_number ?? 'ORD',
        tableId: ord?.table_id ?? '',
        tableDisplayName: tbl?.displayName ?? 'Table',
        stationName: kt?.station_name_snapshot ?? 'Kitchen',
        assignedWaiterId: ord ? (primaryWaiterByTable.get(ord.table_id) ?? null) : null,
        itemName: kti.item_name_snapshot,
        variantName: kti.variant_name_snapshot,
        specialInstructions: kti.special_instructions,
        allergens: kti.allergens_snapshot,
        orderedQuantity: kti.ordered_quantity,
        readyQuantity: kti.ready_quantity,
        servedQuantity: servedQty,
        pendingDeliveryQuantity: Math.max(0, kti.ready_quantity - servedQty),
        readyAt: kti.ready_at,
      };
    })
    .filter((d) => d.pendingDeliveryQuantity > 0);

  const st = settingsRes.data;
  const settings: StaffSettingsRecord = {
    id: st?.id ?? null,
    restaurantId,
    autoRouteRequestsToAssignedWaiter: st?.auto_route_requests_to_assigned_waiter ?? true,
    fallbackUnassignedToManagers: st?.fallback_unassigned_to_managers ?? true,
    allowWaiterSelfAvailability: st?.allow_waiter_self_availability ?? true,
    allowStaffSelfCheckIn: st?.allow_staff_self_check_in ?? true,
    allowMultiPrimaryTableAssignment: st?.allow_multi_primary_table_assignment ?? false,
    defaultShiftHours: st?.default_shift_hours ?? 8,
    breakGraceMinutes: st?.break_grace_minutes ?? 15,
    soundAlertsWaiterEnabled: st?.sound_alerts_waiter_enabled ?? true,
    waiterThemePreference: (st?.waiter_theme_preference ??
      'system') as StaffSettingsRecord['waiterThemePreference'],
    version: st?.version ?? 1,
  };

  return {
    restaurant: restRes.data,
    profiles,
    invitations,
    shifts,
    shiftAssignments,
    attendance,
    tableAssignments,
    sectionAssignments,
    activityLogs,
    settings,
    floors: floorRes.data ?? [],
    sections: (sectionRes.data ?? []).map((sec) => ({
      id: sec.id,
      floorId: sec.floor_id,
      name: sec.name,
      colorHex: sec.color_hex,
    })),
    tables,
    stations: stationRes.data ?? [],
    readyDeliveryItems,
    pendingServiceRequestsCount: (reqRes.data ?? []).filter(
      (r) => r.status === 'PENDING' || r.status === 'ACKNOWLEDGED' || r.status === 'IN_PROGRESS'
    ).length,
    activeSessionsCount: (sessRes.data ?? []).length,
    recentOrders: (orderRes.data ?? []).map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      placedBy: o.placed_by,
      acceptedBy: o.accepted_by,
      createdAt: o.created_at,
    })),
    serviceRequests: (reqRes.data ?? []).map((r) => ({
      id: r.id,
      tableId: r.table_id,
      requestType: r.request_type,
      status: r.status,
      assignedStaffId: r.assigned_staff_id,
      acknowledgedBy: r.acknowledged_by,
      acknowledgedAt: r.acknowledged_at,
      resolvedBy: r.resolved_by,
      resolvedAt: r.resolved_at,
      createdAt: r.created_at,
    })),
  };
}

export async function fetchOperationalWaiterRosterRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string
): Promise<OperationalWaiterSummary[]> {
  const { data, error } = await client.rpc('get_operational_waiter_roster', {
    p_restaurant_id: restaurantId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    userId: row.user_id,
    displayName: row.display_name,
    role: row.role as UserRole,
    department: row.department as StaffDepartment,
    availabilityStatus: row.availability_status as StaffAvailabilityStatus,
    activeTableCount: Number(row.active_table_count ?? 0),
  }));
}

export async function manageStaffInvitationApi(
  client: RestroPilotSupabaseClient,
  env: SupabaseEnvConfig,
  payload:
    | {
        action: 'invite';
        restaurantId: string;
        email: string;
        recipientName: string;
        intendedRole: Exclude<UserRole, 'SUPER_ADMIN' | 'CUSTOMER'>;
        department: StaffDepartment;
        jobTitle?: string;
        employeeCodeDraft?: string;
        phone?: string;
        invitationNotes?: string;
        invitationRedirectUrl?: string;
      }
    | {
        action: 'resend';
        restaurantId: string;
        invitationId: string;
        invitationRedirectUrl?: string;
      }
    | {
        action: 'revoke';
        restaurantId: string;
        invitationId: string;
        reason?: string;
      }
): Promise<Record<string, unknown>> {
  if (!env.isConfigured) {
    throw new Error('Supabase configuration required to manage invitations.');
  }
  const { data: sessionData } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new Error('Authenticated session required.');
  }

  const endpoint = `${env.url.replace(/\/+$/, '')}/functions/v1/manage-staff-invitation`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.publishableKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof json.error === 'string' ? json.error : 'Staff invitation action failed');
  }
  return json;
}

export async function upsertStaffProfileRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  userId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('upsert_staff_profile', {
    p_restaurant_id: restaurantId,
    p_user_id: userId,
    p_payload: payload as never,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateStaffMemberRoleRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  userId: string,
  newRole: UserRole
) {
  const { data, error } = await client.rpc('update_staff_member_role', {
    p_restaurant_id: restaurantId,
    p_user_id: userId,
    p_new_role: newRole,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateStaffAvailabilityRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  targetUserId: string,
  status: StaffAvailabilityStatus,
  note?: string
) {
  const { data, error } = await client.rpc('update_staff_availability', {
    p_restaurant_id: restaurantId,
    p_target_user_id: targetUserId,
    p_status: status,
    p_note: note,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function assignStaffTablesRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  tableIds: string[],
  waiterUserId: string | null,
  assignmentRole: AssignmentRoleType = 'PRIMARY',
  shiftAssignmentId?: string | null,
  notes?: string
) {
  const { data, error } = await client.rpc('assign_staff_tables', {
    p_restaurant_id: restaurantId,
    p_table_ids: tableIds,
    p_waiter_user_id: waiterUserId ?? undefined,
    p_assignment_role: assignmentRole,
    p_shift_assignment_id: shiftAssignmentId ?? undefined,
    p_notes: notes,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function assignStaffSectionRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  sectionId: string,
  waiterUserId: string | null,
  assignmentRole: AssignmentRoleType = 'PRIMARY',
  applyToSectionTables = true,
  notes?: string
) {
  const { data, error } = await client.rpc('assign_staff_section', {
    p_restaurant_id: restaurantId,
    p_section_id: sectionId,
    p_waiter_user_id: waiterUserId ?? undefined,
    p_assignment_role: assignmentRole,
    p_apply_to_section_tables: applyToSectionTables,
    p_notes: notes,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertStaffShiftRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('upsert_staff_shift', {
    p_restaurant_id: restaurantId,
    p_payload: payload as never,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function assignStaffShiftRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  shiftId: string,
  userId: string,
  shiftDate: string,
  department?: StaffDepartment,
  notes?: string
) {
  const { data, error } = await client.rpc('assign_staff_shift', {
    p_restaurant_id: restaurantId,
    p_shift_id: shiftId,
    p_user_id: userId,
    p_shift_date: shiftDate,
    p_department: department,
    p_notes: notes,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function cancelShiftAssignmentRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  assignmentId: string,
  reason?: string
) {
  const { data, error } = await client.rpc('cancel_shift_assignment', {
    p_restaurant_id: restaurantId,
    p_assignment_id: assignmentId,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function recordStaffAttendanceRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  action: 'CHECK_IN' | 'BREAK_START' | 'BREAK_END' | 'CHECK_OUT',
  shiftAssignmentId?: string | null,
  notes?: string,
  targetUserId?: string
) {
  const { data, error } = await client.rpc('record_staff_attendance', {
    p_restaurant_id: restaurantId,
    p_action: action,
    p_shift_assignment_id: shiftAssignmentId ?? undefined,
    p_notes: notes,
    p_target_user_id: targetUserId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function correctStaffAttendanceRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  attendanceId: string,
  checkInAt: string,
  checkOutAt: string | null,
  breakMinutes: number,
  reason: string
) {
  const { data, error } = await client.rpc('correct_staff_attendance', {
    p_restaurant_id: restaurantId,
    p_attendance_id: attendanceId,
    p_check_in_at: checkInAt,
    p_check_out_at: checkOutAt ?? undefined,
    p_break_minutes: breakMinutes,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function confirmKitchenFoodDeliveryRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  orderId: string,
  ticketItemId?: string | null,
  serveQuantity?: number | null,
  notes?: string
) {
  const { data, error } = await client.rpc('confirm_kitchen_food_delivery', {
    p_restaurant_id: restaurantId,
    p_order_id: orderId,
    p_ticket_item_id: ticketItemId ?? undefined,
    p_serve_quantity: serveQuantity ?? undefined,
    p_notes: notes,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function sendManagerAnnouncementRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  title: string,
  body: string,
  targetRoles?: UserRole[] | null
) {
  const { data, error } = await client.rpc('send_manager_announcement', {
    p_restaurant_id: restaurantId,
    p_title: title,
    p_body: body,
    p_target_roles: targetRoles ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function acknowledgeNotificationsRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  notificationIds?: string[]
) {
  const { data, error } = await client.rpc('acknowledge_notifications', {
    p_restaurant_id: restaurantId,
    p_notification_ids: notificationIds,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function transitionServiceRequestRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  requestId: string,
  toStatus: 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' | 'CANCELLED',
  assignedStaffId?: string | null
) {
  const { data, error } = await client.rpc('transition_service_request', {
    p_restaurant_id: restaurantId,
    p_request_id: requestId,
    p_to_status: toStatus,
    p_assigned_staff_id: assignedStaffId ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateStaffSettingsRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('update_staff_settings', {
    p_restaurant_id: restaurantId,
    p_payload: payload as never,
  });
  if (error) throw new Error(error.message);
  return data;
}
