import type {
  NotificationCategory,
  NotificationPriority,
  UserRole,
} from '@restropilot/types';

export const NOTIFICATION_EVENT_TYPES = [
  'ORDER_CREATED',
  'ORDER_ACCEPTED',
  'ORDER_REJECTED',
  'ORDER_PREPARING',
  'ORDER_READY',
  'ORDER_SERVED',
  'ORDER_CANCELLED',
  'KITCHEN_TICKET_CREATED',
  'KITCHEN_ITEM_READY',
  'SERVICE_REQUEST_CREATED',
  'SERVICE_REQUEST_RESOLVED',
  'TABLE_ASSIGNED',
  'BILL_REQUESTED',
  'INVOICE_FINALIZED',
  'PAYMENT_CONFIRMED',
  'PAYMENT_VERIFICATION_REQUIRED',
  'REFUND_CONFIRMED',
  'INVENTORY_LOW_STOCK',
  'INVENTORY_OUT_OF_STOCK',
  'INVENTORY_EXPIRING',
  'SHIFT_ASSIGNED',
  'DAILY_REPORT_READY',
  'WEEKLY_REPORT_READY',
  'SUBSCRIPTION_EXPIRING',
  'SUBSCRIPTION_EXPIRED',
  'RESTAURANT_REGISTERED',
] as const;

export type NotificationEventType = (typeof NOTIFICATION_EVENT_TYPES)[number];

export const EVENT_METADATA: Record<
  NotificationEventType,
  { category: NotificationCategory; defaultPriority: NotificationPriority; confidentialFinancial?: boolean }
> = {
  ORDER_CREATED: { category: 'ORDERS', defaultPriority: 'HIGH' },
  ORDER_ACCEPTED: { category: 'ORDERS', defaultPriority: 'NORMAL' },
  ORDER_REJECTED: { category: 'ORDERS', defaultPriority: 'HIGH' },
  ORDER_PREPARING: { category: 'KITCHEN', defaultPriority: 'LOW' },
  ORDER_READY: { category: 'KITCHEN', defaultPriority: 'HIGH' },
  ORDER_SERVED: { category: 'ORDERS', defaultPriority: 'LOW' },
  ORDER_CANCELLED: { category: 'ORDERS', defaultPriority: 'HIGH' },
  KITCHEN_TICKET_CREATED: { category: 'KITCHEN', defaultPriority: 'HIGH' },
  KITCHEN_ITEM_READY: { category: 'KITCHEN', defaultPriority: 'HIGH' },
  SERVICE_REQUEST_CREATED: { category: 'WAITER', defaultPriority: 'HIGH' },
  SERVICE_REQUEST_RESOLVED: { category: 'WAITER', defaultPriority: 'LOW' },
  TABLE_ASSIGNED: { category: 'STAFF', defaultPriority: 'NORMAL' },
  BILL_REQUESTED: { category: 'BILLING', defaultPriority: 'HIGH' },
  INVOICE_FINALIZED: { category: 'BILLING', defaultPriority: 'NORMAL', confidentialFinancial: true },
  PAYMENT_CONFIRMED: { category: 'BILLING', defaultPriority: 'NORMAL', confidentialFinancial: true },
  PAYMENT_VERIFICATION_REQUIRED: { category: 'BILLING', defaultPriority: 'HIGH', confidentialFinancial: true },
  REFUND_CONFIRMED: { category: 'BILLING', defaultPriority: 'HIGH', confidentialFinancial: true },
  INVENTORY_LOW_STOCK: { category: 'INVENTORY', defaultPriority: 'HIGH' },
  INVENTORY_OUT_OF_STOCK: { category: 'INVENTORY', defaultPriority: 'CRITICAL' },
  INVENTORY_EXPIRING: { category: 'INVENTORY', defaultPriority: 'HIGH' },
  SHIFT_ASSIGNED: { category: 'STAFF', defaultPriority: 'NORMAL' },
  DAILY_REPORT_READY: { category: 'REPORTS', defaultPriority: 'NORMAL', confidentialFinancial: true },
  WEEKLY_REPORT_READY: { category: 'REPORTS', defaultPriority: 'NORMAL', confidentialFinancial: true },
  SUBSCRIPTION_EXPIRING: { category: 'SUBSCRIPTION', defaultPriority: 'HIGH', confidentialFinancial: true },
  SUBSCRIPTION_EXPIRED: { category: 'SUBSCRIPTION', defaultPriority: 'CRITICAL', confidentialFinancial: true },
  RESTAURANT_REGISTERED: { category: 'SYSTEM', defaultPriority: 'NORMAL' },
};

