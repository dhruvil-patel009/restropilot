import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type { Json } from '@restropilot/types/database';
import type {
  OrderItemAddonSnapshot,
  OrderItemSnapshot,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryEntry,
  RestaurantOrderingSettings,
  ServiceRequestRecord,
  ServiceRequestStatus,
  ServiceRequestType,
  TableSessionRecord,
} from '@restropilot/types';
import { normalizeOrderingSettings } from '@restropilot/utils';
import type {
  OpenTableSessionFormValues,
  SubmitManualOrderValues,
  TransitionOrderStatusValues,
} from '@restropilot/validation';

function requireClient() {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase credentials are not configured in this environment.');
  }
  return client;
}

export interface OrderStudioTableRef {
  id: string;
  tableCode: string;
  displayName: string;
  capacity: number;
  status: string;
  floorId: string | null;
  floorName: string | null;
  sectionId: string | null;
  sectionName: string | null;
}

export interface OrderStudioStaffRef {
  userId: string;
  fullName: string;
  role: string;
}

export interface OrderStudioNotification {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface OrderStudioBundle {
  restaurant: {
    id: string;
    name: string;
    currency: string;
    timezone: string;
  };
  orderingSettings: RestaurantOrderingSettings;
  notificationPrefs: {
    soundEnabled: boolean;
    notifyNewOrder: boolean;
    notifyWaiterRequest: boolean;
    notifyFoodReady: boolean;
    notifyBillRequest: boolean;
  };
  floors: Array<{ id: string; name: string }>;
  sections: Array<{ id: string; floorId: string; name: string }>;
  tables: OrderStudioTableRef[];
  staffMembers: OrderStudioStaffRef[];
  sessions: TableSessionRecord[];
  orders: OrderRecord[];
  serviceRequests: ServiceRequestRecord[];
  notifications: OrderStudioNotification[];
}

export async function fetchOrderStudioBundle(restaurantId: string): Promise<OrderStudioBundle> {
  const client = requireClient();

  const [
    restRes,
    settingsRes,
    floorRes,
    sectionRes,
    tableRes,
    memberRes,
    sessionRes,
    orderRes,
    itemRes,
    addonRes,
    historyRes,
    requestRes,
    notifRes,
  ] = await Promise.all([
    client.from('restaurants').select('id, name, currency, timezone').eq('id', restaurantId).maybeSingle(),
    client
      .from('restaurant_settings')
      .select(
        'ordering_settings, dine_in_enabled, takeaway_enabled, allow_customer_self_order, require_waiter_approval, allow_call_waiter, allow_bill_request, allow_special_instructions, require_cancel_approval, default_prep_minutes, notify_new_order, notify_waiter_request, notify_food_ready, notify_bill_request, sound_enabled'
      )
      .eq('restaurant_id', restaurantId)
      .maybeSingle(),
    client
      .from('restaurant_floors')
      .select('id, name, display_order')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .order('display_order', { ascending: true }),
    client
      .from('restaurant_sections')
      .select('id, floor_id, name, display_order')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .order('display_order', { ascending: true }),
    client
      .from('restaurant_tables')
      .select('id, table_code, display_name, capacity, status, floor_id, floor_name, section_id')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('table_code', { ascending: true }),
    client
      .from('restaurant_members')
      .select('user_id, role')
      .eq('restaurant_id', restaurantId)
      .eq('is_active', true),
    client
      .from('table_sessions')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('opened_at', { ascending: false })
      .limit(120),
    client
      .from('orders')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(300),
    client
      .from('order_items')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: true })
      .limit(1200),
    client
      .from('order_item_addons')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: true })
      .limit(2000),
    client
      .from('order_status_history')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: true })
      .limit(1200),
    client
      .from('service_requests')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(200),
    client
      .from('notifications')
      .select('id, title, body, is_read, created_at')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

  if (restRes.error) throw new Error(restRes.error.message);
  if (!restRes.data) throw new Error('Restaurant record not found');
  if (sessionRes.error) throw new Error(sessionRes.error.message);
  if (orderRes.error) throw new Error(orderRes.error.message);
  if (itemRes.error) throw new Error(itemRes.error.message);
  if (addonRes.error) throw new Error(addonRes.error.message);
  if (historyRes.error) throw new Error(historyRes.error.message);
  if (requestRes.error) throw new Error(requestRes.error.message);

  const memberIds = Array.from(new Set((memberRes.data ?? []).map((m) => m.user_id)));
  const profileNameMap = new Map<string, string>();
  if (memberIds.length > 0) {
    const profRes = await client.from('profiles').select('id, full_name').in('id', memberIds);
    for (const p of profRes.data ?? []) {
      profileNameMap.set(p.id, p.full_name);
    }
  }

  const floorMap = new Map((floorRes.data ?? []).map((f) => [f.id, f.name]));
  const sectionMap = new Map((sectionRes.data ?? []).map((s) => [s.id, s.name]));

  const tables: OrderStudioTableRef[] = (tableRes.data ?? []).map((t) => ({
    id: t.id,
    tableCode: t.table_code,
    displayName: t.display_name,
    capacity: t.capacity,
    status: t.status,
    floorId: t.floor_id,
    floorName: t.floor_id ? (floorMap.get(t.floor_id) ?? t.floor_name) : t.floor_name,
    sectionId: t.section_id,
    sectionName: t.section_id ? (sectionMap.get(t.section_id) ?? null) : null,
  }));
  const tableMap = new Map(tables.map((t) => [t.id, t]));

  const staffMembers: OrderStudioStaffRef[] = (memberRes.data ?? []).map((m) => ({
    userId: m.user_id,
    fullName: profileNameMap.get(m.user_id) ?? 'Staff Member',
    role: m.role,
  }));

  const sessions: TableSessionRecord[] = (sessionRes.data ?? []).map((s) => {
    const tbl = tableMap.get(s.table_id);
    return {
      id: s.id,
      restaurantId: s.restaurant_id,
      tableId: s.table_id,
      tableCode: tbl?.tableCode,
      tableDisplayName: tbl?.displayName,
      floorName: tbl?.floorName ?? null,
      sectionName: tbl?.sectionName ?? null,
      sessionCode: s.session_code,
      openedBy: s.opened_by,
      openedByName: s.opened_by ? (profileNameMap.get(s.opened_by) ?? 'Staff') : 'Customer QR',
      assignedStaffId: s.assigned_staff_id,
      assignedStaffName: s.assigned_staff_id
        ? (profileNameMap.get(s.assigned_staff_id) ?? 'Staff')
        : null,
      guestCount: s.guest_count,
      status: s.status,
      activationPolicy: s.activation_policy,
      hasPin: Boolean(s.pin_hash),
      notes: s.notes,
      openedAt: s.opened_at,
      lastActivityAt: s.last_activity_at,
      closedAt: s.closed_at,
      closedBy: s.closed_by,
      version: s.version,
    };
  });
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));

  const addonsByItem = new Map<string, OrderItemAddonSnapshot[]>();
  for (const a of addonRes.data ?? []) {
    const list = addonsByItem.get(a.order_item_id) ?? [];
    list.push({
      id: a.id,
      addonId: a.addon_id,
      addonGroupId: a.addon_group_id,
      addonGroupNameSnapshot: a.addon_group_name_snapshot,
      addonNameSnapshot: a.addon_name_snapshot,
      pricePaiseSnapshot: a.price_paise_snapshot,
    });
    addonsByItem.set(a.order_item_id, list);
  }

  const itemsByOrder = new Map<string, OrderItemSnapshot[]>();
  for (const it of itemRes.data ?? []) {
    const list = itemsByOrder.get(it.order_id) ?? [];
    list.push({
      id: it.id,
      orderId: it.order_id,
      menuItemId: it.menu_item_id,
      variantId: it.variant_id,
      itemNameSnapshot: it.item_name_snapshot,
      variantNameSnapshot: it.variant_name_snapshot,
      unitBasePricePaise: it.unit_base_price_paise,
      addonsUnitTotalPaise: it.addons_unit_total_paise,
      unitPricePaise: it.unit_price_paise,
      quantity: it.quantity,
      lineTotalPaise: it.line_total_paise,
      specialInstructions: it.special_instructions,
      taxRateBpsSnapshot: it.tax_rate_bps_snapshot,
      categoryNameSnapshot: it.category_name_snapshot,
      prepTimeMinutesSnapshot: it.prep_time_minutes_snapshot,
      addons: addonsByItem.get(it.id) ?? [],
    });
    itemsByOrder.set(it.order_id, list);
  }

  const historyByOrder = new Map<string, OrderStatusHistoryEntry[]>();
  for (const h of historyRes.data ?? []) {
    const list = historyByOrder.get(h.order_id) ?? [];
    list.push({
      id: h.id,
      orderId: h.order_id,
      fromStatus: h.from_status,
      toStatus: h.to_status,
      changedBy: h.changed_by,
      changedByName: h.changed_by ? (profileNameMap.get(h.changed_by) ?? 'Staff') : null,
      actorType: h.actor_type as OrderStatusHistoryEntry['actorType'],
      source: h.source,
      reason: h.reason,
      createdAt: h.created_at,
    });
    historyByOrder.set(h.order_id, list);
  }

  const orders: OrderRecord[] = (orderRes.data ?? []).map((o) => {
    const tbl = tableMap.get(o.table_id);
    const sess = sessionMap.get(o.session_id);
    return {
      id: o.id,
      restaurantId: o.restaurant_id,
      sessionId: o.session_id,
      sessionCode: sess?.sessionCode ?? null,
      tableId: o.table_id,
      tableCode: tbl?.tableCode,
      tableDisplayName: tbl?.displayName ?? 'Table',
      floorId: tbl?.floorId ?? null,
      floorName: tbl?.floorName ?? null,
      sectionId: tbl?.sectionId ?? null,
      sectionName: tbl?.sectionName ?? null,
      orderNumber: o.order_number,
      source: o.source,
      status: o.status,
      currency: o.currency,
      subtotalPaise: o.subtotal_paise,
      estimatedTaxPaise: o.estimated_tax_paise,
      totalPaise: o.total_paise,
      customerInstructions: o.customer_instructions,
      staffNotes: o.staff_notes,
      placedBy: o.placed_by,
      placedByName: o.placed_by ? (profileNameMap.get(o.placed_by) ?? 'Staff') : null,
      acceptedBy: o.accepted_by,
      acceptedAt: o.accepted_at,
      rejectedBy: o.rejected_by,
      rejectedAt: o.rejected_at,
      rejectionReason: o.rejection_reason,
      cancelledBy: o.cancelled_by,
      cancelledAt: o.cancelled_at,
      cancellationReason: o.cancellation_reason,
      cancelledByActor: o.cancelled_by_actor as OrderRecord['cancelledByActor'],
      estimatedPrepMinutes: o.estimated_prep_minutes,
      version: o.version,
      createdAt: o.created_at,
      updatedAt: o.updated_at,
      items: itemsByOrder.get(o.id) ?? [],
      history: historyByOrder.get(o.id) ?? [],
    };
  });

  const serviceRequests: ServiceRequestRecord[] = (requestRes.data ?? []).map((r) => {
    const tbl = tableMap.get(r.table_id);
    const sess = sessionMap.get(r.session_id);
    return {
      id: r.id,
      restaurantId: r.restaurant_id,
      sessionId: r.session_id,
      sessionCode: sess?.sessionCode ?? null,
      tableId: r.table_id,
      tableCode: tbl?.tableCode,
      tableDisplayName: tbl?.displayName ?? 'Table',
      requestType: r.request_type as ServiceRequestType,
      status: r.status as ServiceRequestStatus,
      notes: r.notes,
      assignedStaffId: r.assigned_staff_id,
      acknowledgedBy: r.acknowledged_by,
      acknowledgedAt: r.acknowledged_at,
      resolvedBy: r.resolved_by,
      resolvedAt: r.resolved_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });

  const s = settingsRes.data;
  const orderingSettings = normalizeOrderingSettings(s?.ordering_settings, s);

  return {
    restaurant: restRes.data,
    orderingSettings,
    notificationPrefs: {
      soundEnabled: s?.sound_enabled ?? true,
      notifyNewOrder: s?.notify_new_order ?? true,
      notifyWaiterRequest: s?.notify_waiter_request ?? true,
      notifyFoodReady: s?.notify_food_ready ?? true,
      notifyBillRequest: s?.notify_bill_request ?? true,
    },
    floors: (floorRes.data ?? []).map((f) => ({ id: f.id, name: f.name })),
    sections: (sectionRes.data ?? []).map((sec) => ({
      id: sec.id,
      floorId: sec.floor_id,
      name: sec.name,
    })),
    tables,
    staffMembers,
    sessions,
    orders,
    serviceRequests,
    notifications: (notifRes.data ?? []).map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      isRead: n.is_read,
      createdAt: n.created_at,
    })),
  };
}

