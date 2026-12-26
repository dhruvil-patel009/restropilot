import type { SupabaseEnvConfig } from '@restropilot/config';
import type {
  Json,
  KitchenDisplayDensity,
  KitchenItemStatus,
  KitchenPaperSize,
  KitchenPriority,
  KitchenPrintJobRecord,
  KitchenRoutingMode,
  KitchenSettingsRecord,
  KitchenStationMemberRecord,
  KitchenStationRecord,
  KitchenStatusHistoryRecord,
  KitchenTicketAddonSnapshot,
  KitchenTicketItemRecord,
  KitchenTicketRecord,
  KitchenTicketStatus,
  KotPrintDocumentPayload,
  MenuItemStationRouteRecord,
  PublicFoodReadyPayload,
} from '@restropilot/types';
import type { RestroPilotSupabaseClient } from './index';

export interface KitchenStaffRef {
  userId: string;
  fullName: string;
  role: string;
}

export interface KitchenStudioBundle {
  restaurant: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    timezone: string;
  };
  settings: KitchenSettingsRecord;
  stations: KitchenStationRecord[];
  stationMembers: KitchenStationMemberRecord[];
  staffMembers: KitchenStaffRef[];
  menuItemRoutes: MenuItemStationRouteRecord[];
  tickets: KitchenTicketRecord[];
  history: KitchenStatusHistoryRecord[];
  printJobs: KitchenPrintJobRecord[];
  notifications: Array<{
    id: string;
    title: string;
    body: string;
    isRead: boolean;
    createdAt: string;
  }>;
}

function parseAddonsSummary(raw: Json): KitchenTicketAddonSnapshot[] {
  if (!Array.isArray(raw)) return [];
  const out: KitchenTicketAddonSnapshot[] = [];
  for (const entry of raw) {
    if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      const obj = entry as Record<string, unknown>;
      out.push({
        groupName: typeof obj.groupName === 'string' ? obj.groupName : 'Add-on',
        addonName: typeof obj.addonName === 'string' ? obj.addonName : '',
      });
    }
  }
  return out;
}

