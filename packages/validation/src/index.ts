import { z } from 'zod';
import {
  INVOICE_STATUSES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  TABLE_STATUSES,
  USER_ROLES,
} from '@restropilot/types';

export const userRoleSchema = z.enum(USER_ROLES);
export const tableStatusSchema = z.enum(TABLE_STATUSES);
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export const invoiceStatusSchema = z.enum(INVOICE_STATUSES);
export const paymentMethodSchema = z.enum(PAYMENT_METHODS);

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
