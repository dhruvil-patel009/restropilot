import { Users } from 'lucide-react';
import type { TableStatus } from '@restropilot/types';
import { cn } from '@restropilot/utils';
import { StatusBadge, type StatusTone } from './StatusBadge';

export interface TableFloorCardProps {
  tableCode: string;
  displayName: string;
  capacity: number;
  status: TableStatus;
  activeAmount?: string;
  guestCount?: number;
  onClick?: () => void;
  className?: string;
}

const STATUS_TONE: Record<TableStatus, StatusTone> = {
  AVAILABLE: 'success',
  OCCUPIED: 'error',
  RESERVED: 'warning',
  CLEANING: 'info',
  OUT_OF_SERVICE: 'neutral',
  BILL_REQUESTED: 'warning',
  BILLING_LOCKED: 'info',
  PAYMENT_PENDING: 'warning',
  CLOSED: 'neutral',
};

export function TableFloorCard({
  tableCode,
  displayName,
  capacity,
  status,
  activeAmount,
  guestCount,
  onClick,
  className,
}: TableFloorCardProps) {
  const Component = onClick ? 'button' : 'div';
  return (
    <Component
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'flex w-full flex-col justify-between rounded-lg border bg-card p-3.5 text-left shadow-subtle transition-colors',
        onClick &&
          'hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-heading text-sm font-bold text-foreground">{displayName}</p>
          <p className="text-xs text-muted-foreground">{tableCode}</p>
        </div>
        <StatusBadge label={status.replace('_', ' ')} tone={STATUS_TONE[status]} />
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          {guestCount !== undefined ? `${guestCount}/${capacity} guests` : `${capacity} seats`}
        </span>
        {activeAmount ? (
          <span className="font-semibold text-foreground">{activeAmount}</span>
        ) : null}
      </div>
    </Component>
  );
}
