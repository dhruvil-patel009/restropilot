export type DiscountValueTypeLike = 'PERCENTAGE' | 'FIXED_PAISE';
export type TaxSupplyTypeLike = 'INTRA_STATE' | 'INTER_STATE' | 'EXEMPT' | 'UNREGISTERED';
export type InvoiceRoundingModeLike = 'NONE' | 'NEAREST_RUPEE' | 'ROUND_DOWN_RUPEE';
export type SplitModeLike = 'EQUAL' | 'CUSTOM_AMOUNT' | 'ITEM_WISE';
export type CashMovementKindLike =
  | 'OPENING_FLOAT'
  | 'CASH_SALE'
  | 'CASH_IN'
  | 'CASH_OUT'
  | 'CASH_REFUND'
  | 'CLOSING_COUNT';

export const DEFAULT_BILLING_SETTINGS = {
  maxCashierDiscountPct: 10,
  maxCashierDiscountPaise: 50000,
  requireManagerApprovalAboveLimit: true,
  requireRegisterForCash: false,
  autoLockSessionOnFinalize: false,
  allowPartialSessionInvoices: true,
  allowSessionCloseWithUnpaidOverride: false,
  defaultPrintFormat: '80mm' as const,
  enableCounterPos: true,
  enableTakeawayPos: true,
  receiptLinkTtlHours: 72,
};

export interface BillingDiscountRuleInput {
  valueType: DiscountValueTypeLike;
  value: number;
}

export interface BillingGstLineInput {
  grossLinePaise: number;
  totalDiscountPaise: number;
  taxRateBps: number;
  gstEnabled: boolean;
  taxInclusive: boolean;
  supplyType: TaxSupplyTypeLike;
  taxExempt?: boolean;
}

export interface BillingGstLineResult {
  taxableValuePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  netLineTotalPaise: number;
}

export interface BillingPreviewLineInput {
  id: string;
  itemName: string;
  hsnSacCode?: string | null;
  unitPricePaise: number;
  quantity: number;
  taxRateBps: number;
  taxExempt?: boolean;
  itemDiscount?: BillingDiscountRuleInput | null;
}

export interface BillingPreviewLineResult extends BillingGstLineResult {
  id: string;
  itemName: string;
  hsnSacCode: string;
  unitPricePaise: number;
  quantity: number;
  grossLinePaise: number;
  itemDiscountPaise: number;
  allocatedInvoiceDiscountPaise: number;
  taxRateBps: number;
  taxExempt: boolean;
}

export interface BillingTaxSlabSummary {
  hsnSacCode: string;
  taxRateBps: number;
  supplyType: TaxSupplyTypeLike;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
}

export interface BillingInvoicePreviewResult {
  supplyType: TaxSupplyTypeLike;
  lines: BillingPreviewLineResult[];
  taxSlabs: BillingTaxSlabSummary[];
  grossSubtotalPaise: number;
  itemDiscountTotalPaise: number;
  invoiceDiscountTotalPaise: number;
  totalDiscountPaise: number;
  taxableSubtotalPaise: number;
  cgstTotalPaise: number;
  sgstTotalPaise: number;
  igstTotalPaise: number;
  taxTotalPaise: number;
  serviceChargePaise: number;
  roundOffPaise: number;
  totalPaise: number;
}

export interface BillingSplitPreviewItem {
  splitIndex: number;
  label: string;
  splitMode: SplitModeLike;
  allocatedSubtotalPaise: number;
  allocatedTaxPaise: number;
  allocatedDiscountPaise: number;
  allocatedRoundOffPaise: number;
  allocatedTotalPaise: number;
}

const UPI_HANDLE_PATTERN = /^[a-zA-Z0-9._-]{2,128}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

export function validateUpiIdFormat(upiId: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = upiId.trim().toLowerCase();
  if (!normalized) {
    return { valid: false, normalized, error: 'Merchant UPI ID cannot be empty.' };
  }
  if (!UPI_HANDLE_PATTERN.test(normalized) || normalized.includes('..')) {
    return {
      valid: false,
      normalized,
      error: 'Enter a valid UPI ID format (e.g. restaurant@okhdfcbank).',
    };
  }
  return { valid: true, normalized };
}

export function buildUpiPaymentUriString(params: {
  pa: string;
  pn: string;
  amPaise: number;
  tr: string;
  tn?: string;
}): string {
  const check = validateUpiIdFormat(params.pa);
  if (!check.valid) throw new Error(check.error || 'Invalid UPI handle.');
  if (!Number.isInteger(params.amPaise) || params.amPaise <= 0) {
    throw new Error('UPI amount in paise must be positive.');
  }
  const amount = (params.amPaise / 100).toFixed(2);
  const q = new URLSearchParams({
    pa: check.normalized,
    pn: params.pn.trim().slice(0, 64) || 'RestroPilot Merchant',
    am: amount,
    cu: 'INR',
    tr: params.tr.trim(),
  });
  if (params.tn?.trim()) q.set('tn', params.tn.trim().slice(0, 80));
  return `upi://pay?${q.toString()}`;
}

