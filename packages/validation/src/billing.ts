import { z } from 'zod';
import {
  BILLING_MODES,
  CASH_MOVEMENT_KINDS,
  DISCOUNT_VALUE_TYPES,
  INVOICE_ROUNDING_MODES,
  PAYMENT_METHODS,
  RECEIPT_PRINT_FORMATS,
  SPLIT_MODES,
} from '@restropilot/types';

const UPI_HANDLE_VALIDATION_REGEX = /^[a-zA-Z0-9._-]{2,128}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;
function isValidUpiHandle(raw: string): boolean {
  const cleaned = raw.trim().toLowerCase();
  return UPI_HANDLE_VALIDATION_REGEX.test(cleaned) && !cleaned.includes('..');
}

export const billingModeSchema = z.enum(BILLING_MODES);
export const discountValueTypeSchema = z.enum(DISCOUNT_VALUE_TYPES);
export const splitModeSchema = z.enum(SPLIT_MODES);
export const cashMovementKindSchema = z.enum(CASH_MOVEMENT_KINDS);
export const receiptPrintFormatSchema = z.enum(RECEIPT_PRINT_FORMATS);
export const invoiceRoundingModeSchema = z.enum(INVOICE_ROUNDING_MODES);

export const posOrderSubmitSchema = z
  .object({
    restaurantId: z.string().uuid(),
    billingMode: billingModeSchema,
    tableId: z.string().uuid().optional().nullable(),
    sessionId: z.string().uuid().optional().nullable(),
    guestCount: z.coerce.number().int().min(1).max(40).default(1),
    customerInstructions: z.string().trim().max(400).optional().nullable(),
    staffNotes: z.string().trim().max(400).optional().nullable(),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
    items: z
      .array(
        z.object({
          menuItemId: z.string().uuid(),
          variantId: z.string().uuid().optional().nullable(),
          addonIds: z.array(z.string().uuid()).default([]),
          quantity: z.coerce.number().int().min(1).max(99),
          specialInstructions: z.string().trim().max(240).optional().nullable(),
        })
      )
      .min(1, 'Select at least one menu item for the POS order'),
  })
  .refine((d) => d.billingMode !== 'DINE_IN' || Boolean(d.tableId || d.sessionId), {
    message: 'Select a table or active dining session for dine-in orders',
    path: ['tableId'],
  });

export const prepareOrFinalizeInvoiceSchema = z
  .object({
    restaurantId: z.string().uuid(),
    action: z.enum(['DRAFT', 'FINALIZE']).default('FINALIZE'),
    invoiceId: z.string().uuid().optional().nullable(),
    sessionId: z.string().uuid().optional().nullable(),
    customerId: z.string().uuid().optional().nullable(),
    customerName: z.string().trim().max(120).optional().nullable(),
    customerPhone: z.string().trim().max(24).optional().nullable(),
    customerGstin: z
      .string()
      .trim()
      .toUpperCase()
      .max(20)
      .refine((v) => !v || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v), {
        message: 'Enter a valid 15-character customer GSTIN or leave blank',
      })
      .optional()
      .nullable(),
    placeOfSupplyStateCode: z.string().trim().max(4).optional().nullable(),
    invoiceDiscountType: discountValueTypeSchema.default('PERCENTAGE'),
    invoiceDiscountValue: z.coerce.number().min(0).default(0),
    invoiceDiscountReason: z.string().trim().max(160).optional().default(''),
    notes: z.string().trim().max(400).optional().nullable(),
    idempotencyKey: z.string().trim().min(8).max(120).optional().nullable(),
    selectedItems: z
      .array(
        z.object({
          orderItemId: z.string().uuid(),
          quantity: z.coerce.number().int().min(1).max(999),
          hsnSac: z.string().trim().max(16).optional().nullable(),
          taxExempt: z.boolean().optional().default(false),
          discountType: discountValueTypeSchema.optional(),
          discountValue: z.coerce.number().min(0).optional(),
          discountReason: z.string().trim().max(120).optional().nullable(),
        })
      )
      .optional(),
  })
  .refine(
    (d) => !(d.invoiceDiscountValue > 0 && d.invoiceDiscountReason.trim().length < 2),
    {
      message: 'Enter a reason when applying an invoice discount',
      path: ['invoiceDiscountReason'],
    }
  )
  .refine((d) => Boolean(d.sessionId || (d.selectedItems && d.selectedItems.length > 0)), {
    message: 'Select a dining session or specific billable items',
    path: ['sessionId'],
  });

