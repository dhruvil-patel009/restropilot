import type {
  MenuDietaryTag,
  MenuItemAvailabilityStatus,
  MenuScheduleType,
  MenuSpiceLevel,
} from './index';

export const CUSTOMER_MENU_LANGUAGES = ['en', 'hi', 'gu'] as const;
export type CustomerMenuLanguage = (typeof CUSTOMER_MENU_LANGUAGES)[number];

export const CUSTOMER_MENU_DISPLAY_STYLES = ['GRID', 'LIST', 'COMPACT'] as const;
export type CustomerMenuDisplayStyle = (typeof CUSTOMER_MENU_DISPLAY_STYLES)[number];

export interface MenuTranslationEntry {
  name?: string;
  description?: string;
}

export type MenuTranslationMap = Partial<Record<CustomerMenuLanguage, MenuTranslationEntry>>;

export interface CustomerMenuSettings {
  isPublicMenuEnabled: boolean;
  showWelcomeScreen: boolean;
  welcomeMessage: string;
  defaultLanguage: CustomerMenuLanguage;
  supportedLanguages: CustomerMenuLanguage[];
  showPublicContact: boolean;
  showPublicAddress: boolean;
  displayStyle: CustomerMenuDisplayStyle;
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

export interface PublicMenuOperatingDay {
  dayOfWeek: number;
  isOpen: boolean;
  intervals: Array<{ open: string; close: string }>;
}

export interface PublicMenuSpecialDay {
  specialDate: string;
  label: string;
  isClosed: boolean;
  intervals: Array<{ open: string; close: string }>;
}

export interface PublicMenuCategory {
  id: string;
  parentCategoryId: string | null;
  name: string;
  slug: string;
  description: string | null;
  imageUrl?: string | null;
  iconName: string | null;
  sortOrder: number;
  translations: MenuTranslationMap;
}

export interface PublicMenuItemVariant {
  id: string;
  name: string;
  pricePaise: number;
  isAvailable: boolean;
  sortOrder: number;
  isDefault: boolean;
  translations: MenuTranslationMap;
}

export interface PublicMenuItemImage {
  id: string;
  signedUrl?: string | null;
  isPrimary: boolean;
  sortOrder: number;
  altText: string | null;
}

export interface PublicMenuItemAddonGroupLink {
  id: string;
  addonGroupId: string;
  sortOrder: number;
  isRequiredOverride: boolean | null;
  minSelectionsOverride: number | null;
  maxSelectionsOverride: number | null;
}

export interface PublicMenuItem {
  id: string;
  categoryId: string;
  subcategoryId: string | null;
  name: string;
  slug: string;
  description: string | null;
  basePricePaise: number;
  promoPricePaise: number | null;
  dietaryTags: MenuDietaryTag[];
  allergens: string[];
  allergenNotes: string | null;
  prepTimeMinutes: number;
  spiceLevel: MenuSpiceLevel;
  isVeg: boolean;
  isBestseller: boolean;
  isChefRecommended: boolean;
  isFeatured: boolean;
  availabilityStatus: MenuItemAvailabilityStatus;
  sortOrder: number;
  taxCategoryName: string | null;
  taxRateBpsOverride: number | null;
  translations: MenuTranslationMap;
  variants: PublicMenuItemVariant[];
  images: PublicMenuItemImage[];
  addonGroupLinks: PublicMenuItemAddonGroupLink[];
  scheduleIds: string[];
}

export interface PublicMenuAddon {
  id: string;
  addonGroupId: string;
  name: string;
  pricePaise: number;
  isVeg: boolean;
  isAvailable: boolean;
  sortOrder: number;
  translations: MenuTranslationMap;
}

export interface PublicMenuAddonGroup {
  id: string;
  name: string;
  description: string | null;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
  sortOrder: number;
  translations: MenuTranslationMap;
  addons: PublicMenuAddon[];
}

export interface PublicMenuSchedule {
  id: string;
  name: string;
  scheduleType: MenuScheduleType;
  description: string | null;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  isEnabled: boolean;
  priority: number;
}

export interface PublicTaxEstimateConfig {
  gstEnabled: boolean;
  taxRateBps: number;
  serviceChargeBps: number;
  taxInclusive: boolean;
  taxCategories: Array<{ name: string; rateBps: number }>;
}

export type PublicMenuStatus =
  | 'VALID'
  | 'INVALID'
  | 'INACTIVE_QR'
  | 'REGENERATED'
  | 'INACTIVE_TABLE'
  | 'INACTIVE_RESTAURANT'
  | 'MENU_DISABLED'
  | 'RATE_LIMITED';

export interface PublicCustomerMenuPayload {
  status: PublicMenuStatus;
  message: string;
  syncChannelKey?: string;
  menuRevision?: number;
  fetchedAt?: string;
  restaurant?: {
    publicKey: string;
    publicSlug: string;
    publicName: string;
    tagline: string | null;
    description: string | null;
    currency: string;
    timezone: string;
    logoUrl: string | null;
    coverUrl: string | null;
    primaryColor: string;
    accentColor: string;
    menuTheme: string;
    defaultLanguage: CustomerMenuLanguage;
    supportedLanguages: CustomerMenuLanguage[];
    showWelcomeScreen: boolean;
    welcomeMessage: string | null;
    displayStyle: CustomerMenuDisplayStyle;
    showFeaturedSection: boolean;
    showBestsellersSection: boolean;
    showChefRecommendedSection: boolean;
    promotionalBannerEnabled: boolean;
    promotionalBannerText: string | null;
    publicAddress: string | null;
    publicPhone: string | null;
    publicEmail: string | null;
    websiteUrl: string | null;
    publicPolicies: string | null;
    dineInEnabled: boolean;
    takeawayEnabled: boolean;
    allowSpecialInstructions: boolean;
    assistanceConfig: {
      allowCallWaiter: boolean;
      allowRequestWater: boolean;
      allowRequestAssistance: boolean;
      allowBillRequest: boolean;
    };
    taxEstimateConfig: PublicTaxEstimateConfig;
  };
  table?: {
    publicTableKey: string;
    displayName: string;
    tableCode: string;
    floorName: string | null;
    sectionName: string | null;
  };
  weeklyHours?: PublicMenuOperatingDay[];
  specialHours?: PublicMenuSpecialDay[];
  categories?: PublicMenuCategory[];
  items?: PublicMenuItem[];
  addonGroups?: PublicMenuAddonGroup[];
  schedules?: PublicMenuSchedule[];
}

export interface CustomerCartAddonSnapshot {
  addonId: string;
  name: string;
  pricePaise: number;
}

export interface CustomerCartItem {
  cartLineId: string;
  menuItemId: string;
  itemName: string;
  imageUrl: string | null;
  variantId: string | null;
  variantName: string | null;
  addons: CustomerCartAddonSnapshot[];
  instructions: string;
  quantity: number;
  unitPricePaise: number;
  addonsTotalPaise: number;
  lineUnitTotalPaise: number;
  taxRateBpsOverride: number | null;
  statusFlag: 'OK' | 'PRICE_CHANGED' | 'UNAVAILABLE' | 'INVALID_CUSTOMIZATION';
  statusReason?: string;
}

export interface CartRevalidationNotice {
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

/**
 * Contract exposed for Day 10 live customer order submission.
 * Prices in client cart remain estimates and MUST be re-validated & recomputed server-side in Day 10.
 */
export interface CartOrderPreparationPayload {
  qrToken: string;
  restaurantPublicKey: string;
  tablePublicKey: string;
  language: CustomerMenuLanguage;
  menuRevision: number | null;
  isStaleData: boolean;
  items: Array<{
    menuItemId: string;
    variantId: string | null;
    addonIds: string[];
    quantity: number;
    specialInstructions: string;
    clientEstimatedUnitPaise: number;
  }>;
  estimatedSubtotalPaise: number;
  estimatedTaxPaise: number | null;
  estimatedTotalPaise: number;
}
