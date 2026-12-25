import { Clock, AlertCircle } from 'lucide-react';
import type { OrderStatus } from '@restropilot/types';
import { cn } from '@restropilot/utils';
import { StatusBadge, type StatusTone } from './StatusBadge';

export interface OrderTicketItem {
  name: string;
  quantity: number;
  notes?: string;
}

export interface OrderTicketProps {
  orderNumber: string;
  tableLabel: string;
  status: OrderStatus;
  elapsedMinutes: number;
  priority?: 'NORMAL' | 'HIGH';
  items: OrderTicketItem[];
  actionLabel?: string;
  actionDisabled?: boolean;
  onAction?: () => void;
  className?: string;
}

const ORDER_TONE: Record<OrderStatus, StatusTone> = {
  PENDING: 'warning',
  NEW: 'info',
  ACCEPTED: 'emerald',
  CONFIRMED: 'emerald',
  PREPARING: 'info',
  READY: 'success',
  SERVED: 'neutral',
  REJECTED: 'error',
  CANCELLED: 'error',
};

export function OrderTicket({
  orderNumber,
  tableLabel,
  status,
  elapsedMinutes,
  priority = 'NORMAL',
  items,
  actionLabel,
  actionDisabled = false,
  onAction,
  className,
}: OrderTicketProps) {
  return (
    <article
      className={cn(
        'flex flex-col justify-between rounded-xl border bg-card p-4 shadow-subtle',
        priority === 'HIGH' && 'border-warning/60 ring-1 ring-warning/30',
        className
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2 border-b pb-3">
          <div>
            <p className="font-heading text-lg font-bold text-foreground">{orderNumber}</p>
            <p className="text-xs font-medium text-muted-foreground">{tableLabel}</p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <StatusBadge label={status} tone={ORDER_TONE[status]} />
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {elapsedMinutes}m
            </span>
          </div>
        </div>

        {priority === 'HIGH' ? (
          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-warning/10 px-2 py-1 text-xs font-semibold text-warning">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Priority Ticket
          </div>
        ) : null}

        <ul className="mt-3 space-y-2">
          {items.map((item, idx) => (
            <li key={`${item.name}-${idx}`} className="text-sm">
              <div className="flex items-baseline gap-2">
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded bg-secondary px-1.5 font-heading text-xs font-bold text-secondary-foreground">
                  {item.quantity}x
                </span>
                <span className="font-medium text-foreground">{item.name}</span>
              </div>
              {item.notes ? (
                <p className="ml-8 mt-0.5 text-xs italic text-muted-foreground">{item.notes}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </div>

      {actionLabel ? (
        <button
          type="button"
          disabled={actionDisabled}
          onClick={onAction}
          className={cn(
            'mt-4 w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            actionDisabled
              ? 'cursor-not-allowed border bg-muted text-muted-foreground'
              : 'bg-primary text-primary-foreground hover:bg-primary-dark'
          )}
        >
          {actionLabel}
        </button>
      ) : null}
    </article>
  );
}
