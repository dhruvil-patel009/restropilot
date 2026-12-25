import {
  isMenuItemAvailableAt,
  validateAndComputeMenuSelectionPrice,
  type MenuScheduleWindow,
} from './index';

export type CustomerMenuLangCode = 'en' | 'hi' | 'gu';
export type CustomerMenuDisplayMode = 'GRID' | 'LIST' | 'COMPACT';

export interface CustomerMenuSettingsShape {
  isPublicMenuEnabled: boolean;
  showWelcomeScreen: boolean;
  welcomeMessage: string;
  defaultLanguage: CustomerMenuLangCode;
  supportedLanguages: CustomerMenuLangCode[];
  showPublicContact: boolean;
  showPublicAddress: boolean;
  displayStyle: CustomerMenuDisplayMode;
  showFeaturedSection: boolean;
  showBestsellersSection: boolean;
  showChefRecommendedSection: boolean;
  promotionalBannerEnabled: boolean;
  promotionalBannerText: string;
  allowCallWaiter: boolean;
  allowRequestWater: boolean;
  allowRequestAssistance: boolean;
  allowBillRequest: boolean;
  allowSpecialInstructions: boolean;
  publicPolicies: string;
}

export const DEFAULT_CUSTOMER_MENU_SETTINGS: CustomerMenuSettingsShape = {
  isPublicMenuEnabled: true,
  showWelcomeScreen: true,
  welcomeMessage: '',
  defaultLanguage: 'en',
  supportedLanguages: ['en', 'hi', 'gu'],
  showPublicContact: true,
  showPublicAddress: true,
  displayStyle: 'GRID',
  showFeaturedSection: true,
  showBestsellersSection: true,
  showChefRecommendedSection: true,
  promotionalBannerEnabled: false,
  promotionalBannerText: '',
  allowCallWaiter: true,
  allowRequestWater: true,
  allowRequestAssistance: true,
  allowBillRequest: true,
  allowSpecialInstructions: true,
  publicPolicies: '',
};

function asLanguageCode(val: unknown): CustomerMenuLangCode | null {
  return val === 'en' || val === 'hi' || val === 'gu' ? val : null;
}

export function normalizeCustomerMenuSettings(
  rawMenuCfg: unknown,
  rawSettingsRow?: {
    default_language?: string | null;
    allow_call_waiter?: boolean | null;
    allow_bill_request?: boolean | null;
    allow_special_instructions?: boolean | null;
  } | null
): CustomerMenuSettingsShape {
  const obj = rawMenuCfg && typeof rawMenuCfg === 'object' ? (rawMenuCfg as Record<string, unknown>) : {};
  const supportedRaw = Array.isArray(obj.supportedLanguages) ? obj.supportedLanguages : [];
  const supported = Array.from(
    new Set(supportedRaw.map(asLanguageCode).filter((x): x is CustomerMenuLangCode => x !== null))
  );
  const finalSupported: CustomerMenuLangCode[] =
    supported.length > 0 ? supported : ['en', 'hi', 'gu'];

  const defLang =
    asLanguageCode(rawSettingsRow?.default_language) ??
    asLanguageCode(obj.defaultLanguage) ??
    finalSupported[0] ??
    'en';

  const displayRaw = obj.displayStyle;
  const displayStyle: CustomerMenuDisplayMode =
    displayRaw === 'LIST' || displayRaw === 'COMPACT' ? displayRaw : 'GRID';

  return {
    isPublicMenuEnabled: obj.isPublicMenuEnabled !== false,
    showWelcomeScreen: obj.showWelcomeScreen !== false,
    welcomeMessage: typeof obj.welcomeMessage === 'string' ? obj.welcomeMessage : '',
    defaultLanguage: finalSupported.includes(defLang) ? defLang : finalSupported[0] ?? 'en',
    supportedLanguages: finalSupported,
    showPublicContact: obj.showPublicContact !== false,
    showPublicAddress: obj.showPublicAddress !== false,
    displayStyle,
    showFeaturedSection: obj.showFeaturedSection !== false,
    showBestsellersSection: obj.showBestsellersSection !== false,
    showChefRecommendedSection: obj.showChefRecommendedSection !== false,
    promotionalBannerEnabled: obj.promotionalBannerEnabled === true,
    promotionalBannerText:
      typeof obj.promotionalBannerText === 'string' ? obj.promotionalBannerText : '',
    allowCallWaiter: rawSettingsRow?.allow_call_waiter ?? obj.allowCallWaiter !== false,
    allowRequestWater: obj.allowRequestWater !== false,
    allowRequestAssistance: obj.allowRequestAssistance !== false,
    allowBillRequest: rawSettingsRow?.allow_bill_request ?? obj.allowBillRequest !== false,
    allowSpecialInstructions:
      rawSettingsRow?.allow_special_instructions ?? obj.allowSpecialInstructions !== false,
    publicPolicies: typeof obj.publicPolicies === 'string' ? obj.publicPolicies : '',
  };
}