export function resolveTaxSupplyType(params: {
  gstEnabled: boolean;
  supplierStateCode?: string | null;
  placeOfSupplyStateCode?: string | null;
  isExemptOverride?: boolean;
}): TaxSupplyTypeLike {
  if (params.isExemptOverride) return 'EXEMPT';
  if (!params.gstEnabled) return 'UNREGISTERED';
  const sup = (params.supplierStateCode ?? '').trim().toUpperCase();
  const pos = (params.placeOfSupplyStateCode ?? '').trim().toUpperCase();
  if (sup && pos && sup !== pos) return 'INTER_STATE';
  return 'INTRA_STATE';
}

export function computeDiscountPaise(
  basePaise: number,
  discount?: BillingDiscountRuleInput | null
): number {
  const safeBase = Math.max(0, Math.trunc(basePaise));
  if (!discount || !Number.isFinite(discount.value) || discount.value <= 0 || safeBase <= 0) {
    return 0;
  }
  if (discount.valueType === 'PERCENTAGE') {
    const pct = Math.min(100, Math.max(0, discount.value));
    return Math.min(safeBase, Math.round((safeBase * pct) / 100));
  }
  return Math.min(safeBase, Math.max(0, Math.round(discount.value)));
}

export function allocateInvoiceDiscountProRata(
  lineNetBasesPaise: number[],
  totalInvoiceDiscountPaise: number
): number[] {
  if (lineNetBasesPaise.length === 0) return [];
  const totalBase = lineNetBasesPaise.reduce((acc, v) => acc + Math.max(0, Math.trunc(v)), 0);
  const pool = Math.min(totalBase, Math.max(0, Math.trunc(totalInvoiceDiscountPaise)));
  if (pool <= 0 || totalBase <= 0) return lineNetBasesPaise.map(() => 0);

  let remaining = pool;
  return lineNetBasesPaise.map((rawBase, idx) => {
    const base = Math.max(0, Math.trunc(rawBase));
    if (idx === lineNetBasesPaise.length - 1) return Math.min(base, remaining);
    const share = Math.min(base, Math.round((base * pool) / totalBase), remaining);
    remaining -= share;
    return share;
  });
}

export function calculateGstLine(input: BillingGstLineInput): BillingGstLineResult {
  const gross = Math.max(0, Math.trunc(input.grossLinePaise));
  const disc = Math.min(gross, Math.max(0, Math.trunc(input.totalDiscountPaise)));
  const effectiveGross = Math.max(0, gross - disc);
  const rateBps = Math.max(0, Math.min(10000, Math.trunc(input.taxRateBps)));

  if (
    !input.gstEnabled ||
    input.taxExempt ||
    input.supplyType === 'EXEMPT' ||
    input.supplyType === 'UNREGISTERED' ||
    rateBps <= 0
  ) {
    return {
      taxableValuePaise: effectiveGross,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalTaxPaise: 0,
      netLineTotalPaise: effectiveGross,
    };
  }

  let taxableValuePaise: number;
  let totalTaxPaise: number;
  let netLineTotalPaise: number;

  if (input.taxInclusive) {
    taxableValuePaise = Math.round((effectiveGross * 10000) / (10000 + rateBps));
    totalTaxPaise = Math.max(0, effectiveGross - taxableValuePaise);
    netLineTotalPaise = effectiveGross;
  } else {
    taxableValuePaise = effectiveGross;
    totalTaxPaise = Math.round((effectiveGross * rateBps) / 10000);
    netLineTotalPaise = effectiveGross + totalTaxPaise;
  }

  if (input.supplyType === 'INTER_STATE') {
    return {
      taxableValuePaise,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: totalTaxPaise,
      totalTaxPaise,
      netLineTotalPaise,
    };
  }

  const cgstPaise = Math.floor(totalTaxPaise / 2);
  return {
    taxableValuePaise,
    cgstPaise,
    sgstPaise: totalTaxPaise - cgstPaise,
    igstPaise: 0,
    totalTaxPaise,
    netLineTotalPaise,
  };
}

export function computeRoundOffPaise(
  rawTotalPaise: number,
  mode: InvoiceRoundingModeLike = 'NEAREST_RUPEE'
): number {
  const safeRaw = Math.trunc(rawTotalPaise);
  if (safeRaw <= 0 || mode === 'NONE') return 0;
  if (mode === 'ROUND_DOWN_RUPEE') return Math.floor(safeRaw / 100) * 100 - safeRaw;
  return Math.round(safeRaw / 100) * 100 - safeRaw;
}

