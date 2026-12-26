import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type { Json } from '@restropilot/types/database';
import type {
  MenuAddonGroup,
  MenuCategory,
  MenuItem,
  MenuItemAddonGroupLink,
  MenuItemVariant,
  OrderItemAddonSnapshot,
  OrderItemSnapshot,
  OrderRecord,
  OrderStatus,
  RestaurantTableRecord,
  ServiceRequestRecord,
  ServiceRequestStatus,
  ServiceRequestType,
  TableSessionRecord,
} from '@restropilot/types';
import { calculateSessionOrderTotals } from '@restropilot/utils';

function getClient() {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase credentials are not configured in this environment.');
  }
  return client;
}

export interface WaiterWorkspaceBundle {
  restaurant: {
    id: string;
    name: string;
    currency: string;
    timezone: string;
    soundEnabled: boolean;
  };
  tables: Array<Pick<RestaurantTableRecord, 'id' | 'tableCode' | 'displayName' | 'capacity' | 'status' | 'floorName'>>;
  sessions: Array<TableSessionRecord & { totalPaise: number; orderCount: number }>;
  orders: OrderRecord[];
  serviceRequests: ServiceRequestRecord[];
  notifications: Array<{ id: string; title: string; body: string; isRead: boolean; createdAt: string }>;
  categories: Array<Pick<MenuCategory, 'id' | 'name' | 'sortOrder'>>;
  items: Array<
    Pick<
      MenuItem,
      | 'id'
      | 'categoryId'
      | 'name'
      | 'basePricePaise'
      | 'promoPricePaise'
      | 'availabilityStatus'
      | 'variants'
      | 'addonGroupLinks'
    >
  >;
  addonGroups: MenuAddonGroup[];
}

