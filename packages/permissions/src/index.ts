import type { UserRole } from '@restropilot/types';

/**
 * Centralized typed permission identifiers for RestroPilot.
 * Note: Frontend permission checks are UI helpers only; PostgreSQL RLS and
 * server-side RPCs are the authoritative security boundary.
 */
export const PERMISSIONS = [
  'restaurant.create',
  'restaurant.read',
  'restaurant.update',
  'staff.read',
  'staff.manage',
  'staff.invite',
  'staff.roles.manage',
  'staff.assign',
  'staff.shifts.manage',
  'staff.attendance.manage',
  'staff.settings.manage',
  'staff.activity.read',
  'staff.self.availability',
  'staff.self.attendance',
  'menu.read',
  'menu.manage',
  'table.read',
  'table.manage',
  'table.status.update',
  'table.layout.manage',
  'table.qr.manage',
  'order.read',
  'order.create',
  'order.approve',
  'order.status.update',
  'order.cancel',
  'service_request.manage',
  'kitchen.read',
  'kitchen.update',
  'kitchen.delivery.confirm',
  'kitchen.stations.manage',
  'kitchen.assign',
  'kitchen.priority.update',
  'kitchen.print',
  'kitchen.settings.manage',
  'invoice.read',
  'invoice.create',
  'payment.confirm',
  'payment.settings.manage',
  'inventory.read',
  'inventory.manage',
  'expense.manage',
  'report.read',
  'audit.read',
  'subscription.manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/**
 * Permissions currently backed by Day 4 read/context policies.
 * All operational write permissions remain denied at the DB layer until Day 8+.
 */
export const DAY4_ENABLED_READ_PERMISSIONS: readonly Permission[] = [
  'restaurant.read',
  'staff.read',
  'menu.read',
  'table.read',
  'order.read',
  'kitchen.read',
  'invoice.read',
  'inventory.read',
  'report.read',
  'audit.read',
] as const;

export const ROLE_PERMISSION_MATRIX: Record<UserRole, readonly Permission[]> = {
  SUPER_ADMIN: ['restaurant.create', 'restaurant.read', 'subscription.manage', 'audit.read'],
  RESTAURANT_ADMIN: [
    'restaurant.read',
    'restaurant.update',
    'staff.read',
    'staff.manage',
    'staff.invite',
    'staff.roles.manage',
    'staff.assign',
    'staff.shifts.manage',
    'staff.attendance.manage',
    'staff.settings.manage',
    'staff.activity.read',
    'staff.self.availability',
    'staff.self.attendance',
    'menu.read',
    'menu.manage',
    'table.read',
    'table.manage',
    'table.status.update',
    'table.layout.manage',
    'table.qr.manage',
    'order.read',
    'order.create',
    'order.approve',
    'order.status.update',
    'order.cancel',
    'service_request.manage',
    'kitchen.read',
    'kitchen.update',
    'kitchen.delivery.confirm',
    'kitchen.stations.manage',
    'kitchen.assign',
    'kitchen.priority.update',
    'kitchen.print',
    'kitchen.settings.manage',
    'invoice.read',
    'invoice.create',
    'payment.confirm',
    'payment.settings.manage',
    'inventory.read',
    'inventory.manage',
    'expense.manage',
    'report.read',
    'audit.read',
  ],
  MANAGER: [
    'restaurant.read',
    'staff.read',
    'staff.manage',
    'staff.assign',
    'staff.shifts.manage',
    'staff.attendance.manage',
    'staff.activity.read',
    'staff.self.availability',
    'staff.self.attendance',
    'menu.read',
    'menu.manage',
    'table.read',
    'table.manage',
    'table.status.update',
    'table.layout.manage',
    'table.qr.manage',
    'order.read',
    'order.create',
    'order.approve',
    'order.status.update',
    'order.cancel',
    'service_request.manage',
    'kitchen.read',
    'kitchen.update',
    'kitchen.delivery.confirm',
    'kitchen.stations.manage',
    'kitchen.assign',
    'kitchen.priority.update',
    'kitchen.print',
    'kitchen.settings.manage',
    'invoice.read',
    'invoice.create',
    'payment.confirm',
    'inventory.read',
    'inventory.manage',
    'expense.manage',
    'report.read',
  ],
  CASHIER: [
    'restaurant.read',
    'table.read',
    'order.read',
    'invoice.read',
    'invoice.create',
    'payment.confirm',
    'report.read',
    'staff.self.availability',
    'staff.self.attendance',
  ],
  WAITER: [
    'restaurant.read',
    'menu.read',
    'table.read',
    'table.manage',
    'table.status.update',
    'order.read',
    'order.create',
    'order.approve',
    'order.status.update',
    'service_request.manage',
    'kitchen.delivery.confirm',
    'staff.self.availability',
    'staff.self.attendance',
  ],
  KITCHEN_STAFF: [
    'restaurant.read',
    'menu.read',
    'kitchen.read',
    'kitchen.update',
    'kitchen.priority.update',
    'kitchen.print',
    'staff.self.availability',
    'staff.self.attendance',
  ],
  INVENTORY_MANAGER: [
    'restaurant.read',
    'menu.read',
    'inventory.read',
    'inventory.manage',
    'expense.manage',
    'report.read',
    'staff.self.availability',
    'staff.self.attendance',
  ],
  CUSTOMER: ['menu.read'],
};

export function getPermissionsForRole(role: UserRole): readonly Permission[] {
  return ROLE_PERMISSION_MATRIX[role] ?? [];
}

export function hasPermission(
  granted: readonly string[],
  required: Permission
): boolean {
  return granted.includes(required);
}

export function hasAnyPermission(
  granted: readonly string[],
  required: readonly Permission[]
): boolean {
  return required.some((perm) => granted.includes(perm));
}

export function hasAllPermissions(
  granted: readonly string[],
  required: readonly Permission[]
): boolean {
  return required.every((perm) => granted.includes(perm));
}
