import { describe, expect, it } from 'vitest';
import {
  INVENTORY_ALERT_TYPES,
  INVENTORY_BATCH_STATUSES,
  INVENTORY_UNIT_FAMILIES,
  INVOICE_STATUSES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PURCHASE_ORDER_STATUSES,
  SESSION_STATUSES,
  STOCK_MOVEMENT_TYPES,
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
    expect(INVOICE_STATUSES).toContain('FINALIZED');
    expect(PAYMENT_METHODS).toEqual(['CASH', 'UPI', 'CARD', 'OTHER']);
    expect(PAYMENT_STATUSES).toContain('CONFIRMED');
  });

  it('defines Day 13 inventory unit families, PO lifecycle, batch statuses, and movement types', () => {
    expect(INVENTORY_UNIT_FAMILIES).toEqual(['WEIGHT', 'VOLUME', 'COUNT']);
    expect(PURCHASE_ORDER_STATUSES).toEqual([
      'DRAFT',
      'ORDERED',
      'PARTIALLY_RECEIVED',
      'RECEIVED',
      'CANCELLED',
    ]);
    expect(INVENTORY_BATCH_STATUSES).toEqual([
      'AVAILABLE',
      'EXPIRING_SOON',
      'EXPIRED',
      'QUARANTINED',
      'DEPLETED',
    ]);
    expect(STOCK_MOVEMENT_TYPES).toContain('PURCHASE_RECEIPT');
    expect(STOCK_MOVEMENT_TYPES).toContain('RECIPE_CONSUMPTION');
    expect(INVENTORY_ALERT_TYPES).toContain('UNMAPPED_RECIPE');
  });
});
