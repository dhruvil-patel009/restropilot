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
  NEW: 'ember',
  ACCEPTED: 'emerald',
  CONFIRMED: 'emerald',
  PREPARING: 'info',
  READY: 'success',
  SERVED: 'neutral',
  REJECTED: 'error',
  CANCELLED: 'error',
};

const RAIL_COLOR: Record<OrderStatus, string> = {
  PENDING: 'bg-amber-500',
  NEW: 'bg-orbit-ember',
  ACCEPTED: 'bg-primary',
  CONFIRMED: 'bg-primary',
  PREPARING: 'bg-blue-500',
  READY: 'bg-emerald-500',
  SERVED: 'bg-slate-400',
  REJECTED: 'bg-red-500',
  CANCELLED: 'bg-red-500',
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
        'relative flex flex-col justify-between overflow-hidden rounded-xl border border-border/80 bg-card p-4 shadow-subtle transition-all duration-150 hover:border-primary/35',
        priority === 'HIGH' && 'border-orbit-ember/50 ring-1 ring-orbit-ember/25',
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn('absolute inset-x-0 top-0 h-1', RAIL_COLOR[status])}
      />
      <div>
        <div className="mt-0.5 flex items-center justify-between gap-2 border-b border-border/60 pb-3">
          <div>
            <p className="font-mono text-base font-bold text-foreground tabular-nums">
              {orderNumber}
            </p>
            <p className="text-xs font-medium text-muted-foreground">{tableLabel}</p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <StatusBadge
              label={status}
              tone={ORDER_TONE[status]}
              pulse={status === 'PENDING' || status === 'NEW'}
            />
            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-muted-foreground tabular-nums">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {elapsedMinutes}m
            </span>
          </div>
        </div>

        {priority === 'HIGH' ? (
          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-orbit-ember/12 px-2.5 py-1 text-xs font-semibold text-orbit-ember">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Priority Ticket
          </div>
        ) : null}

        <ul className="mt-3 space-y-2">
          {items.map((item, idx) => (
            <li key={`${item.name}-${idx}`} className="text-sm">
              <div className="flex items-baseline gap-2">
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-primary/12 px-1.5 font-mono text-xs font-bold text-primary tabular-nums">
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
            'mt-4 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]',
            actionDisabled
              ? 'cursor-not-allowed border bg-muted text-muted-foreground'
              : 'bg-primary text-primary-foreground shadow-subtle hover:bg-primary-dark'
          )}
        >
          {actionLabel}
        </button>
      ) : null}
    </article>
  );
}

export { OrderTicket as OrderCard, type OrderTicketProps as OrderCardProps };
