/**
 * Centralized RestroPilot Day 15 Business Intelligence & Financial Metric Engine.
 * All authoritative monetary calculations use integer minor units (paise/cents).
 */

export type AnalyticsDatePreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | 'week'
  | 'month'
  | 'prev_month'
  | 'fy'
  | 'custom';

export interface DateWindow {
  startIso: string;
  endIso: string;
  label: string;
  previousStartIso: string;
  previousEndIso: string;
}

export interface FinancialInput {
  grossItemSalesPaise: number;
  discountsPaise: number;
  taxCollectedPaise: number;
  confirmedCashPaise: number;
  confirmedUpiPaise: number;
  confirmedCardPaise: number;
  unverifiedPaymentPaise: number;
  refundsPaise: number;
  /** Portion of refunds already tied to a credit note to prevent double subtraction */
  refundsLinkedToCreditNotePaise?: number;
  creditNotesSubtotalPaise: number;
  creditNotesTaxPaise: number;
  historicalIngredientCostPaise: number;
  approvedOperatingExpensesPaise: number;
  wastageCostPaise: number;
  /** True when wastage is already included inside historicalIngredientCostPaise */
  wastageIncludedInConsumption?: boolean;
}

export interface FinancialSummaryMetrics {
  grossItemSalesPaise: number;
  discountsPaise: number;
  netSalesExclTaxPaise: number;
  taxCollectedPaise: number;
  invoiceTotalPaise: number;
  confirmedCollectionsPaise: number;
  netCollectedPaise: number;
  unverifiedPaymentPaise: number;
  outstandingBalancePaise: number;
  historicalIngredientCostPaise: number;
  ingredientGrossProfitPaise: number;
  foodCostPct: number | null;
  approvedOperatingExpensesPaise: number;
  wastageCostPaise: number;
  estimatedOperatingProfitPaise: number;
  estimatedOperatingMarginPct: number | null;
}

function toSafeInt(value: number | undefined | null): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.round(value);
}

/**
 * Authoritative financial metric calculation in integer minor units (paise).
 */
export function computeFinancialSummary(input: FinancialInput): FinancialSummaryMetrics {
  const gross = Math.max(0, toSafeInt(input.grossItemSalesPaise));
  const discounts = Math.max(0, toSafeInt(input.discountsPaise));
  const cnSub = Math.max(0, toSafeInt(input.creditNotesSubtotalPaise));
  const cnTax = Math.max(0, toSafeInt(input.creditNotesTaxPaise));
  const tax = Math.max(0, toSafeInt(input.taxCollectedPaise) - cnTax);

  const netSalesExclTaxPaise = Math.max(0, gross - discounts - cnSub);
  const invoiceTotalPaise = netSalesExclTaxPaise + tax;

  const cash = Math.max(0, toSafeInt(input.confirmedCashPaise));
  const upi = Math.max(0, toSafeInt(input.confirmedUpiPaise));
  const card = Math.max(0, toSafeInt(input.confirmedCardPaise));
  const confirmedCollectionsPaise = cash + upi + card;

  const refunds = Math.max(0, toSafeInt(input.refundsPaise));
  const linkedRefunds = Math.min(refunds, Math.max(0, toSafeInt(input.refundsLinkedToCreditNotePaise)));
  const standaloneRefunds = refunds - linkedRefunds;

  const netCollectedPaise = Math.max(0, confirmedCollectionsPaise - refunds);
  const outstandingBalancePaise = Math.max(0, invoiceTotalPaise - netCollectedPaise + standaloneRefunds);

  const ingredientCost = Math.max(0, toSafeInt(input.historicalIngredientCostPaise));
  const operatingExpenses = Math.max(0, toSafeInt(input.approvedOperatingExpensesPaise));
  const wastage = Math.max(0, toSafeInt(input.wastageCostPaise));
  const extraWastage = input.wastageIncludedInConsumption === false ? wastage : 0;

  const ingredientGrossProfitPaise = netSalesExclTaxPaise - ingredientCost;
  const estimatedOperatingProfitPaise =
    netSalesExclTaxPaise - ingredientCost - operatingExpenses - extraWastage;

  const foodCostPct =
    netSalesExclTaxPaise > 0
      ? Number(((ingredientCost * 100) / netSalesExclTaxPaise).toFixed(2))
      : null;

  const estimatedOperatingMarginPct =
    netSalesExclTaxPaise > 0
      ? Number(((estimatedOperatingProfitPaise * 100) / netSalesExclTaxPaise).toFixed(2))
      : null;

  return {
    grossItemSalesPaise: gross,
    discountsPaise: discounts,
    netSalesExclTaxPaise,
    taxCollectedPaise: tax,
    invoiceTotalPaise,
    confirmedCollectionsPaise,
    netCollectedPaise,
    unverifiedPaymentPaise: Math.max(0, toSafeInt(input.unverifiedPaymentPaise)),
    outstandingBalancePaise,
    historicalIngredientCostPaise: ingredientCost,
    ingredientGrossProfitPaise,
    foodCostPct,
    approvedOperatingExpensesPaise: operatingExpenses,
    wastageCostPaise: wastage,
    estimatedOperatingProfitPaise,
    estimatedOperatingMarginPct,
  };
}