export interface CandidateRecipient {
  userId: string;
  restaurantId: string;
  role: UserRole;
  isActive: boolean;
  assignedTableIds?: string[];
  onActiveShift?: boolean;
}

export interface RecipientResolutionInput {
  restaurantId: string;
  eventType: NotificationEventType;
  tableId?: string;
  targetUserId?: string;
  paymentVerified?: boolean;
  candidates: CandidateRecipient[];
}

const ROLE_ALLOWLIST_BY_CATEGORY: Record<NotificationCategory, readonly UserRole[]> = {
  ORDERS: ['RESTAURANT_ADMIN', 'MANAGER', 'WAITER', 'CASHIER'],
  KITCHEN: ['RESTAURANT_ADMIN', 'MANAGER', 'KITCHEN_STAFF', 'WAITER'],
  WAITER: ['RESTAURANT_ADMIN', 'MANAGER', 'WAITER'],
  BILLING: ['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER'],
  INVENTORY: ['RESTAURANT_ADMIN', 'MANAGER'],
  STAFF: ['RESTAURANT_ADMIN', 'MANAGER', 'WAITER', 'KITCHEN_STAFF', 'CASHIER'],
  REPORTS: ['RESTAURANT_ADMIN', 'MANAGER'],
  SUBSCRIPTION: ['RESTAURANT_ADMIN', 'SUPER_ADMIN'],
  SYSTEM: ['RESTAURANT_ADMIN', 'SUPER_ADMIN'],
};

/**
 * Resolves authorized recipients for a restaurant event.
 * - Strictly enforces restaurant tenant match and active membership.
 * - Never emits PAYMENT_CONFIRMED unless paymentVerified is explicitly true.
 * - Prefers assigned waiter for table events, with MANAGER/RESTAURANT_ADMIN fallback.
 * - Never broadcasts confidential financial alerts to KITCHEN_STAFF or WAITER.
 */
export function resolveEligibleRecipients(input: RecipientResolutionInput): CandidateRecipient[] {
  if (input.eventType === 'PAYMENT_CONFIRMED' && input.paymentVerified !== true) {
    return [];
  }

  const meta = EVENT_METADATA[input.eventType];
  const allowedRoles = ROLE_ALLOWLIST_BY_CATEGORY[meta.category];

  const tenantActive = input.candidates.filter(
    (c) =>
      c.restaurantId === input.restaurantId &&
      c.isActive &&
      allowedRoles.includes(c.role) &&
      (!meta.confidentialFinancial || ['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER', 'SUPER_ADMIN'].includes(c.role))
  );

  if (input.targetUserId) {
    return tenantActive.filter((c) => c.userId === input.targetUserId);
  }

  if (input.tableId && (meta.category === 'WAITER' || input.eventType === 'ORDER_READY' || input.eventType === 'ORDER_CREATED')) {
    const assignedWaiters = tenantActive.filter(
      (c) => c.role === 'WAITER' && c.assignedTableIds?.includes(input.tableId!)
    );
    if (assignedWaiters.length > 0) {
      const supervisors = tenantActive.filter((c) => c.role === 'MANAGER' || c.role === 'RESTAURANT_ADMIN');
      return [...assignedWaiters, ...supervisors];
    }
  }

  return tenantActive;
}
