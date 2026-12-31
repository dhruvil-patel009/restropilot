import { z } from 'zod';
import {
  BILLING_INTERVALS,
  INVITATION_STATUSES,
  INVOICE_STATUSES,
  MENU_DIETARY_TAGS,
  MENU_ITEM_AVAILABILITY_STATUSES,
  MENU_SCHEDULE_TYPES,
  MENU_SPICE_LEVELS,
  ORDER_SOURCES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  RESTAURANT_STATUSES,
  SESSION_STATUSES,
  STOCK_MOVEMENT_TYPES,
  SUBSCRIPTION_STATUSES,
  TABLE_STATUSES,
  USER_ROLES,
} from '@restropilot/types';

export const userRoleSchema = z.enum(USER_ROLES);
export const restaurantStatusSchema = z.enum(RESTAURANT_STATUSES);
export const billingIntervalSchema = z.enum(BILLING_INTERVALS);
export const invitationStatusSchema = z.enum(INVITATION_STATUSES);
export const tableStatusSchema = z.enum(TABLE_STATUSES);
export const sessionStatusSchema = z.enum(SESSION_STATUSES);
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export const orderSourceSchema = z.enum(ORDER_SOURCES);
export const invoiceStatusSchema = z.enum(INVOICE_STATUSES);
export const paymentMethodSchema = z.enum(PAYMENT_METHODS);
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);
export const subscriptionStatusSchema = z.enum(SUBSCRIPTION_STATUSES);
export const stockMovementTypeSchema = z.enum(STOCK_MOVEMENT_TYPES);

export const createRestaurantInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'),
  currency: z.string().trim().toUpperCase().length(3).default('INR'),
  timezone: z.string().trim().min(2).default('Asia/Kolkata'),
});

export type CreateRestaurantInput = z.infer<typeof createRestaurantInputSchema>;

export const registerRestaurantBusinessSchema = z.object({
  name: z.string().trim().min(2, 'Restaurant name is required').max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'Slug is required')
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  businessType: z.string().trim().min(2, 'Business type is required').max(60),
  contactName: z.string().trim().min(2, 'Contact name is required').max(120),
  contactEmail: z.string().trim().toLowerCase().email('Enter a valid contact email'),
  contactPhone: z.string().trim().min(6, 'Contact phone is required').max(24),
  addressLine: z.string().trim().min(3, 'Address is required').max(240),
  city: z.string().trim().min(2, 'City is required').max(80),
  state: z.string().trim().min(2, 'State is required').max(80),
  postalCode: z.string().trim().min(3, 'Postal code is required').max(20),
  country: z.string().trim().min(2).max(80).default('India'),
  timezone: z.string().trim().min(2).default('Asia/Kolkata'),
  currency: z.string().trim().toUpperCase().length(3).default('INR'),
  gstin: z.string().trim().max(20).optional().default(''),
});

export const registerRestaurantAdminSchema = z.object({
  adminName: z.string().trim().min(2, 'Administrator name is required').max(120),
  adminEmail: z.string().trim().toLowerCase().email('Enter a valid administrator email'),
});

export const registerRestaurantSubscriptionSchema = z.object({
  planCode: z.string().trim().toUpperCase().min(2, 'Select a subscription plan'),
  trialDays: z.coerce.number().int().min(0).max(90).default(14),
});

export const registerRestaurantSchema = registerRestaurantBusinessSchema
  .merge(registerRestaurantAdminSchema)
  .merge(registerRestaurantSubscriptionSchema)
  .extend({
    idempotencyKey: z.string().trim().min(8).max(120),
  });

export type RegisterRestaurantInput = z.infer<typeof registerRestaurantSchema>;

export const manageRestaurantStatusSchema = z
  .object({
    restaurantId: z.string().uuid(),
    status: restaurantStatusSchema,
    reason: z.string().trim().max(300).optional(),
  })
  .refine(
    (data) =>
      (data.status !== 'SUSPENDED' && data.status !== 'ARCHIVED') ||
      (data.reason && data.reason.trim().length >= 3),
    {
      message: 'A reason (at least 3 characters) is required when suspending or archiving',
      path: ['reason'],
    }
  );

