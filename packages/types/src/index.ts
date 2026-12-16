/**
 * Preliminary shared domain contracts for RestroPilot.
 * Database schema and migrations will be implemented on Day 2.
 */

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

export const ORDER_STATUSES = [
  'NEW',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'SERVED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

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