export interface GrowthComparison {
  pct: number | null;
  label: string;
  direction: 'up' | 'down' | 'flat' | 'na';
}

export function computeGrowthComparison(current: number, previous: number): GrowthComparison {
  const curr = toSafeInt(current);
  const prev = toSafeInt(previous);
  if (prev === 0) {
    if (curr === 0) return { pct: 0, label: '0.0%', direction: 'flat' };
    return { pct: null, label: 'New', direction: 'na' };
  }
  const pct = Number((((curr - prev) * 100) / Math.abs(prev)).toFixed(1));
  if (pct > 0) return { pct, label: `+${pct}%`, direction: 'up' };
  if (pct < 0) return { pct, label: `${pct}%`, direction: 'down' };
  return { pct: 0, label: '0.0%', direction: 'flat' };
}

function getZonedMidnightUtc(date: Date, timezone: string, cutoffHour = 0): Date {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  const y = Number(get('year'));
  const m = Number(get('month'));
  const d = Number(get('day'));
  const h = Number(get('hour')) % 24;

  const utcGuess = new Date(Date.UTC(y, m - 1, d, cutoffHour, 0, 0));
  const tzString = utcGuess.toLocaleString('en-US', { timeZone: timezone });
  const tzAsUtc = new Date(tzString);
  const offsetMs = utcGuess.getTime() - tzAsUtc.getTime();
  const businessStart = new Date(utcGuess.getTime() + offsetMs);

  if (h < cutoffHour) {
    return new Date(businessStart.getTime() - 24 * 60 * 60 * 1000);
  }
  return businessStart;
}

