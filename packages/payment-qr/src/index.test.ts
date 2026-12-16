import { describe, expect, it } from 'vitest';
import { buildUpiPaymentUri } from './index';

describe('@restropilot/payment-qr', () => {
  it('builds a standard direct merchant UPI URI', () => {
    const uri = buildUpiPaymentUri({
      merchantUpiId: 'restaurant@bank',
      payeeName: 'Royal Restaurant',
      amountPaise: 120000,
      transactionRef: 'INV-000125',
    });

    expect(uri.startsWith('upi://pay?')).toBe(true);
    expect(uri).toContain('pa=restaurant%40bank');
    expect(uri).toContain('am=1200.00');
    expect(uri).toContain('cu=INR');
    expect(uri).toContain('tr=INV-000125');
  });
});
