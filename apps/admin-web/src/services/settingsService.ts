import {
  createRestroPilotSupabaseClient,
  updateInventorySettingsRpc,
  updateKitchenSettingsRpc,
  updateStaffSettingsRpc,
} from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type {
  InventoryLocationRecord,
  InventorySettingsRecord,
  KitchenSettingsRecord,
  KitchenStationRecord,
  OperatingDaySchedule,
  SpecialHoursEntry,
  StaffSettingsRecord,
  TimeInterval,
} from '@restropilot/types';
import { DEFAULT_INVENTORY_SETTINGS, DEFAULT_KITCHEN_SETTINGS } from '@restropilot/utils';
import type { Json } from '@restropilot/types/database';
import type {
  BusinessProfileFormValues,
  CustomerMenuSettingsFormValues,
  InventorySettingsFormValues,
  KitchenSettingsFormValues,
  OrderingPolicySettingsValues,
  StaffSettingsFormValues,
} from '@restropilot/validation';

function getClient() {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase client is not configured');
  }
  return client;
}

const DEFAULT_WEEKLY_SCHEDULE: OperatingDaySchedule[] = Array.from({ length: 7 }, (_, idx) => ({
  dayOfWeek: idx,
  isOpen: true,
  intervals: [{ open: '09:00', close: '22:00' }],
}));

export async function createBrandingSignedUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const client = getClient();
  const { data, error } = await client.storage
    .from('restaurant-assets')
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function uploadBrandingAsset(
  restaurantId: string,
  kind: 'logo' | 'cover',
  file: File
): Promise<{ path: string; signedUrl: string | null }> {
  const allowedTypes: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };
  const ext = allowedTypes[file.type];
  if (!ext) {
    throw new Error('Only JPEG, PNG, and WebP images are supported.');
  }
  const maxBytes = kind === 'logo' ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(kind === 'logo' ? 'Logo must be 2 MB or smaller.' : 'Cover must be 5 MB or smaller.');
  }

  const client = getClient();
  const objectPath = `${restaurantId}/branding/${kind}-${crypto.randomUUID()}.${ext}`;
  const { error } = await client.storage.from('restaurant-assets').upload(objectPath, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    throw new Error(error.message);
  }

  const signedUrl = await createBrandingSignedUrl(objectPath);
  return { path: objectPath, signedUrl };
}

export async function deleteBrandingAsset(path: string | null): Promise<void> {
  if (!path) return;
  const client = getClient();
  await client.storage.from('restaurant-assets').remove([path]);
}

