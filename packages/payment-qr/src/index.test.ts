import { describe, expect, it } from 'vitest';
import {
  buildUpiPaymentUri,
  formatMinorUnitsToUpiAmount,
  validateUpiIdFormat,
} from './index';

describe('@restropilot/payment-qr', () => {
  it('validates merchant VPA syntax cleanly without claiming account ownership verification', () => {
    const ok = validateUpiIdFormat('EmeraldSpice@OkIcici');
    expect(ok.valid).toBe(true);
    expect(ok.normalizedUpiId).toBe('emeraldspice@okicici');
    expect(ok.disclaimer).toMatch(/does not prove bank account ownership/i);

    const bad = validateUpiIdFormat('invalid-upi-id');
    expect(bad.valid).toBe(false);
  });

  it('formats minor units using exact integer math and builds encoded UPI payment URIs', () => {
    expect(formatMinorUnitsToUpiAmount(120005)).toBe('1200.05');

    const uri = buildUpiPaymentUri({
      merchantUpiId: 'restaurant@bank',
      payeeName: 'Royal Restaurant & Cafe',
      amountPaise: 120050,
      transactionRef: 'RP/2026-27/000125',
      transactionNote: 'Table 04 Bill',
      merchantCategoryCode: '5812',
    });

    expect(uri.startsWith('upi://pay?')).toBe(true);
    expect(uri).toContain('pa=restaurant%40bank');
    expect(uri).toContain('am=1200.50');
    expect(uri).toContain('cu=INR');
    expect(uri).toContain('tr=RP%2F2026-27%2F000125');
    expect(uri).toContain('tn=Table+04+Bill');
    expect(uri).toContain('mc=5812');
  });
});
