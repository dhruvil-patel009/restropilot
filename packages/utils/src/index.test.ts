import { describe, expect, it } from 'vitest';
import { cn, formatCurrencyFromPaise, isRestaurantOpenAt, slugify } from './index';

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

  it('evaluates regular, overnight, and special holiday hours in restaurant timezone', () => {
    const weekly = [
      // Monday (0): regular 09:00-22:00
      { dayOfWeek: 0, isOpen: true, intervals: [{ open: '09:00', close: '22:00' }] },
      // Friday (4): overnight 22:00-02:00
      { dayOfWeek: 4, isOpen: true, intervals: [{ open: '22:00', close: '02:00' }] },
      // Saturday (5): closed
      { dayOfWeek: 5, isOpen: false, intervals: [] },
    ];
    const specialHours = [
      { specialDate: '2026-12-21', isClosed: true, intervals: [], reason: 'Staff Offsite' },
    ];

    // Monday 2026-12-14 14:30 IST (09:00 UTC) -> open
    expect(
      isRestaurantOpenAt(weekly, specialHours, 'Asia/Kolkata', new Date('2026-12-14T09:00:00Z'))
    ).toBe(true);

    // Monday 2026-12-14 23:30 IST (18:00 UTC) -> closed
    expect(
      isRestaurantOpenAt(weekly, specialHours, 'Asia/Kolkata', new Date('2026-12-14T18:00:00Z'))
    ).toBe(false);

    // Saturday 2026-12-19 01:00 IST (Friday 19:30 UTC) -> open via Friday overnight interval
    expect(
      isRestaurantOpenAt(weekly, specialHours, 'Asia/Kolkata', new Date('2026-12-18T19:30:00Z'))
    ).toBe(true);

    // Monday 2026-12-21 14:30 IST (09:00 UTC) -> closed due to special holiday override
    expect(
      isRestaurantOpenAt(weekly, specialHours, 'Asia/Kolkata', new Date('2026-12-21T09:00:00Z'))
    ).toBe(false);
  });
});