/**
 * Resolves localized text from a menu translation JSON map, falling back cleanly
 * to the restaurant's primary text when the target language is omitted or blank.
 */
export function resolveLocalizedMenuText(
  fallback: string | null | undefined,
  translations: Record<string, { name?: string; description?: string } | undefined> | null | undefined,
  language: CustomerMenuLangCode,
  field: 'name' | 'description'
): string {
  const base = fallback ?? '';
  if (language === 'en' || !translations) {
    return base;
  }
  const entry = translations[language];
  const candidate = field === 'name' ? entry?.name : entry?.description;
  if (typeof candidate === 'string' && candidate.trim().length > 0) {
    return candidate.trim();
  }
  return base;
}

export function buildCartCustomizationSignature(input: {
  menuItemId: string;
  variantId: string | null;
  addonIds: readonly string[];
  instructions?: string;
}): string {
  const sortedAddons = Array.from(new Set(input.addonIds)).sort().join(',');
  const cleanNote = (input.instructions ?? '').trim().toLowerCase();
  return `${input.menuItemId}::${input.variantId ?? 'base'}::${sortedAddons}::${cleanNote}`;
}

export interface CartRevalidationNoticeItem {
  id: string;
  cartLineId: string;
  itemName: string;
  type:
    | 'PRICE_CHANGED'
    | 'ITEM_UNAVAILABLE'
    | 'VARIANT_UNAVAILABLE'
    | 'ADDON_UNAVAILABLE'
    | 'SCHEDULE_CLOSED'
    | 'ADDON_RULE_INVALID';
  message: string;
}

export interface RevalidatableCartLine {
  cartLineId: string;
  menuItemId: string;
  itemName: string;
  imageUrl: string | null;
  variantId: string | null;
  variantName: string | null;
  addons: Array<{ addonId: string; name: string; pricePaise: number }>;
  instructions: string;
  quantity: number;
  unitPricePaise: number;
  addonsTotalPaise: number;
  lineUnitTotalPaise: number;
  taxRateBpsOverride: number | null;
  statusFlag: 'OK' | 'PRICE_CHANGED' | 'UNAVAILABLE' | 'INVALID_CUSTOMIZATION';
  statusReason?: string;
}

export interface MenuCatalogItemForCart {
  id: string;
  name: string;
  basePricePaise: number;
  promoPricePaise: number | null;
  availabilityStatus: 'AVAILABLE' | 'SOLD_OUT' | 'HIDDEN' | 'ARCHIVED';
  taxRateBpsOverride: number | null;
  scheduleIds: string[];
  images: Array<{ signedUrl?: string | null; isPrimary: boolean }>;
  variants: Array<{ id: string; name: string; pricePaise: number; isAvailable: boolean }>;
  addonGroupLinks: Array<{
    addonGroupId: string;
    isRequiredOverride: boolean | null;
    minSelectionsOverride: number | null;
    maxSelectionsOverride: number | null;
  }>;
}

export interface MenuAddonGroupForCart {
  id: string;
  name: string;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
  addons: Array<{ id: string; name: string; pricePaise: number; isAvailable: boolean }>;
}

/**
 * Revalidates client cart entries against refreshed menu data & schedule availability.
 * Preserves items with explicit status flags & user notices rather than silently dropping or altering prices.
 */
