/**
 * Domain contracts for RestroPilot.
 * Database-generated types are kept separate in `./database.ts`.
 */

export type { Database, Json } from './database';

export const USER_ROLES = [
  'SUPER_ADMIN',
  'RESTAURANT_ADMIN',
  'MANAGER',
  'CASHIER',
  'WAITER',
  'KITCHEN_STAFF',
  'CUSTOMER',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const RESTAURANT_STATUSES = ['PENDING', 'ACTIVE', 'SUSPENDED', 'ARCHIVED'] as const;

export type RestaurantStatus = (typeof RESTAURANT_STATUSES)[number];

export const BILLING_INTERVALS = ['MONTHLY', 'ANNUAL', 'CUSTOM'] as const;

export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export const INVITATION_STATUSES = ['PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'] as const;

export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

export const INVITATION_DELIVERY_STATUSES = [
  'PENDING_DELIVERY',
  'SENT',
  'DELIVERY_FAILED',
] as const;

export type InvitationDeliveryStatus = (typeof INVITATION_DELIVERY_STATUSES)[number];

export const TABLE_STATUSES = [
  'AVAILABLE',
  'OCCUPIED',
  'BILL_REQUESTED',
  'BILLING_LOCKED',
  'PAYMENT_PENDING',
  'CLOSED',
  'CLEANING',
] as const;

export type TableStatus = (typeof TABLE_STATUSES)[number];

export const SESSION_STATUSES = [
  'ACTIVE',
  'BILL_REQUESTED',
  'BILLING_LOCKED',
  'PAYMENT_PENDING',
  'CLOSED',
  'CANCELLED',
] as const;

export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const ORDER_STATUSES = [
  'NEW',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'SERVED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_SOURCES = ['CUSTOMER_QR', 'WAITER_MANUAL'] as const;

export type OrderSource = (typeof ORDER_SOURCES)[number];

export const INVOICE_STATUSES = [
  'DRAFT',
  'ISSUED',
  'PAYMENT_PENDING',
  'PAID',
  'VOID',
] as const;

export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_METHODS = ['CASH', 'UPI', 'CARD'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED', 'REFUNDED'] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const SUBSCRIPTION_STATUSES = [
  'TRIAL',
  'TRIALING',
  'ACTIVE',
  'EXPIRED',
  'PAST_DUE',
  'SUSPENDED',
  'CANCELLED',
] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const STOCK_MOVEMENT_TYPES = ['IN', 'OUT', 'ADJUSTMENT', 'WASTAGE'] as const;

export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  currency: string;
  timezone: string;
  isActive: boolean;
  status: RestaurantStatus;
  businessType: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  addressLine?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  gstin?: string;
  statusReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPlan {
  id: string;
  planCode: string;
  name: string;
  description?: string;
  pricePaise: number;
  currency: string;
  billingInterval: BillingInterval;
  maxTables: number | null;
  maxStaff: number | null;
  features: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RestaurantInvitation {
  id: string;
  restaurantId: string;
  restaurantName?: string;
  email: string;
  recipientName: string;
  intendedRole: Exclude<UserRole, 'SUPER_ADMIN' | 'CUSTOMER'>;
  status: InvitationStatus;
  deliveryStatus: InvitationDeliveryStatus;
  expiresAt: string;
  acceptedAt?: string;
  deliveryAttemptCount: number;
  lastDeliveryAttemptAt?: string;
  deliveryError?: string;
  createdAt: string;
}

export interface SubscriptionHistoryEntry {
  id: string;
  subscriptionId: string;
  restaurantId: string;
  previousPlanCode: string | null;
  newPlanCode: string;
  previousStatus: SubscriptionStatus | null;
  newStatus: SubscriptionStatus;
  effectiveAt: string;
  reason?: string;
  createdAt: string;
}

export interface PlatformDashboardMetrics {
  totalRestaurants: number;
  activeRestaurants: number;
  pendingRestaurants: number;
  suspendedRestaurants: number;
  trialSubscriptions: number;
  activeSubscriptions: number;
  expiringSubscriptions: number;
  pendingInvitations: number;
  planDistribution: { planCode: string; count: number }[];
  onboardingTrend: { month: string; count: number }[];
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RestaurantMember {
  id: string;
  restaurantId: string;
  userId: string;
  role: Exclude<UserRole, 'SUPER_ADMIN' | 'CUSTOMER'>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TimeInterval {
  open: string; // HH:mm (24h)
  close: string; // HH:mm (24h); if close <= open, treated as overnight into next day
}

export interface OperatingDaySchedule {
  dayOfWeek: number; // 0 = Monday .. 6 = Sunday
  isOpen: boolean;
  intervals: TimeInterval[];
}

export interface SpecialHoursEntry {
  id: string;
  restaurantId: string;
  specialDate: string; // YYYY-MM-DD
  label: string;
  isClosed: boolean;
  intervals: TimeInterval[];
}

export interface TaxCategoryConfig {
  name: string;
  rateBps: number;
}
