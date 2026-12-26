import { describe, expect, it } from 'vitest';
import {
  INVOICE_STATUSES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  SESSION_STATUSES,
  TABLE_STATUSES,
  USER_ROLES,
} from './index';

describe('@restropilot/types shared status contracts', () => {
  it('defines all expected user roles', () => {
    expect(USER_ROLES).toEqual([
      'SUPER_ADMIN',
      'RESTAURANT_ADMIN',
      'MANAGER',
      'CASHIER',
      'WAITER',
      'KITCHEN_STAFF',
      'INVENTORY_MANAGER',
      'CUSTOMER',
    ]);
  });

  it('defines order, table, session, invoice, and payment statuses', () => {
    expect(ORDER_STATUSES).toContain('PREPARING');
    expect(TABLE_STATUSES).toContain('BILLING_LOCKED');
    expect(SESSION_STATUSES).toContain('ACTIVE');
    expect(INVOICE_STATUSES).toContain('PAID');
    expect(PAYMENT_METHODS).toEqual(['CASH', 'UPI', 'CARD']);
    expect(PAYMENT_STATUSES).toContain('VERIFIED');
  });
});
