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
  'INVENTORY_MANAGER',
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
  'RESERVED',
  'CLEANING',
  'OUT_OF_SERVICE',
  'BILL_REQUESTED',
  'BILLING_LOCKED',
  'PAYMENT_PENDING',
  'CLOSED',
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
  'PENDING',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'SERVED',
  'REJECTED',
  'CANCELLED',
  'NEW',
  'CONFIRMED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_SOURCES = ['CUSTOMER_QR', 'WAITER', 'MANAGER', 'ADMIN', 'WAITER_MANUAL'] as const;

export type OrderSource = (typeof ORDER_SOURCES)[number];

export const INVOICE_STATUSES = [
  'DRAFT',
  'ISSUED',
  'FINALIZED',
  'PAYMENT_PENDING',
  'PAID',
  'VOID',
  'CREDITED',
] as const;

export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_METHODS = ['CASH', 'UPI', 'CARD', 'OTHER'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  'PENDING',
  'INITIATED',
  'AWAITING_VERIFICATION',
  'VERIFIED',
  'CONFIRMED',
  'FAILED',
  'CANCELLED',
  'REJECTED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
] as const;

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

export const STOCK_MOVEMENT_TYPES = [
  'IN',
  'OUT',
  'ADJUSTMENT',
  'WASTAGE',
  'OPENING_STOCK',
  'PURCHASE_RECEIPT',
  'RECIPE_CONSUMPTION',
  'SUPPLIER_RETURN',
  'TRANSFER_OUT',
  'TRANSFER_IN',
  'REVERSAL',
  'RESERVATION',
  'RESERVATION_RELEASE',
] as const;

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

// Day 7: Menu & Category Management Contracts
export const MENU_ITEM_AVAILABILITY_STATUSES = [
  'AVAILABLE',
  'SOLD_OUT',
  'HIDDEN',
  'ARCHIVED',
] as const;

export type MenuItemAvailabilityStatus = (typeof MENU_ITEM_AVAILABILITY_STATUSES)[number];

export const MENU_DIETARY_TAGS = [
  'VEG',
  'NON_VEG',
  'VEGAN',
  'JAIN',
  'CONTAINS_EGG',
  'GLUTEN_FREE',
] as const;

export type MenuDietaryTag = (typeof MENU_DIETARY_TAGS)[number];

export const MENU_SPICE_LEVELS = ['NONE', 'MILD', 'MEDIUM', 'SPICY', 'EXTRA_SPICY'] as const;

export type MenuSpiceLevel = (typeof MENU_SPICE_LEVELS)[number];

export const MENU_SCHEDULE_TYPES = [
  'BREAKFAST',
  'LUNCH',
  'DINNER',
  'WEEKEND_SPECIAL',
  'CUSTOM',
] as const;

export type MenuScheduleType = (typeof MENU_SCHEDULE_TYPES)[number];

export const MENU_COMMON_ALLERGENS = [
  'DAIRY',
  'NUTS',
  'PEANUTS',
  'GLUTEN',
  'SOY',
  'SESAME',
  'SHELLFISH',
  'MUSTARD',
] as const;

export type MenuCommonAllergen = (typeof MENU_COMMON_ALLERGENS)[number];

export interface MenuCategory {
  id: string;
  restaurantId: string;
  parentCategoryId: string | null;
  name: string;
  slug: string;
  description: string | null;
  imagePath: string | null;
  imageUrl?: string | null;
  iconName: string | null;
  sortOrder: number;
  isActive: boolean;
  version: number;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  itemCount?: number;
  defaultKitchenStationId?: string | null;
  translations?: Record<string, { name?: string; description?: string }>;
}

export interface MenuItemVariant {
  id: string;
  restaurantId: string;
  menuItemId: string;
  name: string;
  pricePaise: number;
  isAvailable: boolean;
  sortOrder: number;
  isDefault: boolean;
  skuCode: string | null;
  translations?: Record<string, { name?: string }>;
}

export interface MenuAddon {
  id: string;
  restaurantId: string;
  addonGroupId: string;
  name: string;
  pricePaise: number;
  isVeg: boolean;
  isAvailable: boolean;
  sortOrder: number;
  deletedAt: string | null;
  translations?: Record<string, { name?: string }>;
}

export interface MenuAddonGroup {
  id: string;
  restaurantId: string;
  name: string;
  description: string | null;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
  sortOrder: number;
  isActive: boolean;
  deletedAt: string | null;
  addons: MenuAddon[];
  translations?: Record<string, { name?: string; description?: string }>;
}

export interface MenuItemAddonGroupLink {
  id: string;
  addonGroupId: string;
  sortOrder: number;
  isRequiredOverride: boolean | null;
  minSelectionsOverride: number | null;
  maxSelectionsOverride: number | null;
}

export interface MenuItemImage {
  id: string;
  restaurantId: string;
  menuItemId: string;
  storagePath: string;
  signedUrl?: string | null;
  isPrimary: boolean;
  sortOrder: number;
  altText: string | null;
  mimeType: string | null;
  fileSizeBytes: number | null;
}