export const subscriptionPlanFormSchema = z.object({
  planCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(40)
    .regex(/^[A-Z0-9_]+$/, 'Plan code must be uppercase letters, numbers, or underscores'),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(240).optional().default(''),
  pricePaise: z.coerce.number().int().min(0, 'Price in paise must be >= 0'),
  currency: z.string().trim().toUpperCase().length(3).default('INR'),
  billingInterval: billingIntervalSchema.default('MONTHLY'),
  maxTables: z.coerce.number().int().positive().nullable().optional(),
  maxStaff: z.coerce.number().int().positive().nullable().optional(),
  featuresText: z.string().trim().optional().default(''),
  isActive: z.boolean().default(true),
});

export type SubscriptionPlanFormInput = z.infer<typeof subscriptionPlanFormSchema>;

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export const businessProfileSchema = z.object({
  name: z.string().trim().min(2, 'Display name is required').max(120),
  legalName: z.string().trim().max(160).optional().default(''),
  businessType: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).optional().default(''),
  tagline: z.string().trim().max(120).optional().default(''),
  contactName: z.string().trim().max(120).optional().default(''),
  contactEmail: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => v === '' || z.string().email().safeParse(v).success, 'Enter a valid email')
    .optional()
    .default(''),
  contactPhone: z.string().trim().max(24).optional().default(''),
  addressLine: z.string().trim().max(240).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  state: z.string().trim().max(80).optional().default(''),
  postalCode: z.string().trim().max(20).optional().default(''),
  country: z.string().trim().min(2).max(80).default('India'),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === '' || GSTIN_REGEX.test(v), 'Invalid 15-character GSTIN format')
    .optional()
    .default(''),
  fssaiNumber: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[0-9]{14}$/.test(v), 'FSSAI number must be 14 digits')
    .optional()
    .default(''),
  websiteUrl: z
    .string()
    .trim()
    .refine((v) => v === '' || z.string().url().safeParse(v).success, 'Enter a valid URL')
    .optional()
    .default(''),
  instagramHandle: z.string().trim().max(80).optional().default(''),
});

export type BusinessProfileFormValues = z.infer<typeof businessProfileSchema>;

export const brandingSettingsSchema = z.object({
  primaryColor: z.string().regex(HEX_COLOR_REGEX, 'Use a valid hex color (#RRGGBB)'),
  accentColor: z.string().regex(HEX_COLOR_REGEX, 'Use a valid hex color (#RRGGBB)'),
  menuTheme: z.enum(['emerald', 'minimal', 'warm']),
  tagline: z.string().trim().max(120).optional().default(''),
});

export const timeIntervalSchema = z.object({
  open: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid HH:mm time'),
  close: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid HH:mm time'),
});

export function validateIntervalsNoOverlap(
  intervals: readonly { open: string; close: string }[]
): boolean {
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  };
  const ranges = intervals.map((iv) => {
    const start = toMin(iv.open);
    const rawEnd = toMin(iv.close);
    return { start, end: rawEnd <= start ? rawEnd + 1440 : rawEnd };
  });
  ranges.sort((a, b) => a.start - b.start);
  for (let i = 1; i < ranges.length; i++) {
    if (ranges[i]!.start < ranges[i - 1]!.end) {
      return false;
    }
  }
  return true;
}

export const operatingDaySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    isOpen: z.boolean(),
    intervals: z.array(timeIntervalSchema),
  })
  .refine((d) => !d.isOpen || d.intervals.length > 0, {
    message: 'Open days must have at least one time interval',
  })
  .refine((d) => validateIntervalsNoOverlap(d.intervals), {
    message: 'Time intervals cannot overlap',
  });

export const specialHoursSchema = z
  .object({
    specialDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
    label: z.string().trim().min(1, 'Label is required').max(80),
    isClosed: z.boolean(),
    intervals: z.array(timeIntervalSchema),
  })
  .refine((d) => d.isClosed || d.intervals.length > 0, {
    message: 'Open special dates must include at least one interval',
  })
  .refine((d) => validateIntervalsNoOverlap(d.intervals), {
    message: 'Time intervals cannot overlap',
  });

