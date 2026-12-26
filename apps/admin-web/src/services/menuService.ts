import {
  createRestroPilotSupabaseClient,
  setMenuCategoryKitchenStationRpc,
  setMenuItemStationRoutesRpc,
} from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type { Json } from '@restropilot/types/database';
import type {
  KitchenStationRecord,
  MenuAddon,
  MenuAddonGroup,
  MenuCategory,
  MenuItem,
  MenuItemAddonGroupLink,
  MenuItemAvailabilityStatus,
  MenuItemImage,
  MenuItemStationRouteRecord,
  MenuItemVariant,
  MenuSchedule,
  MenuTranslationMap,
  OperatingDaySchedule,
  SpecialHoursEntry,
  TaxCategoryConfig,
  TimeInterval,
} from '@restropilot/types';
import {
  normalizeCustomerMenuSettings,
  slugify,
  type CustomerMenuSettingsShape,
} from '@restropilot/utils';
import {
  MENU_CATEGORY_IMAGE_MAX_BYTES,
  MENU_ITEM_IMAGE_MAX_BYTES,
  validateMenuImageFile,
  type MenuAddonGroupFormValues,
  type MenuCategoryFormValues,
  type MenuItemFormValues,
  type MenuScheduleFormValues,
} from '@restropilot/validation';

function getClient() {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase client is not configured');
  }
  return client;
}

export interface MenuStudioBundle {
  restaurant: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    timezone: string;
    tagline: string | null;
  };
  branding: {
    logoUrl: string | null;
    coverUrl: string | null;
    primaryColor: string;
    accentColor: string;
    menuTheme: string;
  };
  taxConfig: {
    gstEnabled: boolean;
    defaultTaxRateBps: number;
    taxInclusive: boolean;
    taxCategories: TaxCategoryConfig[];
  };
  weeklyHours: OperatingDaySchedule[];
  specialHours: SpecialHoursEntry[];
  customerMenuConfig?: CustomerMenuSettingsShape;
  categories: MenuCategory[];
  items: MenuItem[];
  addonGroups: MenuAddonGroup[];
  schedules: MenuSchedule[];
  kitchenStations?: KitchenStationRecord[];
  menuItemRoutes?: MenuItemStationRouteRecord[];
}

export const STARTER_CATEGORIES_PRESET: Array<{
  name: string;
  description: string;
  iconName: string;
}> = [
  { name: 'Starters', description: 'Crisp appetizers, tandoor bites, and small plates', iconName: 'flame' },
  { name: 'Main Course', description: 'Signature entrées and house specialties', iconName: 'utensils' },
  { name: 'Pizza', description: 'Wood-fired and artisan hand-stretched pizzas', iconName: 'pizza' },
  { name: 'Burgers', description: 'Gourmet stacked burgers and sliders', iconName: 'sandwich' },
  { name: 'Gujarati Thali', description: 'Traditional unlimited and mini Gujarati thalis', iconName: 'sparkles' },
  { name: 'Punjabi Food', description: 'Rich north Indian curries, dals, and naans', iconName: 'chef-hat' },
  { name: 'Chinese Food', description: 'Wok-tossed noodles, rice, and Indo-Chinese favorites', iconName: 'soup' },
  { name: 'South Indian', description: 'Crisp dosas, idlis, uttapam, and filter coffee', iconName: 'salad' },
  { name: 'Beverages', description: 'Fresh coolers, mocktails, lassi, chai, and coffee', iconName: 'cup-soda' },
  { name: 'Desserts', description: 'Traditional sweets, pastries, and ice creams', iconName: 'ice-cream' },
];

async function batchSignAssetUrls(paths: readonly string[]): Promise<Map<string, string>> {
  const uniquePaths = Array.from(new Set(paths.filter((p) => Boolean(p && p.trim()))));
  const map = new Map<string, string>();
  if (uniquePaths.length === 0) return map;

  const client = getClient();
  const { data, error } = await client.storage
    .from('restaurant-assets')
    .createSignedUrls(uniquePaths, 3600);

  if (error || !Array.isArray(data)) {
    return map;
  }

  for (const entry of data) {
    if (entry.path && entry.signedUrl) {
      map.set(entry.path, entry.signedUrl);
    }
  }
  return map;
}

function uploadWithXhr(
  signedUrl: string,
  file: File,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof XMLHttpRequest === 'undefined') {
      reject(new Error('XHR_UNAVAILABLE'));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl, true);
    xhr.setRequestHeader('Content-Type', file.type);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading image'));
    xhr.send(file);
  });
}

