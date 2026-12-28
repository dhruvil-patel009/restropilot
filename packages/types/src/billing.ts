import type {
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
} from './index';

export const INVOICE_SETTLEMENT_STATUSES = [
  'UNPAID',
  'PARTIALLY_PAID',
  'PAID',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
] as const;
export type InvoiceSettlementStatus =
  (typeof INVOICE_SETTLEMENT_STATUSES)[number];

export const BILLING_MODES = ['DINE_IN', 'COUNTER', 'TAKEAWAY'] as const;
export type BillingMode = (typeof BILLING_MODES)[number];

export const TAX_SUPPLY_TYPES = [
  'INTRA_STATE',
  'INTER_STATE',
  'EXEMPT',
  'UNREGISTERED',
] as const;
export type TaxSupplyType = (typeof TAX_SUPPLY_TYPES)[number];

export const DISCOUNT_SCOPES = ['ITEM', 'INVOICE'] as const;
export type DiscountScope = (typeof DISCOUNT_SCOPES)[number];

export const DISCOUNT_VALUE_TYPES = ['PERCENTAGE', 'FIXED_PAISE'] as const;
export type DiscountValueType = (typeof DISCOUNT_VALUE_TYPES)[number];

export const SPLIT_MODES = ['EQUAL', 'CUSTOM_AMOUNT', 'ITEM_WISE'] as const;
export type SplitMode = (typeof SPLIT_MODES)[number];

export const CASH_REGISTER_SESSION_STATUSES = ['OPEN', 'CLOSED'] as const;
export type CashRegisterSessionStatus =
  (typeof CASH_REGISTER_SESSION_STATUSES)[number];

export const CASH_MOVEMENT_KINDS = [
  'OPENING_FLOAT',
  'CASH_SALE',
  'CASH_IN',
  'CASH_OUT',
  'CASH_REFUND',
  'CLOSING_COUNT',
] as const;
export type CashMovementKind = (typeof CASH_MOVEMENT_KINDS)[number];

export const REFUND_STATUSES = [
  'PENDING_APPROVAL',
  'CONFIRMED',
  'REJECTED',
] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

export const RECEIPT_PRINT_FORMATS = ['58mm', '80mm', 'A4'] as const;
export type ReceiptPrintFormat = (typeof RECEIPT_PRINT_FORMATS)[number];

export const INVOICE_ROUNDING_MODES = [
  'NONE',
  'NEAREST_RUPEE',
  'ROUND_DOWN_RUPEE',
] as const;
export type InvoiceRoundingMode = (typeof INVOICE_ROUNDING_MODES)[number];

export const INDIAN_GST_STATE_CODES: ReadonlyArray<{
  code: string;
  name: string;
}> = [
  { code: '01', name: 'Jammu & Kashmir' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '19', name: 'West Bengal' },
  { code: '24', name: 'Gujarat' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '36', name: 'Telangana' },
];