export interface MenuSchedule {
  id: string;
  restaurantId: string;
  name: string;
  scheduleType: MenuScheduleType;
  description: string | null;
  daysOfWeek: number[]; // 0 = Monday .. 6 = Sunday
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  isEnabled: boolean;
  priority: number;
  deletedAt: string | null;
  itemIds?: string[];
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  subcategoryId: string | null;
  name: string;
  slug: string;
  description: string | null;
  basePricePaise: number;
  promoPricePaise: number | null;
  dietaryTags: MenuDietaryTag[];
  allergens: string[];
  allergenNotes: string | null;
  prepTimeMinutes: number;
  spiceLevel: MenuSpiceLevel;
  isVeg: boolean;
  isAvailable: boolean;
  isPopular: boolean;
  isBestseller: boolean;
  isChefRecommended: boolean;
  isFeatured: boolean;
  availabilityStatus: MenuItemAvailabilityStatus;
  sortOrder: number;
  taxCategoryName: string | null;
  taxRateBpsOverride: number | null;
  imagePath: string | null;
  primaryImageUrl?: string | null;
  version: number;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  variants: MenuItemVariant[];
  addonGroupLinks: MenuItemAddonGroupLink[];
  images: MenuItemImage[];
  scheduleIds: string[];
  translations?: Record<string, { name?: string; description?: string }>;
}

export interface MenuSelectionAddonSnapshot {
  addonId: string;
  groupId: string;
  groupName: string;
  name: string;
  pricePaise: number;
}

export interface MenuSelectionValidationResult {
  menuItemId: string;
  itemName: string;
  variantId: string | null;
  variantName: string | null;
  unitPricePaise: number;
  addonsTotalPaise: number;
  totalPricePaise: number;
  addons: MenuSelectionAddonSnapshot[];
}

export * from './tables';
export * from './customerMenu';
export * from './ordering';
export * from './kitchen';
export * from './staff';
export * from './inventory';
export * from './billing';

// --- Day 15: Business Intelligence, Expenses & Reporting Contracts ---

export type ExpenseType = 'OPERATING' | 'CAPITAL' | 'INVENTORY_ADJUSTMENT';
export type ExpenseApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CORRECTED';
export type ExportFormat = 'CSV' | 'XLSX' | 'PDF';
export type ExportJobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
export type InsightSeverity = 'INFO' | 'POSITIVE' | 'WARNING' | 'CRITICAL';
export type InsightStatus = 'ACTIVE' | 'ACKNOWLEDGED' | 'DISMISSED';

export interface RestaurantExpense {
  id: string;
  restaurantId: string;
  title: string;
  category: string;
  categoryId: string | null;
  expenseType: ExpenseType;
  amountPaise: number;
  incurredAt: string;
  paymentMethod: PaymentMethod;
  vendorReference: string | null;
  description: string;
  approvalStatus: ExpenseApprovalStatus;
  notes: string | null;
  recordedBy: string | null;
  createdAt: string;
}

export interface ExpenseCategory {
  id: string;
  restaurantId: string;
  name: string;
  slug: string;
  expenseType: ExpenseType;
  description: string | null;
  isSystem: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface BusinessInsight {
  id: string;
  restaurantId: string;
  ruleKey: string;
  category: string;
  severity: InsightSeverity;
  title: string;
  explanation: string;
  supportingMetricLabel: string;
  supportingMetricValue: string;
  comparisonPeriod: string | null;
  recommendedAction: string;
  targetRoute: string;
  status: InsightStatus;
  generatedAt: string;
}

export interface SavedReportRecord {
  id: string;
  restaurantId: string;
  name: string;
  description: string | null;
  category: string;
  definition: Record<string, unknown>;
  isShared: boolean;
  isTemplate: boolean;
  updatedAt: string;
}

export interface ReportExportJob {
  id: string;
  restaurantId: string;
  reportName: string;
  exportFormat: ExportFormat;
  status: ExportJobStatus;
  rowCount: number;
  fileSizeBytes: number;
  createdAt: string;
  completedAt: string | null;
}

export interface AnalyticsSettingsRecord {
  restaurantId: string;
  businessDayCutoffHour: number;
  inventoryValuationMethod: 'WEIGHTED_AVERAGE' | 'FIFO' | 'FEFO';
  menuEngPopularityThresholdPct: number;
  menuEngMarginThresholdPct: number;
  kdsDelayThresholdMinutes: number;
  insightSalesSpikePct: number;
  insightSalesDropPct: number;
  insightFoodCostWarnPct: number;
  insightWastageWarnPct: number;
  insightExpenseSpikePct: number;
}

export interface DashboardWidgetPreference {
  id: string;
  label: string;
  visible: boolean;
  order: number;
}

// --- Day 16: Notifications & Communication Automation Studio Contracts ---

export type NotificationPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
export type NotificationCategory =
  | 'ORDERS'
  | 'KITCHEN'
  | 'WAITER'
  | 'BILLING'
  | 'INVENTORY'
  | 'STAFF'
  | 'REPORTS'
  | 'SUBSCRIPTION'
  | 'SYSTEM';

export type DeliveryJobStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'PROVIDER_ACCEPTED'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETRY_SCHEDULED'
  | 'CANCELLED'
  | 'DEAD_LETTER';

export type ExtendedNotificationChannel =
  | 'IN_APP'
  | 'REALTIME'
  | 'BROWSER_PUSH'
  | 'WEB_PUSH'
  | 'EMAIL'
  | 'DESKTOP'
  | 'MOBILE_PUSH';

export * from './demoBookings';