export const voidInvoiceSchema = z.object({
  restaurantId: z.string().uuid(),
  invoiceId: z.string().uuid(),
  reason: z.string().trim().min(4, 'Void reason must be at least 4 characters').max(240),
});

export const configureInvoiceSplitsSchema = z
  .object({
    restaurantId: z.string().uuid(),
    invoiceId: z.string().uuid(),
    splitMode: splitModeSchema,
    splits: z
      .array(
        z.object({
          label: z.string().trim().min(1, 'Split label is required').max(60),
          allocatedSubtotalPaise: z.coerce.number().int().min(0).optional().default(0),
          allocatedTaxPaise: z.coerce.number().int().min(0).optional().default(0),
          allocatedDiscountPaise: z.coerce.number().int().min(0).optional().default(0),
          allocatedRoundOffPaise: z.coerce.number().int().optional().default(0),
          allocatedTotalPaise: z.coerce.number().int().min(1, 'Split amount must be positive'),
          itemAllocations: z
            .array(
              z.object({
                invoiceItemId: z.string().uuid(),
                quantity: z.coerce.number().int().min(1),
                amountPaise: z.coerce.number().int().min(0),
              })
            )
            .optional()
            .default([]),
        })
      )
      .min(2, 'Split billing requires at least 2 parts')
      .max(20),
  });

export const confirmInvoicePaymentSchema = z
  .object({
    restaurantId: z.string().uuid(),
    invoiceId: z.string().uuid(),
    splitId: z.string().uuid().optional().nullable(),
    attemptId: z.string().uuid().optional().nullable(),
    method: z.enum(PAYMENT_METHODS),
    amountPaise: z.coerce.number().int().min(1, 'Payment amount must be greater than zero'),
    cashTenderedPaise: z.coerce.number().int().min(0).optional().nullable(),
    cashRegisterSessionId: z.string().uuid().optional().nullable(),
    referenceNumber: z.string().trim().max(120).optional().nullable(),
    externalTerminalRef: z.string().trim().max(120).optional().nullable(),
    notes: z.string().trim().max(240).optional().nullable(),
    idempotencyKey: z.string().trim().min(8).max(120).optional().nullable(),
  })
  .refine(
    (d) =>
      d.method !== 'UPI' ||
      Boolean(d.referenceNumber && d.referenceNumber.trim().length >= 6),
    {
      message: 'UPI payments require a verified UTR / transaction reference (min 6 characters)',
      path: ['referenceNumber'],
    }
  )
  .refine(
    (d) =>
      d.method !== 'CASH' ||
      d.cashTenderedPaise === undefined ||
      d.cashTenderedPaise === null ||
      d.cashTenderedPaise >= d.amountPaise,
    {
      message: 'Cash tendered cannot be less than the cash payment amount',
      path: ['cashTenderedPaise'],
    }
  );

export const openCashRegisterSessionSchema = z.object({
  restaurantId: z.string().uuid(),
  registerId: z.string().uuid(),
  openingFloatPaise: z.coerce.number().int().min(0, 'Opening float cannot be negative'),
  notes: z.string().trim().max(240).optional().nullable(),
});

export const recordCashMovementSchema = z.object({
  restaurantId: z.string().uuid(),
  registerSessionId: z.string().uuid(),
  movementKind: z.enum(['CASH_IN', 'CASH_OUT']),
  amountPaise: z.coerce.number().int().min(1, 'Movement amount must be positive'),
  reason: z.string().trim().min(3, 'Enter a reason for the cash drawer movement').max(200),
});

export const closeCashRegisterSessionSchema = z.object({
  restaurantId: z.string().uuid(),
  registerSessionId: z.string().uuid(),
  countedClosingPaise: z.coerce.number().int().min(0, 'Counted closing cash cannot be negative'),
  closingNotes: z.string().trim().max(400).optional().nullable(),
  markManagerReviewed: z.boolean().optional().default(false),
});

