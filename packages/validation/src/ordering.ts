import { z } from 'zod';
import { DINING_AUTH_POLICIES, SERVICE_REQUEST_TYPES } from '@restropilot/types';

export const diningAuthPolicySchema = z.enum(DINING_AUTH_POLICIES);
export const serviceRequestTypeSchema = z.enum(SERVICE_REQUEST_TYPES);

export const orderingPolicySettingsSchema = z
  .object({
    dineInEnabled: z.boolean(),
    takeawayEnabled: z.boolean(),
    qrOrderingEnabled: z.boolean(),
    diningAuthPolicy: diningAuthPolicySchema,
    requireWaiterApproval: z.boolean(),
    requireTablePinForSession: z.boolean(),
    sessionCredentialTtlMinutes: z.coerce.number().int().min(15).max(480),
    allowAdditionalOrders: z.boolean(),
    customerCancelWindowMinutes: z.coerce.number().int().min(0).max(30),
    customerCanCancelAccepted: z.boolean(),
    maxQuantityPerItem: z.coerce.number().int().min(1).max(50),
    maxItemsPerOrder: z.coerce.number().int().min(1).max(100),
    allowSpecialInstructions: z.boolean(),
    allowCallWaiter: z.boolean(),
    allowBillRequest: z.boolean(),
    requireCancelApproval: z.boolean(),
    defaultPrepMinutes: z.coerce.number().int().min(1).max(180),
    showPrepTimeEstimates: z.boolean(),
    soundAlertNewOrder: z.boolean(),
  })
  .refine((d) => !d.qrOrderingEnabled || d.diningAuthPolicy !== 'DISABLED', {
    message:
      'Choose a valid dining authorization policy (Staff Activated Session or Short-Lived QR Token) before enabling QR ordering.',
    path: ['diningAuthPolicy'],
  });

export type OrderingPolicySettingsValues = z.infer<typeof orderingPolicySettingsSchema>;

export const openTableSessionSchema = z.object({
  tableId: z.string().uuid('Select a valid restaurant table'),
  guestCount: z.coerce.number().int().min(1, 'Minimum 1 guest').max(40, 'Maximum 40 guests'),
  assignedStaffId: z.string().uuid().optional().nullable(),
  pin: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{4,6}$/.test(v), 'Table PIN must be 4 to 6 digits')
    .optional()
    .default(''),
  notes: z.string().trim().max(240).optional().default(''),
});

export type OpenTableSessionFormValues = z.infer<typeof openTableSessionSchema>;

export const submitOrderItemLineSchema = z.object({
  menuItemId: z.string().uuid(),
  variantId: z.string().uuid().nullable(),
  addonIds: z.array(z.string().uuid()).default([]),
  quantity: z.coerce.number().int().min(1).max(50),
  specialInstructions: z.string().trim().max(240).optional().default(''),
  clientEstimatedUnitPaise: z.number().int().min(0).optional(),
});

export const submitManualOrderSchema = z.object({
  tableId: z.string().uuid('Select a valid table'),
  sessionId: z.string().uuid().optional().nullable(),
  guestCount: z.coerce.number().int().min(1).max(40).default(2),
  items: z.array(submitOrderItemLineSchema).min(1, 'Add at least one item to place an order'),
  customerInstructions: z.string().trim().max(300).optional().default(''),
  staffNotes: z.string().trim().max(300).optional().default(''),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export type SubmitManualOrderValues = z.infer<typeof submitManualOrderSchema>;

export const transitionOrderStatusSchema = z
  .object({
    orderId: z.string().uuid(),
    toStatus: z.enum(['ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'REJECTED', 'CANCELLED']),
    expectedVersion: z.number().int().min(1).optional(),
    reason: z.string().trim().max(240).optional().default(''),
  })
  .refine(
    (d) =>
      (d.toStatus !== 'REJECTED' && d.toStatus !== 'CANCELLED') || d.reason.trim().length >= 3,
    {
      message: 'Provide a clear reason (at least 3 characters) when rejecting or cancelling an order.',
      path: ['reason'],
    }
  );

export type TransitionOrderStatusValues = z.infer<typeof transitionOrderStatusSchema>;

export const customerServiceRequestInputSchema = z.object({
  requestType: serviceRequestTypeSchema,
  notes: z.string().trim().max(200).optional().default(''),
});

export type CustomerServiceRequestInputValues = z.infer<typeof customerServiceRequestInputSchema>;
