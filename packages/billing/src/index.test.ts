import { describe, expect, it } from 'vitest';
import {
  allocateInvoiceDiscountProRata,
  buildCsvDocument,
  buildIndiaFinancialYearCode,
  calculateCashChange,
  calculateExpectedRegisterBalancePaise,
  calculateGstLine,
  calculateInvoicePreview,
  calculateRegisterDiscrepancyPaise,
  computeEqualSplits,
  computeRoundOffPaise,
  formatCsvCellFormulaSafe,
  formatMinorUnits,
  isDiscountApprovalRequired,
  parseMajorAmountToPaise,
  resolveTaxSupplyType,
  validateCustomSplitsSum,
} from './index';

describe('@restropilot/billing Day 14 Financial Engine', () => {
  it('formats and parses minor units without floating-point drift', () => {
    expect(formatMinorUnits(124550, 'INR')).toContain('1,245.50');
    expect(formatMinorUnits(-500, 'INR')).toMatch(/^-/);
    expect(parseMajorAmountToPaise('19.99')).toBe(1999);
    expect(parseMajorAmountToPaise('450')).toBe(45000);
    expect(() => parseMajorAmountToPaise('-10')).toThrow();
  });

  it('builds Indian FY code cleanly across March/April boundary', () => {
    expect(buildIndiaFinancialYearCode(new Date('2026-12-25T10:00:00Z'))).toBe('2026-27');
    expect(buildIndiaFinancialYearCode(new Date('2027-03-31T10:00:00Z'))).toBe('2026-27');
    expect(buildIndiaFinancialYearCode(new Date('2027-04-01T10:00:00Z'))).toBe('2027-28');
  });

  it('computes exclusive INTRA_STATE CGST/SGST and INTER_STATE IGST accurately in integer paise', () => {
    const intra = calculateGstLine({
      grossLinePaise: 10000, // ₹100.00
      totalDiscountPaise: 0,
      taxRateBps: 500, // 5%
      gstEnabled: true,
      taxInclusive: false,
      supplyType: 'INTRA_STATE',
    });
    expect(intra).toEqual({
      taxableValuePaise: 10000,
      cgstPaise: 250,
      sgstPaise: 250,
      igstPaise: 0,
      totalTaxPaise: 500,
      netLineTotalPaise: 10500,
    });

    const oddTax = calculateGstLine({
      grossLinePaise: 1000, // ₹10.00
      totalDiscountPaise: 0,
      taxRateBps: 500, // 50 paise -> 25+25; try 1020 * 5% = 51 paise -> 25+26
      gstEnabled: true,
      taxInclusive: false,
      supplyType: 'INTRA_STATE',
    });
    expect(oddTax.cgstPaise + oddTax.sgstPaise).toBe(oddTax.totalTaxPaise);

    const inter = calculateGstLine({
      grossLinePaise: 10000,
      totalDiscountPaise: 1000, // net 9000 -> 18% = 1620
      taxRateBps: 1800,
      gstEnabled: true,
      taxInclusive: false,
      supplyType: 'INTER_STATE',
    });
    expect(inter).toEqual({
      taxableValuePaise: 9000,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 1620,
      totalTaxPaise: 1620,
      netLineTotalPaise: 10620,
    });
  });

  it('back-calculates tax-inclusive GST lines and handles unregistered/exempt cases', () => {
    const inclusive = calculateGstLine({
      grossLinePaise: 10500, // ₹105.00 inclusive of 5%
      totalDiscountPaise: 0,
      taxRateBps: 500,
      gstEnabled: true,
      taxInclusive: true,
      supplyType: 'INTRA_STATE',
    });
    expect(inclusive.taxableValuePaise).toBe(10000);
    expect(inclusive.totalTaxPaise).toBe(500);
    expect(inclusive.cgstPaise).toBe(250);
    expect(inclusive.sgstPaise).toBe(250);
    expect(inclusive.netLineTotalPaise).toBe(10500);

    const unreg = calculateGstLine({
      grossLinePaise: 10000,
      totalDiscountPaise: 0,
      taxRateBps: 500,
      gstEnabled: false,
      taxInclusive: false,
      supplyType: 'UNREGISTERED',
    });
    expect(unreg.totalTaxPaise).toBe(0);
    expect(unreg.netLineTotalPaise).toBe(10000);
    expect(
      resolveTaxSupplyType({ gstEnabled: true, supplierStateCode: '24', placeOfSupplyStateCode: '27' })
    ).toBe('INTER_STATE');
  });

  it('allocates invoice discount pro-rata and aggregates multi-slab invoices + rounding', () => {
    const alloc = allocateInvoiceDiscountProRata([10000, 20000], 333);
    expect(alloc.reduce((a, b) => a + b, 0)).toBe(333);

    const preview = calculateInvoicePreview({
      gstEnabled: true,
      taxInclusive: false,
      supplierStateCode: '24',
      placeOfSupplyStateCode: '24',
      serviceChargeBps: 500, // 5% on taxable subtotal
      roundingMode: 'NEAREST_RUPEE',
      invoiceDiscount: { valueType: 'FIXED_PAISE', value: 1000 },
      lines: [
        {
          id: '1',
          itemName: 'Paneer Tikka',
          hsnSacCode: '996331',
          unitPricePaise: 25000,
          quantity: 1,
          taxRateBps: 500,
        },
        {
          id: '2',
          itemName: 'Artisan Soda',
          hsnSacCode: '220210',
          unitPricePaise: 15000,
          quantity: 1,
          taxRateBps: 1800,
        },
      ],
    });
    expect(preview.grossSubtotalPaise).toBe(40000);
    expect(preview.invoiceDiscountTotalPaise).toBe(1000);
    expect(preview.taxableSubtotalPaise).toBe(39000);
    expect(preview.taxSlabs).toHaveLength(2);
    expect(computeRoundOffPaise(10475, 'NEAREST_RUPEE')).toBe(25);
    expect(computeRoundOffPaise(10475, 'ROUND_DOWN_RUPEE')).toBe(-75);
    expect(preview.totalPaise % 100).toBe(0);

    expect(
      isDiscountApprovalRequired({
        grossSubtotalPaise: 100000,
        totalDiscountPaise: 15000, // 15%
        maxCashierDiscountPct: 10,
        maxCashierDiscountPaise: 50000,
        requireManagerApprovalAboveLimit: true,
      })
    ).toBe(true);
  });

  it('distributes equal splits without losing paise and validates custom split totals', () => {
    const splits = computeEqualSplits(
      {
        subtotalPaise: 10001,
        taxPaise: 501,
        discountPaise: 0,
        roundOffPaise: 0,
        totalPaise: 10502,
      },
      3
    );
    expect(splits.reduce((s, x) => s + x.allocatedTotalPaise, 0)).toBe(10502);
    expect(splits[0]?.allocatedTotalPaise).toBe(3501);
    expect(splits[2]?.allocatedTotalPaise).toBe(3500);

    expect(
      validateCustomSplitsSum(10000, [
        { label: 'P1', allocatedTotalPaise: 6000 },
        { label: 'P2', allocatedTotalPaise: 4000 },
      ]).isValid
    ).toBe(true);
    expect(
      validateCustomSplitsSum(10000, [
        { label: 'P1', allocatedTotalPaise: 6000 },
        { label: 'P2', allocatedTotalPaise: 3000 },
      ]).isValid
    ).toBe(false);
  });

  it('computes cash change, register reconciliation, and formula-safe CSV cells', () => {
    expect(calculateCashChange(45000, 50000)).toEqual({
      isValid: true,
      duePaise: 45000,
      tenderedPaise: 50000,
      changePaise: 5000,
      shortfallPaise: 0,
    });
    expect(calculateCashChange(45000, 40000).shortfallPaise).toBe(5000);

    const expected = calculateExpectedRegisterBalancePaise({
      openingFloatPaise: 200000,
      cashSalesPaise: 540000,
      cashInPaise: 50000,
      cashOutPaise: 30000,
      cashRefundsPaise: 10000,
    });
    expect(expected).toBe(750000);
    expect(calculateRegisterDiscrepancyPaise(748000, expected)).toBe(-2000);

    expect(formatCsvCellFormulaSafe('=CMD|"/c calc"!A0')).toBe('"\'=CMD|""/c calc""!A0"');
    expect(buildCsvDocument(['Invoice', 'Total'], [['RP/2026-27/000001', '1250.00']])).toContain(
      '"RP/2026-27/000001","1250.00"'
    );
  });
});