export function resolveAnalyticsDateRange(
  preset: AnalyticsDatePreset,
  timezone = 'Asia/Kolkata',
  cutoffHour = 0,
  now = new Date(),
  customStart?: string,
  customEnd?: string
): DateWindow {
  const dayMs = 24 * 60 * 60 * 1000;
  const todayStart = getZonedMidnightUtc(now, timezone, cutoffHour);
  let start = todayStart;
  let end = new Date(todayStart.getTime() + dayMs);
  let label = 'Today';

  if (preset === 'yesterday') {
    start = new Date(todayStart.getTime() - dayMs);
    end = todayStart;
    label = 'Yesterday';
  } else if (preset === '7d') {
    start = new Date(todayStart.getTime() - 6 * dayMs);
    label = 'Last 7 Days';
  } else if (preset === '30d') {
    start = new Date(todayStart.getTime() - 29 * dayMs);
    label = 'Last 30 Days';
  } else if (preset === 'week') {
    const dayOfWeek = (todayStart.getUTCDay() + 6) % 7;
    start = new Date(todayStart.getTime() - dayOfWeek * dayMs);
    label = 'Current Week';
  } else if (preset === 'month') {
    start = new Date(Date.UTC(todayStart.getUTCFullYear(), todayStart.getUTCMonth(), 1, cutoffHour));
    label = 'Current Month';
  } else if (preset === 'prev_month') {
    start = new Date(Date.UTC(todayStart.getUTCFullYear(), todayStart.getUTCMonth() - 1, 1, cutoffHour));
    end = new Date(Date.UTC(todayStart.getUTCFullYear(), todayStart.getUTCMonth(), 1, cutoffHour));
    label = 'Previous Month';
  } else if (preset === 'fy') {
    const month = todayStart.getUTCMonth();
    const fyStartYear = month >= 3 ? todayStart.getUTCFullYear() : todayStart.getUTCFullYear() - 1;
    start = new Date(Date.UTC(fyStartYear, 3, 1, cutoffHour));
    label = `FY ${fyStartYear}-${String((fyStartYear + 1) % 100).padStart(2, '0')}`;
  } else if (preset === 'custom' && customStart && customEnd) {
    const parsedStart = new Date(`${customStart}T00:00:00Z`);
    const parsedEnd = new Date(`${customEnd}T00:00:00Z`);
    if (!Number.isNaN(parsedStart.getTime()) && !Number.isNaN(parsedEnd.getTime())) {
      start = parsedStart;
      end = new Date(parsedEnd.getTime() + dayMs);
      label = `${customStart} to ${customEnd}`;
    }
  }

  const durationMs = Math.max(dayMs, end.getTime() - start.getTime());
  const prevEnd = start;
  const prevStart = new Date(start.getTime() - durationMs);

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    label,
    previousStartIso: prevStart.toISOString(),
    previousEndIso: prevEnd.toISOString(),
  };
}

export type MenuEngineeringCategory =
  | 'STAR'
  | 'PLOWHORSE'
  | 'PUZZLE'
  | 'DOG'
  | 'UNCLASSIFIED';

export interface MenuItemEngineeringInput {
  quantitySold: number;
  totalQuantitySold: number;
  classifiedItemCount: number;
  unitPricePaise: number;
  historicalRecipeCostPaise: number | null;
  hasCompleteRecipeCost: boolean;
  popularityThresholdPct?: number;
  marginThresholdPct?: number;
}

export function classifyMenuItem(input: MenuItemEngineeringInput): {
  category: MenuEngineeringCategory;
  contributionMarginPaise: number | null;
  marginPct: number | null;
  popularityIndexPct: number;
} {
  const avgExpectedQty =
    input.classifiedItemCount > 0 ? input.totalQuantitySold / input.classifiedItemCount : 0;
  const popularityIndexPct =
    avgExpectedQty > 0 ? Number(((input.quantitySold * 100) / avgExpectedQty).toFixed(1)) : 0;

  if (
    !input.hasCompleteRecipeCost ||
    input.historicalRecipeCostPaise === null ||
    input.unitPricePaise <= 0 ||
    input.quantitySold <= 0
  ) {
    return {
      category: 'UNCLASSIFIED',
      contributionMarginPaise: null,
      marginPct: null,
      popularityIndexPct,
    };
  }

  const contributionMarginPaise = input.unitPricePaise - input.historicalRecipeCostPaise;
  const marginPct = Number(((contributionMarginPaise * 100) / input.unitPricePaise).toFixed(1));

  const popThresh = input.popularityThresholdPct ?? 70;
  const marginThresh = input.marginThresholdPct ?? 50;

  const highPopularity = popularityIndexPct >= popThresh;
  const highMargin = marginPct >= marginThresh;

  let category: MenuEngineeringCategory = 'DOG';
  if (highPopularity && highMargin) category = 'STAR';
  else if (highPopularity && !highMargin) category = 'PLOWHORSE';
  else if (!highPopularity && highMargin) category = 'PUZZLE';

  return {
    category,
    contributionMarginPaise,
    marginPct,
    popularityIndexPct,
  };
}