export async function fetchKitchenStudioBundle(
  client: RestroPilotSupabaseClient,
  restaurantId: string
): Promise<KitchenStudioBundle> {
  const [
    restRes,
    settingsRes,
    stationsRes,
    stationMembersRes,
    membersRes,
    routesRes,
    ticketsRes,
    itemsRes,
    historyRes,
    printsRes,
    notifRes,
  ] = await Promise.all([
    client
      .from('restaurants')
      .select('id, name, slug, currency, timezone')
      .eq('id', restaurantId)
      .maybeSingle(),
    client
      .from('kitchen_settings')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .maybeSingle(),
    client
      .from('kitchen_stations')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('display_order', { ascending: true })
      .order('name', { ascending: true }),
    client
      .from('kitchen_station_members')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('is_active', true),
    client
      .from('restaurant_members')
      .select('user_id, role')
      .eq('restaurant_id', restaurantId)
      .eq('is_active', true),
    client
      .from('menu_item_station_routes')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true }),
    client
      .from('kitchen_tickets')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('accepted_at', { ascending: false })
      .limit(350),
    client
      .from('kitchen_ticket_items')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: true })
      .limit(1200),
    client
      .from('kitchen_status_history')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: true })
      .limit(1000),
    client
      .from('kitchen_print_jobs')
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
  if (stationsRes.error) throw new Error(stationsRes.error.message);
  if (ticketsRes.error) throw new Error(ticketsRes.error.message);
  if (itemsRes.error) throw new Error(itemsRes.error.message);

  const memberIds = Array.from(new Set((membersRes.data ?? []).map((m) => m.user_id)));
  const profileNameMap = new Map<string, string>();
  if (memberIds.length > 0) {
    const profRes = await client.from('profiles').select('id, full_name').in('id', memberIds);
    for (const p of profRes.data ?? []) {
      profileNameMap.set(p.id, p.full_name);
    }
  }

  const staffMembers: KitchenStaffRef[] = (membersRes.data ?? []).map((m) => ({
    userId: m.user_id,
    fullName: profileNameMap.get(m.user_id) ?? 'Staff Member',
    role: m.role,
  }));
  const roleByUser = new Map(staffMembers.map((s) => [s.userId, s.role]));

  const stations: KitchenStationRecord[] = (stationsRes.data ?? []).map((s) => ({
    id: s.id,
    restaurantId: s.restaurant_id,
    name: s.name,
    code: s.code,
    description: s.description,
    colorHex: s.color_hex,
    displayOrder: s.display_order,
    defaultPrepMinutes: s.default_prep_minutes,
    isActive: s.is_active,
    isDefaultFallback: s.is_default_fallback,
    deletedAt: s.deleted_at,
    version: s.version,
    createdAt: s.created_at,
    updatedAt: s.updated_at,
  }));

  const stationMembers: KitchenStationMemberRecord[] = (stationMembersRes.data ?? []).map((sm) => ({
    id: sm.id,
    restaurantId: sm.restaurant_id,
    stationId: sm.station_id,
    userId: sm.user_id,
    fullName: profileNameMap.get(sm.user_id) ?? 'Kitchen Staff',
    role: roleByUser.get(sm.user_id) ?? 'KITCHEN_STAFF',
    isLead: sm.is_lead,
    isActive: sm.is_active,
    assignedBy: sm.assigned_by,
    createdAt: sm.created_at,
    updatedAt: sm.updated_at,
  }));

  const menuItemRoutes: MenuItemStationRouteRecord[] = (routesRes.data ?? []).map((r) => ({
    id: r.id,
    restaurantId: r.restaurant_id,
    menuItemId: r.menu_item_id,
    stationId: r.station_id,
    isPrimary: r.is_primary,
    prepTimeOverrideMinutes: r.prep_time_override_minutes,
    sortOrder: r.sort_order,
  }));

  const ksRow = settingsRes.data;
  const settings: KitchenSettingsRecord = {
    id: ksRow?.id ?? null,
    restaurantId,
    defaultStationId: ksRow?.default_station_id ?? null,
    ticketDisplayDensity: (ksRow?.ticket_display_density ?? 'COMFORTABLE') as KitchenDisplayDensity,
    defaultPrepMinutes: ksRow?.default_prep_minutes ?? 15,
    delayWarningMinutes: ksRow?.delay_warning_minutes ?? 12,
    urgentDelayMinutes: ksRow?.urgent_delay_minutes ?? 20,
    soundAlertsEnabled: ksRow?.sound_alerts_enabled ?? true,
    autoPrintOnAccept: ksRow?.auto_print_on_accept ?? false,
    defaultPaperSize: (ksRow?.default_paper_size ?? '80mm') as KitchenPaperSize,
    routingMode: (ksRow?.routing_mode ?? 'ITEM_THEN_CATEGORY_THEN_FALLBACK') as KitchenRoutingMode,
    foodReadyDisplayEnabled: ksRow?.food_ready_display_enabled ?? false,
    foodReadyToken: ksRow?.food_ready_token ?? null,
    foodReadyChannelKey: ksRow?.food_ready_channel_key ?? null,
    kitchenThemePreference: (ksRow?.kitchen_theme_preference ??
      'orbit-dark') as KitchenSettingsRecord['kitchenThemePreference'],
    version: ksRow?.version ?? 1,
  };

  const itemsByTicket = new Map<string, KitchenTicketItemRecord[]>();
  for (const row of itemsRes.data ?? []) {
    const list = itemsByTicket.get(row.ticket_id) ?? [];
    list.push({
      id: row.id,
      restaurantId: row.restaurant_id,
      ticketId: row.ticket_id,
      orderId: row.order_id,
      orderItemId: row.order_item_id,
      menuItemId: row.menu_item_id,
      stationId: row.station_id,
      itemNameSnapshot: row.item_name_snapshot,
      variantNameSnapshot: row.variant_name_snapshot,
      addonsSummary: parseAddonsSummary(row.addons_summary_snapshot),
      allergens: row.allergens_snapshot ?? [],
      allergenNotes: row.allergen_notes_snapshot,
      dietaryTags: row.dietary_tags_snapshot ?? [],
      specialInstructions: row.special_instructions,
      orderedQuantity: row.ordered_quantity,
      preparingQuantity: row.preparing_quantity,
      readyQuantity: row.ready_quantity,
      cancelledQuantity: row.cancelled_quantity,
      status: row.status,
      expectedPrepMinutes: row.expected_prep_minutes,
      startedAt: row.started_at,
      readyAt: row.ready_at,
      cancelledAt: row.cancelled_at,
      cancellationReason: row.cancellation_reason,
      updatedBy: row.updated_by,
      version: row.version,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
    itemsByTicket.set(row.ticket_id, list);
  }

  const tickets: KitchenTicketRecord[] = (ticketsRes.data ?? []).map((t) => ({
    id: t.id,
    restaurantId: t.restaurant_id,
    orderId: t.order_id,
    tableId: t.table_id,
    sessionId: t.session_id,
    stationId: t.station_id,
    ticketNumber: t.ticket_number,
    orderNumberSnapshot: t.order_number_snapshot,
    tableLabelSnapshot: t.table_label_snapshot,
    floorSectionSnapshot: t.floor_section_snapshot,
    stationNameSnapshot: t.station_name_snapshot,
    stationColorSnapshot: t.station_color_snapshot,
    orderSource: t.order_source,
    status: t.status,
    priority: t.priority,
    priorityReason: t.priority_reason,
    assignedChefId: t.assigned_chef_id,
    assignedChefName: t.assigned_chef_id
      ? (profileNameMap.get(t.assigned_chef_id) ?? 'Chef')
      : null,
    isFallbackUnassigned: t.is_fallback_unassigned,
    expectedPrepMinutes: t.expected_prep_minutes,
    acceptedAt: t.accepted_at,
    prepStartedAt: t.prep_started_at,
    readyAt: t.ready_at,
    completedAt: t.completed_at,
    cancelledAt: t.cancelled_at,
    cancellationReason: t.cancellation_reason,
    reprintCount: t.reprint_count,
    lastPrintedAt: t.last_printed_at,
    version: t.version,
    createdAt: t.created_at,
    updatedAt: t.updated_at,
    items: itemsByTicket.get(t.id) ?? [],
  }));

  const history: KitchenStatusHistoryRecord[] = (historyRes.data ?? []).map((h) => ({
    id: h.id,
    restaurantId: h.restaurant_id,
    ticketId: h.ticket_id,
    ticketItemId: h.ticket_item_id,
    eventKind: h.event_kind as KitchenStatusHistoryRecord['eventKind'],
    fromStatus: h.from_status,
    toStatus: h.to_status,
    quantityDelta: h.quantity_delta,
    fromPriority: h.from_priority,
    toPriority: h.to_priority,
    changedBy: h.changed_by,
    changedByName: h.changed_by ? (profileNameMap.get(h.changed_by) ?? 'Staff') : 'System',
    reason: h.reason,
    metadata:
      h.metadata && typeof h.metadata === 'object' && !Array.isArray(h.metadata)
        ? (h.metadata as Record<string, unknown>)
        : {},
    createdAt: h.created_at,
  }));

  const printJobs: KitchenPrintJobRecord[] = (printsRes.data ?? []).map((pj) => ({
    id: pj.id,
    restaurantId: pj.restaurant_id,
    ticketId: pj.ticket_id,
    stationId: pj.station_id,
    paperSize: pj.paper_size as KitchenPaperSize,
    isReprint: pj.is_reprint,
    printSequence: pj.print_sequence,
    status: pj.status as KitchenPrintJobRecord['status'],
    errorMessage: pj.error_message,
    printedBy: pj.printed_by,
    createdAt: pj.created_at,
  }));

  const notifications = (notifRes.data ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    isRead: n.is_read,
    createdAt: n.created_at,
  }));

  return {
    restaurant: restRes.data,
    settings,
    stations,
    stationMembers,
    staffMembers,
    menuItemRoutes,
    tickets,
    history,
    printJobs,
    notifications,
  };
}

