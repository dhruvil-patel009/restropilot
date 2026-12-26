import { z } from 'zod';
import {
  KITCHEN_DISPLAY_DENSITIES,
  KITCHEN_ITEM_STATUSES,
  KITCHEN_PAPER_SIZES,
  KITCHEN_PRIORITIES,
  KITCHEN_ROUTING_MODES,
  KITCHEN_TICKET_STATUSES,
} from '@restropilot/types';

export const kitchenTicketStatusSchema = z.enum(KITCHEN_TICKET_STATUSES);
export const kitchenItemStatusSchema = z.enum(KITCHEN_ITEM_STATUSES);
export const kitchenPrioritySchema = z.enum(KITCHEN_PRIORITIES);
export const kitchenRoutingModeSchema = z.enum(KITCHEN_ROUTING_MODES);
export const kitchenDisplayDensitySchema = z.enum(KITCHEN_DISPLAY_DENSITIES);
export const kitchenPaperSizeSchema = z.enum(KITCHEN_PAPER_SIZES);

export const kitchenStationFormSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(2, 'Station name must be at least 2 characters').max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9_-]{2,24}$/,
      'Station code must be 2–24 uppercase characters (A-Z, 0-9, _, -)'
    ),
  description: z.string().trim().max(240).optional().default(''),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Enter a valid #RRGGBB hex color')
    .default('#8B5CF6'),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
  defaultPrepMinutes: z.coerce.number().int().min(1).max(180).default(15),
  isActive: z.boolean().default(true),
  isDefaultFallback: z.boolean().default(false),
});

export type KitchenStationFormValues = z.infer<typeof kitchenStationFormSchema>;

export const kitchenMenuItemRouteInputSchema = z.object({
  stationId: z.string().uuid(),
  isPrimary: z.boolean().default(true),
  prepTimeOverrideMinutes: z.coerce.number().int().min(1).max(180).nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).max(50).default(0),
});

export const kitchenSettingsFormSchema = z
  .object({
    defaultStationId: z.string().uuid().nullable().optional(),
    ticketDisplayDensity: kitchenDisplayDensitySchema.default('COMFORTABLE'),
    defaultPrepMinutes: z.coerce.number().int().min(1).max(180).default(15),
    delayWarningMinutes: z.coerce.number().int().min(1).max(180).default(12),
    urgentDelayMinutes: z.coerce.number().int().min(2).max(240).default(20),
    soundAlertsEnabled: z.boolean().default(true),
    autoPrintOnAccept: z.boolean().default(false),
    defaultPaperSize: kitchenPaperSizeSchema.default('80mm'),
    routingMode: kitchenRoutingModeSchema.default('ITEM_THEN_CATEGORY_THEN_FALLBACK'),
    foodReadyDisplayEnabled: z.boolean().default(false),
    kitchenThemePreference: z
      .enum(['orbit-dark', 'ivory-luxe', 'midnight-ocean', 'royal-graphite', 'system'])
      .default('orbit-dark'),
  })
  .refine((d) => d.urgentDelayMinutes > d.delayWarningMinutes, {
    message: 'Urgent delay threshold must be greater than warning threshold',
    path: ['urgentDelayMinutes'],
  });

export type KitchenSettingsFormValues = z.infer<typeof kitchenSettingsFormSchema>;

export const kitchenPriorityUpdateSchema = z
  .object({
    ticketId: z.string().uuid(),
    priority: kitchenPrioritySchema,
    reason: z.string().trim().max(240).optional().default(''),
    expectedVersion: z.number().int().positive().optional(),
  })
  .refine(
    (d) =>
      d.priority === 'NORMAL' || (typeof d.reason === 'string' && d.reason.trim().length >= 3),
    {
      message: 'Reason (minimum 3 characters) is required when escalating priority to High or Urgent',
      path: ['reason'],
    }
  );

export type KitchenPriorityUpdateValues = z.infer<typeof kitchenPriorityUpdateSchema>;

export const kitchenItemAdvanceSchema = z.object({
  ticketItemId: z.string().uuid(),
  targetStatus: z.enum(['PREPARING', 'READY']),
  deltaQuantity: z.coerce.number().int().min(1).max(100).optional(),
  expectedVersion: z.number().int().positive().optional(),
  reason: z.string().trim().max(240).optional(),
});

export type KitchenItemAdvanceValues = z.infer<typeof kitchenItemAdvanceSchema>;