export interface SmartInsightRuleInput {
  netSalesPaise: number;
  prevNetSalesPaise: number;
  foodCostPct: number | null;
  wastagePctOfConsumption: number | null;
  lowStockItemCount: number;
  avgPrepMinutes: number | null;
  prevAvgPrepMinutes: number | null;
  avgServiceAckMinutes: number | null;
  outstandingBalancePaise: number;
  prevOutstandingBalancePaise: number;
  expensesPaise: number;
  prevExpensesPaise: number;
  topStarItemName?: string;
  topPuzzleItemName?: string;
  peakHourLabel?: string;
  periodKey: string;
}

export interface SmartInsightDraft {
  ruleKey: string;
  category: string;
  severity: 'INFO' | 'POSITIVE' | 'WARNING' | 'CRITICAL';
  title: string;
  explanation: string;
  supportingMetricLabel: string;
  supportingMetricValue: string;
  comparisonPeriod: string;
  recommendedAction: string;
  targetRoute: string;
  dedupeKey: string;
}

export interface InsightThresholds {
  salesSpikePct?: number;
  salesDropPct?: number;
  foodCostWarnPct?: number;
  wastageWarnPct?: number;
  expenseSpikePct?: number;
}

export function generateSmartInsights(
  input: SmartInsightRuleInput,
  thresholds: InsightThresholds = {}
): SmartInsightDraft[] {
  const insights: SmartInsightDraft[] = [];
  const salesSpike = thresholds.salesSpikePct ?? 20;
  const salesDrop = thresholds.salesDropPct ?? 15;
  const foodWarn = thresholds.foodCostWarnPct ?? 35;
  const wastageWarn = thresholds.wastageWarnPct ?? 5;
  const expSpike = thresholds.expenseSpikePct ?? 25;

  const salesGrowth = computeGrowthComparison(input.netSalesPaise, input.prevNetSalesPaise);
  if (salesGrowth.pct !== null && salesGrowth.pct >= salesSpike) {
    insights.push({
      ruleKey: 'SALES_GROWTH',
      category: 'SALES',
      severity: 'POSITIVE',
      title: `Net sales grew by ${salesGrowth.label}`,
      explanation: `Net sales excluding tax increased compared to the equivalent previous period.`,
      supportingMetricLabel: 'Sales Growth',
      supportingMetricValue: salesGrowth.label,
      comparisonPeriod: 'Previous equivalent period',
      recommendedAction: 'Review top-selling items and peak hours to ensure stock & staff readiness.',
      targetRoute: '/reports/sales',
      dedupeKey: `SALES_GROWTH_${input.periodKey}`,
    });
  } else if (salesGrowth.pct !== null && salesGrowth.pct <= -salesDrop) {
    insights.push({
      ruleKey: 'SALES_DECLINE',
      category: 'SALES',
      severity: 'WARNING',
      title: `Net sales declined by ${salesGrowth.label}`,
      explanation: `Net sales excluding tax dropped below the ${salesDrop}% threshold vs the prior period.`,
      supportingMetricLabel: 'Sales Change',
      supportingMetricValue: salesGrowth.label,
      comparisonPeriod: 'Previous equivalent period',
      recommendedAction: 'Inspect order volume by channel and category performance to identify drivers.',
      targetRoute: '/reports/sales',
      dedupeKey: `SALES_DECLINE_${input.periodKey}`,
    });
  }

  if (input.foodCostPct !== null && input.foodCostPct >= foodWarn) {
    insights.push({
      ruleKey: 'HIGH_FOOD_COST',
      category: 'PROFITABILITY',
      severity: 'CRITICAL',
      title: `Ingredient cost is ${input.foodCostPct}% of net sales`,
      explanation: `Historical ingredient consumption exceeds the configured ${foodWarn}% warning threshold.`,
      supportingMetricLabel: 'Food Cost %',
      supportingMetricValue: `${input.foodCostPct}%`,
      comparisonPeriod: `Threshold: ${foodWarn}%`,
      recommendedAction: 'Audit high-cost recipes, portion controls, and recent supplier price changes.',
      targetRoute: '/reports/food-cost',
      dedupeKey: `HIGH_FOOD_COST_${input.periodKey}`,
    });
  }

  if (input.wastagePctOfConsumption !== null && input.wastagePctOfConsumption >= wastageWarn) {
    insights.push({
      ruleKey: 'INCREASED_WASTAGE',
      category: 'INVENTORY',
      severity: 'WARNING',
      title: `Recorded wastage at ${input.wastagePctOfConsumption}% of consumption`,
      explanation: `Stock wastage movements exceeded the ${wastageWarn}% threshold.`,
      supportingMetricLabel: 'Wastage Share',
      supportingMetricValue: `${input.wastagePctOfConsumption}%`,
      comparisonPeriod: `Threshold: ${wastageWarn}%`,
      recommendedAction: 'Review expiry-related and preparation wastage logs by ingredient.',
      targetRoute: '/reports/wastage',
      dedupeKey: `INCREASED_WASTAGE_${input.periodKey}`,
    });
  }

  if (input.lowStockItemCount > 0) {
    insights.push({
      ruleKey: 'LOW_STOCK_ALERT',
      category: 'INVENTORY',
      severity: 'WARNING',
      title: `${input.lowStockItemCount} ingredient(s) below low-stock threshold`,
      explanation: `Active inventory items have reached or fallen below their configured minimum levels.`,
      supportingMetricLabel: 'Low Stock Items',
      supportingMetricValue: String(input.lowStockItemCount),
      comparisonPeriod: 'Current stock balance',
      recommendedAction: 'Review inventory consumption velocity and coordinate supplier restocking.',
      targetRoute: '/reports/inventory',
      dedupeKey: `LOW_STOCK_${input.periodKey}`,
    });
  }

  if (input.topStarItemName) {
    insights.push({
      ruleKey: 'STAR_MENU_ITEM',
      category: 'MENU',
      severity: 'POSITIVE',
      title: `Top Star performer: ${input.topStarItemName}`,
      explanation: `High popularity combined with strong contribution margin.`,
      supportingMetricLabel: 'Menu Quadrant',
      supportingMetricValue: 'Star',
      comparisonPeriod: 'Selected period',
      recommendedAction: 'Keep item prominent on digital QR menus and protect ingredient availability.',
      targetRoute: '/reports/menu-intelligence',
      dedupeKey: `STAR_ITEM_${input.periodKey}`,
    });
  }

  if (input.topPuzzleItemName) {
    insights.push({
      ruleKey: 'PUZZLE_MENU_ITEM',
      category: 'MENU',
      severity: 'INFO',
      title: `High-margin, low-volume item: ${input.topPuzzleItemName}`,
      explanation: `Strong unit contribution margin but lower order share than category peers.`,
      supportingMetricLabel: 'Menu Quadrant',
      supportingMetricValue: 'Puzzle',
      comparisonPeriod: 'Selected period',
      recommendedAction: 'Consider featuring this item in staff recommendations or QR menu highlights.',
      targetRoute: '/reports/menu-engineering',
      dedupeKey: `PUZZLE_ITEM_${input.periodKey}`,
    });
  }

  if (input.peakHourLabel) {
    insights.push({
      ruleKey: 'PEAK_DINING_WINDOW',
      category: 'OPERATIONS',
      severity: 'INFO',
      title: `Peak dining window recorded around ${input.peakHourLabel}`,
      explanation: `Historical order volume concentrates most heavily during this window.`,
      supportingMetricLabel: 'Peak Window',
      supportingMetricValue: input.peakHourLabel,
      comparisonPeriod: 'Selected period',
      recommendedAction: 'Align kitchen prep and floor staffing schedules with historical peak load.',
      targetRoute: '/reports/peak-hours',
      dedupeKey: `PEAK_HOUR_${input.periodKey}`,
    });
  }

  if (
    input.avgPrepMinutes !== null &&
    input.prevAvgPrepMinutes !== null &&
    input.prevAvgPrepMinutes > 0 &&
    input.avgPrepMinutes > input.prevAvgPrepMinutes * 1.2
  ) {
    insights.push({
      ruleKey: 'KITCHEN_PREP_SLOWDOWN',
      category: 'KITCHEN',
      severity: 'WARNING',
      title: `Kitchen prep time rose to ${input.avgPrepMinutes.toFixed(1)} min`,
      explanation: `Average ticket preparation duration increased by more than 20% vs prior period.`,
      supportingMetricLabel: 'Avg Prep Time',
      supportingMetricValue: `${input.avgPrepMinutes.toFixed(1)} min`,
      comparisonPeriod: `Prior: ${input.prevAvgPrepMinutes.toFixed(1)} min`,
      recommendedAction: 'Inspect station bottlenecks and delayed ticket counts in Kitchen Performance.',
      targetRoute: '/reports/kitchen',
      dedupeKey: `KITCHEN_PREP_${input.periodKey}`,
    });
  }

  if (input.avgServiceAckMinutes !== null && input.avgServiceAckMinutes > 5) {
    insights.push({
      ruleKey: 'SERVICE_ACK_DELAY',
      category: 'STAFF',
      severity: 'WARNING',
      title: `Service request acknowledgement averaging ${input.avgServiceAckMinutes.toFixed(1)} min`,
      explanation: `Average time to acknowledge table service requests exceeded 5 minutes.`,
      supportingMetricLabel: 'Avg Ack Time',
      supportingMetricValue: `${input.avgServiceAckMinutes.toFixed(1)} min`,
      comparisonPeriod: 'Target: <= 5.0 min',
      recommendedAction: 'Review table-to-waiter assignment balance during busy shifts.',
      targetRoute: '/reports/staff',
      dedupeKey: `SERVICE_ACK_${input.periodKey}`,
    });
  }

  const outstandingGrowth = computeGrowthComparison(
    input.outstandingBalancePaise,
    input.prevOutstandingBalancePaise
  );
  if (input.outstandingBalancePaise > 0 && outstandingGrowth.pct !== null && outstandingGrowth.pct >= 25) {
    insights.push({
      ruleKey: 'OUTSTANDING_INCREASE',
      category: 'PAYMENTS',
      severity: 'WARNING',
      title: `Outstanding balances increased by ${outstandingGrowth.label}`,
      explanation: `Unverified or unpaid invoice balances grew significantly compared to the prior period.`,
      supportingMetricLabel: 'Outstanding Change',
      supportingMetricValue: outstandingGrowth.label,
      comparisonPeriod: 'Previous equivalent period',
      recommendedAction: 'Verify pending UPI/card receipts and review unpaid invoices.',
      targetRoute: '/reports/payments',
      dedupeKey: `OUTSTANDING_${input.periodKey}`,
    });
  }

  const expGrowth = computeGrowthComparison(input.expensesPaise, input.prevExpensesPaise);
  if (expGrowth.pct !== null && expGrowth.pct >= expSpike) {
    insights.push({
      ruleKey: 'EXPENSE_SPIKE',
      category: 'EXPENSES',
      severity: 'WARNING',
      title: `Recorded operating expenses rose by ${expGrowth.label}`,
      explanation: `Approved operating expenses increased above the ${expSpike}% threshold.`,
      supportingMetricLabel: 'Expense Change',
      supportingMetricValue: expGrowth.label,
      comparisonPeriod: 'Previous equivalent period',
      recommendedAction: 'Inspect recent expense entries by category and vendor reference.',
      targetRoute: '/reports/expenses',
      dedupeKey: `EXPENSE_SPIKE_${input.periodKey}`,
    });
  }

  return insights;
}

