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
