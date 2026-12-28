import { describe, expect, it } from 'vitest';
import {
  buildCsvExport,
  buildSpreadsheetXmlExport,
  classifyMenuItem,
  computeFinancialSummary,
  computeGrowthComparison,
  generateSmartInsights,
  resolveAnalyticsDateRange,
  sanitizeSpreadsheetCell,
  validateReportDefinition,
} from './analytics';

describe('Day 15 Analytics Metric & BI Engine', () => {
  it('computes net sales excl. tax, confirmed collections, and prevents double refund/wastage subtraction', () => {
    const res = computeFinancialSummary({
      grossItemSalesPaise: 100000,
      discountsPaise: 10000,
      taxCollectedPaise: 4500,
      confirmedCashPaise: 40000,
      confirmedUpiPaise: 30000,
      confirmedCardPaise: 10000,
      unverifiedPaymentPaise: 14500,
      refundsPaise: 5000,
      refundsLinkedToCreditNotePaise: 5000,
      creditNotesSubtotalPaise: 5000,
      creditNotesTaxPaise: 250,
      historicalIngredientCostPaise: 25000,
      approvedOperatingExpensesPaise: 15000,
      wastageCostPaise: 2000,
      wastageIncludedInConsumption: true,
    });

    expect(res.netSalesExclTaxPaise).toBe(85000);
    expect(res.taxCollectedPaise).toBe(4250);
    expect(res.invoiceTotalPaise).toBe(89250);
    expect(res.confirmedCollectionsPaise).toBe(80000);
    expect(res.netCollectedPaise).toBe(75000);
    expect(res.outstandingBalancePaise).toBe(14250);
    expect(res.estimatedOperatingProfitPaise).toBe(45000);
  });

  it('handles zero previous period gracefully without Infinity%', () => {
    expect(computeGrowthComparison(50000, 0)).toEqual({ pct: null, label: 'New', direction: 'na' });
    expect(computeGrowthComparison(0, 0)).toEqual({ pct: 0, label: '0.0%', direction: 'flat' });
    expect(computeGrowthComparison(12000, 10000)).toEqual({ pct: 20, label: '+20%', direction: 'up' });
  });

  it('resolves timezone and overnight business day cutoff accurately', () => {
    const beforeCutoffUtc = new Date('2026-12-28T19:30:00Z');
    const window = resolveAnalyticsDateRange('today', 'Asia/Kolkata', 3, beforeCutoffUtc);
    expect(window.startIso < beforeCutoffUtc.toISOString()).toBe(true);
    expect(window.endIso > beforeCutoffUtc.toISOString()).toBe(true);
  });

  it('never classifies menu items with missing recipe cost as low-margin', () => {
    const missing = classifyMenuItem({
      quantitySold: 50,
      totalQuantitySold: 100,
      classifiedItemCount: 2,
      unitPricePaise: 30000,
      historicalRecipeCostPaise: null,
      hasCompleteRecipeCost: false,
    });
    expect(missing.category).toBe('UNCLASSIFIED');
    expect(missing.marginPct).toBeNull();

    const star = classifyMenuItem({
      quantitySold: 50,
      totalQuantitySold: 100,
      classifiedItemCount: 2,
      unitPricePaise: 30000,
      historicalRecipeCostPaise: 9000,
      hasCompleteRecipeCost: true,
    });
    expect(star.category).toBe('STAR');
  });

  it('generates deterministic deduplicated insights', () => {
    const insights = generateSmartInsights({
      netSalesPaise: 150000,
      prevNetSalesPaise: 100000,
      foodCostPct: 42,
      wastagePctOfConsumption: 8,
      lowStockItemCount: 3,
      avgPrepMinutes: 25,
      prevAvgPrepMinutes: 18,
      avgServiceAckMinutes: 6.5,
      outstandingBalancePaise: 20000,
      prevOutstandingBalancePaise: 10000,
      expensesPaise: 40000,
      prevExpensesPaise: 20000,
      topStarItemName: 'Paneer Tikka',
      topPuzzleItemName: 'Truffle Pasta',
      peakHourLabel: '20:00',
      periodKey: '7d_2026-12-21',
    });

    expect(insights.length).toBeGreaterThanOrEqual(8);
    const keys = new Set(insights.map((i) => i.dedupeKey));
    expect(keys.size).toBe(insights.length);
  });

  it('rejects disallowed metrics and arbitrary SQL in Custom Report Builder', () => {
    const bad = validateReportDefinition({
      category: 'SALES',
      metrics: ['SELECT * FROM users'],
      dimensions: ['category'],
      chartType: 'table',
    });
    expect(bad.valid).toBe(false);

    const good = validateReportDefinition({
      category: 'SALES',
      metrics: ['net_sales_paise', 'order_count'],
      dimensions: ['category'],
      chartType: 'bar',
    });
    expect(good.valid).toBe(true);
  });

  it('neutralizes spreadsheet formula injection in CSV and XLSX XML exports', () => {
    expect(sanitizeSpreadsheetCell('=CMD|"/C calc"!A0')).toBe('\'=CMD|"/C calc"!A0');
    expect(sanitizeSpreadsheetCell('+1234')).toBe("'+1234");
    expect(sanitizeSpreadsheetCell('-1234')).toBe("'-1234");
    expect(sanitizeSpreadsheetCell('@SUM(A1)')).toBe("'@SUM(A1)");

    const csv = buildCsvExport(['Item', 'Formula'], [['Masala Chai', '=1+1']], {
      restaurantName: 'Orbit Bistro',
      reportTitle: 'Test Export',
      dateRangeLabel: 'Today',
    });
    expect(csv).toContain("'=1+1");

    const xml = buildSpreadsheetXmlExport(['Item', 'Formula'], [['Masala Chai', '=1+1']], {
      restaurantName: 'Orbit Bistro',
      reportTitle: 'Test Export',
      dateRangeLabel: 'Today',
    });
    expect(xml).toContain('&apos;=1+1');
  });
});