export const regionalSettingsSchema = z.object({
  currency: z.string().trim().toUpperCase().length(3),
  timezone: z.string().trim().min(2),
  defaultLanguage: z.enum(['en', 'gu', 'hi']),
  dateFormat: z.enum(['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']),
  timeFormat: z.enum(['12h', '24h']),
});

export const taxSettingsSchema = z.object({
  gstEnabled: z.boolean(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === '' || GSTIN_REGEX.test(v), 'Invalid 15-character GSTIN format')
    .optional()
    .default(''),
  gstLegalName: z.string().trim().max(160).optional().default(''),
  gstRegisteredAddress: z.string().trim().max(240).optional().default(''),
  taxRateBps: z.coerce.number().int().min(0).max(10000),
  serviceChargeBps: z.coerce.number().int().min(0).max(10000),
  taxInclusive: z.boolean(),
});

export const invoiceSettingsSchema = z.object({
  invoicePrefix: z.string().trim().toUpperCase().min(1).max(12),
  receiptHeader: z.string().trim().max(200).optional().default(''),
  receiptFooter: z.string().trim().max(200).optional().default(''),
  showLogoOnReceipt: z.boolean(),
  showContactOnReceipt: z.boolean(),
  showTaxOnReceipt: z.boolean(),
  thankYouMessage: z.string().trim().max(160).optional().default(''),
  paperSize: z.enum(['58mm', '80mm']),
  a4InvoiceEnabled: z.boolean(),
});

export const orderSettingsSchema = z.object({
  dineInEnabled: z.boolean(),
  takeawayEnabled: z.boolean(),
  allowCustomerSelfOrder: z.boolean(),
  requireWaiterApproval: z.boolean(),
  allowCallWaiter: z.boolean(),
  allowBillRequest: z.boolean(),
  allowSpecialInstructions: z.boolean(),
  requireCancelApproval: z.boolean(),
  defaultPrepMinutes: z.coerce.number().int().min(1).max(180),
});

export const notificationSettingsSchema = z.object({
  notifyNewOrder: z.boolean(),
  notifyWaiterRequest: z.boolean(),
  notifyFoodReady: z.boolean(),
  notifyBillRequest: z.boolean(),
  notifyLowStock: z.boolean(),
  notifySubscriptionExpiry: z.boolean(),
  soundEnabled: z.boolean(),
});

// Day 7: Menu & Category Management Schemas
export const menuItemAvailabilitySchema = z.enum(MENU_ITEM_AVAILABILITY_STATUSES);
export const menuDietaryTagSchema = z.enum(MENU_DIETARY_TAGS);
export const menuSpiceLevelSchema = z.enum(MENU_SPICE_LEVELS);
export const menuScheduleTypeSchema = z.enum(MENU_SCHEDULE_TYPES);

export const SLUG_REGEX = /^[a-z0-9-]+$/;
export const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const ALLOWED_MENU_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MENU_CATEGORY_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const MENU_ITEM_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export function validateMenuImageFile(
  file: { type: string; size: number },
  maxBytes = MENU_ITEM_IMAGE_MAX_BYTES
): { valid: true } | { valid: false; error: string } {
  if (!ALLOWED_MENU_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_MENU_IMAGE_MIME_TYPES)[number])) {
    return { valid: false, error: 'Only JPEG, PNG, and WebP images are supported.' };
  }
  if (file.size <= 0 || file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    return { valid: false, error: `Image must be ${maxMb} MB or smaller.` };
  }
  return { valid: true };
}

export function validateDietaryTagsCompatible(tags: readonly string[]): boolean {
  if (tags.length === 0) return false;
  const hasNonVeg = tags.includes('NON_VEG');
  const hasVeg = tags.includes('VEG') || tags.includes('VEGAN') || tags.includes('JAIN');
  if (hasNonVeg && hasVeg) return false;
  if (tags.includes('VEGAN') && tags.includes('CONTAINS_EGG')) return false;
  return true;
}

