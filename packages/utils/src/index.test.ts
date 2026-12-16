import { describe, expect, it } from 'vitest';
import { cn, formatCurrencyFromPaise, slugify } from './index';

describe('@restropilot/utils', () => {
  it('merges conflicting Tailwind classes with cn', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
  });

  it('formats integer paise into currency', () => {
    const formatted = formatCurrencyFromPaise(120000, 'INR', 'en-IN');
    expect(formatted).toContain('1,200.00');
  });

  it('slugifies restaurant names cleanly', () => {
    expect(slugify('  Royal Spice & Grill!  ')).toBe('royal-spice-grill');
  });
});