export async function fetchWaiterWorkspaceBundle(
  restaurantId: string
): Promise<WaiterWorkspaceBundle> {
  const client = getClient();
  const [
    restRes,
    settingsRes,
    tableRes,
    sessionRes,
    orderRes,
    itemRes,
    addonSnapRes,
    reqRes,
    notifRes,
    catRes,
    menuItemRes,
    variantRes,
    groupRes,
    addonRes,
    itemGroupRes,
  ] = await Promise.all([
    client.from('restaurants').select('id, name, currency, timezone').eq('id', restaurantId).maybeSingle(),
    client
      .from('restaurant_settings')
      .select('sound_enabled, ordering_settings')
      .eq('restaurant_id', restaurantId)
      .maybeSingle(),
    client
      .from('restaurant_tables')
      .select('id, table_code, display_name, capacity, status, floor_name')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .eq('is_active', true)
      .order('display_order', { ascending: true }),
    client
      .from('table_sessions')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .in('status', ['ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING'])
      .order('opened_at', { ascending: false }),
    client
      .from('orders')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(120),
    client.from('order_items').select('*').eq('restaurant_id', restaurantId).limit(500),
    client.from('order_item_addons').select('*').eq('restaurant_id', restaurantId).limit(800),
    client
      .from('service_requests')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .in('status', ['PENDING', 'ACKNOWLEDGED'])
      .order('created_at', { ascending: false }),
    client
      .from('notifications')
      .select('id, title, body, is_read, created_at')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(25),
    client
      .from('menu_categories')
      .select('id, name, sort_order')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    client
      .from('menu_items')
      .select('id, category_id, name, base_price_paise, promo_price_paise, availability_status')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .eq('availability_status', 'AVAILABLE')
      .order('sort_order', { ascending: true }),
    client
      .from('menu_item_variants')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('is_available', true)
      .order('sort_order', { ascending: true }),
    client
      .from('menu_addon_groups')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .eq('is_active', true),
    client
      .from('menu_addons')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .eq('is_available', true)
      .order('sort_order', { ascending: true }),
    client.from('menu_item_addon_groups').select('*').eq('restaurant_id', restaurantId),
  ]);

  if (restRes.error || !restRes.data) {
    throw new Error(restRes.error?.message ?? 'Restaurant not found');
  }

  const tables = (tableRes.data ?? []).map((t) => ({
    id: t.id,
    tableCode: t.table_code,
    displayName: t.display_name,
    capacity: t.capacity,
    status: t.status,
    floorName: t.floor_name,
  }));
  const tableMap = new Map(tables.map((t) => [t.id, t]));

  const addonsByOrderItem = new Map<string, OrderItemAddonSnapshot[]>();
  for (const a of addonSnapRes.data ?? []) {
    const list = addonsByOrderItem.get(a.order_item_id) ?? [];
    list.push({
      id: a.id,
      addonId: a.addon_id,
      addonGroupId: a.addon_group_id,
      addonGroupNameSnapshot: a.addon_group_name_snapshot,
      addonNameSnapshot: a.addon_name_snapshot,
      pricePaiseSnapshot: a.price_paise_snapshot,
    });
    addonsByOrderItem.set(a.order_item_id, list);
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
      addons: addonsByOrderItem.get(it.id) ?? [],
    });
    itemsByOrder.set(it.order_id, list);
  }

  const orders: OrderRecord[] = (orderRes.data ?? []).map((o) => {
    const tbl = tableMap.get(o.table_id);
    return {
      id: o.id,
      restaurantId: o.restaurant_id,
      sessionId: o.session_id,
      sessionCode: null,
      tableId: o.table_id,
      tableCode: tbl?.tableCode,
      tableDisplayName: tbl?.displayName ?? 'Table',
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
      history: [],
    };
  });

  const sessions = (sessionRes.data ?? []).map((s) => {
    const tbl = tableMap.get(s.table_id);
    const sessOrders = orders.filter((o) => o.sessionId === s.id);
    const agg = calculateSessionOrderTotals(sessOrders);
    return {
      id: s.id,
      restaurantId: s.restaurant_id,
      tableId: s.table_id,
      tableCode: tbl?.tableCode,
      tableDisplayName: tbl?.displayName,
      floorName: tbl?.floorName ?? null,
      sectionName: null,
      sessionCode: s.session_code,
      openedBy: s.opened_by,
      assignedStaffId: s.assigned_staff_id,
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
      totalPaise: agg.totalPaise,
      orderCount: agg.activeOrderCount,
    };
  });

  const serviceRequests: ServiceRequestRecord[] = (reqRes.data ?? []).map((r) => {
    const tbl = tableMap.get(r.table_id);
    return {
      id: r.id,
      restaurantId: r.restaurant_id,
      sessionId: r.session_id,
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

  const variantsByItem = new Map<string, MenuItemVariant[]>();
  for (const v of variantRes.data ?? []) {
    const list = variantsByItem.get(v.menu_item_id) ?? [];
    list.push({
      id: v.id,
      restaurantId: v.restaurant_id,
      menuItemId: v.menu_item_id,
      name: v.name,
      pricePaise: v.price_paise,
      isAvailable: v.is_available,
      sortOrder: v.sort_order,
      isDefault: v.is_default,
      skuCode: v.sku_code,
    });
    variantsByItem.set(v.menu_item_id, list);
  }

  const linksByItem = new Map<string, MenuItemAddonGroupLink[]>();
  for (const lnk of itemGroupRes.data ?? []) {
    const list = linksByItem.get(lnk.menu_item_id) ?? [];
    list.push({
      id: lnk.id,
      addonGroupId: lnk.addon_group_id,
      sortOrder: lnk.sort_order,
      isRequiredOverride: lnk.is_required_override,
      minSelectionsOverride: lnk.min_selections_override,
      maxSelectionsOverride: lnk.max_selections_override,
    });
    linksByItem.set(lnk.menu_item_id, list);
  }

  const addonsByGroup = new Map<string, MenuAddonGroup['addons']>();
  for (const a of addonRes.data ?? []) {
    const list = addonsByGroup.get(a.addon_group_id) ?? [];
    list.push({
      id: a.id,
      restaurantId: a.restaurant_id,
      addonGroupId: a.addon_group_id,
      name: a.name,
      pricePaise: a.price_paise,
      isVeg: a.is_veg,
      isAvailable: a.is_available,
      sortOrder: a.sort_order,
      deletedAt: a.deleted_at,
    });
    addonsByGroup.set(a.addon_group_id, list);
  }

  const addonGroups: MenuAddonGroup[] = (groupRes.data ?? []).map((g) => ({
    id: g.id,
    restaurantId: g.restaurant_id,
    name: g.name,
    description: g.description,
    isRequired: g.is_required,
    minSelections: g.min_selections,
    maxSelections: g.max_selections,
    sortOrder: g.sort_order,
    isActive: g.is_active,
    deletedAt: g.deleted_at,
    addons: addonsByGroup.get(g.id) ?? [],
  }));

  const ordSettings = settingsRes.data?.ordering_settings as { soundAlertNewOrder?: boolean } | null;

  return {
    restaurant: {
      id: restRes.data.id,
      name: restRes.data.name,
      currency: restRes.data.currency,
      timezone: restRes.data.timezone,
      soundEnabled: (settingsRes.data?.sound_enabled ?? true) && ordSettings?.soundAlertNewOrder !== false,
    },
    tables,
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
    categories: (catRes.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      sortOrder: c.sort_order,
    })),
    items: (menuItemRes.data ?? []).map((m) => ({
      id: m.id,
      categoryId: m.category_id,
      name: m.name,
      basePricePaise: m.base_price_paise,
      promoPricePaise: m.promo_price_paise,
      availabilityStatus: m.availability_status,
      variants: variantsByItem.get(m.id) ?? [],
      addonGroupLinks: linksByItem.get(m.id) ?? [],
    })),
    addonGroups,
  };
}

