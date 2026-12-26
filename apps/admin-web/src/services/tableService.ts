import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type { Json } from '@restropilot/types/database';
import type {
  FloorLayoutElement,
  FloorLayoutElementType,
  QrCardSettings,
  RestaurantFloor,
  RestaurantSection,
  RestaurantTableRecord,
  TableQrCodeRecord,
  TableShape,
  TableStatus,
  TableStatusHistoryEntry,
} from '@restropilot/types';
import { normalizeQrCardSettings } from '@restropilot/utils';
import type {
  BulkCreateTablesFormValues,
  DuplicateTableFormValues,
  QrCardSettingsFormValues,
  RestaurantFloorFormValues,
  RestaurantSectionFormValues,
  RestaurantTableFormValues,
} from '@restropilot/validation';

function requireSupabaseClient() {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase credentials are not configured in this environment.');
  }
  return client;
}

function asFloorLayoutElementType(raw: string): FloorLayoutElementType {
  switch (raw) {
    case 'ENTRANCE':
    case 'EXIT':
    case 'KITCHEN':
    case 'SERVICE_COUNTER':
    case 'RECEPTION':
    case 'DECORATIVE_WALL':
      return raw;
    default:
      return 'DECORATIVE_WALL';
  }
}

export interface TableStudioBundle {
  restaurant: {
    id: string;
    name: string;
    tagline: string | null;
    logoUrl: string | null;
    primaryColor: string;
    accentColor: string;
  };
  qrCardSettings: QrCardSettings;
  floors: RestaurantFloor[];
  sections: RestaurantSection[];
  tables: RestaurantTableRecord[];
  layoutElements: FloorLayoutElement[];
  qrCodes: TableQrCodeRecord[];
  activeQrByTableId: Record<string, TableQrCodeRecord>;
  latestQrByTableId: Record<string, TableQrCodeRecord>;
  statusHistory: TableStatusHistoryEntry[];
}

