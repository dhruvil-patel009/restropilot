export interface UpiPaymentUriParams {
  merchantUpiId: string;
  payeeName: string;
  amountPaise: number;
  transactionRef: string;
  currency?: string;
}

/**
 * Generates a standard direct merchant UPI URI.
 * Note: UPI URIs do not guarantee payment confirmation; staff must manually verify receipt.
 */
export function buildUpiPaymentUri(params: UpiPaymentUriParams): string {
  const amountRupees = (params.amountPaise / 100).toFixed(2);
  const query = new URLSearchParams({
    pa: params.merchantUpiId.trim(),
    pn: params.payeeName.trim(),
    am: amountRupees,
    cu: params.currency ?? 'INR',
    tr: params.transactionRef.trim(),
  });

  return `upi://pay?${query.toString()}`;
}
