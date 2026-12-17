import { describe, expect, it } from 'vitest';
import {
  ROLE_PERMISSION_MATRIX,
  getPermissionsForRole,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
} from './index';

describe('@restropilot/permissions role-permission matrix', () => {
  it('enforces role boundaries for MANAGER, CASHIER, WAITER, KITCHEN_STAFF, and SUPER_ADMIN', () => {
    expect(ROLE_PERMISSION_MATRIX.MANAGER).not.toContain('payment.settings.manage');
    expect(ROLE_PERMISSION_MATRIX.MANAGER).not.toContain('subscription.manage');

    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('payment.confirm');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).not.toContain('staff.manage');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).not.toContain('payment.settings.manage');

    expect(ROLE_PERMISSION_MATRIX.WAITER).toContain('order.approve');
    expect(ROLE_PERMISSION_MATRIX.WAITER).not.toContain('payment.confirm');
    expect(ROLE_PERMISSION_MATRIX.WAITER).not.toContain('report.read');

    expect(ROLE_PERMISSION_MATRIX.KITCHEN_STAFF).toContain('kitchen.update');
    expect(ROLE_PERMISSION_MATRIX.KITCHEN_STAFF).not.toContain('invoice.read');

    expect(ROLE_PERMISSION_MATRIX.SUPER_ADMIN).toContain('subscription.manage');
    expect(ROLE_PERMISSION_MATRIX.SUPER_ADMIN).not.toContain('order.create');
  });

  it('evaluates permission helpers accurately', () => {
    const cashierPerms = getPermissionsForRole('CASHIER');
    expect(hasPermission(cashierPerms, 'invoice.read')).toBe(true);
    expect(hasAnyPermission(cashierPerms, ['staff.manage', 'payment.confirm'])).toBe(true);
    expect(hasAllPermissions(cashierPerms, ['invoice.read', 'staff.manage'])).toBe(false);
  });
});