export function calculateInvoicePreview(input: {
  lines: BillingPreviewLineInput[];
  gstEnabled: boolean;
  taxInclusive: boolean;
  supplierStateCode?: string | null;
  placeOfSupplyStateCode?: string | null;
  serviceChargeBps?: number;
  roundingMode?: InvoiceRoundingModeLike;
  applyRounding?: boolean;
  defaultHsnSac?: string;
  invoiceDiscount?: BillingDiscountRuleInput | null;
}): BillingInvoicePreviewResult {
  const supplyType = resolveTaxSupplyType({
    gstEnabled: input.gstEnabled,
    supplierStateCode: input.supplierStateCode,
    placeOfSupplyStateCode: input.placeOfSupplyStateCode,
  });

  const preliminary = input.lines.map((line) => {
    const qty = Math.max(1, Math.trunc(line.quantity));
    const unit = Math.max(0, Math.trunc(line.unitPricePaise));
    const grossLinePaise = unit * qty;
    const itemDiscountPaise = computeDiscountPaise(grossLinePaise, line.itemDiscount);
    return {
      ...line,
      qty,
      unit,
      grossLinePaise,
      itemDiscountPaise,
      afterItemDisc: Math.max(0, grossLinePaise - itemDiscountPaise),
    };
  });

  const grossSubtotalPaise = preliminary.reduce((s, l) => s + l.grossLinePaise, 0);
  const itemDiscountTotalPaise = preliminary.reduce((s, l) => s + l.itemDiscountPaise, 0);
  const grossAfterItemDisc = Math.max(0, grossSubtotalPaise - itemDiscountTotalPaise);
  const invoiceDiscountTotalPaise = computeDiscountPaise(grossAfterItemDisc, input.invoiceDiscount);
  const allocatedInvDiscounts = allocateInvoiceDiscountProRata(
    preliminary.map((l) => l.afterItemDisc),
    invoiceDiscountTotalPaise
  );

  const slabMap = new Map<string, BillingTaxSlabSummary>();
  const lines: BillingPreviewLineResult[] = preliminary.map((line, idx) => {
    const alloc = allocatedInvDiscounts[idx] ?? 0;
    const gst = calculateGstLine({
      grossLinePaise: line.grossLinePaise,
      totalDiscountPaise: line.itemDiscountPaise + alloc,
      taxRateBps: line.taxRateBps,
      gstEnabled: input.gstEnabled,
      taxInclusive: input.taxInclusive,
      supplyType,
      taxExempt: line.taxExempt,
    });
    const hsnSacCode = (line.hsnSacCode ?? input.defaultHsnSac ?? '996331').trim() || '996331';
    const effectiveSlabSupply: TaxSupplyTypeLike =
      line.taxExempt || !input.gstEnabled ? (input.gstEnabled ? 'EXEMPT' : 'UNREGISTERED') : supplyType;
    const key = `${hsnSacCode}::${line.taxRateBps}::${effectiveSlabSupply}`;
    const existing = slabMap.get(key);
    if (existing) {
      existing.taxablePaise += gst.taxableValuePaise;
      existing.cgstPaise += gst.cgstPaise;
      existing.sgstPaise += gst.sgstPaise;
      existing.igstPaise += gst.igstPaise;
      existing.totalTaxPaise += gst.totalTaxPaise;
    } else {
      slabMap.set(key, {
        hsnSacCode,
        taxRateBps: line.taxRateBps,
        supplyType: effectiveSlabSupply,
        taxablePaise: gst.taxableValuePaise,
        cgstPaise: gst.cgstPaise,
        sgstPaise: gst.sgstPaise,
        igstPaise: gst.igstPaise,
        totalTaxPaise: gst.totalTaxPaise,
      });
    }
    return {
      id: line.id,
      itemName: line.itemName,
      hsnSacCode,
      unitPricePaise: line.unit,
      quantity: line.qty,
      grossLinePaise: line.grossLinePaise,
      itemDiscountPaise: line.itemDiscountPaise,
      allocatedInvoiceDiscountPaise: alloc,
      taxRateBps: line.taxRateBps,
      taxExempt: Boolean(line.taxExempt),
      ...gst,
    };
  });

  const taxableSubtotalPaise = lines.reduce((s, l) => s + l.taxableValuePaise, 0);
  const cgstTotalPaise = lines.reduce((s, l) => s + l.cgstPaise, 0);
  const sgstTotalPaise = lines.reduce((s, l) => s + l.sgstPaise, 0);
  const igstTotalPaise = lines.reduce((s, l) => s + l.igstPaise, 0);
  const taxTotalPaise = lines.reduce((s, l) => s + l.totalTaxPaise, 0);

  const svcBps = Math.max(0, Math.trunc(input.serviceChargeBps ?? 0));
  const serviceChargePaise =
    svcBps > 0 && taxableSubtotalPaise > 0 ? Math.round((taxableSubtotalPaise * svcBps) / 10000) : 0;
  const rawTotal = Math.max(0, taxableSubtotalPaise + taxTotalPaise + serviceChargePaise);
  const roundOffPaise =
    input.applyRounding === false
      ? 0
      : computeRoundOffPaise(rawTotal, input.roundingMode ?? 'NEAREST_RUPEE');

  return {
    supplyType,
    lines,
    taxSlabs: Array.from(slabMap.values()),
    grossSubtotalPaise,
    itemDiscountTotalPaise,
    invoiceDiscountTotalPaise,
    totalDiscountPaise: itemDiscountTotalPaise + invoiceDiscountTotalPaise,
    taxableSubtotalPaise,
    cgstTotalPaise,
    sgstTotalPaise,
    igstTotalPaise,
    taxTotalPaise,
    serviceChargePaise,
    roundOffPaise,
    totalPaise: Math.max(0, rawTotal + roundOffPaise),
  };
}