export async function uploadMenuAsset(
  restaurantId: string,
  folder: 'categories' | 'items',
  file: File,
  onProgress: (percent: number) => void = () => undefined
): Promise<{
  storagePath: string;
  signedUrl: string | null;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileSizeBytes: number;
}> {
  const maxBytes =
    folder === 'categories' ? MENU_CATEGORY_IMAGE_MAX_BYTES : MENU_ITEM_IMAGE_MAX_BYTES;
  const check = validateMenuImageFile(file, maxBytes);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };
  const ext = extMap[file.type] ?? 'jpg';
  const objectPath = `${restaurantId}/menu/${folder}/${crypto.randomUUID()}.${ext}`;
  const client = getClient();

  onProgress(15);
  const signedUploadRes = await client.storage
    .from('restaurant-assets')
    .createSignedUploadUrl(objectPath);

  if (!signedUploadRes.error && signedUploadRes.data?.signedUrl && typeof XMLHttpRequest !== 'undefined') {
    await uploadWithXhr(signedUploadRes.data.signedUrl, file, onProgress);
  } else {
    const { error } = await client.storage.from('restaurant-assets').upload(objectPath, file, {
      contentType: file.type,
      upsert: false,
    });
    if (error) {
      throw new Error(error.message);
    }
    onProgress(100);
  }

  const urlMap = await batchSignAssetUrls([objectPath]);
  return {
    storagePath: objectPath,
    signedUrl: urlMap.get(objectPath) ?? null,
    mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
    fileSizeBytes: file.size,
  };
}

export async function removeMenuAssetIfUnreferenced(
  restaurantId: string,
  storagePath: string | null
): Promise<void> {
  if (!storagePath) return;
  const client = getClient();

  const [imgRefs, catRefs] = await Promise.all([
    client
      .from('menu_item_images')
      .select('id', { count: 'exact', head: true })
      .eq('restaurant_id', restaurantId)
      .eq('storage_path', storagePath),
    client
      .from('menu_categories')
      .select('id', { count: 'exact', head: true })
      .eq('restaurant_id', restaurantId)
      .eq('image_path', storagePath),
  ]);

  if ((imgRefs.count ?? 0) === 0 && (catRefs.count ?? 0) === 0) {
    await client.storage.from('restaurant-assets').remove([storagePath]);
  }
}