export const menuCategoryFormSchema = z
  .object({
    id: z.string().uuid().optional().nullable(),
    name: z.string().trim().min(1, 'Category name is required').max(80),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(SLUG_REGEX, 'Slug may only contain lowercase letters, numbers, and hyphens')
      .max(90)
      .optional()
      .or(z.literal('')),
    description: z.string().trim().max(300).optional().default(''),
    parentCategoryId: z.string().uuid().nullable().optional().default(null),
    imagePath: z.string().trim().max(300).nullable().optional().default(null),
    iconName: z.string().trim().max(40).nullable().optional().default(null),
    sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
    isActive: z.boolean().default(true),
  })
  .refine((d) => !d.id || !d.parentCategoryId || d.id !== d.parentCategoryId, {
    message: 'Category cannot be its own parent',
    path: ['parentCategoryId'],
  });

export type MenuCategoryFormValues = z.infer<typeof menuCategoryFormSchema>;

export const menuItemVariantInputSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'Variant name is required').max(60),
  pricePaise: z.coerce.number().int().min(0, 'Variant price cannot be negative'),
  isAvailable: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isDefault: z.boolean().default(false),
  skuCode: z.string().trim().max(40).nullable().optional().default(null),
});

export const menuItemAddonGroupLinkInputSchema = z
  .object({
    addonGroupId: z.string().uuid(),
    sortOrder: z.coerce.number().int().min(0).default(0),
    isRequiredOverride: z.boolean().nullable().optional().default(null),
    minSelectionsOverride: z.coerce.number().int().min(0).nullable().optional().default(null),
    maxSelectionsOverride: z.coerce.number().int().min(1).nullable().optional().default(null),
  })
  .refine(
    (d) =>
      d.maxSelectionsOverride === null ||
      d.minSelectionsOverride === null ||
      d.maxSelectionsOverride >= d.minSelectionsOverride,
    { message: 'Maximum selections cannot be less than minimum selections' }
  );

export const menuItemImageInputSchema = z.object({
  id: z.string().uuid().optional(),
  storagePath: z.string().trim().min(5),
  isPrimary: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).default(0),
  altText: z.string().trim().max(160).nullable().optional().default(null),
  mimeType: z.enum(ALLOWED_MENU_IMAGE_MIME_TYPES).nullable().optional().default(null),
  fileSizeBytes: z.number().int().positive().max(MENU_ITEM_IMAGE_MAX_BYTES).nullable().optional().default(null),
});

export const menuItemFormSchema = z
  .object({
    id: z.string().uuid().optional().nullable(),
    expectedVersion: z.number().int().positive().optional().nullable(),
    categoryId: z.string().uuid('Select a category'),
    subcategoryId: z.string().uuid().nullable().optional().default(null),
    name: z.string().trim().min(1, 'Food name is required').max(120),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(SLUG_REGEX, 'Slug may only contain lowercase letters, numbers, and hyphens')
      .max(140)
      .optional()
      .or(z.literal('')),
    description: z.string().trim().max(800).optional().default(''),
    basePricePaise: z.coerce.number().int().min(0, 'Base price cannot be negative'),
    promoPricePaise: z.coerce.number().int().min(0).nullable().optional().default(null),
    dietaryTags: z
      .array(menuDietaryTagSchema)
      .min(1, 'Select at least one dietary tag')
      .refine(validateDietaryTagsCompatible, {
        message: 'Incompatible dietary tags selected (e.g. Non-veg with Veg/Vegan/Jain)',
      }),
    allergens: z.array(z.string().trim().min(1).max(40)).default([]),
    allergenNotes: z.string().trim().max(240).optional().default(''),
    prepTimeMinutes: z.coerce.number().int().min(1).max(240).default(15),
    spiceLevel: menuSpiceLevelSchema.default('NONE'),
    isBestseller: z.boolean().default(false),
    isChefRecommended: z.boolean().default(false),
    isFeatured: z.boolean().default(false),
    availabilityStatus: menuItemAvailabilitySchema.default('AVAILABLE'),
    sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
    taxCategoryName: z.string().trim().max(80).nullable().optional().default(null),
    taxRateBpsOverride: z.coerce.number().int().min(0).max(10000).nullable().optional().default(null),
    variants: z.array(menuItemVariantInputSchema).default([]),
    addonGroupLinks: z.array(menuItemAddonGroupLinkInputSchema).default([]),
    images: z.array(menuItemImageInputSchema).default([]),
    scheduleIds: z.array(z.string().uuid()).default([]),
  })
  .refine(
    (d) => d.promoPricePaise === null || d.promoPricePaise < d.basePricePaise,
    {
      message: 'Promotional price must be strictly lower than base price',
      path: ['promoPricePaise'],
    }
  )
  .refine(
    (d) => !d.subcategoryId || d.subcategoryId !== d.categoryId,
    {
      message: 'Subcategory must differ from parent category',
      path: ['subcategoryId'],
    }
  )
  .refine(
    (d) => {
      const seen = new Set<string>();
      for (const v of d.variants) {
        const key = v.name.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
      }
      return true;
    },
    {
      message: 'Duplicate variant names are not allowed on the same dish',
      path: ['variants'],
    }
  );

