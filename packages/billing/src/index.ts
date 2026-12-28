import type {
  CashMovementKind,
  DiscountValueType,
  InvoiceRoundingMode,
  SplitMode,
  TaxSupplyType,
} from '@restropilot/types';

export const DEFAULT_CURRENCY = 'INR' as const;

export interface BillingLineItemContract {
  id: string;
  name: string;
  quantity: number;
  unitPricePaise: number;
  taxRateBps: number;
}

export interface InvoiceSummaryContract {
  invoiceNumber: string;
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  totalPaise: number;
}

export interface DiscountRuleInput {
  valueType: DiscountValueType;
  value: number;
}

export interface GstLineInput {
  grossLinePaise: number;
  totalDiscountPaise: number;
  taxRateBps: number;
  gstEnabled: boolean;
  taxInclusive: boolean;
  supplyType: TaxSupplyType;
  taxExempt?: boolean;
}

export interface GstLineResult {
  taxableValuePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  netLineTotalPaise: number;
}

export interface InvoicePreviewLineInput {
  id: string;
  itemName: string;
  hsnSacCode?: string | null;
  unitPricePaise: number;
  quantity: number;
  taxRateBps: number;
  taxExempt?: boolean;
  itemDiscount?: DiscountRuleInput | null;
}

export interface InvoicePreviewLineResult extends GstLineResult {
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

export interface TaxSlabSummary {
  hsnSacCode: string;
  taxRateBps: number;
  supplyType: TaxSupplyType;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
}

export interface InvoicePreviewCalculationResult {
  supplyType: TaxSupplyType;
  lines: InvoicePreviewLineResult[];
  taxSlabs: TaxSlabSummary[];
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

export interface SplitAllocationPreview {
  splitIndex: number;
  label: string;
  splitMode: SplitMode;
  allocatedSubtotalPaise: number;
  allocatedTaxPaise: number;
  allocatedDiscountPaise: number;
  allocatedRoundOffPaise: number;
  allocatedTotalPaise: number;
  orderItemIds?: string[];
}

export interface CashChangeCalculation {
  isValid: boolean;
  duePaise: number;
  tenderedPaise: number;
  changePaise: number;
  shortfallPaise: number;
}

export function formatMinorUnits(paise: number, currency: string = DEFAULT_CURRENCY): string {
  const safePaise = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  const sign = safePaise < 0 ? '-' : '';
  const absMajor = Math.abs(safePaise) / 100;
  const normalizedCurrency = (currency || DEFAULT_CURRENCY).trim().toUpperCase();
  try {
    const formatted = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: normalizedCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(absMajor);
    return `${sign}${formatted}`;
  } catch {
    return `${sign}${normalizedCurrency} ${absMajor.toFixed(2)}`;
  }
}

export function parseMajorAmountToPaise(input: string | number): number {
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) {
      throw new Error('Amount must be a non-negative finite number.');
    }
    return Math.round(input * 100);
  }
  const trimmed = input.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) {
    throw new Error('Enter a valid non-negative monetary amount (up to 2 decimals).');
  }
  const [majorStr, minorStr = ''] = trimmed.split('.');
  const major = Number.parseInt(majorStr || '0', 10);
  const minor = Number.parseInt(minorStr.padEnd(2, '0'), 10);
  return major * 100 + minor;
}

