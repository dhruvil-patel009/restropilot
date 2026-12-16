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
  'TRIALING',
  'ACTIVE',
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
  createdAt: string;
  updatedAt: string;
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
