import type { InvitationDeliveryStatus, InvitationStatus, UserRole } from './index';

export const STAFF_DEPARTMENTS = [
  'MANAGEMENT',
  'SERVICE',
  'KITCHEN',
  'CASHIER',
  'INVENTORY',
  'SUPPORT',
] as const;

export type StaffDepartment = (typeof STAFF_DEPARTMENTS)[number];

export const STAFF_EMPLOYMENT_STATUSES = [
  'ACTIVE',
  'INACTIVE',
  'ON_LEAVE',
  'TERMINATED',
] as const;

export type StaffEmploymentStatus = (typeof STAFF_EMPLOYMENT_STATUSES)[number];

export const STAFF_AVAILABILITY_STATUSES = [
  'AVAILABLE',
  'BUSY',
  'ON_BREAK',
  'OFF_DUTY',
  'INACTIVE',
] as const;

export type StaffAvailabilityStatus = (typeof STAFF_AVAILABILITY_STATUSES)[number];

export const STAFF_SHIFT_TYPES = [
  'MORNING',
  'AFTERNOON',
  'EVENING',
  'CUSTOM',
  'SPLIT',
] as const;

export type StaffShiftType = (typeof STAFF_SHIFT_TYPES)[number];

export const SHIFT_ASSIGNMENT_STATUSES = [
  'SCHEDULED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
] as const;

export type ShiftAssignmentStatus = (typeof SHIFT_ASSIGNMENT_STATUSES)[number];

export const STAFF_ATTENDANCE_STATUSES = [
  'CHECKED_IN',
  'ON_BREAK',
  'CHECKED_OUT',
  'CORRECTED',
] as const;

export type StaffAttendanceStatus = (typeof STAFF_ATTENDANCE_STATUSES)[number];

export const ASSIGNMENT_ROLE_TYPES = ['PRIMARY', 'BACKUP'] as const;

export type AssignmentRoleType = (typeof ASSIGNMENT_ROLE_TYPES)[number];

export type WaiterUiLanguage = 'en' | 'hi' | 'gu';

export interface StaffProfileRecord {
  id: string;
  restaurantId: string;
  userId: string;
  membershipId: string;
  email: string | null;
  role: UserRole;
  isMembershipActive: boolean;
  employeeCode: string;
  displayName: string;
  phone: string | null;
  avatarPath: string | null;
  department: StaffDepartment;
  jobTitle: string | null;
  joiningDate: string | null;
  employmentStatus: StaffEmploymentStatus;
  availabilityStatus: StaffAvailabilityStatus;
  availabilityNote: string | null;
  availabilityUpdatedAt: string;
  defaultStationId: string | null;
  defaultSectionId: string | null;
  preferredLanguage: WaiterUiLanguage;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface StaffInvitationRecord {
  id: string;
  restaurantId: string;
  email: string;
  recipientName: string;
  intendedRole: UserRole;
  department: StaffDepartment;
  jobTitle: string | null;
  employeeCodeDraft: string | null;
  phone: string | null;
  invitationNotes: string | null;
  status: InvitationStatus;
  deliveryStatus: InvitationDeliveryStatus;
  deliveryAttemptCount: number;
  lastDeliveryAttemptAt: string | null;
  deliveryError: string | null;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  createdAt: string;
}

export interface StaffShiftTemplate {
  id: string;
  restaurantId: string;
  shiftName: string;
  shiftType: StaffShiftType;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  isOvernight: boolean;
  daysOfWeek: number[];
  colorHex: string;
  notes: string | null;
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffShiftAssignmentRecord {
  id: string;
  restaurantId: string;
  shiftId: string;
  shiftName?: string;
  shiftType?: StaffShiftType;
  startTime?: string;
  endTime?: string;
  colorHex?: string;
  userId: string;
  staffName?: string;
  shiftDate: string;
  department: StaffDepartment;
  startsAtUtc: string;
  endsAtUtc: string;
  isOvernight: boolean;
  plannedBreakMinutes: number;
  status: ShiftAssignmentStatus;
  notes: string | null;
  assignedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffAttendanceRecord {
  id: string;
  restaurantId: string;
  userId: string;
  staffName?: string;
  department?: StaffDepartment;
  shiftAssignmentId: string | null;
  shiftDate: string;
  status: StaffAttendanceStatus;
  checkInAt: string;
  checkOutAt: string | null;
  breakStartedAt: string | null;
  totalBreakMinutes: number;
  totalWorkedMinutes: number | null;
  notes: string | null;
  correctedBy: string | null;
  correctionReason: string | null;
  correctedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffTableAssignmentRecord {
  id: string;
  restaurantId: string;
  tableId: string;
  userId: string;
  staffName?: string;
  assignmentRole: AssignmentRoleType;
  shiftAssignmentId: string | null;
  effectiveFrom: string;
  effectiveUntil: string | null;
  isActive: boolean;
  notes: string | null;
  assignedBy: string | null;
  unassignedBy: string | null;
  unassignedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffSectionAssignmentRecord {
  id: string;
  restaurantId: string;
  floorId: string;
  sectionId: string;
  userId: string;
  staffName?: string;
  assignmentRole: AssignmentRoleType;
  shiftAssignmentId: string | null;
  effectiveFrom: string;
  effectiveUntil: string | null;
  isActive: boolean;
  notes: string | null;
  assignedBy: string | null;
  unassignedBy: string | null;
  unassignedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffActivityLogRecord {
  id: string;
  restaurantId: string;
  userId: string | null;
  staffName?: string | null;
  actorUserId: string | null;
  actorName?: string | null;
  activityType: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface StaffSettingsRecord {
  id: string | null;
  restaurantId: string;
  autoRouteRequestsToAssignedWaiter: boolean;
  fallbackUnassignedToManagers: boolean;
  allowWaiterSelfAvailability: boolean;
  allowStaffSelfCheckIn: boolean;
  allowMultiPrimaryTableAssignment: boolean;
  defaultShiftHours: number;
  breakGraceMinutes: number;
  soundAlertsWaiterEnabled: boolean;
  waiterThemePreference:
    | 'orbit-dark'
    | 'ivory-luxe'
    | 'midnight-ocean'
    | 'royal-graphite'
    | 'system';
  version: number;
}

export interface OperationalWaiterSummary {
  userId: string;
  displayName: string;
  role: UserRole;
  department: StaffDepartment;
  availabilityStatus: StaffAvailabilityStatus;
  activeTableCount: number;
}

export interface KitchenReadyDeliveryItem {
  ticketItemId: string;
  ticketId: string;
  ticketNumber: string;
  orderId: string;
  orderNumber: string;
  tableId: string;
  tableDisplayName: string;
  stationName: string;
  assignedWaiterId: string | null;
  itemName: string;
  variantName: string | null;
  specialInstructions: string | null;
  allergens: string[];
  orderedQuantity: number;
  readyQuantity: number;
  servedQuantity: number;
  pendingDeliveryQuantity: number;
  readyAt: string | null;
}

export interface StaffPerformanceRow {
  userId: string;
  displayName: string;
  role: UserRole;
  department: StaffDepartment;
  assignedTableCount: number;
  ordersHandledCount: number;
  requestsResolvedCount: number;
  avgRequestAckMinutes: number | null;
  avgRequestResolutionMinutes: number | null;
  foodDeliveriesConfirmedCount: number;
  totalWorkedMinutes: number;
}
