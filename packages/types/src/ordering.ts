export const DINING_AUTH_POLICIES = [
  'DISABLED',
  'STAFF_ACTIVATED_SESSION',
  'SHORT_LIVED_QR_TOKEN',
] as const;

export type DiningAuthPolicy = (typeof DINING_AUTH_POLICIES)[number];

export const CANONICAL_ORDER_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'SERVED',
  'REJECTED',
  'CANCELLED',
] as const;

export type CanonicalOrderStatus = (typeof CANONICAL_ORDER_STATUSES)[number];

export const SERVICE_REQUEST_TYPES = [
  'CALL_WAITER',
  'REQUEST_WATER',
  'REQUEST_ASSISTANCE',
  'REQUEST_BILL',
] as const;

export type ServiceRequestType = (typeof SERVICE_REQUEST_TYPES)[number];

export const SERVICE_REQUEST_STATUSES = [
  'PENDING',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'RESOLVED',
  'CANCELLED',
] as const;

export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number];

export interface RestaurantOrderingSettings {
  dineInEnabled: boolean;
  takeawayEnabled: boolean;
  qrOrderingEnabled: boolean;
  diningAuthPolicy: DiningAuthPolicy;
  requireWaiterApproval: boolean;
  requireTablePinForSession: boolean;
  sessionCredentialTtlMinutes: number;
  allowAdditionalOrders: boolean;
  customerCancelWindowMinutes: number;
  customerCanCancelAccepted: boolean;
  maxQuantityPerItem: number;
  maxItemsPerOrder: number;
  allowSpecialInstructions: boolean;
  allowCallWaiter: boolean;
  allowBillRequest: boolean;
  requireCancelApproval: boolean;
  defaultPrepMinutes: number;
  showPrepTimeEstimates: boolean;
  soundAlertNewOrder: boolean;
}

export interface TableSessionRecord {
  id: string;
  restaurantId: string;
  tableId: string;
  tableCode?: string;
  tableDisplayName?: string;
  floorName?: string | null;
  sectionName?: string | null;
  sessionCode: string | null;
  openedBy: string | null;
  openedByName?: string | null;
  assignedStaffId: string | null;
  assignedStaffName?: string | null;
  guestCount: number;
  status: 'ACTIVE' | 'BILL_REQUESTED' | 'BILLING_LOCKED' | 'PAYMENT_PENDING' | 'CLOSED' | 'CANCELLED';
  activationPolicy: string;
  hasPin: boolean;
  notes: string | null;
  openedAt: string;
  lastActivityAt: string;
  closedAt: string | null;
  closedBy: string | null;
  version: number;
}

export interface OrderItemAddonSnapshot {
  id: string;
  addonId: string;
  addonGroupId: string | null;
  addonGroupNameSnapshot: string;
  addonNameSnapshot: string;
  pricePaiseSnapshot: number;
}

export interface OrderItemSnapshot {
  id: string;
  orderId: string;
  menuItemId: string;
  variantId: string | null;
  itemNameSnapshot: string;
  variantNameSnapshot: string | null;
  unitBasePricePaise: number;
  addonsUnitTotalPaise: number;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  specialInstructions: string | null;
  taxRateBpsSnapshot: number | null;
  categoryNameSnapshot: string | null;
  prepTimeMinutesSnapshot: number | null;
  addons: OrderItemAddonSnapshot[];
}

export interface OrderStatusHistoryEntry {
  id: string;
  orderId: string;
  fromStatus: string | null;
  toStatus: string;
  changedBy: string | null;
  changedByName?: string | null;
  actorType: 'CUSTOMER' | 'STAFF' | 'SYSTEM';
  source: string | null;
  reason: string | null;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  restaurantId: string;
  sessionId: string;
  sessionCode?: string | null;
  tableId: string;
  tableCode?: string;
  tableDisplayName?: string;
  floorId?: string | null;
  floorName?: string | null;
  sectionId?: string | null;
  sectionName?: string | null;
  orderNumber: string;
  source: 'CUSTOMER_QR' | 'WAITER' | 'MANAGER' | 'ADMIN' | 'WAITER_MANUAL';
  status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'REJECTED' | 'CANCELLED' | 'NEW' | 'CONFIRMED';
  currency: string;
  subtotalPaise: number;
  estimatedTaxPaise: number;
  totalPaise: number;
  customerInstructions: string | null;
  staffNotes: string | null;
  placedBy: string | null;
  placedByName?: string | null;
  acceptedBy: string | null;
  acceptedAt: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  cancelledBy: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  cancelledByActor: 'CUSTOMER' | 'STAFF' | null;
  estimatedPrepMinutes: number | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItemSnapshot[];
  history: OrderStatusHistoryEntry[];
}