export async function fetchRestaurantSettingsBundle(restaurantId: string) {
  const client = getClient();
  const [
    restRes,
    settingsRes,
    hoursRes,
    specialRes,
    subRes,
    payRes,
    ksRes,
    stationsRes,
    ssRes,
    invSetRes,
    invLocRes,
  ] =
    await Promise.all([
      client.from('restaurants').select('*').eq('id', restaurantId).maybeSingle(),
      client.from('restaurant_settings').select('*').eq('restaurant_id', restaurantId).maybeSingle(),
      client
        .from('restaurant_operating_hours')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('day_of_week', { ascending: true }),
      client
        .from('restaurant_special_hours')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('special_date', { ascending: true }),
      client
        .from('subscriptions')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from('restaurant_payment_settings')
        .select('id, accept_cash, accept_upi, accept_card, updated_at')
        .eq('restaurant_id', restaurantId)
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
        .is('deleted_at', null)
        .order('display_order', { ascending: true }),
      client
        .from('staff_settings')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .maybeSingle(),
      client
        .from('inventory_settings')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .maybeSingle(),
      client
        .from('inventory_locations')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .is('deleted_at', null)
        .order('is_default', { ascending: false }),
    ]);

  if (restRes.error) throw new Error(restRes.error.message);
  if (!restRes.data) throw new Error('Restaurant record not found');

  const settings = settingsRes.data;
  const [logoUrl, coverUrl] = await Promise.all([
    createBrandingSignedUrl(settings?.logo_path ?? null),
    createBrandingSignedUrl(settings?.cover_path ?? null),
  ]);

  const weeklyHours: OperatingDaySchedule[] = DEFAULT_WEEKLY_SCHEDULE.map((def) => {
    const row = (hoursRes.data ?? []).find((h) => h.day_of_week === def.dayOfWeek);
    if (!row) return def;
    return {
      dayOfWeek: row.day_of_week,
      isOpen: row.is_open,
      intervals: Array.isArray(row.intervals)
        ? (row.intervals as unknown as TimeInterval[])
        : def.intervals,
    };
  });

  const specialHours: SpecialHoursEntry[] = (specialRes.data ?? []).map((s) => ({
    id: s.id,
    restaurantId: s.restaurant_id,
    specialDate: s.special_date,
    label: s.label,
    isClosed: s.is_closed,
    intervals: Array.isArray(s.intervals) ? (s.intervals as unknown as TimeInterval[]) : [],
  }));

  const ks = ksRes.data;
  const kitchenSettings: KitchenSettingsRecord = {
    id: ks?.id ?? null,
    restaurantId,
    defaultStationId: ks?.default_station_id ?? DEFAULT_KITCHEN_SETTINGS.defaultStationId,
    ticketDisplayDensity: (ks?.ticket_display_density ??
      DEFAULT_KITCHEN_SETTINGS.ticketDisplayDensity) as KitchenSettingsRecord['ticketDisplayDensity'],
    defaultPrepMinutes: ks?.default_prep_minutes ?? DEFAULT_KITCHEN_SETTINGS.defaultPrepMinutes,
    delayWarningMinutes: ks?.delay_warning_minutes ?? DEFAULT_KITCHEN_SETTINGS.delayWarningMinutes,
    urgentDelayMinutes: ks?.urgent_delay_minutes ?? DEFAULT_KITCHEN_SETTINGS.urgentDelayMinutes,
    soundAlertsEnabled: ks?.sound_alerts_enabled ?? DEFAULT_KITCHEN_SETTINGS.soundAlertsEnabled,
    autoPrintOnAccept: ks?.auto_print_on_accept ?? DEFAULT_KITCHEN_SETTINGS.autoPrintOnAccept,
    defaultPaperSize: (ks?.default_paper_size ??
      DEFAULT_KITCHEN_SETTINGS.defaultPaperSize) as KitchenSettingsRecord['defaultPaperSize'],
    routingMode: ks?.routing_mode ?? DEFAULT_KITCHEN_SETTINGS.routingMode,
    foodReadyDisplayEnabled:
      ks?.food_ready_display_enabled ?? DEFAULT_KITCHEN_SETTINGS.foodReadyDisplayEnabled,
    foodReadyToken: ks?.food_ready_token ?? null,
    foodReadyChannelKey: ks?.food_ready_channel_key ?? null,
    kitchenThemePreference: (ks?.kitchen_theme_preference ??
      DEFAULT_KITCHEN_SETTINGS.kitchenThemePreference) as KitchenSettingsRecord['kitchenThemePreference'],
    version: ks?.version ?? 1,
  };

  const kitchenStations: KitchenStationRecord[] = (stationsRes.data ?? []).map((st) => ({
    id: st.id,
    restaurantId: st.restaurant_id,
    name: st.name,
    code: st.code,
    description: st.description,
    colorHex: st.color_hex,
    displayOrder: st.display_order,
    defaultPrepMinutes: st.default_prep_minutes,
    isActive: st.is_active,
    isDefaultFallback: st.is_default_fallback,
    deletedAt: st.deleted_at,
    version: st.version,
    createdAt: st.created_at,
    updatedAt: st.updated_at,
  }));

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
    waiterThemePreference: (ss?.waiter_theme_preference ?? 'system') as StaffSettingsRecord['waiterThemePreference'],
    version: ss?.version ?? 1,
  };

  const invSet = invSetRes.data;
  const inventorySettings: InventorySettingsRecord = {
    id: invSet?.id ?? '',
    restaurantId,
    defaultLocationId: invSet?.default_location_id ?? DEFAULT_INVENTORY_SETTINGS.defaultLocationId,
    defaultValuationMethod: (invSet?.default_valuation_method ??
      DEFAULT_INVENTORY_SETTINGS.defaultValuationMethod) as InventorySettingsRecord['defaultValuationMethod'],
    lowStockThresholdMultiplier:
      invSet?.low_stock_threshold_multiplier !== undefined &&
      invSet?.low_stock_threshold_multiplier !== null
        ? Number(invSet.low_stock_threshold_multiplier)
        : DEFAULT_INVENTORY_SETTINGS.lowStockThresholdMultiplier,
    expiryWarningDays:
      invSet?.expiry_warning_days ?? DEFAULT_INVENTORY_SETTINGS.expiryWarningDays,
    autoConsumptionEnabled:
      invSet?.auto_consumption_enabled ?? DEFAULT_INVENTORY_SETTINGS.autoConsumptionEnabled,
    consumptionTrigger: (invSet?.consumption_trigger ??
      DEFAULT_INVENTORY_SETTINGS.consumptionTrigger) as InventorySettingsRecord['consumptionTrigger'],
    reserveStockOnOrderAccept:
      invSet?.reserve_stock_on_order_accept ??
      DEFAULT_INVENTORY_SETTINGS.reserveStockOnOrderAccept,
    insufficientStockPolicy: (invSet?.insufficient_stock_policy ??
      DEFAULT_INVENTORY_SETTINGS.insufficientStockPolicy) as InventorySettingsRecord['insufficientStockPolicy'],
    batchTrackingDefault:
      invSet?.batch_tracking_default ?? DEFAULT_INVENTORY_SETTINGS.batchTrackingDefault,
    purchaseApprovalRequired:
      invSet?.purchase_approval_required ??
      DEFAULT_INVENTORY_SETTINGS.purchaseApprovalRequired,
    notifyLowStockEnabled:
      invSet?.notify_low_stock_enabled ?? DEFAULT_INVENTORY_SETTINGS.notifyLowStockEnabled,
    notifyExpiryEnabled:
      invSet?.notify_expiry_enabled ?? DEFAULT_INVENTORY_SETTINGS.notifyExpiryEnabled,
    notifyUnmappedRecipeEnabled:
      invSet?.notify_unmapped_recipe_enabled ??
      DEFAULT_INVENTORY_SETTINGS.notifyUnmappedRecipeEnabled,
    version: invSet?.version ?? 1,
    createdAt: invSet?.created_at ?? '',
    updatedAt: invSet?.updated_at ?? '',
  };

  const inventoryLocations: InventoryLocationRecord[] = (invLocRes.data ?? []).map((loc) => ({
    id: loc.id,
    restaurantId: loc.restaurant_id,
    name: loc.name,
    code: loc.code,
    locationType: loc.location_type as InventoryLocationRecord['locationType'],
    description: loc.description,
    isDefault: loc.is_default,
    isActive: loc.is_active,
    deletedAt: loc.deleted_at,
    createdAt: loc.created_at,
    updatedAt: loc.updated_at,
  }));

  const extraInventory: {
    inventorySettings?: InventorySettingsRecord;
    inventoryLocations?: InventoryLocationRecord[];
  } = {
    inventorySettings,
    inventoryLocations,
  };

  return {
    restaurant: restRes.data,
    settings,
    logoUrl,
    coverUrl,
    weeklyHours,
    specialHours,
    subscription: subRes.data ?? null,
    paymentSettingsSummary: payRes.data ?? null,
    kitchenSettings,
    kitchenStations,
    staffSettings,
    ...extraInventory,
  };
}

