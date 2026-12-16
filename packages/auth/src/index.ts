import type { UserRole } from '@restropilot/types';

/**
 * Day 1 auth contract placeholders.
 * Supabase Auth integration and RBAC guards will be implemented in a later phase.
 */
export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  RESTAURANT_ADMIN: 'Restaurant Admin',
  MANAGER: 'Manager',
  CASHIER: 'Cashier',
  WAITER: 'Waiter',
  KITCHEN_STAFF: 'Kitchen Staff',
  CUSTOMER: 'Customer',
};

export function hasAnyRole(currentRole: UserRole | null, allowedRoles: readonly UserRole[]): boolean {
  if (!currentRole) {
    return false;
  }
  return allowedRoles.includes(currentRole);
}