export type MenuItemFormValues = z.infer<typeof menuItemFormSchema>;

export const menuAddonInputSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'Add-on name is required').max(80),
  pricePaise: z.coerce.number().int().min(0, 'Add-on price cannot be negative'),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const menuAddonGroupFormSchema = z
  .object({
    id: z.string().uuid().optional().nullable(),
    name: z.string().trim().min(1, 'Group name is required').max(80),
    description: z.string().trim().max(240).optional().default(''),
    isRequired: z.boolean().default(false),
    minSelections: z.coerce.number().int().min(0).max(50).default(0),
    maxSelections: z.coerce.number().int().min(1).max(50).default(1),
    sortOrder: z.coerce.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
    addons: z.array(menuAddonInputSchema).default([]),
  })
  .refine((d) => d.maxSelections >= d.minSelections, {
    message: 'Maximum selections must be >= minimum selections',
    path: ['maxSelections'],
  })
  .refine((d) => !d.isRequired || d.minSelections >= 1, {
    message: 'Required add-on groups must require at least 1 selection',
    path: ['minSelections'],
  })
  .refine(
    (d) => {
      if (!d.isRequired || !d.isActive) return true;
      const availableCount = d.addons.filter((a) => a.isAvailable).length;
      return availableCount >= d.minSelections;
    },
    {
      message: 'Required add-on group must have enough available add-on options to satisfy minimum selections',
      path: ['addons'],
    }
  );

export type MenuAddonGroupFormValues = z.infer<typeof menuAddonGroupFormSchema>;

export const menuScheduleFormSchema = z
  .object({
    id: z.string().uuid().optional().nullable(),
    name: z.string().trim().min(1, 'Schedule name is required').max(80),
    scheduleType: menuScheduleTypeSchema.default('CUSTOM'),
    description: z.string().trim().max(240).optional().default(''),
    daysOfWeek: z
      .array(z.number().int().min(0).max(6))
      .min(1, 'Select at least one day of the week'),
    startTime: z.string().regex(TIME_HHMM_REGEX, 'Use HH:mm 24-hour time'),
    endTime: z.string().regex(TIME_HHMM_REGEX, 'Use HH:mm 24-hour time'),
    isEnabled: z.boolean().default(true),
    priority: z.coerce.number().int().min(0).max(100).default(0),
    itemIds: z.array(z.string().uuid()).optional(),
  })
  .refine((d) => d.startTime !== d.endTime, {
    message: 'Start and end time cannot be identical',
    path: ['endTime'],
  });

export type MenuScheduleFormValues = z.infer<typeof menuScheduleFormSchema>;

export * from './tables';
export * from './customerMenu';
export * from './ordering';
export * from './kitchen';
export * from './staff';
export * from './inventory';
export * from './billing';
export * from './demoBookings';