export const ALLOWED_REPORT_CATEGORIES = [
  'SALES',
  'ORDERS',
  'PAYMENTS',
  'EXPENSES',
  'MENU',
  'INVENTORY',
  'KITCHEN',
  'STAFF',
  'GST',
] as const;

export type ReportCategory = (typeof ALLOWED_REPORT_CATEGORIES)[number];

export const ALLOWED_REPORT_METRICS = [
  'net_sales_paise',
  'gross_sales_paise',
  'discounts_paise',
  'tax_paise',
  'confirmed_collections_paise',
  'outstanding_paise',
  'order_count',
  'avg_order_value_paise',
  'expense_total_paise',
  'ingredient_cost_paise',
  'estimated_profit_paise',
  'wastage_cost_paise',
  'avg_prep_minutes',
] as const;

export const ALLOWED_REPORT_DIMENSIONS = [
  'date',
  'hour',
  'category',
  'menu_item',
  'order_type',
  'payment_method',
  'table',
  'expense_category',
  'kitchen_station',
  'staff_member',
] as const;

export const ALLOWED_CHART_TYPES = ['table', 'bar', 'line', 'area', 'donut'] as const;

export interface CustomReportDefinitionInput {
  category: string;
  metrics: string[];
  dimensions: string[];
  chartType: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  visibleColumns?: string[];
}

