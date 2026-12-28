import { describe, expect, it } from 'vitest';
import {
  ALLOWED_IPC_CHANNELS,
  isAllowedExternalUrl,
  isTrustedAppUrl,
  sanitizeLogMessage,
  validatePrintHtmlPayload,
} from './security';

describe('@restropilot/desktop Electron Security Controls', () => {
  it('validates trusted app origins and blocks untrusted URLs', () => {
    expect(isTrustedAppUrl('app://restropilot.local/dashboard')).toBe(true);
    expect(isTrustedAppUrl('http://localhost:3000/', true)).toBe(true);
    expect(isTrustedAppUrl('http://localhost:3000/', false)).toBe(false);
    expect(isTrustedAppUrl('https://evil.example.com/')).toBe(false);
    expect(isTrustedAppUrl('file:///C:/Windows/System32')).toBe(false);
  });

  it('restricts external links to HTTPS only', () => {
    expect(isAllowedExternalUrl('https://wa.me/?text=Receipt')).toBe(true);
    expect(isAllowedExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedExternalUrl('file:///C:/secret.txt')).toBe(false);
  });

  it('sanitizes tokens, JWTs, and secrets from diagnostic logs', () => {
    const raw = 'Auth failed Bearer abc123.xyz with eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig password=mysecret';
    const clean = sanitizeLogMessage(raw);
    expect(clean).not.toContain('abc123');
    expect(clean).not.toContain('eyJhbGci');
    expect(clean).not.toContain('mysecret');
    expect(clean).toContain('[REDACTED]');
  });

  it('validates print payloads and blocks script injection', () => {
    expect(
      validatePrintHtmlPayload({
        title: 'Receipt INV-001',
        html: '<div>Total: ₹500</div>',
        paperSize: '80mm',
        silent: false,
      }).valid
    ).toBe(true);

    expect(
      validatePrintHtmlPayload({
        title: 'Bad',
        html: '<script>alert(1)</script>',
        paperSize: '80mm',
      }).valid
    ).toBe(false);

    expect(ALLOWED_IPC_CHANNELS).toContain('desktop:print-document');
  });
});