export async function saveBusinessProfile(
  restaurantId: string,
  expectedVersion: number,
  values: BusinessProfileFormValues
) {
  const client = getClient();
  const { data, error } = await client.rpc('update_restaurant_business_profile', {
    p_restaurant_id: restaurantId,
    p_expected_version: expectedVersion,
    p_name: values.name,
    p_legal_name: values.legalName ?? '',
    p_business_type: values.businessType,
    p_description: values.description ?? '',
    p_tagline: values.tagline ?? '',
    p_contact_name: values.contactName ?? '',
    p_contact_email: values.contactEmail ?? '',
    p_contact_phone: values.contactPhone ?? '',
    p_address_line: values.addressLine ?? '',
    p_city: values.city ?? '',
    p_state: values.state ?? '',
    p_postal_code: values.postalCode ?? '',
    p_country: values.country,
    p_gstin: values.gstin ?? '',
    p_fssai_number: values.fssaiNumber ?? '',
    p_website_url: values.websiteUrl ?? '',
    p_social_links: values.instagramHandle ? { instagram: values.instagramHandle } : {},
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function saveBrandingSettings(
  restaurantId: string,
  payload: {
    logoPath: string | null;
    coverPath: string | null;
    primaryColor: string;
    accentColor: string;
    menuTheme: string;
    tagline: string;
    previousLogoPath?: string | null;
    previousCoverPath?: string | null;
  }
) {
  const client = getClient();
  const { error } = await client.rpc('update_restaurant_branding', {
    p_restaurant_id: restaurantId,
    p_logo_path: payload.logoPath as unknown as string,
    p_cover_path: payload.coverPath as unknown as string,
    p_primary_color: payload.primaryColor,
    p_accent_color: payload.accentColor,
    p_menu_theme: payload.menuTheme,
    p_tagline: payload.tagline,
  });
  if (error) throw new Error(error.message);

  // Only delete replaced assets AFTER DB reference persistence succeeded
  if (payload.previousLogoPath && payload.previousLogoPath !== payload.logoPath) {
    await deleteBrandingAsset(payload.previousLogoPath);
  }
  if (payload.previousCoverPath && payload.previousCoverPath !== payload.coverPath) {
    await deleteBrandingAsset(payload.previousCoverPath);
  }
}

export async function saveOperatingHours(restaurantId: string, days: OperatingDaySchedule[]) {
  const client = getClient();
  const { error } = await client.rpc('update_restaurant_operating_hours', {
    p_restaurant_id: restaurantId,
    p_days: days as unknown as Json,
  });
  if (error) throw new Error(error.message);
}

export async function saveSpecialHours(
  restaurantId: string,
  payload: { specialDate: string; label: string; isClosed: boolean; intervals: TimeInterval[] }
) {
  const client = getClient();
  const { error } = await client.rpc('upsert_restaurant_special_hours', {
    p_restaurant_id: restaurantId,
    p_special_date: payload.specialDate,
    p_label: payload.label,
    p_is_closed: payload.isClosed,
    p_intervals: payload.intervals as unknown as Json,
  });
  if (error) throw new Error(error.message);
}

export async function removeSpecialHours(restaurantId: string, id: string) {
  const client = getClient();
  const { error } = await client.rpc('delete_restaurant_special_hours', {
    p_restaurant_id: restaurantId,
    p_special_hours_id: id,
  });
  if (error) throw new Error(error.message);
}

export async function saveRegionalSettings(
  restaurantId: string,
  payload: {
    currency: string;
    timezone: string;
    defaultLanguage: string;
    dateFormat: string;
    timeFormat: string;
  }
) {
  const client = getClient();
  const { error } = await client.rpc('update_restaurant_regional_settings', {
    p_restaurant_id: restaurantId,
    p_currency: payload.currency,
    p_timezone: payload.timezone,
    p_default_language: payload.defaultLanguage,
    p_date_format: payload.dateFormat,
    p_time_format: payload.timeFormat,
  });
  if (error) throw new Error(error.message);
}

export async function saveTaxSettings(
  restaurantId: string,
  payload: {
    gstEnabled: boolean;
    gstin: string;
    gstLegalName: string;
    gstRegisteredAddress: string;
    taxRateBps: number;
    serviceChargeBps: number;
    taxInclusive: boolean;
  }
) {
  const client = getClient();
  const { error } = await client.rpc('update_restaurant_tax_settings', {
    p_restaurant_id: restaurantId,
    p_gst_enabled: payload.gstEnabled,
    p_gstin: payload.gstin,
    p_gst_legal_name: payload.gstLegalName,
    p_gst_registered_address: payload.gstRegisteredAddress,
    p_tax_rate_bps: payload.taxRateBps,
    p_service_charge_bps: payload.serviceChargeBps,
    p_tax_inclusive: payload.taxInclusive,
    p_tax_categories: [],
  });
  if (error) throw new Error(error.message);
}

export async function saveInvoiceSettings(
  restaurantId: string,
  payload: {
    invoicePrefix: string;
    receiptHeader: string;
    receiptFooter: string;
    showLogoOnReceipt: boolean;
    showContactOnReceipt: boolean;
    showTaxOnReceipt: boolean;
    thankYouMessage: string;
    paperSize: '58mm' | '80mm';
    a4InvoiceEnabled: boolean;
  }
) {
  const client = getClient();
  const { error } = await client.rpc('update_restaurant_invoice_settings', {
    p_restaurant_id: restaurantId,
    p_invoice_prefix: payload.invoicePrefix,
    p_receipt_header: payload.receiptHeader,
    p_receipt_footer: payload.receiptFooter,
    p_show_logo_on_receipt: payload.showLogoOnReceipt,
    p_show_contact_on_receipt: payload.showContactOnReceipt,
    p_show_tax_on_receipt: payload.showTaxOnReceipt,
    p_thank_you_message: payload.thankYouMessage,
    p_paper_size: payload.paperSize,
    p_a4_invoice_enabled: payload.a4InvoiceEnabled,
  });
  if (error) throw new Error(error.message);
}

export async function saveOrderSettings(
  restaurantId: string,
  payload: OrderingPolicySettingsValues
) {
  const client = getClient();
  const { error } = await client.rpc('update_restaurant_ordering_policy', {
    p_restaurant_id: restaurantId,
    p_payload: payload as unknown as Json,
  });
  if (error) throw new Error(error.message);
}

export async function saveNotificationSettings(
  restaurantId: string,
  payload: {
    notifyNewOrder: boolean;
    notifyWaiterRequest: boolean;
    notifyFoodReady: boolean;
    notifyBillRequest: boolean;
    notifyLowStock: boolean;
    notifySubscriptionExpiry: boolean;
    soundEnabled: boolean;
  }
) {
  const client = getClient();
  const { error } = await client.rpc('update_restaurant_notification_settings', {
    p_restaurant_id: restaurantId,
    p_notify_new_order: payload.notifyNewOrder,
    p_notify_waiter_request: payload.notifyWaiterRequest,
    p_notify_food_ready: payload.notifyFoodReady,
    p_notify_bill_request: payload.notifyBillRequest,
    p_notify_low_stock: payload.notifyLowStock,
    p_notify_subscription_expiry: payload.notifySubscriptionExpiry,
    p_sound_enabled: payload.soundEnabled,
  });
  if (error) throw new Error(error.message);
}

export async function saveOnboardingProgress(
  restaurantId: string,
  step: number,
  completed = false
) {
  const client = getClient();
  const { error } = await client.rpc('update_onboarding_progress', {
    p_restaurant_id: restaurantId,
    p_step: step,
    p_completed: completed,
  });
  if (error) throw new Error(error.message);
}

export async function saveCustomerMenuSettings(
  restaurantId: string,
  payload: CustomerMenuSettingsFormValues
) {
  const client = getClient();
  const { error } = await client.rpc('update_customer_menu_settings', {
    p_restaurant_id: restaurantId,
    p_settings: payload as unknown as Json,
  });
  if (error) throw new Error(error.message);
}

export async function saveKitchenSettings(
  restaurantId: string,
  payload: KitchenSettingsFormValues & { regenerateFoodReadyToken?: boolean }
) {
  return updateKitchenSettingsRpc(getClient(), restaurantId, payload);
}

export async function saveStaffSettings(restaurantId: string, payload: StaffSettingsFormValues) {
  return updateStaffSettingsRpc(getClient(), restaurantId, payload);
}

export async function saveInventorySettings(
  restaurantId: string,
  payload: InventorySettingsFormValues
) {
  return updateInventorySettingsRpc(getClient(), restaurantId, payload);
}
