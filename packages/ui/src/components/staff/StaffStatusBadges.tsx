import type {
  StaffAvailabilityStatus,
  StaffDepartment,
  StaffEmploymentStatus,
} from '@restropilot/types';
import { StatusBadge, type StatusTone } from '../StatusBadge';

const AVAILABILITY_META: Record<
  StaffAvailabilityStatus,
  { label: string; tone: StatusTone; pulse: boolean }
> = {
  AVAILABLE: { label: 'Available', tone: 'success', pulse: true },
  BUSY: { label: 'Busy', tone: 'ember', pulse: true },
  ON_BREAK: { label: 'On Break', tone: 'info', pulse: false },
  OFF_DUTY: { label: 'Off Duty', tone: 'neutral', pulse: false },
  INACTIVE: { label: 'Inactive', tone: 'error', pulse: false },
};

const DEPARTMENT_META: Record<StaffDepartment, { label: string; tone: StatusTone }> = {
  MANAGEMENT: { label: 'Management', tone: 'emerald' },
  SERVICE: { label: 'Service', tone: 'success' },
  KITCHEN: { label: 'Kitchen', tone: 'ember' },
  CASHIER: { label: 'Cashier', tone: 'info' },
  INVENTORY: { label: 'Inventory', tone: 'warning' },
  SUPPORT: { label: 'Support', tone: 'neutral' },
};

const EMPLOYMENT_META: Record<StaffEmploymentStatus, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Active', tone: 'success' },
  ON_LEAVE: { label: 'On Leave', tone: 'warning' },
  INACTIVE: { label: 'Inactive', tone: 'neutral' },
  TERMINATED: { label: 'Terminated', tone: 'error' },
};

export function StaffAvailabilityBadge({
  status,
  className,
}: {
  status: StaffAvailabilityStatus;
  className?: string;
}) {
  const m = AVAILABILITY_META[status] ?? AVAILABILITY_META.OFF_DUTY;
  return <StatusBadge label={m.label} tone={m.tone} pulse={m.pulse} className={className} />;
}

export function StaffDepartmentBadge({
  department,
  className,
}: {
  department: StaffDepartment;
  className?: string;
}) {
  const m = DEPARTMENT_META[department] ?? DEPARTMENT_META.SERVICE;
  return <StatusBadge label={m.label} tone={m.tone} dot={false} className={className} />;
}

export function EmploymentStatusBadge({
  status,
  className,
}: {
  status: StaffEmploymentStatus;
  className?: string;
}) {
  const m = EMPLOYMENT_META[status] ?? EMPLOYMENT_META.ACTIVE;
  return <StatusBadge label={m.label} tone={m.tone} dot={false} className={className} />;
}