export const recordRefundRequestSchema = z
  .object({
    restaurantId: z.string().uuid(),
    action: z.enum(['REQUEST', 'APPROVE', 'CONFIRM', 'REJECT']).default('CONFIRM'),
    refundId: z.string().uuid().optional().nullable(),
    invoiceId: z.string().uuid().optional().nullable(),
    paymentId: z.string().uuid().optional().nullable(),
    registerSessionId: z.string().uuid().optional().nullable(),
    amountPaise: z.coerce.number().int().min(1, 'Refund amount must be positive').optional(),
    reason: z.string().trim().min(4, 'Refund reason must be at least 4 characters').max(240),
    externalRefundRef: z.string().trim().max(120).optional().nullable(),
    notes: z.string().trim().max(240).optional().nullable(),
    idempotencyKey: z.string().trim().min(8).max(120).optional().nullable(),
  })
  .refine(
    (d) =>
      d.action === 'APPROVE' ||
      d.action === 'REJECT' ||
      Boolean(d.invoiceId && d.paymentId && d.amountPaise && d.amountPaise > 0),
    {
      message: 'Invoice, payment, and refund amount are required',
      path: ['amountPaise'],
    }
  );

export const customerDirectoryFormSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  fullName: z.string().trim().min(2, 'Customer name is required').max(120),
  phone: z.string().trim().max(24).optional().nullable(),
  email: z.union([z.literal(''), z.string().trim().toLowerCase().email()]).optional().nullable(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .max(20)
    .refine((v) => !v || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v), {
      message: 'Enter a valid 15-character GSTIN or leave blank',
    })
    .optional()
    .nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
  consentMarketing: z.boolean().optional().default(false),
});

export const paymentSettingsFormSchema = z
  .object({
    merchantUpiId: z.string().trim().toLowerCase(),
    merchantPayeeName: z.string().trim().min(2, 'Payee display name is required').max(80),
    acceptUpi: z.boolean().default(true),
    acceptCash: z.boolean().default(true),
    acceptCard: z.boolean().default(true),
    acceptOther: z.boolean().default(false),
    otherMethodLabel: z.string().trim().max(60).optional().default('Other Authorized Method'),
    defaultPaymentMethod: z.enum(PAYMENT_METHODS).default('UPI'),
    paymentInstructions: z.string().trim().max(240).optional().nullable(),
    confirmUpiOwnershipAck: z.boolean().default(false),
  })
  .refine((d) => !d.acceptUpi || isValidUpiHandle(d.merchantUpiId), {
    message: 'Enter a syntactically valid Merchant UPI ID (e.g. restropilot@sbi)',
    path: ['merchantUpiId'],
  })
  .refine((d) => !d.acceptUpi || d.confirmUpiOwnershipAck, {
    message: 'Please explicitly confirm that you own or control this UPI ID',
    path: ['confirmUpiOwnershipAck'],
  });

export const billingSettingsFormSchema = z.object({
  maxCashierDiscountPct: z.coerce.number().min(0).max(100),
  maxCashierDiscountPaise: z.coerce.number().int().min(0),
  requireManagerApprovalAboveLimit: z.boolean(),
  requireRegisterForCash: z.boolean(),
  autoLockSessionOnFinalize: z.boolean(),
  allowPartialSessionInvoices: z.boolean(),
  allowSessionCloseWithUnpaidOverride: z.boolean(),
  defaultPrintFormat: receiptPrintFormatSchema,
  enableCounterPos: z.boolean(),
  enableTakeawayPos: z.boolean(),
  receiptLinkTtlHours: z.coerce.number().int().min(1).max(720),
});

export const receiptTemplateFormSchema = z.object({
  name: z.string().trim().min(2, 'Template name is required').max(80),
  format: receiptPrintFormatSchema,
  headerText: z.string().trim().max(240).optional().nullable(),
  footerText: z.string().trim().max(240).optional().nullable(),
  showLogo: z.boolean().default(true),
  showGstin: z.boolean().default(true),
  showHsnSac: z.boolean().default(true),
  showCashierName: z.boolean().default(true),
  showTableLabel: z.boolean().default(true),
  showUpiQrWhenUnpaid: z.boolean().default(true),
  isDefault: z.boolean().default(false),
});