export function revalidateCustomerCart(input: {
  lines: readonly RevalidatableCartLine[];
  items: readonly MenuCatalogItemForCart[];
  addonGroups: readonly MenuAddonGroupForCart[];
  schedules: readonly (MenuScheduleWindow & { id: string })[];
  timezone: string;
  at?: Date;
}): {
  lines: RevalidatableCartLine[];
  notices: CartRevalidationNoticeItem[];
} {
  const itemMap = new Map(input.items.map((i) => [i.id, i]));
  const groupMap = new Map(input.addonGroups.map((g) => [g.id, g]));
  const scheduleMap = new Map(input.schedules.map((s) => [s.id, s]));
  const checkAt = input.at ?? new Date();

  const updatedLines: RevalidatableCartLine[] = [];
  const notices: CartRevalidationNoticeItem[] = [];

  for (const line of input.lines) {
    const liveItem = itemMap.get(line.menuItemId);
    if (!liveItem || liveItem.availabilityStatus !== 'AVAILABLE') {
      const reason = !liveItem
        ? 'This dish is no longer on the menu.'
        : liveItem.availabilityStatus === 'SOLD_OUT'
          ? 'This dish is currently sold out.'
          : 'This dish is currently unavailable.';
      updatedLines.push({
        ...line,
        statusFlag: 'UNAVAILABLE',
        statusReason: reason,
      });
      notices.push({
        id: `${line.cartLineId}-unavail`,
        cartLineId: line.cartLineId,
        itemName: liveItem?.name ?? line.itemName,
        type: 'ITEM_UNAVAILABLE',
        message: `${liveItem?.name ?? line.itemName}: ${reason}`,
      });
      continue;
    }

    const linkedSchedules = liveItem.scheduleIds
      .map((id) => scheduleMap.get(id))
      .filter((s): s is MenuScheduleWindow & { id: string } => Boolean(s));

    if (!isMenuItemAvailableAt(liveItem.availabilityStatus, linkedSchedules, input.timezone, checkAt)) {
      const reason = 'Outside active menu schedule window.';
      updatedLines.push({
        ...line,
        itemName: liveItem.name,
        statusFlag: 'UNAVAILABLE',
        statusReason: reason,
      });
      notices.push({
        id: `${line.cartLineId}-sched`,
        cartLineId: line.cartLineId,
        itemName: liveItem.name,
        type: 'SCHEDULE_CLOSED',
        message: `${liveItem.name} is not currently served under active menu hours.`,
      });
      continue;
    }

    // Validate variant existence & availability
    let selectedVariantPricePaise: number | null = null;
    let nextVariantName = line.variantName;
    const availableVariants = liveItem.variants.filter((v) => v.isAvailable);

    if (line.variantId) {
      const liveVar = liveItem.variants.find((v) => v.id === line.variantId);
      if (!liveVar || !liveVar.isAvailable) {
        const reason = `Selected variant "${line.variantName ?? ''}" is no longer available.`;
        updatedLines.push({
          ...line,
          itemName: liveItem.name,
          statusFlag: 'UNAVAILABLE',
          statusReason: reason,
        });
        notices.push({
          id: `${line.cartLineId}-var`,
          cartLineId: line.cartLineId,
          itemName: liveItem.name,
          type: 'VARIANT_UNAVAILABLE',
          message: `${liveItem.name}: ${reason}`,
        });
        continue;
      }
      selectedVariantPricePaise = liveVar.pricePaise;
      nextVariantName = liveVar.name;
    } else if (availableVariants.length > 0) {
      const reason = 'Please select an available portion/variant for this dish.';
      updatedLines.push({
        ...line,
        itemName: liveItem.name,
        statusFlag: 'INVALID_CUSTOMIZATION',
        statusReason: reason,
      });
      notices.push({
        id: `${line.cartLineId}-reqvar`,
        cartLineId: line.cartLineId,
        itemName: liveItem.name,
        type: 'VARIANT_UNAVAILABLE',
        message: `${liveItem.name}: ${reason}`,
      });
      continue;
    }

    // Build live add-on rules & check add-on availability
    const activeLinkedGroups = liveItem.addonGroupLinks
      .map((link) => {
        const grp = groupMap.get(link.addonGroupId);
        if (!grp) return null;
        return {
          id: grp.id,
          name: grp.name,
          isRequired: link.isRequiredOverride ?? grp.isRequired,
          minSelections: link.minSelectionsOverride ?? grp.minSelections,
          maxSelections: link.maxSelectionsOverride ?? grp.maxSelections,
          addonIds: grp.addons.filter((a) => a.isAvailable).map((a) => a.id),
          addons: grp.addons,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const availableAddonMap = new Map<string, { id: string; name: string; pricePaise: number }>();
    for (const grp of activeLinkedGroups) {
      for (const addon of grp.addons) {
        if (addon.isAvailable) {
          availableAddonMap.set(addon.id, {
            id: addon.id,
            name: addon.name,
            pricePaise: addon.pricePaise,
          });
        }
      }
    }

    const missingAddons = line.addons.filter((a) => !availableAddonMap.has(a.addonId));
    if (missingAddons.length > 0) {
      const missingNames = missingAddons.map((a) => a.name).join(', ');
      const reason = `Selected add-on(s) unavailable: ${missingNames}. Edit item customization to continue.`;
      updatedLines.push({
        ...line,
        itemName: liveItem.name,
        statusFlag: 'INVALID_CUSTOMIZATION',
        statusReason: reason,
      });
      notices.push({
        id: `${line.cartLineId}-addon`,
        cartLineId: line.cartLineId,
        itemName: liveItem.name,
        type: 'ADDON_UNAVAILABLE',
        message: `${liveItem.name}: ${reason}`,
      });
      continue;
    }

    const evalResult = validateAndComputeMenuSelectionPrice({
      basePricePaise: liveItem.basePricePaise,
      promoPricePaise: liveItem.promoPricePaise,
      selectedVariantPricePaise,
      addonPricesPaise: Array.from(availableAddonMap.values()).map((a) => ({
        id: a.id,
        pricePaise: a.pricePaise,
      })),
      groupRules: activeLinkedGroups.map((g) => ({
        id: g.id,
        name: g.name,
        isRequired: g.isRequired,
        minSelections: g.minSelections,
        maxSelections: g.maxSelections,
        addonIds: g.addonIds,
      })),
      selectedAddonIds: line.addons.map((a) => a.addonId),
    });

    if (!evalResult.valid) {
      const reason = evalResult.errors[0] ?? 'Customization rules changed.';
      updatedLines.push({
        ...line,
        itemName: liveItem.name,
        statusFlag: 'INVALID_CUSTOMIZATION',
        statusReason: reason,
      });
      notices.push({
        id: `${line.cartLineId}-rule`,
        cartLineId: line.cartLineId,
        itemName: liveItem.name,
        type: 'ADDON_RULE_INVALID',
        message: `${liveItem.name}: ${reason}`,
      });
      continue;
    }

    const nextTotalUnit = evalResult.totalPricePaise;
    const priceChanged =
      nextTotalUnit !== line.lineUnitTotalPaise ||
      evalResult.unitPricePaise !== line.unitPricePaise;

    const refreshedAddons = line.addons.map((a) => {
      const fresh = availableAddonMap.get(a.addonId);
      return {
        addonId: a.addonId,
        name: fresh?.name ?? a.name,
        pricePaise: fresh?.pricePaise ?? a.pricePaise,
      };
    });

    const primaryImg =
      liveItem.images.find((img) => img.isPrimary)?.signedUrl ??
      liveItem.images[0]?.signedUrl ??
      line.imageUrl;

    updatedLines.push({
      ...line,
      itemName: liveItem.name,
      imageUrl: primaryImg ?? null,
      variantName: nextVariantName,
      addons: refreshedAddons,
      unitPricePaise: evalResult.unitPricePaise,
      addonsTotalPaise: evalResult.addonsTotalPaise,
      lineUnitTotalPaise: nextTotalUnit,
      taxRateBpsOverride: liveItem.taxRateBpsOverride,
      statusFlag: priceChanged ? 'PRICE_CHANGED' : 'OK',
      statusReason: priceChanged ? 'Menu price updated since added to cart.' : undefined,
    });

    if (priceChanged) {
      notices.push({
        id: `${line.cartLineId}-price`,
        cartLineId: line.cartLineId,
        itemName: liveItem.name,
        type: 'PRICE_CHANGED',
        message: `${liveItem.name} price updated cleanly to match the latest menu rate.`,
      });
    }
  }

  return { lines: updatedLines, notices };
}

export function estimateCartTotals(
  lines: readonly Pick<
    RevalidatableCartLine,
    'quantity' | 'lineUnitTotalPaise' | 'taxRateBpsOverride' | 'statusFlag'
  >[],
  taxConfig?: {
    gstEnabled: boolean;
    taxRateBps: number;
    taxInclusive: boolean;
  } | null
): {
  activeItemCount: number;
  subtotalPaise: number;
  estimatedTaxPaise: number | null;
  estimatedTotalPaise: number;
  hasUnavailableItems: boolean;
} {
  let activeItemCount = 0;
  let subtotalPaise = 0;
  let taxAcc = 0;
  let hasUnavailableItems = false;

  const canEstimateTax = Boolean(taxConfig && taxConfig.taxRateBps >= 0 && taxConfig.gstEnabled);

  for (const line of lines) {
    if (line.statusFlag === 'UNAVAILABLE' || line.statusFlag === 'INVALID_CUSTOMIZATION') {
      hasUnavailableItems = true;
      continue;
    }
    activeItemCount += line.quantity;
    const lineTotal = line.lineUnitTotalPaise * line.quantity;
    subtotalPaise += lineTotal;

    if (canEstimateTax && taxConfig) {
      const rateBps = line.taxRateBpsOverride ?? taxConfig.taxRateBps;
      if (rateBps > 0) {
        if (taxConfig.taxInclusive) {
          taxAcc += Math.round((lineTotal * rateBps) / (10000 + rateBps));
        } else {
          taxAcc += Math.round((lineTotal * rateBps) / 10000);
        }
      }
    }
  }

  const estimatedTaxPaise = canEstimateTax ? taxAcc : null;
  const estimatedTotalPaise =
    canEstimateTax && taxConfig && !taxConfig.taxInclusive
      ? subtotalPaise + taxAcc
      : subtotalPaise;

  return {
    activeItemCount,
    subtotalPaise,
    estimatedTaxPaise,
    estimatedTotalPaise,
    hasUnavailableItems,
  };
}