export async function waiterOpenSession(
  restaurantId: string,
  tableId: string,
  guestCount: number,
  pin?: string
) {
  const client = getClient();
  const { data, error } = await client.rpc('open_table_session', {
    p_restaurant_id: restaurantId,
    p_table_id: tableId,
    p_guest_count: guestCount,
    p_pin: pin?.trim() || undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function waiterCloseSession(
  restaurantId: string,
  sessionId: string,
  releaseStatus: 'CLEANING' | 'AVAILABLE' = 'CLEANING'
) {
  const client = getClient();
  const { data, error } = await client.rpc('close_table_session', {
    p_restaurant_id: restaurantId,
    p_session_id: sessionId,
    p_release_table_status: releaseStatus,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function waiterTransitionOrder(
  restaurantId: string,
  orderId: string,
  toStatus: OrderStatus,
  expectedVersion: number,
  reason?: string
) {
  const client = getClient();
  const { data, error } = await client.rpc('transition_order_status', {
    p_restaurant_id: restaurantId,
    p_order_id: orderId,
    p_to_status: toStatus,
    p_expected_version: expectedVersion,
    p_reason: reason?.trim() || undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function waiterTransitionServiceRequest(
  restaurantId: string,
  requestId: string,
  toStatus: 'ACKNOWLEDGED' | 'RESOLVED'
) {
  const client = getClient();
  const { data, error } = await client.rpc('transition_service_request', {
    p_restaurant_id: restaurantId,
    p_request_id: requestId,
    p_to_status: toStatus,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function waiterSubmitManualOrder(
  restaurantId: string,
  payload: {
    tableId: string;
    sessionId?: string | null;
    guestCount: number;
    items: Array<{
      menuItemId: string;
      variantId: string | null;
      addonIds: string[];
      quantity: number;
      specialInstructions: string;
    }>;
    customerInstructions: string;
    staffNotes: string;
    idempotencyKey: string;
  }
) {
  const client = getClient();
  const { data, error } = await client.rpc('submit_manual_order', {
    p_restaurant_id: restaurantId,
    p_table_id: payload.tableId,
    p_session_id: payload.sessionId ?? undefined,
    p_guest_count: payload.guestCount,
    p_items: payload.items as unknown as Json,
    p_customer_instructions: payload.customerInstructions.trim() || undefined,
    p_staff_notes: payload.staffNotes.trim() || undefined,
    p_idempotency_key: payload.idempotencyKey,
  });
  if (error) throw new Error(error.message);
  return data;
}