export function validateReportDefinition(def: CustomReportDefinitionInput): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!(ALLOWED_REPORT_CATEGORIES as readonly string[]).includes(def.category)) {
    errors.push(`Unsupported report category: ${def.category}`);
  }
  if (!Array.isArray(def.metrics) || def.metrics.length === 0) {
    errors.push('Select at least one allowlisted metric.');
  } else {
    for (const m of def.metrics) {
      if (!(ALLOWED_REPORT_METRICS as readonly string[]).includes(m)) {
        errors.push(`Disallowed metric identifier: ${m}`);
      }
    }
  }
  if (!Array.isArray(def.dimensions)) {
    errors.push('Dimensions must be an array.');
  } else {
    for (const d of def.dimensions) {
      if (!(ALLOWED_REPORT_DIMENSIONS as readonly string[]).includes(d)) {
        errors.push(`Disallowed dimension identifier: ${d}`);
      }
    }
  }
  if (!(ALLOWED_CHART_TYPES as readonly string[]).includes(def.chartType)) {
    errors.push(`Unsupported chart type: ${def.chartType}`);
  }
  return { valid: errors.length === 0, errors };
}

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeSpreadsheetCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (FORMULA_PREFIX_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const safe = sanitizeSpreadsheetCell(value);
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export interface ReportExportMetadata {
  restaurantName: string;
  reportTitle: string;
  dateRangeLabel: string;
  appliedFiltersSummary?: string;
  generatedAtIso?: string;
}

export function buildCsvExport(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
  meta: ReportExportMetadata
): string {
  const lines: string[] = [
    `# ${escapeCsvCell(meta.restaurantName)} — ${escapeCsvCell(meta.reportTitle)}`,
    `# Date Range: ${escapeCsvCell(meta.dateRangeLabel)}`,
    `# Filters: ${escapeCsvCell(meta.appliedFiltersSummary ?? 'None')}`,
    `# Generated At: ${escapeCsvCell(meta.generatedAtIso ?? new Date().toISOString())}`,
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return lines.join('\r\n');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSpreadsheetXmlExport(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
  meta: ReportExportMetadata
): string {
  const renderRow = (cells: Array<string | number | boolean | null | undefined>) =>
    `<Row>${cells
      .map((cell) => {
        const safe = sanitizeSpreadsheetCell(cell);
        return `<Cell><Data ss:Type="String">${escapeXml(safe)}</Data></Cell>`;
      })
      .join('')}</Row>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="Report">
  <Table>
   ${renderRow([`${meta.restaurantName} — ${meta.reportTitle}`])}
   ${renderRow([`Date Range: ${meta.dateRangeLabel}`, `Filters: ${meta.appliedFiltersSummary ?? 'None'}`, `Generated: ${meta.generatedAtIso ?? new Date().toISOString()}`])}
   ${renderRow(headers)}
   ${rows.map((r) => renderRow(r)).join('\n   ')}
  </Table>
 </Worksheet>
</Workbook>`;
}
