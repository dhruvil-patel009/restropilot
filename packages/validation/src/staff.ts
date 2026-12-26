import { z } from 'zod';
import {
  ASSIGNMENT_ROLE_TYPES,
  SHIFT_ASSIGNMENT_STATUSES,
  STAFF_AVAILABILITY_STATUSES,
  STAFF_DEPARTMENTS,
  STAFF_EMPLOYMENT_STATUSES,
  STAFF_SHIFT_TYPES,
} from '@restropilot/types';

export const ALLOWED_STAFF_INVITABLE_ROLES = [
  'RESTAURANT_ADMIN',
  'MANAGER',
  'CASHIER',
  'WAITER',
  'KITCHEN_STAFF',
  'INVENTORY_MANAGER',
] as const;

export const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const staffInvitationSchema = z.object({
  email: z.string().trim().email('Enter a valid employee email address').max(180),
  recipientName: z.string().trim().min(2, 'Full name is required').max(120),
  intendedRole: z.enum(ALLOWED_STAFF_INVITABLE_ROLES, {
    errorMap: () => ({ message: 'Select a valid restaurant staff role' }),
  }),
  department: z.enum(STAFF_DEPARTMENTS).default('SERVICE'),
  jobTitle: z.string().trim().max(80).optional().default(''),
  employeeCodeDraft: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,24}$/, 'Code must be 2–24 alphanumeric, _ or - characters')
    .optional()
    .or(z.literal('')),
  phone: z.string().trim().max(24).optional().default(''),
  invitationNotes: z.string().trim().max(240).optional().default(''),
});

export type StaffInvitationFormValues = z.infer<typeof staffInvitationSchema>;

export const staffProfileFormSchema = z.object({
  displayName: z.string().trim().min(2, 'Full name is required').max(120),
  employeeCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,32}$/, 'Employee code must be 2–32 chars (A-Z, 0-9, _, -)'),
  phone: z.string().trim().max(24).optional().default(''),
  department: z.enum(STAFF_DEPARTMENTS),
  jobTitle: z.string().trim().max(80).optional().default(''),
  joiningDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
    .optional()
    .or(z.literal('')),
  employmentStatus: z.enum(STAFF_EMPLOYMENT_STATUSES),
  defaultStationId: z.string().uuid().nullable().optional(),
  defaultSectionId: z.string().uuid().nullable().optional(),
  preferredLanguage: z.enum(['en', 'hi', 'gu']).default('en'),
});

export type StaffProfileFormValues = z.infer<typeof staffProfileFormSchema>;

export const staffAvailabilityUpdateSchema = z.object({
  targetUserId: z.string().uuid(),
  status: z.enum(STAFF_AVAILABILITY_STATUSES),
  note: z.string().trim().max(160).optional().default(''),
});

export const staffTableAssignmentSchema = z.object({
  tableIds: z.array(z.string().uuid()).min(1, 'Select at least one dining table'),
  waiterUserId: z.string().uuid().nullable(),
  assignmentRole: z.enum(ASSIGNMENT_ROLE_TYPES).default('PRIMARY'),
  shiftAssignmentId: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(180).optional().default(''),
});

export const staffSectionAssignmentSchema = z.object({
  sectionId: z.string().uuid(),
  waiterUserId: z.string().uuid().nullable(),
  assignmentRole: z.enum(ASSIGNMENT_ROLE_TYPES).default('PRIMARY'),
  applyToSectionTables: z.boolean().default(true),
  notes: z.string().trim().max(180).optional().default(''),
});

export const staffShiftTemplateSchema = z
  .object({
    id: z.string().uuid().nullable().optional(),
    shiftName: z.string().trim().min(2, 'Shift name is required').max(80),
    shiftType: z.enum(STAFF_SHIFT_TYPES).default('CUSTOM'),
    startTime: z.string().regex(TIME_24H_REGEX, 'Use 24h HH:mm time'),
    endTime: z.string().regex(TIME_24H_REGEX, 'Use 24h HH:mm time'),
    breakMinutes: z.coerce.number().int().min(0).max(240).default(30),
    isOvernight: z.boolean().default(false),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1, 'Select at least one day'),
    colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#8B5CF6'),
    notes: z.string().trim().max(240).optional().default(''),
    isActive: z.boolean().default(true),
  })
  .refine((d) => d.startTime !== d.endTime, {
    message: 'Shift start and end time cannot be identical',
    path: ['endTime'],
  });

export type StaffShiftTemplateFormValues = z.infer<typeof staffShiftTemplateSchema>;

export const staffShiftAssignmentSchema = z.object({
  shiftId: z.string().uuid(),
  userId: z.string().uuid(),
  shiftDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date'),
  department: z.enum(STAFF_DEPARTMENTS).optional(),
  notes: z.string().trim().max(240).optional().default(''),
});

export const staffAttendanceCorrectionSchema = z
  .object({
    attendanceId: z.string().uuid(),
    checkInAt: z.string().datetime(),
    checkOutAt: z.string().datetime().nullable(),
    breakMinutes: z.coerce.number().int().min(0).max(480),
    reason: z
      .string()
      .trim()
      .min(5, 'Enter an audit correction reason (minimum 5 characters)')
      .max(240),
  })
  .refine(
    (d) =>
      d.checkOutAt === null ||
      new Date(d.checkOutAt).getTime() > new Date(d.checkInAt).getTime(),
    {
      message: 'Check-out timestamp must be strictly after check-in timestamp',
      path: ['checkOutAt'],
    }
  );

export const foodDeliveryConfirmSchema = z.object({
  orderId: z.string().uuid(),
  ticketItemId: z.string().uuid().optional().nullable(),
  serveQuantity: z.coerce.number().int().min(1).max(200).optional().nullable(),
  notes: z.string().trim().max(200).optional().default(''),
});

export const staffSettingsFormSchema = z.object({
  autoRouteRequestsToAssignedWaiter: z.boolean(),
  fallbackUnassignedToManagers: z.boolean(),
  allowWaiterSelfAvailability: z.boolean(),
  allowStaffSelfCheckIn: z.boolean(),
  allowMultiPrimaryTableAssignment: z.boolean().default(false),
  defaultShiftHours: z.coerce.number().min(1).max(16),
  breakGraceMinutes: z.coerce.number().int().min(0).max(120),
  soundAlertsWaiterEnabled: z.boolean(),
  waiterThemePreference: z
    .enum(['orbit-dark', 'ivory-luxe', 'midnight-ocean', 'royal-graphite', 'system'])
    .default('system'),
});

export type StaffSettingsFormValues = z.infer<typeof staffSettingsFormSchema>;

export const managerAnnouncementSchema = z.object({
  title: z.string().trim().min(2, 'Announcement headline is required').max(100),
  body: z.string().trim().min(2, 'Announcement message is required').max(400),
  targetRoles: z.array(z.enum(ALLOWED_STAFF_INVITABLE_ROLES)).optional().nullable(),
});

export { SHIFT_ASSIGNMENT_STATUSES };
