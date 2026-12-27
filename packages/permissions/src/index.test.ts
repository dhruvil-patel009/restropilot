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

  it('enforces Day 12 Staff Management, Role Changes, Attendance & Waiter Delivery RBAC boundaries', () => {
    expect(ROLE_PERMISSION_MATRIX.RESTAURANT_ADMIN).toContain('staff.invite');
    expect(ROLE_PERMISSION_MATRIX.RESTAURANT_ADMIN).toContain('staff.roles.manage');
    expect(ROLE_PERMISSION_MATRIX.RESTAURANT_ADMIN).toContain('staff.settings.manage');

    expect(ROLE_PERMISSION_MATRIX.MANAGER).toContain('staff.assign');
    expect(ROLE_PERMISSION_MATRIX.MANAGER).toContain('staff.shifts.manage');
    expect(ROLE_PERMISSION_MATRIX.MANAGER).toContain('staff.attendance.manage');
    expect(ROLE_PERMISSION_MATRIX.MANAGER).not.toContain('staff.roles.manage');
    expect(ROLE_PERMISSION_MATRIX.MANAGER).not.toContain('staff.settings.manage');

    expect(ROLE_PERMISSION_MATRIX.WAITER).toContain('kitchen.delivery.confirm');
    expect(ROLE_PERMISSION_MATRIX.WAITER).toContain('staff.self.availability');
    expect(ROLE_PERMISSION_MATRIX.WAITER).toContain('staff.self.attendance');
    expect(ROLE_PERMISSION_MATRIX.WAITER).not.toContain('staff.read');
    expect(ROLE_PERMISSION_MATRIX.WAITER).not.toContain('report.read');
    expect(ROLE_PERMISSION_MATRIX.WAITER).not.toContain('subscription.manage');

    expect(ROLE_PERMISSION_MATRIX.INVENTORY_MANAGER).toContain('inventory.manage');
    expect(ROLE_PERMISSION_MATRIX.INVENTORY_MANAGER).not.toContain('staff.manage');
  });

  it('enforces Day 13 Inventory, Recipe Costing, Purchasing, Audit & Report RBAC boundaries', () => {
    for (const privileged of ['RESTAURANT_ADMIN', 'MANAGER', 'INVENTORY_MANAGER'] as const) {
      expect(ROLE_PERMISSION_MATRIX[privileged]).toContain('inventory.adjust');
      expect(ROLE_PERMISSION_MATRIX[privileged]).toContain('inventory.suppliers.manage');
      expect(ROLE_PERMISSION_MATRIX[privileged]).toContain('inventory.purchases.manage');
      expect(ROLE_PERMISSION_MATRIX[privileged]).toContain('inventory.recipes.manage');
      expect(ROLE_PERMISSION_MATRIX[privileged]).toContain('inventory.costing.read');
      expect(ROLE_PERMISSION_MATRIX[privileged]).toContain('inventory.audit.manage');
      expect(ROLE_PERMISSION_MATRIX[privileged]).toContain('inventory.reports.read');
      expect(ROLE_PERMISSION_MATRIX[privileged]).toContain('inventory.settings.manage');
    }

    for (const restricted of ['WAITER', 'KITCHEN_STAFF', 'CASHIER', 'CUSTOMER'] as const) {
      expect(ROLE_PERMISSION_MATRIX[restricted]).not.toContain('inventory.costing.read');
      expect(ROLE_PERMISSION_MATRIX[restricted]).not.toContain('inventory.suppliers.manage');
      expect(ROLE_PERMISSION_MATRIX[restricted]).not.toContain('inventory.purchases.manage');
      expect(ROLE_PERMISSION_MATRIX[restricted]).not.toContain('inventory.adjust');
      expect(ROLE_PERMISSION_MATRIX[restricted]).not.toContain('inventory.reports.read');
      expect(ROLE_PERMISSION_MATRIX[restricted]).not.toContain('inventory.settings.manage');
    }
  });

  it('enforces Day 14 POS, Billing, Cash Register, Refunds & Customer RBAC boundaries', () => {
    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('menu.read');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('order.create');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('invoice.create');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('payment.confirm');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('billing.discount.apply');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('billing.register.manage');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('billing.refund.create');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('customer.read');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('customer.manage');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).toContain('billing.reports.read');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).not.toContain('billing.invoice.void');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).not.toContain('billing.refund.approve');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).not.toContain('billing.discount.approve');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).not.toContain('billing.settings.manage');
    expect(ROLE_PERMISSION_MATRIX.CASHIER).not.toContain('subscription.manage');

    for (const priv of ['RESTAURANT_ADMIN', 'MANAGER'] as const) {
      expect(ROLE_PERMISSION_MATRIX[priv]).toContain('billing.invoice.void');
      expect(ROLE_PERMISSION_MATRIX[priv]).toContain('billing.refund.approve');
      expect(ROLE_PERMISSION_MATRIX[priv]).toContain('billing.discount.approve');
      expect(ROLE_PERMISSION_MATRIX[priv]).toContain('billing.reports.read');
    }

    expect(ROLE_PERMISSION_MATRIX.RESTAURANT_ADMIN).toContain('billing.settings.manage');
    expect(ROLE_PERMISSION_MATRIX.RESTAURANT_ADMIN).toContain('payment.settings.manage');
    expect(ROLE_PERMISSION_MATRIX.MANAGER).not.toContain('billing.settings.manage');
    expect(ROLE_PERMISSION_MATRIX.MANAGER).not.toContain('payment.settings.manage');

    for (const restricted of ['WAITER', 'KITCHEN_STAFF', 'INVENTORY_MANAGER', 'CUSTOMER'] as const) {
      expect(ROLE_PERMISSION_MATRIX[restricted]).not.toContain('billing.invoice.void');
      expect(ROLE_PERMISSION_MATRIX[restricted]).not.toContain('billing.refund.approve');
      expect(ROLE_PERMISSION_MATRIX[restricted]).not.toContain('billing.register.manage');
      expect(ROLE_PERMISSION_MATRIX[restricted]).not.toContain('billing.settings.manage');
      expect(ROLE_PERMISSION_MATRIX[restricted]).not.toContain('payment.confirm');
    }
  });
});