export function isDiscountApprovalRequired(params: {
  grossSubtotalPaise: number;
  totalDiscountPaise: number;
  maxCashierDiscountPct: number;
  maxCashierDiscountPaise: number;
  requireManagerApprovalAboveLimit: boolean;
}): boolean {
  if (!params.requireManagerApprovalAboveLimit || params.totalDiscountPaise <= 0 || params.grossSubtotalPaise <= 0) {
    return false;
  }
  const effectivePct = (params.totalDiscountPaise * 100) / params.grossSubtotalPaise;
  return (
    effectivePct > params.maxCashierDiscountPct ||
    params.totalDiscountPaise > params.maxCashierDiscountPaise
  );
}

export function computeEqualSplits(
  totals: {
    subtotalPaise: number;
    taxPaise: number;
    discountPaise: number;
    roundOffPaise: number;
    totalPaise: number;
  },
  splitCount: number,
  customLabels?: string[]
): BillingSplitPreviewItem[] {
  const count = Math.max(2, Math.min(20, Math.trunc(splitCount)));
  const spread = (amount: number): number[] => {
    const sign = amount < 0 ? -1 : 1;
    const abs = Math.abs(Math.trunc(amount));
    const base = Math.floor(abs / count);
    const rem = abs % count;
    return Array.from({ length: count }, (_, idx) => sign * (base + (idx < rem ? 1 : 0)));
  };
  const subs = spread(totals.subtotalPaise);
  const taxes = spread(totals.taxPaise);
  const discs = spread(totals.discountPaise);
  const rounds = spread(totals.roundOffPaise);
  const tots = spread(totals.totalPaise);

  return tots.map((tot, idx) => ({
    splitIndex: idx + 1,
    label: customLabels?.[idx]?.trim() || `Guest ${idx + 1}`,
    splitMode: 'EQUAL',
    allocatedSubtotalPaise: subs[idx] ?? 0,
    allocatedTaxPaise: taxes[idx] ?? 0,
    allocatedDiscountPaise: discs[idx] ?? 0,
    allocatedRoundOffPaise: rounds[idx] ?? 0,
    allocatedTotalPaise: tot,
  }));
}

export function calculateCashChange(duePaise: number, tenderedPaise: number): {
  isValid: boolean;
  duePaise: number;
  tenderedPaise: number;
  changePaise: number;
  shortfallPaise: number;
} {
  const safeDue = Math.max(0, Math.trunc(duePaise));
  const safeTendered = Math.max(0, Math.trunc(tenderedPaise));
  if (safeTendered < safeDue) {
    return {
      isValid: false,
      duePaise: safeDue,
      tenderedPaise: safeTendered,
      changePaise: 0,
      shortfallPaise: safeDue - safeTendered,
    };
  }
  return {
    isValid: true,
    duePaise: safeDue,
    tenderedPaise: safeTendered,
    changePaise: safeTendered - safeDue,
    shortfallPaise: 0,
  };
}

export function calculateExpectedRegisterBalancePaise(params: {
  openingFloatPaise: number;
  cashSalesPaise: number;
  cashInPaise: number;
  cashOutPaise: number;
  cashRefundsPaise: number;
}): number {
  return Math.max(
    0,
    Math.trunc(params.openingFloatPaise) +
      Math.trunc(params.cashSalesPaise) +
      Math.trunc(params.cashInPaise) -
      Math.trunc(params.cashOutPaise) -
      Math.trunc(params.cashRefundsPaise)
  );
}

export function formatCashMovementSign(kind: CashMovementKindLike, amountPaise: number): number {
  const abs = Math.abs(Math.trunc(amountPaise));
  return kind === 'CASH_OUT' || kind === 'CASH_REFUND' ? -abs : abs;
}

export { buildCsvContent, escapeCsvCell } from './inventory';