export interface ServiceRequestRecord {
  id: string;
  restaurantId: string;
  sessionId: string;
  sessionCode?: string | null;
  tableId: string;
  tableCode?: string;
  tableDisplayName?: string;
  requestType: ServiceRequestType;
  status: ServiceRequestStatus;
  notes: string | null;
  assignedStaffId: string | null;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  inProgressBy?: string | null;
  inProgressAt?: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderEventRecord {
  id: string;
  restaurantId: string;
  orderId: string | null;
  sessionId: string | null;
  tableId: string | null;
  serviceRequestId: string | null;
  eventType: string;
  actorUserId: string | null;
  actorType: 'CUSTOMER' | 'STAFF' | 'SYSTEM';
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface CustomerOrderingPolicyPublic {
  dineInEnabled: boolean;
  qrOrderingEnabled: boolean;
  diningAuthPolicy: DiningAuthPolicy;
  requireWaiterApproval: boolean;
  requireTablePinForSession: boolean;
  sessionCredentialTtlMinutes: number;
  allowAdditionalOrders: boolean;
  customerCancelWindowMinutes: number;
  customerCanCancelAccepted: boolean;
  maxQuantityPerItem: number;
  maxItemsPerOrder: number;
  allowSpecialInstructions: boolean;
  allowCallWaiter: boolean;
  allowBillRequest: boolean;
  showPrepTimeEstimates: boolean;
  defaultPrepMinutes: number;
}

export interface CustomerTrackedOrderItem {
  id: string;
  menuItemId: string;
  itemName: string;
  variantName: string | null;
  unitBasePricePaise: number;
  addonsUnitTotalPaise: number;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  specialInstructions: string | null;
  addons: Array<{
    addonName: string;
    groupName: string;
    pricePaise: number;
  }>;
}

export interface CustomerTrackedOrder {
  id: string;
  orderNumber: string;
  status: string;
  source: string;
  currency: string;
  subtotalPaise: number;
  estimatedTaxPaise: number;
  totalPaise: number;
  customerInstructions: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  estimatedPrepMinutes: number | null;
  createdAt: string;
  acceptedAt: string | null;
  canCustomerCancel: boolean;
  items: CustomerTrackedOrderItem[];
  timeline: Array<{
    fromStatus: string | null;
    toStatus: string;
    reason: string | null;
    createdAt: string;
  }>;
}

export interface CustomerServiceRequestSummary {
  id: string;
  requestType: ServiceRequestType;
  status: ServiceRequestStatus;
  notes: string | null;
  createdAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
}

export interface CustomerSessionOrdersBundle {
  sessionStatus: string;
  sessionCode: string | null;
  trackingChannelKey: string;
  orders: CustomerTrackedOrder[];
  serviceRequests: CustomerServiceRequestSummary[];
}

export interface CustomerOrderingStateResponse {
  status:
    | 'AUTHORIZED'
    | 'READY_TO_ACTIVATE'
    | 'SESSION_REQUIRED'
    | 'PIN_REQUIRED'
    | 'INVALID_PIN'
    | 'ORDERING_DISABLED'
    | 'SESSION_LOCKED'
    | 'RATE_LIMITED'
    | 'INACTIVE_RESTAURANT'
    | 'INACTIVE_TABLE'
    | 'INVALID';
  message: string;
  orderingPolicy?: CustomerOrderingPolicyPublic;
  sessionToken?: string;
  sessionCode?: string | null;
  trackingChannelKey?: string;
  expiresAt?: string;
  reusedCredential?: boolean;
  sessionData?: CustomerSessionOrdersBundle;
}

/**
 * Clean future integration contracts prepared for Day 11-16 modules without implementing them prematurely:
 * - Day 11 KDS consumes ACCEPTED / PREPARING / READY OrderRecords
 * - Day 14 Billing aggregates non-cancelled OrderRecords per TableSessionRecord for final GST & UPI QR
 */
export interface FutureKdsTicketProjection {
  orderId: string;
  orderNumber: string;
  tableDisplayName: string;
  status: 'ACCEPTED' | 'PREPARING' | 'READY';
  estimatedPrepMinutes: number | null;
  acceptedAt: string | null;
}

export interface FutureBillingSessionAggregation {
  sessionId: string;
  sessionCode: string | null;
  tableId: string;
  eligibleOrderIds: string[];
  subtotalPaise: number;
  estimatedTaxPaise: number;
  totalPaise: number;
}