export async function fetchMenuStudioBundle(restaurantId: string): Promise<MenuStudioBundle> {
  const client = getClient();

  const [
    restRes,
    settingsRes,
    hoursRes,
    specialRes,
    catRes,
    itemRes,
    variantRes,
    groupRes,
    addonRes,
    itemGroupRes,
    imageRes,
    scheduleRes,
    itemScheduleRes,
    stationsRes,
    itemRoutesRes,
  ] = await Promise.all([
    client
      .from('restaurants')
      .select('id, name, slug, currency, timezone, tagline')
      .eq('id', restaurantId)
      .maybeSingle(),
    client
      .from('restaurant_settings')
      .select(
        'logo_path, cover_path, primary_color, accent_color, menu_theme, default_language, allow_call_waiter, allow_bill_request, allow_special_instructions, gst_enabled, tax_rate_bps, tax_inclusive, tax_categories, customer_menu_settings'
      )
      .eq('restaurant_id', restaurantId)
      .maybeSingle(),
    client
      .from('restaurant_operating_hours')
      .select('day_of_week, is_open, intervals')
      .eq('restaurant_id', restaurantId)
      .order('day_of_week', { ascending: true }),
    client
      .from('restaurant_special_hours')
      .select('id, restaurant_id, special_date, label, is_closed, intervals')
      .eq('restaurant_id', restaurantId)
      .order('special_date', { ascending: true }),
    client
      .from('menu_categories')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    client
      .from('menu_items')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    client
      .from('menu_item_variants')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true }),
    client
      .from('menu_addon_groups')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true }),
    client
      .from('menu_addons')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true }),
    client
      .from('menu_item_addon_groups')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true }),
    client
      .from('menu_item_images')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true }),
    client
      .from('menu_schedules')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .order('priority', { ascending: false }),
    client
      .from('menu_item_schedules')
      .select('*')
      .eq('restaurant_id', restaurantId),
    client
      .from('kitchen_stations')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .order('display_order', { ascending: true }),
    client
      .from('menu_item_station_routes')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true }),
  ]);

  if (restRes.error) throw new Error(restRes.error.message);
  if (!restRes.data) throw new Error('Restaurant record not found');
  if (catRes.error) throw new Error(catRes.error.message);
  if (itemRes.error) throw new Error(itemRes.error.message);
  if (variantRes.error) throw new Error(variantRes.error.message);
  if (groupRes.error) throw new Error(groupRes.error.message);
  if (addonRes.error) throw new Error(addonRes.error.message);
  if (itemGroupRes.error) throw new Error(itemGroupRes.error.message);
  if (imageRes.error) throw new Error(imageRes.error.message);
  if (scheduleRes.error) throw new Error(scheduleRes.error.message);
  if (itemScheduleRes.error) throw new Error(itemScheduleRes.error.message);

  // Batch-sign all branding, category, and item images in one storage API call
  const settings = settingsRes.data;
  const allPaths: string[] = [];
  if (settings?.logo_path) allPaths.push(settings.logo_path);
  if (settings?.cover_path) allPaths.push(settings.cover_path);
  for (const c of catRes.data ?? []) {
    if (c.image_path) allPaths.push(c.image_path);
  }
  for (const it of itemRes.data ?? []) {
    if (it.image_path) allPaths.push(it.image_path);
  }
  for (const img of imageRes.data ?? []) {
    if (img.storage_path) allPaths.push(img.storage_path);
  }
  const signedMap = await batchSignAssetUrls(allPaths);

  // Group child entities by parent ID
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
      translations: (v.translations as MenuTranslationMap | null) ?? {},
    });
    variantsByItem.set(v.menu_item_id, list);
  }

  const addonsByGroup = new Map<string, MenuAddon[]>();
  for (const a of addonRes.data ?? []) {
    if (a.deleted_at) continue;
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

  const addonGroups: MenuAddonGroup[] = (groupRes.data ?? [])
    .filter((g) => !g.deleted_at)
    .map((g) => ({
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

  const linksByItem = new Map<string, MenuItemAddonGroupLink[]>();
  for (const link of itemGroupRes.data ?? []) {
    const list = linksByItem.get(link.menu_item_id) ?? [];
    list.push({
      id: link.id,
      addonGroupId: link.addon_group_id,
      sortOrder: link.sort_order,
      isRequiredOverride: link.is_required_override,
      minSelectionsOverride: link.min_selections_override,
      maxSelectionsOverride: link.max_selections_override,
    });
    linksByItem.set(link.menu_item_id, list);
  }

  const imagesByItem = new Map<string, MenuItemImage[]>();
  for (const img of imageRes.data ?? []) {
    const list = imagesByItem.get(img.menu_item_id) ?? [];
    list.push({
      id: img.id,
      restaurantId: img.restaurant_id,
      menuItemId: img.menu_item_id,
      storagePath: img.storage_path,
      signedUrl: signedMap.get(img.storage_path) ?? null,
      isPrimary: img.is_primary,
      sortOrder: img.sort_order,
      altText: img.alt_text,
      mimeType: img.mime_type,
      fileSizeBytes: img.file_size_bytes,
    });
    imagesByItem.set(img.menu_item_id, list);
  }

  const schedulesByItem = new Map<string, string[]>();
  const itemsBySchedule = new Map<string, string[]>();
  for (const ms of itemScheduleRes.data ?? []) {
    const sList = schedulesByItem.get(ms.menu_item_id) ?? [];
    sList.push(ms.schedule_id);
    schedulesByItem.set(ms.menu_item_id, sList);

    const iList = itemsBySchedule.get(ms.schedule_id) ?? [];
    iList.push(ms.menu_item_id);
    itemsBySchedule.set(ms.schedule_id, iList);
  }

  const items: MenuItem[] = (itemRes.data ?? []).map((it) => ({
    id: it.id,
    restaurantId: it.restaurant_id,
    categoryId: it.category_id,
    subcategoryId: it.subcategory_id,
    name: it.name,
    slug: it.slug,
    description: it.description,
    basePricePaise: it.base_price_paise,
    promoPricePaise: it.promo_price_paise,
    dietaryTags: it.dietary_tags,
    allergens: it.allergens ?? [],
    allergenNotes: it.allergen_notes,
    prepTimeMinutes: it.prep_time_minutes,
    spiceLevel: it.spice_level,
    isVeg: it.is_veg,
    isAvailable: it.is_available,
    isPopular: it.is_popular,
    isBestseller: it.is_bestseller,
    isChefRecommended: it.is_chef_recommended,
    isFeatured: it.is_featured,
    availabilityStatus: it.availability_status,
    sortOrder: it.sort_order,
    taxCategoryName: it.tax_category_name,
    taxRateBpsOverride: it.tax_rate_bps_override,
    imagePath: it.image_path,
    primaryImageUrl: it.image_path ? (signedMap.get(it.image_path) ?? null) : null,
    version: it.version,
    deletedAt: it.deleted_at,
    createdAt: it.created_at,
    updatedAt: it.updated_at,
    variants: variantsByItem.get(it.id) ?? [],
    addonGroupLinks: linksByItem.get(it.id) ?? [],
    images: imagesByItem.get(it.id) ?? [],
    scheduleIds: schedulesByItem.get(it.id) ?? [],
    translations: (it.translations as MenuTranslationMap | null) ?? {},
  }));

  // Compute active item counts per category (including direct & subcategory links)
  const itemCounts = new Map<string, number>();
  for (const item of items) {
    if (item.deletedAt) continue;
    itemCounts.set(item.categoryId, (itemCounts.get(item.categoryId) ?? 0) + 1);
    if (item.subcategoryId) {
      itemCounts.set(item.subcategoryId, (itemCounts.get(item.subcategoryId) ?? 0) + 1);
    }
  }

  const categories: MenuCategory[] = (catRes.data ?? []).map((c) => ({
    id: c.id,
    restaurantId: c.restaurant_id,
    parentCategoryId: c.parent_category_id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    imagePath: c.image_path,
    imageUrl: c.image_path ? (signedMap.get(c.image_path) ?? null) : null,
    iconName: c.icon_name,
    sortOrder: c.sort_order,
    isActive: c.is_active,
    version: c.version,
    deletedAt: c.deleted_at,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
    itemCount: itemCounts.get(c.id) ?? 0,
    defaultKitchenStationId: c.default_kitchen_station_id ?? null,
    translations: (c.translations as MenuTranslationMap | null) ?? {},
  }));

  const schedules: MenuSchedule[] = (scheduleRes.data ?? []).map((s) => ({
    id: s.id,
    restaurantId: s.restaurant_id,
    name: s.name,
    scheduleType: s.schedule_type,
    description: s.description,
    daysOfWeek: s.days_of_week,
    startTime: s.start_time.slice(0, 5),
    endTime: s.end_time.slice(0, 5),
    isEnabled: s.is_enabled,
    priority: s.priority,
    deletedAt: s.deleted_at,
    itemIds: itemsBySchedule.get(s.id) ?? [],
  }));

  const weeklyHours: OperatingDaySchedule[] = Array.from({ length: 7 }, (_, idx) => {
    const row = (hoursRes.data ?? []).find((h) => h.day_of_week === idx);
    if (!row) {
      return { dayOfWeek: idx, isOpen: true, intervals: [{ open: '09:00', close: '22:00' }] };
    }
    return {
      dayOfWeek: row.day_of_week,
      isOpen: row.is_open,
      intervals: Array.isArray(row.intervals) ? (row.intervals as unknown as TimeInterval[]) : [],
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

  const kitchenStations: KitchenStationRecord[] = (stationsRes.data ?? []).map((s) => ({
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

  const menuItemRoutes: MenuItemStationRouteRecord[] = (itemRoutesRes.data ?? []).map((r) => ({
    id: r.id,
    restaurantId: r.restaurant_id,
    menuItemId: r.menu_item_id,
    stationId: r.station_id,
    isPrimary: r.is_primary,
    prepTimeOverrideMinutes: r.prep_time_override_minutes,
    sortOrder: r.sort_order,
  }));

  return {
    restaurant: {
      id: restRes.data.id,
      name: restRes.data.name,
      slug: restRes.data.slug,
      currency: restRes.data.currency,
      timezone: restRes.data.timezone,
      tagline: restRes.data.tagline,
    },
    branding: {
      logoUrl: settings?.logo_path ? (signedMap.get(settings.logo_path) ?? null) : null,
      coverUrl: settings?.cover_path ? (signedMap.get(settings.cover_path) ?? null) : null,
      primaryColor: settings?.primary_color ?? '#16A34A',
      accentColor: settings?.accent_color ?? '#4ADE80',
      menuTheme: settings?.menu_theme ?? 'emerald',
    },
    taxConfig: {
      gstEnabled: settings?.gst_enabled ?? false,
      defaultTaxRateBps: settings?.tax_rate_bps ?? 500,
      taxInclusive: settings?.tax_inclusive ?? false,
      taxCategories: Array.isArray(settings?.tax_categories)
        ? (settings.tax_categories as unknown as TaxCategoryConfig[])
        : [],
    },
    weeklyHours,
    specialHours,
    customerMenuConfig: normalizeCustomerMenuSettings(settings?.customer_menu_settings, settings),
    categories,
    items,
    addonGroups,
    schedules,
    kitchenStations,
    menuItemRoutes,
  };
}

export async function saveMenuCategory(
  restaurantId: string,
  values: MenuCategoryFormValues,
  previousImagePath?: string | null
) {
  const client = getClient();
  const { data, error } = await client.rpc('upsert_menu_category', {
    p_restaurant_id: restaurantId,
    p_category_id: values.id ?? undefined,
    p_name: values.name,
    p_slug: values.slug || slugify(values.name) || undefined,
    p_description: values.description || undefined,
    p_parent_category_id: values.parentCategoryId ?? undefined,
    p_image_path: values.imagePath ?? undefined,
    p_icon_name: values.iconName ?? undefined,
    p_sort_order: values.sortOrder,
    p_is_active: values.isActive,
  });
  if (error) throw new Error(error.message);

  if (previousImagePath && previousImagePath !== values.imagePath) {
    await removeMenuAssetIfUnreferenced(restaurantId, previousImagePath);
  }
  return data;
}

export async function reorderMenuCategories(
  restaurantId: string,
  orders: Array<{ id: string; sortOrder: number; parentCategoryId?: string | null }>
) {
  const client = getClient();
  const { data, error } = await client.rpc('reorder_menu_categories', {
    p_restaurant_id: restaurantId,
    p_orders: orders,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function archiveMenuCategory(restaurantId: string, categoryId: string) {
  const client = getClient();
  const { data, error } = await client.rpc('archive_menu_category', {
    p_restaurant_id: restaurantId,
    p_category_id: categoryId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function restoreMenuCategory(restaurantId: string, categoryId: string) {
  const client = getClient();
  const { data, error } = await client.rpc('restore_menu_category', {
    p_restaurant_id: restaurantId,
    p_category_id: categoryId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function saveMenuItemFull(
  restaurantId: string,
  values: MenuItemFormValues,
  removedImagePaths: string[] = []
) {
  const client = getClient();
  const { data, error } = await client.rpc('upsert_menu_item_full', {
    p_restaurant_id: restaurantId,
    p_item_id: values.id ?? undefined,
    p_expected_version: values.expectedVersion ?? undefined,
    p_category_id: values.categoryId,
    p_subcategory_id: values.subcategoryId ?? undefined,
    p_name: values.name,
    p_slug: values.slug || slugify(values.name) || undefined,
    p_description: values.description || undefined,
    p_base_price_paise: values.basePricePaise,
    p_promo_price_paise: values.promoPricePaise ?? undefined,
    p_dietary_tags: values.dietaryTags,
    p_allergens: values.allergens,
    p_allergen_notes: values.allergenNotes || undefined,
    p_prep_time_minutes: values.prepTimeMinutes,
    p_spice_level: values.spiceLevel,
    p_is_bestseller: values.isBestseller,
    p_is_chef_recommended: values.isChefRecommended,
    p_is_featured: values.isFeatured,
    p_availability_status: values.availabilityStatus,
    p_sort_order: values.sortOrder,
    p_tax_category_name: values.taxCategoryName ?? undefined,
    p_tax_rate_bps_override: values.taxRateBpsOverride ?? undefined,
    p_variants: values.variants,
    p_addon_group_links: values.addonGroupLinks,
    p_images: values.images,
    p_schedule_ids: values.scheduleIds,
  });
  if (error) throw new Error(error.message);

  for (const path of removedImagePaths) {
    await removeMenuAssetIfUnreferenced(restaurantId, path);
  }
  return data as { id: string; slug: string; version: number };
}

export async function duplicateMenuItem(restaurantId: string, menuItemId: string) {
  const client = getClient();
  const { data, error } = await client.rpc('duplicate_menu_item', {
    p_restaurant_id: restaurantId,
    p_menu_item_id: menuItemId,
  });
  if (error) throw new Error(error.message);
  return data as { id: string; slug: string };
}

export async function bulkUpdateMenuItemAvailability(
  restaurantId: string,
  menuItemIds: string[],
  availabilityStatus: MenuItemAvailabilityStatus
) {
  const client = getClient();
  const { data, error } = await client.rpc('bulk_update_menu_item_availability', {
    p_restaurant_id: restaurantId,
    p_menu_item_ids: menuItemIds,
    p_availability_status: availabilityStatus,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function saveMenuAddonGroup(
  restaurantId: string,
  values: MenuAddonGroupFormValues
) {
  const client = getClient();
  const { data, error } = await client.rpc('upsert_menu_addon_group', {
    p_restaurant_id: restaurantId,
    p_group_id: values.id ?? undefined,
    p_name: values.name,
    p_description: values.description || undefined,
    p_is_required: values.isRequired,
    p_min_selections: values.minSelections,
    p_max_selections: values.maxSelections,
    p_sort_order: values.sortOrder,
    p_is_active: values.isActive,
    p_addons: values.addons,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function archiveMenuAddonGroup(restaurantId: string, groupId: string) {
  const client = getClient();
  const { data, error } = await client.rpc('archive_menu_addon_group', {
    p_restaurant_id: restaurantId,
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function saveMenuSchedule(restaurantId: string, values: MenuScheduleFormValues) {
  const client = getClient();
  const { data, error } = await client.rpc('upsert_menu_schedule', {
    p_restaurant_id: restaurantId,
    p_schedule_id: values.id ?? undefined,
    p_name: values.name,
    p_schedule_type: values.scheduleType,
    p_description: values.description || undefined,
    p_days_of_week: values.daysOfWeek,
    p_start_time: values.startTime,
    p_end_time: values.endTime,
    p_is_enabled: values.isEnabled,
    p_priority: values.priority,
    p_item_ids: values.itemIds ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function toggleMenuSchedule(
  restaurantId: string,
  scheduleId: string,
  isEnabled: boolean
) {
  const client = getClient();
  const { data, error } = await client.rpc('toggle_menu_schedule', {
    p_restaurant_id: restaurantId,
    p_schedule_id: scheduleId,
    p_is_enabled: isEnabled,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function archiveMenuSchedule(restaurantId: string, scheduleId: string) {
  const client = getClient();
  const { data, error } = await client.rpc('archive_menu_schedule', {
    p_restaurant_id: restaurantId,
    p_schedule_id: scheduleId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function validateMenuSelectionOnServer(
  restaurantId: string,
  menuItemId: string,
  variantId: string | null,
  addonIds: string[]
) {
  const client = getClient();
  const { data, error } = await client.rpc('validate_menu_item_selection', {
    p_restaurant_id: restaurantId,
    p_menu_item_id: menuItemId,
    p_variant_id: variantId ?? undefined,
    p_addon_ids: addonIds,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function seedStarterCategoriesForRestaurant(restaurantId: string): Promise<number> {
  let created = 0;
  for (let i = 0; i < STARTER_CATEGORIES_PRESET.length; i++) {
    const preset = STARTER_CATEGORIES_PRESET[i]!;
    await saveMenuCategory(restaurantId, {
      name: preset.name,
      slug: slugify(preset.name),
      description: preset.description,
      parentCategoryId: null,
      imagePath: null,
      iconName: preset.iconName,
      sortOrder: i + 1,
      isActive: true,
    });
    created += 1;
  }
  return created;
}

export async function saveMenuItemTranslations(
  restaurantId: string,
  itemId: string,
  translations: MenuTranslationMap
) {
  const client = getClient();
  const { data, error } = await client.rpc('update_menu_item_translations', {
    p_restaurant_id: restaurantId,
    p_item_id: itemId,
    p_translations: translations as unknown as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function saveMenuCategoryTranslations(
  restaurantId: string,
  categoryId: string,
  translations: MenuTranslationMap
) {
  const client = getClient();
  const { data, error } = await client.rpc('update_menu_category_translations', {
    p_restaurant_id: restaurantId,
    p_category_id: categoryId,
    p_translations: translations as unknown as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function saveCategoryDefaultStation(
  restaurantId: string,
  categoryId: string,
  stationId: string | null
) {
  return setMenuCategoryKitchenStationRpc(getClient(), restaurantId, categoryId, stationId);
}

export async function saveItemKitchenRoutes(
  restaurantId: string,
  menuItemId: string,
  routes: Array<{
    stationId: string;
    isPrimary: boolean;
    prepTimeOverrideMinutes?: number | null;
    sortOrder?: number;
  }>
) {
  return setMenuItemStationRoutesRpc(getClient(), restaurantId, menuItemId, routes);
}
