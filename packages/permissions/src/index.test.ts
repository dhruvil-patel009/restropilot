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

  it('enforces Day 8 table status, layout, and QR management permissions by role', () => {
    expect(ROLE_PERMISSION_MATRIX.RESTAURANT_ADMIN).toContain('table.layout.manage');
    expect(ROLE_PERMISSION_MATRIX.RESTAURANT_ADMIN).toContain('table.qr.manage');
    expect(ROLE_PERMISSION_MATRIX.MANAGER).toContain('table.layout.manage');
    expect(ROLE_PERMISSION_MATRIX.MANAGER).toContain('table.qr.manage');

    expect(ROLE_PERMISSION_MATRIX.WAITER).toContain('table.status.update');
    expect(ROLE_PERMISSION_MATRIX.WAITER).not.toContain('table.layout.manage');
    expect(ROLE_PERMISSION_MATRIX.WAITER).not.toContain('table.qr.manage');

    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('table.read');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).not.toContain('table.status.update');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).not.toContain('table.qr.manage');
  });

  it('enforces Day 11 Kitchen Display System RBAC boundaries across roles', () => {
    expect(ROLE_PERMISSION_MATRIX.RESTAURANT_ADMIN).toContain('kitchen.stations.manage');
    expect(ROLE_PERMISSION_MATRIX.RESTAURANT_ADMIN).toContain('kitchen.settings.manage');
    expect(ROLE_PERMISSION_MATRIX.MANAGER).toContain('kitchen.assign');
    expect(ROLE_PERMISSION_MATRIX.MANAGER).toContain('kitchen.print');

    expect(ROLE_PERMISSION_MATRIX.KITCHEN_STAFF).toContain('kitchen.read');
    expect(ROLE_PERMISSION_MATRIX.KITCHEN_STAFF).toContain('kitchen.update');
    expect(ROLE_PERMISSION_MATRIX.KITCHEN_STAFF).toContain('kitchen.priority.update');
    expect(ROLE_PERMISSION_MATRIX.KITCHEN_STAFF).toContain('kitchen.print');
    expect(ROLE_PERMISSION_MATRIX.KITCHEN_STAFF).not.toContain('kitchen.stations.manage');
    expect(ROLE_PERMISSION_MATRIX.KITCHEN_STAFF).not.toContain('kitchen.settings.manage');

    expect(ROLE_PERMISSION_MATRIX.WAITER).not.toContain('kitchen.update');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).not.toContain('kitchen.read');
  });
});
