export type ValidatedQrPayload =
  | { kind: 'TABLE_QR'; restaurantSlug?: string; tableCode: string; token?: string }
  | { kind: 'RECEIPT_QR'; receiptToken: string }
  | { kind: 'REJECTED'; reason: string };

/**
 * Validates scanned QR payloads strictly on the client before routing.
 * Never opens arbitrary external URLs and never grants administrative privileges
 * from a public table QR code.
 */
export function validateRestroPilotQr(raw: string): ValidatedQrPayload {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) {
    return { kind: 'REJECTED', reason: 'Empty or oversized QR payload.' };
  }

  // 1. Custom scheme: restropilot://table/T01 or restropilot://receipt/<token>
  if (trimmed.startsWith('restropilot://')) {
    try {
      const url = new URL(trimmed);
      if (url.hostname === 'table') {
        const tableCode = url.pathname.replace(/^\/+/, '');
        if (!/^[a-zA-Z0-9_-]{1,32}$/.test(tableCode)) {
          return { kind: 'REJECTED', reason: 'Invalid table code in QR.' };
        }
        return {
          kind: 'TABLE_QR',
          tableCode,
          token: url.searchParams.get('token') ?? undefined,
        };
      }
      if (url.hostname === 'receipt') {
        const receiptToken = url.pathname.replace(/^\/+/, '');
        if (!/^[a-zA-Z0-9_-]{8,128}$/.test(receiptToken)) {
          return { kind: 'REJECTED', reason: 'Invalid receipt token.' };
        }
        return { kind: 'RECEIPT_QR', receiptToken };
      }
      return { kind: 'REJECTED', reason: 'Unsupported RestroPilot QR route.' };
    } catch {
      return { kind: 'REJECTED', reason: 'Malformed RestroPilot URI.' };
    }
  }

  // 2. HTTPS RestroPilot URL with explicit table/receipt query
  if (trimmed.startsWith('https://')) {
    try {
      const url = new URL(trimmed);
      const tableParam = url.searchParams.get('table');
      const tokenParam = url.searchParams.get('token');
      const receiptParam = url.searchParams.get('receipt');
      if (receiptParam && /^[a-zA-Z0-9_-]{8,128}$/.test(receiptParam)) {
        return { kind: 'RECEIPT_QR', receiptToken: receiptParam };
      }
      if (tableParam && /^[a-zA-Z0-9_-]{1,32}$/.test(tableParam)) {
        return {
          kind: 'TABLE_QR',
          tableCode: tableParam,
          token: tokenParam ?? undefined,
        };
      }
      return { kind: 'REJECTED', reason: 'External URLs without valid RestroPilot table/receipt parameters are blocked.' };
    } catch {
      return { kind: 'REJECTED', reason: 'Malformed URL in QR.' };
    }
  }

  return { kind: 'REJECTED', reason: 'Unsupported QR format.' };
}
