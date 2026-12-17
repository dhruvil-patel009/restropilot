import { z } from 'zod';
import {
  BILLING_INTERVALS,
  INVITATION_STATUSES,
  INVOICE_STATUSES,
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