export async function openTableSession(
  restaurantId: string,
  values: OpenTableSessionFormValues
) {
  const client = requireClient();
  const { data, error } = await client.rpc('open_table_session', {
    p_restaurant_id: restaurantId,
    p_table_id: values.tableId,
    p_guest_count: values.guestCount,
    p_assigned_staff_id: values.assignedStaffId || undefined,
    p_pin: values.pin?.trim() || undefined,
    p_notes: values.notes?.trim() || undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateTableSessionPin(
  restaurantId: string,
  sessionId: string,
  pin: string | null,
  assignedStaffId?: string | null
) {
  const client = requireClient();
  const { data, error } = await client.rpc('update_table_session_pin', {
    p_restaurant_id: restaurantId,
    p_session_id: sessionId,
    p_pin: pin ?? undefined,
    p_assigned_staff_id: assignedStaffId ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function closeTableSession(
  restaurantId: string,
  sessionId: string,
  releaseStatus: 'AVAILABLE' | 'CLEANING' = 'CLEANING',
  notes?: string
) {
  const client = requireClient();
  const { data, error } = await client.rpc('close_table_session', {
    p_restaurant_id: restaurantId,
    p_session_id: sessionId,
    p_release_table_status: releaseStatus,
    p_notes: notes?.trim() || undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function submitManualOrder(
  restaurantId: string,
  values: SubmitManualOrderValues
) {
  const client = requireClient();
  const { data, error } = await client.rpc('submit_manual_order', {
    p_restaurant_id: restaurantId,
    p_table_id: values.tableId,
    p_session_id: values.sessionId || undefined,
    p_guest_count: values.guestCount,
    p_items: values.items as unknown as Json,
    p_customer_instructions: values.customerInstructions?.trim() || undefined,
    p_staff_notes: values.staffNotes?.trim() || undefined,
    p_idempotency_key: values.idempotencyKey,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function transitionOrderStatus(
  restaurantId: string,
  values: TransitionOrderStatusValues
) {
  const client = requireClient();
  const { data, error } = await client.rpc('transition_order_status', {
    p_restaurant_id: restaurantId,
    p_order_id: values.orderId,
    p_to_status: values.toStatus as OrderStatus,
    p_expected_version: values.expectedVersion ?? undefined,
    p_reason: values.reason?.trim() || undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function transitionServiceRequest(
  restaurantId: string,
  requestId: string,
  toStatus: 'ACKNOWLEDGED' | 'RESOLVED' | 'CANCELLED',
  assignedStaffId?: string | null
) {
  const client = requireClient();
  const { data, error } = await client.rpc('transition_service_request', {
    p_restaurant_id: restaurantId,
    p_request_id: requestId,
    p_to_status: toStatus,
    p_assigned_staff_id: assignedStaffId ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function markRestaurantNotificationsRead(
  restaurantId: string,
  notificationIds?: string[]
) {
  const client = requireClient();
  const { data, error } = await client.rpc('mark_notifications_read', {
    p_restaurant_id: restaurantId,
    p_notification_ids: notificationIds ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}