export interface BillingSettingsRecord {
  id: string;
  restaurantId: string;
  maxCashierDiscountPct: number;
  maxCashierDiscountPaise: number;
  requireManagerApprovalAboveLimit: boolean;
  requireRegisterForCash: boolean;
  autoLockSessionOnFinalize: boolean;
  allowPartialSessionInvoices: boolean;
  allowSessionCloseWithUnpaidOverride: boolean;
  defaultPrintFormat: ReceiptPrintFormat;
  enableCounterPos: boolean;
  enableTakeawayPos: boolean;
  receiptLinkTtlHours: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface RestaurantPaymentSettingsRecord {
  id: string;
  restaurantId: string;
  merchantUpiId: string;
  merchantPayeeName: string;
  acceptCash: boolean;
  acceptUpi: boolean;
  acceptCard: boolean;
  acceptOther: boolean;
  otherMethodLabel: string | null;
  defaultPaymentMethod: PaymentMethod;
  paymentInstructions: string | null;
  upiConfirmedBy: string | null;
  upiConfirmedAt: string | null;
  version: number;
  updatedAt: string;
}

export interface ReceiptTemplateRecord {
  id: string;
  restaurantId: string;
  name: string;
  format: ReceiptPrintFormat;
  headerText: string | null;
  footerText: string | null;
  showLogo: boolean;
  showGstin: boolean;
  showHsnSac: boolean;
  showCashierName: boolean;
  showTableLabel: boolean;
  showUpiQrWhenUnpaid: boolean;
  isDefault: boolean;
  updatedAt: string;
}

export interface CustomerBillingRecord {
  id: string;
  restaurantId: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  notes: string | null;
  tags: string[];
  consentMarketing: boolean;
  visitCount: number;
  totalSpentPaise: number;
  lastVisitedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceItemRecord {
  id: string;
  restaurantId: string;
  invoiceId: string;
  orderItemId: string | null;
  menuItemId: string | null;
  itemNameSnapshot: string;
  variantNameSnapshot: string | null;
  addonsSummarySnapshot: Array<{
    groupName: string;
    addonName: string;
    pricePaise?: number;
  }>;
  hsnSacCode: string;
  taxRateBps: number;
  taxInclusive: boolean;
  taxExempt: boolean;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  grossLinePaise: number;
  itemDiscountPaise: number;
  allocatedInvoiceDiscountPaise: number;
  taxableValuePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  netLineTotalPaise: number;
  createdAt: string;
}

export interface InvoiceTaxDetailRecord {
  id: string;
  restaurantId: string;
  invoiceId: string;
  hsnSacCode: string;
  taxRateBps: number;
  taxSupplyType: TaxSupplyType;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
}

export interface InvoiceDiscountRecord {
  id: string;
  restaurantId: string;
  invoiceId: string;
  invoiceItemId: string | null;
  scope: DiscountScope;
  valueType: DiscountValueType;
  discountValue: number;
  computedDiscountPaise: number;
  reason: string;
  appliedBy: string | null;
  approvedBy: string | null;
  createdAt: string;
}

export interface InvoiceSplitRecord {
  id: string;
  restaurantId: string;
  invoiceId: string;
  splitIndex: number;
  label: string;
  splitMode: SplitMode;
  allocatedSubtotalPaise: number;
  allocatedTaxPaise: number;
  allocatedDiscountPaise: number;
  allocatedRoundOffPaise: number;
  allocatedTotalPaise: number;
  paidPaise: number;
  status: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';
  itemAllocations: Array<Record<string, unknown>>;
  upiTransactionRef: string | null;
  upiUri: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceRecord {
  id: string;
  restaurantId: string;
  sessionId: string | null;
  customerId: string | null;
  invoiceNumber: string;
  status: InvoiceStatus;
  settlementStatus: InvoiceSettlementStatus;
  billingMode: BillingMode;
  financialYearCode: string;
  tableId: string | null;
  tableLabelSnapshot: string | null;
  cashierUserId: string | null;
  cashierNameSnapshot: string | null;
  customerNameSnapshot: string | null;
  customerPhoneSnapshot: string | null;
  customerGstinSnapshot: string | null;
  taxSupplyType: TaxSupplyType;
  placeOfSupplyStateCode: string | null;
  supplierStateCode: string | null;
  gstEnabledSnapshot: boolean;
  taxInclusiveSnapshot: boolean;
  supplierGstinSnapshot: string | null;
  supplierLegalNameSnapshot: string | null;
  supplierAddressSnapshot: string | null;
  subtotalPaise: number;
  itemDiscountTotalPaise: number;
  invoiceDiscountTotalPaise: number;
  discountPaise: number;
  taxableSubtotalPaise: number;
  cgstTotalPaise: number;
  sgstTotalPaise: number;
  igstTotalPaise: number;
  taxPaise: number;
  serviceChargePaise: number;
  roundOffPaise: number;
  totalPaise: number;
  paidPaise: number;
  refundedPaise: number;
  outstandingPaise: number;
  overpaymentPaise: number;
  merchantUpiIdSnapshot: string | null;
  merchantPayeeNameSnapshot: string | null;
  upiUriSnapshot: string | null;
  publicReceiptExpiresAt: string | null;
  issuedAt: string | null;
  finalizedAt: string | null;
  paidAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  reprintCount: number;
  lastPrintedAt: string | null;
  notes: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  items: InvoiceItemRecord[];
  taxDetails: InvoiceTaxDetailRecord[];
  discounts: InvoiceDiscountRecord[];
  splits: InvoiceSplitRecord[];
}

export interface PaymentRecord {
  id: string;
  restaurantId: string;
  invoiceId: string;
  splitId: string | null;
  cashRegisterSessionId: string | null;
  method: PaymentMethod;
  status: PaymentStatus;
  amountPaise: number;
  cashTenderedPaise: number | null;
  changeGivenPaise: number | null;
  referenceNumber: string | null;
  externalTerminalRef: string | null;
  verificationSource: string;
  notes: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  recordedBy: string | null;
  refundedPaise: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentAttemptRecord {
  id: string;
  restaurantId: string;
  invoiceId: string;
  splitId: string | null;
  method: PaymentMethod;
  amountPaise: number;
  transactionRef: string;
  upiUri: string | null;
  status: PaymentStatus;
  expiresAt: string | null;
  initiatedBy: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CashRegisterRecord {
  id: string;
  restaurantId: string;
  name: string;
  code: string;
  locationLabel: string | null;
  isDefault: boolean;
  isActive: boolean;
}

export interface CashRegisterSessionRecord {
  id: string;
  restaurantId: string;
  registerId: string;
  cashierUserId: string;
  status: CashRegisterSessionStatus;
  openingFloatPaise: number;
  cashSalesPaise: number;
  cashInPaise: number;
  cashOutPaise: number;
  cashRefundsPaise: number;
  expectedClosingPaise: number;
  countedClosingPaise: number | null;
  discrepancyPaise: number | null;
  openingNotes: string | null;
  closingNotes: string | null;
  openedAt: string;
  closedAt: string | null;
  closedBy: string | null;
  managerReviewedBy: string | null;
  managerReviewedAt: string | null;
  version: number;
}

export interface CashMovementRecord {
  id: string;
  restaurantId: string;
  registerSessionId: string;
  movementKind: CashMovementKind;
  signedAmountPaise: number;
  balanceAfterPaise: number;
  paymentId: string | null;
  refundId: string | null;
  reason: string;
  recordedBy: string | null;
  createdAt: string;
}

export interface RefundRecord {
  id: string;
  restaurantId: string;
  invoiceId: string;
  paymentId: string;
  registerSessionId: string | null;
  refundNumber: string;
  method: PaymentMethod;
  amountPaise: number;
  reason: string;
  status: RefundStatus;
  externalRefundRef: string | null;
  requestedBy: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  confirmedAt: string | null;
  notes: string | null;
  createdAt: string;
}

export interface CreditNoteRecord {
  id: string;
  restaurantId: string;
  invoiceId: string;
  refundId: string | null;
  creditNoteNumber: string;
  financialYearCode: string;
  reason: string;
  subtotalPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxTotalPaise: number;
  roundOffPaise: number;
  totalPaise: number;
  issuedBy: string | null;
  issuedAt: string;
}

export interface BillingAuditLogRecord {
  id: string;
  restaurantId: string;
  eventType: string;
  invoiceId: string | null;
  paymentId: string | null;
  refundId: string | null;
  registerSessionId: string | null;
  actorUserId: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface PublicCustomerBillPreview {
  hasFinalizedInvoice: boolean;
  estimatedSubtotalPaise?: number;
  estimatedTaxPaise?: number;
  estimatedTotalPaise?: number;
  invoiceNumber?: string;
  status?: InvoiceStatus;
  settlementStatus?: InvoiceSettlementStatus;
  subtotalPaise?: number;
  discountPaise?: number;
  taxPaise?: number;
  roundOffPaise?: number;
  totalPaise?: number;
  paidPaise?: number;
  outstandingPaise?: number;
  merchantPayeeName?: string | null;
  upiUri?: string | null;
  issuedAt?: string | null;
  items?: Array<{
    itemName: string;
    variantName: string | null;
    quantity: number;
    unitPricePaise: number;
    netLineTotalPaise: number;
    taxRateBps: number;
  }>;
  taxes?: Array<{
    hsnSacCode: string;
    taxRateBps: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalTaxPaise: number;
  }>;
}

export interface PublicDigitalReceiptPayload {
  status: 'VALID' | 'INVALID' | 'EXPIRED' | 'UNAVAILABLE';
  restaurantName?: string | null;
  gstin?: string | null;
  address?: string | null;
  invoiceNumber?: string;
  settlementStatus?: InvoiceSettlementStatus;
  tableLabel?: string | null;
  issuedAt?: string | null;
  subtotalPaise?: number;
  discountPaise?: number;
  taxPaise?: number;
  roundOffPaise?: number;
  totalPaise?: number;
  paidPaise?: number;
  outstandingPaise?: number;
  items?: Array<{
    itemName: string;
    variantName: string | null;
    quantity: number;
    unitPricePaise: number;
    netLineTotalPaise: number;
  }>;
  taxes?: Array<{
    taxRateBps: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalTaxPaise: number;
  }>;
}