export async function fetchTableStudioBundle(restaurantId: string): Promise<TableStudioBundle> {
  const client = requireSupabaseClient();

  const [restRes, settingsRes, floorsRes, sectionsRes, tablesRes, layoutsRes, qrsRes, historyRes] =
    await Promise.all([
      client
        .from('restaurants')
        .select('id, name, tagline')
        .eq('id', restaurantId)
        .single(),
      client
        .from('restaurant_settings')
        .select('logo_path, primary_color, accent_color, qr_card_settings')
        .eq('restaurant_id', restaurantId)
        .maybeSingle(),
      client
        .from('restaurant_floors')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('display_order', { ascending: true }),
      client
        .from('restaurant_sections')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('display_order', { ascending: true }),
      client
        .from('restaurant_tables')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('display_order', { ascending: true })
        .order('table_code', { ascending: true }),
      client
        .from('table_layouts')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .is('deleted_at', null)
        .order('z_index', { ascending: true }),
      client
        .from('table_qr_codes')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('token_version', { ascending: false })
        .order('created_at', { ascending: false }),
      client
        .from('table_status_history')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('changed_at', { ascending: false })
        .limit(100),
    ]);

  if (restRes.error) throw new Error(restRes.error.message);
  if (floorsRes.error) throw new Error(floorsRes.error.message);
  if (sectionsRes.error) throw new Error(sectionsRes.error.message);
  if (tablesRes.error) throw new Error(tablesRes.error.message);
  if (layoutsRes.error) throw new Error(layoutsRes.error.message);
  if (qrsRes.error) throw new Error(qrsRes.error.message);
  if (historyRes.error) throw new Error(historyRes.error.message);

  let signedLogoUrl: string | null = null;
  const logoPath = settingsRes.data?.logo_path ?? null;
  if (logoPath) {
    try {
      const { data: signed } = await client.storage
        .from('restaurant-assets')
        .createSignedUrl(logoPath, 3600);
      signedLogoUrl = signed?.signedUrl ?? null;
    } catch {
      signedLogoUrl = null;
    }
  }

  const floors: RestaurantFloor[] = (floorsRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    name: row.name,
    description: row.description,
    displayOrder: row.display_order,
    canvasWidth: row.canvas_width,
    canvasHeight: row.canvas_height,
    gridSize: row.grid_size,
    version: row.version,
    isActive: row.is_active,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const sections: RestaurantSection[] = (sectionsRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    floorId: row.floor_id,
    name: row.name,
    description: row.description,
    colorHex: row.color_hex,
    displayOrder: row.display_order,
    isActive: row.is_active,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const tables: RestaurantTableRecord[] = (tablesRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    floorId: row.floor_id,
    sectionId: row.section_id,
    tableCode: row.table_code,
    displayName: row.display_name,
    capacity: row.capacity,
    floorName: row.floor_name,
    shape: (row.shape ?? 'SQUARE') as TableShape,
    positionX: Number(row.position_x ?? 80),
    positionY: Number(row.position_y ?? 80),
    width: Number(row.width ?? 96),
    height: Number(row.height ?? 96),
    rotationDeg: Number(row.rotation_deg ?? 0),
    displayOrder: Number(row.display_order ?? 0),
    notes: row.notes ?? null,
    status: row.status as TableStatus,
    qrToken: row.qr_token,
    isActive: row.is_active,
    deletedAt: row.deleted_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const layoutElements: FloorLayoutElement[] = (layoutsRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    floorId: row.floor_id,
    elementType: asFloorLayoutElementType(row.element_type),
    label: row.label,
    positionX: Number(row.position_x ?? 40),
    positionY: Number(row.position_y ?? 40),
    width: Number(row.width ?? 120),
    height: Number(row.height ?? 48),
    rotationDeg: Number(row.rotation_deg ?? 0),
    colorHex: row.color_hex,
    zIndex: row.z_index,
    isActive: row.is_active,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const qrCodes: TableQrCodeRecord[] = (qrsRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    tableId: row.table_id,
    token: row.token,
    tokenVersion: row.token_version,
    isActive: row.is_active,
    label: row.label,
    generatedBy: row.generated_by,
    generatedAt: row.generated_at,
    deactivatedBy: row.deactivated_by,
    deactivatedAt: row.deactivated_at,
    deactivationReason: row.deactivation_reason,
    lastScannedAt: row.last_scanned_at,
    scanCount: Number(row.scan_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const activeQrByTableId: Record<string, TableQrCodeRecord> = {};
  const latestQrByTableId: Record<string, TableQrCodeRecord> = {};
  for (const qr of qrCodes) {
    if (!latestQrByTableId[qr.tableId]) {
      latestQrByTableId[qr.tableId] = qr;
    }
    if (qr.isActive && !activeQrByTableId[qr.tableId]) {
      activeQrByTableId[qr.tableId] = qr;
    }
  }

  const statusHistory: TableStatusHistoryEntry[] = (historyRes.data ?? []).map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    tableId: row.table_id,
    previousStatus: row.previous_status as TableStatus,
    newStatus: row.new_status as TableStatus,
    changedBy: row.changed_by,
    changedAt: row.changed_at,
    reason: row.reason,
  }));

  return {
    restaurant: {
      id: restRes.data.id,
      name: restRes.data.name,
      tagline: restRes.data.tagline ?? null,
      logoUrl: signedLogoUrl,
      primaryColor: settingsRes.data?.primary_color ?? '#16A34A',
      accentColor: settingsRes.data?.accent_color ?? '#D97706',
    },
    qrCardSettings: normalizeQrCardSettings(settingsRes.data?.qr_card_settings),
    floors,
    sections,
    tables,
    layoutElements,
    qrCodes,
    activeQrByTableId,
    latestQrByTableId,
    statusHistory,
  };
}

export async function saveRestaurantFloor(
  restaurantId: string,
  values: RestaurantFloorFormValues
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('save_restaurant_floor', {
    p_restaurant_id: restaurantId,
    p_floor_id: values.id ?? undefined,
    p_name: values.name,
    p_description: values.description || undefined,
    p_display_order: values.displayOrder,
    p_canvas_width: values.canvasWidth,
    p_canvas_height: values.canvasHeight,
    p_grid_size: values.gridSize,
    p_is_active: values.isActive,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function reorderRestaurantFloors(restaurantId: string, floorIds: string[]) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('reorder_restaurant_floors', {
    p_restaurant_id: restaurantId,
    p_floor_ids: floorIds,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function archiveRestaurantFloor(
  restaurantId: string,
  floorId: string,
  reassignFloorId?: string | null
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('archive_restaurant_floor', {
    p_restaurant_id: restaurantId,
    p_floor_id: floorId,
    p_reassign_floor_id: reassignFloorId ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function restoreRestaurantFloor(restaurantId: string, floorId: string) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('restore_restaurant_floor', {
    p_restaurant_id: restaurantId,
    p_floor_id: floorId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function saveRestaurantSection(
  restaurantId: string,
  values: RestaurantSectionFormValues
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('save_restaurant_section', {
    p_restaurant_id: restaurantId,
    p_section_id: values.id ?? undefined,
    p_floor_id: values.floorId,
    p_name: values.name,
    p_description: values.description || undefined,
    p_color_hex: values.colorHex,
    p_display_order: values.displayOrder,
    p_is_active: values.isActive,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function archiveRestaurantSection(restaurantId: string, sectionId: string) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('archive_restaurant_section', {
    p_restaurant_id: restaurantId,
    p_section_id: sectionId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function restoreRestaurantSection(restaurantId: string, sectionId: string) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('restore_restaurant_section', {
    p_restaurant_id: restaurantId,
    p_section_id: sectionId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function saveRestaurantTable(
  restaurantId: string,
  values: RestaurantTableFormValues
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('save_restaurant_table', {
    p_restaurant_id: restaurantId,
    p_table_id: values.id ?? undefined,
    p_floor_id: values.floorId,
    p_section_id: values.sectionId ?? undefined,
    p_table_code: values.tableCode,
    p_display_name: values.displayName,
    p_capacity: values.capacity,
    p_shape: values.shape,
    p_position_x: values.positionX,
    p_position_y: values.positionY,
    p_width: values.width,
    p_height: values.height,
    p_rotation_deg: values.rotationDeg,
    p_display_order: values.displayOrder,
    p_notes: values.notes || undefined,
    p_status: values.status,
    p_is_active: values.isActive,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function bulkCreateRestaurantTables(
  restaurantId: string,
  values: BulkCreateTablesFormValues
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('bulk_create_restaurant_tables', {
    p_restaurant_id: restaurantId,
    p_floor_id: values.floorId,
    p_section_id: values.sectionId ?? undefined,
    p_prefix: values.prefix,
    p_start_number: values.startNumber,
    p_end_number: values.endNumber,
    p_pad_width: values.padWidth,
    p_capacity: values.capacity,
    p_shape: values.shape,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function duplicateRestaurantTable(
  restaurantId: string,
  values: DuplicateTableFormValues
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('duplicate_restaurant_table', {
    p_restaurant_id: restaurantId,
    p_source_table_id: values.sourceTableId,
    p_new_table_code: values.newTableCode,
    p_new_display_name: values.newDisplayName || undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function archiveRestaurantTable(restaurantId: string, tableId: string) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('archive_restaurant_table', {
    p_restaurant_id: restaurantId,
    p_table_id: tableId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function restoreRestaurantTable(restaurantId: string, tableId: string) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('restore_restaurant_table', {
    p_restaurant_id: restaurantId,
    p_table_id: tableId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateTableStatus(
  restaurantId: string,
  tableId: string,
  newStatus: TableStatus,
  reason?: string
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('update_table_status', {
    p_restaurant_id: restaurantId,
    p_table_id: tableId,
    p_new_status: newStatus,
    p_reason: reason || undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function bulkUpdateTableStatus(
  restaurantId: string,
  tableIds: string[],
  newStatus: TableStatus,
  reason?: string
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('bulk_update_table_status', {
    p_restaurant_id: restaurantId,
    p_table_ids: tableIds,
    p_new_status: newStatus,
    p_reason: reason || undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export interface SaveFloorLayoutPayload {
  floorId: string;
  expectedVersion: number;
  tables: Array<{
    id: string;
    positionX: number;
    positionY: number;
    width: number;
    height: number;
    rotationDeg: number;
    shape: TableShape;
    sectionId: string | null;
  }>;
  elements: Array<{
    id?: string | null;
    elementType: FloorLayoutElementType;
    label: string;
    positionX: number;
    positionY: number;
    width: number;
    height: number;
    rotationDeg: number;
    colorHex?: string | null;
    zIndex?: number;
  }>;
}

export async function saveFloorLayout(
  restaurantId: string,
  payload: SaveFloorLayoutPayload
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('save_floor_layout', {
    p_restaurant_id: restaurantId,
    p_floor_id: payload.floorId,
    p_expected_version: payload.expectedVersion,
    p_tables: payload.tables as unknown as Json,
    p_elements: payload.elements as unknown as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function regenerateTableQr(
  restaurantId: string,
  tableId: string,
  reason?: string
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('regenerate_table_qr', {
    p_restaurant_id: restaurantId,
    p_table_id: tableId,
    p_reason: reason || 'Manual regeneration',
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function setTableQrActive(
  restaurantId: string,
  tableId: string,
  isActive: boolean,
  reason?: string
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('set_table_qr_active', {
    p_restaurant_id: restaurantId,
    p_table_id: tableId,
    p_is_active: isActive,
    p_reason: reason || undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function bulkGenerateTableQrs(
  restaurantId: string,
  tableIds: string[] | null,
  regenerateExisting = false
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('bulk_generate_table_qrs', {
    p_restaurant_id: restaurantId,
    p_table_ids: tableIds ?? undefined,
    p_regenerate_existing: regenerateExisting,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateQrCardSettings(
  restaurantId: string,
  settings: QrCardSettingsFormValues
) {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('update_qr_card_settings', {
    p_restaurant_id: restaurantId,
    p_settings: settings as unknown as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function seedStarterFloorSetup(restaurantId: string): Promise<void> {
  const groundRes = (await saveRestaurantFloor(restaurantId, {
    name: 'Ground Floor',
    description: 'Primary street-level dining hall and reception counter',
    displayOrder: 0,
    canvasWidth: 1200,
    canvasHeight: 800,
    gridSize: 20,
    isActive: true,
  })) as { id?: string } | null;

  const firstRes = (await saveRestaurantFloor(restaurantId, {
    name: 'First Floor',
    description: 'Air-conditioned family hall and private dining wing',
    displayOrder: 1,
    canvasWidth: 1200,
    canvasHeight: 800,
    gridSize: 20,
    isActive: true,
  })) as { id?: string } | null;

  const rooftopRes = (await saveRestaurantFloor(restaurantId, {
    name: 'Rooftop',
    description: 'Open-air evening dining terrace',
    displayOrder: 2,
    canvasWidth: 1200,
    canvasHeight: 800,
    gridSize: 20,
    isActive: true,
  })) as { id?: string } | null;

  if (groundRes?.id) {
    await Promise.all([
      saveRestaurantSection(restaurantId, {
        floorId: groundRes.id,
        name: 'AC Dining',
        description: 'Indoor climate-controlled dining area',
        colorHex: '#059669',
        displayOrder: 0,
        isActive: true,
      }),
      saveRestaurantSection(restaurantId, {
        floorId: groundRes.id,
        name: 'Takeaway Counter',
        description: 'Express pickup and counter seating',
        colorHex: '#D97706',
        displayOrder: 1,
        isActive: true,
      }),
    ]);
  }

  if (firstRes?.id) {
    await Promise.all([
      saveRestaurantSection(restaurantId, {
        floorId: firstRes.id,
        name: 'Family Dining',
        description: 'Spacious booth tables for large family gatherings',
        colorHex: '#0D9488',
        displayOrder: 0,
        isActive: true,
      }),
      saveRestaurantSection(restaurantId, {
        floorId: firstRes.id,
        name: 'VIP Lounge',
        description: 'Reserved lounge and celebration tables',
        colorHex: '#B45309',
        displayOrder: 1,
        isActive: true,
      }),
    ]);
  }

  if (rooftopRes?.id) {
    await saveRestaurantSection(restaurantId, {
      floorId: rooftopRes.id,
      name: 'Outdoor Dining',
      description: 'Open-sky seating and garden tables',
      colorHex: '#16A34A',
      displayOrder: 0,
      isActive: true,
    });
  }
}
