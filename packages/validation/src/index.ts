import { z } from 'zod';
import {
  INVOICE_STATUSES,
  ORDER_SOURCES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  SESSION_STATUSES,
  STOCK_MOVEMENT_TYPES,
  SUBSCRIPTION_STATUSES,
  TABLE_STATUSES,
  USER_ROLES,
} from '@restropilot/types';

export const userRoleSchema = z.enum(USER_ROLES);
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
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  currency: z.string().trim().length(3).default('INR'),
  timezone: z.string().trim().min(2).default('Asia/Kolkata'),
});

export type CreateRestaurantInput = z.infer<typeof createRestaurantInputSchema>;