export function buildIndiaFinancialYearCode(referenceDate: Date = new Date()): string {
  const month = referenceDate.getUTCMonth(); // 0-indexed (3 = April)
  const year = referenceDate.getUTCFullYear();
  const startYear = month >= 3 ? year : year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endShort}`;
}

export function resolveTaxSupplyType(params: {
  gstEnabled: boolean;
  supplierStateCode?: string | null;
  placeOfSupplyStateCode?: string | null;
  isExemptOverride?: boolean;
}): TaxSupplyType {
  if (params.isExemptOverride) {
    return 'EXEMPT';
  }
  if (!params.gstEnabled) {
    return 'UNREGISTERED';
  }
  const sup = (params.supplierStateCode ?? '').trim().toUpperCase();
  const pos = (params.placeOfSupplyStateCode ?? '').trim().toUpperCase();
  if (sup && pos && sup !== pos) {
    return 'INTER_STATE';
  }
  return 'INTRA_STATE';
}

export function computeDiscountPaise(basePaise: number, discount?: DiscountRuleInput | null): number {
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

/**
 * Allocates an integer invoice-level discount pool proportionally across eligible line bases,
 * matching PostgreSQL `prepare_or_finalize_session_invoice` (last line closes exact remainder).
 */
export function allocateInvoiceDiscountProRata(
  lineNetBasesPaise: number[],
  totalInvoiceDiscountPaise: number
): number[] {
  if (lineNetBasesPaise.length === 0) {
    return [];
  }
  const totalBase = lineNetBasesPaise.reduce((acc, val) => acc + Math.max(0, Math.trunc(val)), 0);
  const clampedPool = Math.min(totalBase, Math.max(0, Math.trunc(totalInvoiceDiscountPaise)));
  if (clampedPool <= 0 || totalBase <= 0) {
    return lineNetBasesPaise.map(() => 0);
  }

  let remaining = clampedPool;
  return lineNetBasesPaise.map((rawBase, idx) => {
    const base = Math.max(0, Math.trunc(rawBase));
    if (idx === lineNetBasesPaise.length - 1) {
      return Math.min(base, remaining);
    }
    const share = Math.min(base, Math.round((base * clampedPool) / totalBase));
    const bounded = Math.min(share, remaining);
    remaining -= bounded;
    return bounded;
  });
}

/**
 * Exact integer minor-unit GST calculator matching PostgreSQL `day14_calc_gst_line`.
 */
export function calculateGstLine(input: GstLineInput): GstLineResult {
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
  const sgstPaise = totalTaxPaise - cgstPaise;
  return {
    taxableValuePaise,
    cgstPaise,
    sgstPaise,
    igstPaise: 0,
    totalTaxPaise,
    netLineTotalPaise,
  };
}

export function computeRoundOffPaise(
  rawTotalPaise: number,
  mode: InvoiceRoundingMode = 'NEAREST_RUPEE'
): number {
  const safeRaw = Math.trunc(rawTotalPaise);
  if (safeRaw <= 0 || mode === 'NONE') {
    return 0;
  }
  if (mode === 'ROUND_DOWN_RUPEE') {
    return Math.floor(safeRaw / 100) * 100 - safeRaw;
  }
  return Math.round(safeRaw / 100) * 100 - safeRaw;
}

export function calculateInvoicePreview(input: {
  lines: InvoicePreviewLineInput[];
  gstEnabled: boolean;
  taxInclusive: boolean;
  supplierStateCode?: string | null;
  placeOfSupplyStateCode?: string | null;
  serviceChargeBps?: number;
  roundingMode?: InvoiceRoundingMode;
  applyRounding?: boolean;
  defaultHsnSac?: string;
  invoiceDiscount?: DiscountRuleInput | null;
}): InvoicePreviewCalculationResult {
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

  const invoiceDiscountTotalPaise = computeDiscountPaise(
    grossAfterItemDisc,
    input.invoiceDiscount
  );
  const allocatedInvDiscounts = allocateInvoiceDiscountProRata(
    preliminary.map((l) => l.afterItemDisc),
    invoiceDiscountTotalPaise
  );

  const slabMap = new Map<string, TaxSlabSummary>();
  const lines: InvoicePreviewLineResult[] = preliminary.map((line, idx) => {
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
    const effectiveSlabSupply: TaxSupplyType =
      line.taxExempt || !input.gstEnabled ? (input.gstEnabled ? 'EXEMPT' : 'UNREGISTERED') : supplyType;
    const slabKey = `${hsnSacCode}::${line.taxRateBps}::${effectiveSlabSupply}`;
    const existingSlab = slabMap.get(slabKey);
    if (existingSlab) {
      existingSlab.taxablePaise += gst.taxableValuePaise;
      existingSlab.cgstPaise += gst.cgstPaise;
      existingSlab.sgstPaise += gst.sgstPaise;
      existingSlab.igstPaise += gst.igstPaise;
      existingSlab.totalTaxPaise += gst.totalTaxPaise;
    } else {
      slabMap.set(slabKey, {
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
  invoiceTotals: {
    subtotalPaise: number;
    taxPaise: number;
    discountPaise: number;
    roundOffPaise: number;
    totalPaise: number;
  },
  splitCount: number,
  customLabels?: string[]
): SplitAllocationPreview[] {
  const count = Math.max(2, Math.min(20, Math.trunc(splitCount)));
  const distribute = (amount: number): number[] => {
    const sign = amount < 0 ? -1 : 1;
    const abs = Math.abs(Math.trunc(amount));
    const base = Math.floor(abs / count);
    const rem = abs % count;
    return Array.from({ length: count }, (_, idx) => sign * (base + (idx < rem ? 1 : 0)));
  };

  const subs = distribute(invoiceTotals.subtotalPaise);
  const taxes = distribute(invoiceTotals.taxPaise);
  const discs = distribute(invoiceTotals.discountPaise);
  const rounds = distribute(invoiceTotals.roundOffPaise);
  const totals = distribute(invoiceTotals.totalPaise);

  return totals.map((tot, idx) => ({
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

export function validateCustomSplitsSum(
  invoiceTotalPaise: number,
  splits: Array<{ label: string; allocatedTotalPaise: number }>
): { isValid: boolean; differencePaise: number; message?: string } {
  if (splits.length < 2) {
    return { isValid: false, differencePaise: invoiceTotalPaise, message: 'At least 2 splits required.' };
  }
  const sum = splits.reduce((acc, s) => acc + Math.max(0, Math.trunc(s.allocatedTotalPaise)), 0);
  const diff = Math.trunc(invoiceTotalPaise) - sum;
  if (diff !== 0) {
    return {
      isValid: false,
      differencePaise: diff,
      message: `Split amounts must sum exactly to ${formatMinorUnits(invoiceTotalPaise)} (off by ${formatMinorUnits(diff)}).`,
    };
  }
  return { isValid: true, differencePaise: 0 };
}

export function calculateCashChange(duePaise: number, tenderedPaise: number): CashChangeCalculation {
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

export function calculateRegisterDiscrepancyPaise(
  countedClosingPaise: number,
  expectedClosingPaise: number
): number {
  return Math.trunc(countedClosingPaise) - Math.trunc(expectedClosingPaise);
}

export function formatCashMovementSign(kind: CashMovementKind, amountPaise: number): number {
  const abs = Math.abs(Math.trunc(amountPaise));
  if (kind === 'CASH_OUT' || kind === 'CASH_REFUND') {
    return -abs;
  }
  return abs;
}

/**
 * Neutralizes spreadsheet CSV formula injection (`=`, `+`, `-`, `@`, tab, CR)
 * and safely double-quote escapes RFC 4180 CSV values.
 */
export function formatCsvCellFormulaSafe(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(formatCsvCellFormulaSafe).join(',');
  const dataLines = rows.map((row) => row.map(formatCsvCellFormulaSafe).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}
