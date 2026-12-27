export interface UpiPaymentUriParams {
  merchantUpiId: string;
  payeeName: string;
  amountPaise: number;
  transactionRef: string;
  transactionNote?: string;
  merchantCategoryCode?: string;
  currency?: string;
}

export interface UpiValidationResult {
  valid: boolean;
  normalizedUpiId: string;
  error?: string;
  disclaimer: string;
}

const UPI_SYNTAX_DISCLAIMER =
  'Format validation verifies VPA handle@psp syntax only and does not prove bank account ownership.';

const UPI_VPA_REGEX = /^[a-zA-Z0-9._-]{2,128}@[a-zA-Z]{2,64}$/;

/**
 * Validates UPI Virtual Payment Address syntax cleanly.
 */
export function validateUpiIdFormat(upiId: string): UpiValidationResult {
  const normalized = upiId.trim().toLowerCase();
  if (!normalized || !UPI_VPA_REGEX.test(normalized)) {
    return {
      valid: false,
      normalizedUpiId: normalized,
      error: 'Enter a valid UPI ID in handle@provider format (e.g., myrestaurant@okicici).',
      disclaimer: UPI_SYNTAX_DISCLAIMER,
    };
  }
  return {
    valid: true,
    normalizedUpiId: normalized,
    disclaimer: UPI_SYNTAX_DISCLAIMER,
  };
}

/**
 * Formats integer minor units (paise) into a fixed 2-decimal rupee string without floating-point arithmetic.
 */
export function formatMinorUnitsToUpiAmount(amountPaise: number): string {
  const safe = Math.max(0, Math.round(amountPaise));
  const whole = Math.floor(safe / 100);
  const frac = safe % 100;
  return `${whole}.${String(frac).padStart(2, '0')}`;
}

/**
 * Generates an NPCI/BHIM standards-compatible direct merchant UPI URI.
 * Note: Scanning or paying a static/dynamic UPI URI never auto-verifies payment in RestroPilot;
 * authorized cashiers must verify actual merchant credit before marking an invoice paid.
 */
export function buildUpiPaymentUri(params: UpiPaymentUriParams): string {
  const validation = validateUpiIdFormat(params.merchantUpiId);
  const pa = validation.normalizedUpiId || params.merchantUpiId.trim();
  const amountRupees = formatMinorUnitsToUpiAmount(params.amountPaise);
  const query = new URLSearchParams({
    pa,
    pn: params.payeeName.trim(),
    am: amountRupees,
    cu: params.currency ?? 'INR',
    tr: params.transactionRef.trim(),
  });
  if (params.transactionNote && params.transactionNote.trim().length > 0) {
    query.set('tn', params.transactionNote.trim().slice(0, 80));
  }
  if (params.merchantCategoryCode && /^\d{4}$/.test(params.merchantCategoryCode.trim())) {
    query.set('mc', params.merchantCategoryCode.trim());
  }

  return `upi://pay?${query.toString()}`;
}
