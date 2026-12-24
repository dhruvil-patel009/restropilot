import type { TableStatus } from '@restropilot/types';
import { StatusBadge, type StatusTone } from '../StatusBadge';

export const OPERATIONAL_TABLE_STATUSES: readonly TableStatus[] = [
  'AVAILABLE',
  'OCCUPIED',
  'RESERVED',
  'CLEANING',
  'OUT_OF_SERVICE',
] as const;

export const TABLE_STATUS_META: Record<
  TableStatus,
  { label: string; tone: StatusTone; hex: string }
> = {
  AVAILABLE: { label: 'Available', tone: 'success', hex: '#10B981' },
  OCCUPIED: { label: 'Occupied', tone: 'error', hex: '#EF4444' },
  RESERVED: { label: 'Reserved', tone: 'warning', hex: '#F59E0B' },
  CLEANING: { label: 'Cleaning', tone: 'info', hex: '#3B82F6' },
  OUT_OF_SERVICE: { label: 'Out of service', tone: 'neutral', hex: '#6B7280' },
  BILL_REQUESTED: { label: 'Bill requested', tone: 'warning', hex: '#D97706' },
  BILLING_LOCKED: { label: 'Billing locked', tone: 'info', hex: '#2563EB' },
  PAYMENT_PENDING: { label: 'Payment pending', tone: 'warning', hex: '#D97706' },
  CLOSED: { label: 'Closed', tone: 'neutral', hex: '#64748B' },
};

export interface TableStatusBadgeProps {
  status: TableStatus;
  className?: string;
}

export function TableStatusBadge({ status, className }: TableStatusBadgeProps) {
  const meta = TABLE_STATUS_META[status];
  return <StatusBadge label={meta.label} tone={meta.tone} className={className} />;
}
