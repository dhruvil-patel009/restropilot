import { describe, expect, it } from 'vitest';
import { validateRestroPilotQr } from '../services/qrValidator';

describe('RestroPilot Mobile Security & QR Validation', () => {
  it('accepts valid restropilot:// table QR payloads', () => {
    const res = validateRestroPilotQr('restropilot://table/T04?token=abc12345');
    expect(res).toEqual({
      kind: 'TABLE_QR',
      tableCode: 'T04',
      token: 'abc12345',
    });
  });

  it('accepts valid https:// receipt QR payloads', () => {
    const res = validateRestroPilotQr('https://app.restropilot.in/r?receipt=inv_9876543210');
    expect(res).toEqual({
      kind: 'RECEIPT_QR',
      receiptToken: 'inv_9876543210',
    });
  });

  it('rejects arbitrary external URLs without valid table or receipt parameters', () => {
    const res = validateRestroPilotQr('https://evil.example.com/phishing');
    expect(res.kind).toBe('REJECTED');
  });

  it('rejects empty or oversized QR strings', () => {
    expect(validateRestroPilotQr('').kind).toBe('REJECTED');
    expect(validateRestroPilotQr('a'.repeat(600)).kind).toBe('REJECTED');
  });
});
