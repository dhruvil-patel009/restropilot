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
  BILL_REQUESTED: 'ember',
  BILLING_LOCKED: 'info',
  PAYMENT_PENDING: 'warning',
  CLOSED: 'neutral',
};

const TOP_ACCENT: Record<TableStatus, string> = {
  AVAILABLE: 'bg-orbit-available',
  OCCUPIED: 'bg-orbit-occupied',
  RESERVED: 'bg-orbit-reserved',
  CLEANING: 'bg-orbit-cleaning',
  OUT_OF_SERVICE: 'bg-muted-foreground',
  BILL_REQUESTED: 'bg-orbit-ember',
  BILLING_LOCKED: 'bg-orbit-cleaning',
  PAYMENT_PENDING: 'bg-orbit-reserved',
  CLOSED: 'bg-muted-foreground',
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
        'relative flex w-full flex-col justify-between overflow-hidden rounded-xl border border-border/80 bg-card p-3.5 text-left shadow-subtle transition-all duration-150',
        onClick &&
          'orbit-card-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn('absolute inset-x-0 top-0 h-1', TOP_ACCENT[status])}
      />
      <div className="mt-0.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-heading text-sm font-bold text-foreground">{displayName}</p>
          <p className="font-mono text-[11px] font-semibold text-muted-foreground">{tableCode}</p>
        </div>
        <StatusBadge
          label={status.replace(/_/g, ' ')}
          tone={STATUS_TONE[status]}
          pulse={status === 'BILL_REQUESTED' || status === 'OCCUPIED'}
        />
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1 tabular-nums">
          <Users className="h-3.5 w-3.5 text-primary/80" aria-hidden="true" />
          {guestCount !== undefined ? `${guestCount}/${capacity} guests` : `${capacity} seats`}
        </span>
        {activeAmount ? (
          <span className="font-mono font-bold text-foreground tabular-nums">{activeAmount}</span>
        ) : null}
      </div>
    </Component>
  );
}

export { TableFloorCard as TableCard, type TableFloorCardProps as TableCardProps };