export async function upsertKitchenStationRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  values: {
    id?: string | null;
    name: string;
    code: string;
    description?: string;
    colorHex: string;
    displayOrder: number;
    defaultPrepMinutes: number;
    isActive: boolean;
    isDefaultFallback: boolean;
  }
) {
  const { data, error } = await client.rpc('upsert_kitchen_station', {
    p_restaurant_id: restaurantId,
    p_station_id: values.id ?? undefined,
    p_name: values.name,
    p_code: values.code,
    p_description: values.description || undefined,
    p_color_hex: values.colorHex,
    p_display_order: values.displayOrder,
    p_default_prep_minutes: values.defaultPrepMinutes,
    p_is_active: values.isActive,
    p_is_default_fallback: values.isDefaultFallback,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function archiveOrRestoreKitchenStationRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  stationId: string,
  action: 'ARCHIVE' | 'RESTORE',
  reassignToStationId?: string | null
) {
  const { data, error } = await client.rpc('archive_or_restore_kitchen_station', {
    p_restaurant_id: restaurantId,
    p_station_id: stationId,
    p_action: action,
    p_reassign_to_station_id: reassignToStationId ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function setKitchenStationMembersRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  stationId: string,
  members: Array<{ userId: string; isLead: boolean }>
) {
  const { data, error } = await client.rpc('set_kitchen_station_members', {
    p_restaurant_id: restaurantId,
    p_station_id: stationId,
    p_members: members as unknown as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function setMenuCategoryKitchenStationRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  categoryId: string,
  stationId: string | null
) {
  const { data, error } = await client.rpc('set_menu_category_kitchen_station', {
    p_restaurant_id: restaurantId,
    p_category_id: categoryId,
    p_station_id: stationId ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function setMenuItemStationRoutesRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  menuItemId: string,
  routes: Array<{
    stationId: string;
    isPrimary: boolean;
    prepTimeOverrideMinutes?: number | null;
    sortOrder?: number;
  }>
) {
  const { data, error } = await client.rpc('set_menu_item_station_routes', {
    p_restaurant_id: restaurantId,
    p_menu_item_id: menuItemId,
    p_routes: routes as unknown as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateKitchenSettingsRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  values: {
    defaultStationId?: string | null;
    ticketDisplayDensity: KitchenDisplayDensity;
    defaultPrepMinutes: number;
    delayWarningMinutes: number;
    urgentDelayMinutes: number;
    soundAlertsEnabled: boolean;
    autoPrintOnAccept: boolean;
    defaultPaperSize: KitchenPaperSize;
    routingMode: KitchenRoutingMode;
    foodReadyDisplayEnabled: boolean;
    kitchenThemePreference: KitchenSettingsRecord['kitchenThemePreference'];
    regenerateFoodReadyToken?: boolean;
  }
) {
  const { data, error } = await client.rpc('update_kitchen_settings', {
    p_restaurant_id: restaurantId,
    p_payload: values as unknown as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function assignKitchenTicketChefRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  ticketId: string,
  chefUserId: string | null,
  expectedVersion?: number
) {
  const { data, error } = await client.rpc('assign_kitchen_ticket_chef', {
    p_restaurant_id: restaurantId,
    p_ticket_id: ticketId,
    p_chef_user_id: chefUserId ?? undefined,
    p_expected_version: expectedVersion ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateKitchenTicketPriorityRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  ticketId: string,
  priority: KitchenPriority,
  reason?: string | null,
  expectedVersion?: number
) {
  const { data, error } = await client.rpc('update_kitchen_ticket_priority', {
    p_restaurant_id: restaurantId,
    p_ticket_id: ticketId,
    p_priority: priority,
    p_reason: reason ?? undefined,
    p_expected_version: expectedVersion ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function advanceKitchenItemStatusRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  ticketItemId: string,
  targetStatus: Extract<KitchenItemStatus, 'PREPARING' | 'READY'>,
  deltaQuantity?: number,
  expectedVersion?: number,
  reason?: string
) {
  const { data, error } = await client.rpc('advance_kitchen_item_status', {
    p_restaurant_id: restaurantId,
    p_ticket_item_id: ticketItemId,
    p_target_status: targetStatus,
    p_delta_quantity: deltaQuantity ?? undefined,
    p_expected_version: expectedVersion ?? undefined,
    p_reason: reason ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function transitionKitchenTicketStatusRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  ticketId: string,
  targetStatus: KitchenTicketStatus,
  expectedVersion?: number,
  reason?: string
) {
  const { data, error } = await client.rpc('transition_kitchen_ticket_status', {
    p_restaurant_id: restaurantId,
    p_ticket_id: ticketId,
    p_target_status: targetStatus,
    p_expected_version: expectedVersion ?? undefined,
    p_reason: reason ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function recordKitchenPrintJobRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  ticketId: string,
  paperSize: KitchenPaperSize,
  status: 'PRINTED' | 'FAILED' = 'PRINTED',
  errorMessage?: string
) {
  const { data, error } = await client.rpc('record_kitchen_print_job', {
    p_restaurant_id: restaurantId,
    p_ticket_id: ticketId,
    p_paper_size: paperSize,
    p_status: status,
    p_error_message: errorMessage ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export function buildKotPrintDocument(
  restaurantName: string,
  ticket: KitchenTicketRecord,
  paperSize: KitchenPaperSize
): KotPrintDocumentPayload {
  const nextSequence = ticket.reprintCount + 1;
  return {
    restaurantName,
    ticketNumber: ticket.ticketNumber,
    orderNumber: ticket.orderNumberSnapshot,
    tableLabel: ticket.tableLabelSnapshot,
    floorSection: ticket.floorSectionSnapshot,
    stationName: ticket.stationNameSnapshot,
    orderSource: ticket.orderSource,
    acceptedAt: ticket.acceptedAt,
    priority: ticket.priority,
    isReprint: ticket.lastPrintedAt !== null || ticket.reprintCount > 0,
    printSequence: nextSequence,
    paperSize,
    items: ticket.items
      .filter((it) => it.status !== 'CANCELLED')
      .map((it) => ({
        name: it.itemNameSnapshot,
        variant: it.variantNameSnapshot,
        quantity: it.orderedQuantity - it.cancelledQuantity,
        addons: it.addonsSummary.map((a) => `${a.addonName}`),
        allergens: it.allergens,
        specialInstructions: it.specialInstructions,
      })),
  };
}

export async function dispatchKotPrint(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  restaurantName: string,
  ticket: KitchenTicketRecord,
  paperSize: KitchenPaperSize
): Promise<void> {
  const docPayload = buildKotPrintDocument(restaurantName, ticket, paperSize);
  const desktopBridge = (
    typeof window !== 'undefined'
      ? (window as unknown as {
          restropilotDesktop?: {
            printKot?: (payload: KotPrintDocumentPayload) => Promise<{ ok: boolean; error?: string }>;
          };
        }).restropilotDesktop
      : undefined
  );

  try {
    if (desktopBridge?.printKot) {
      const nativeRes = await desktopBridge.printKot(docPayload);
      if (!nativeRes.ok) {
        throw new Error(nativeRes.error || 'Native printer returned failure');
      }
    } else if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    } else {
      throw new Error('Printing is not available in this browser runtime');
    }

    await recordKitchenPrintJobRpc(client, restaurantId, ticket.id, paperSize, 'PRINTED');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to print KOT';
    await recordKitchenPrintJobRpc(client, restaurantId, ticket.id, paperSize, 'FAILED', message);
    throw new Error(message);
  }
}

export async function fetchPublicFoodReadyDisplay(
  env: SupabaseEnvConfig,
  token: string
): Promise<PublicFoodReadyPayload> {
  if (!env.isConfigured) {
    return {
      status: 'UNAVAILABLE',
      message: 'Live Food Ready display requires configured Supabase environment credentials.',
    };
  }

  const endpoint = `${env.url.replace(/\/+$/, '')}/functions/v1/food-ready-display?token=${encodeURIComponent(token)}`;
  const res = await fetch(endpoint, {
    method: 'GET',
    headers: {
      apikey: env.publishableKey,
    },
  });

  const json = (await res.json().catch(() => ({}))) as PublicFoodReadyPayload;
  if (!json.status) {
    return {
      status: res.status === 404 ? 'INVALID' : 'UNAVAILABLE',
      message: 'Unable to load pickup display feed.',
    };
  }
  return json;
}
