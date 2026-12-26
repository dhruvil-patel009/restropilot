import {
  AlertTriangle,
  Check,
  ChefHat,
  Flame,
  Printer,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  KitchenDisplayDensity,
  KitchenItemStatus,
  KitchenPriority,
  KitchenTicketItemRecord,
  KitchenTicketRecord,
  KitchenTicketStatus,
} from '@restropilot/types';
import { cn, deriveKitchenTicketProgress } from '@restropilot/utils';
import { KitchenLiveTimer } from './KitchenLiveTimer';
import { StatusBadge, type StatusTone } from '../StatusBadge';
import { Button } from '../Button';

export interface KitchenTicketCardProps {
  ticket: KitchenTicketRecord;
  density?: KitchenDisplayDensity;
  delayWarningMinutes?: number;
  urgentDelayMinutes?: number;
  canUpdatePrep?: boolean;
  canAssignChef?: boolean;
  canChangePriority?: boolean;
  canPrint?: boolean;
  busyItemId?: string | null;
  busyTicketId?: string | null;
  onAdvanceItem?: (
    item: KitchenTicketItemRecord,
    targetStatus: Extract<KitchenItemStatus, 'PREPARING' | 'READY'>,
    deltaQuantity?: number
  ) => void;
  onTransitionTicket?: (ticket: KitchenTicketRecord, targetStatus: KitchenTicketStatus) => void;
  onOpenDetails?: (ticket: KitchenTicketRecord) => void;
  onOpenPrint?: (ticket: KitchenTicketRecord) => void;
  onOpenAssignChef?: (ticket: KitchenTicketRecord) => void;
  onOpenPriority?: (ticket: KitchenTicketRecord) => void;
  className?: string;
}

const TICKET_STATUS_META: Record<
  KitchenTicketStatus,
  { label: string; tone: StatusTone; railClass: string; borderClass: string }
> = {
  QUEUED: {
    label: 'New / Queued',
    tone: 'warning',
    railClass: 'bg-amber-500',
    borderClass: 'border-amber-500/35 hover:border-amber-500/60',
  },
  PREPARING: {
    label: 'Preparing',
    tone: 'info',
    railClass: 'bg-primary',
    borderClass: 'border-primary/40 hover:border-primary/70',
  },
  READY: {
    label: 'Ready',
    tone: 'success',
    railClass: 'bg-emerald-500',
    borderClass: 'border-emerald-500/45 hover:border-emerald-500/75',
  },
  COMPLETED: {
    label: 'Completed',
    tone: 'neutral',
    railClass: 'bg-slate-400',
    borderClass: 'border-border/80',
  },
  CANCELLED: {
    label: 'Cancelled',
    tone: 'error',
    railClass: 'bg-red-500',
    borderClass: 'border-red-500/50 bg-red-500/5',
  },
};

const PRIORITY_BADGE_MAP: Record<KitchenPriority, { label: string; tone: StatusTone }> = {
  NORMAL: { label: 'Normal', tone: 'neutral' },
  HIGH: { label: 'High Priority', tone: 'warning' },
  URGENT: { label: 'URGENT', tone: 'error' },
};

export function KitchenTicketCard({
  ticket,
  density = 'COMFORTABLE',
  delayWarningMinutes = 12,
  urgentDelayMinutes = 20,
  canUpdatePrep = false,
  canAssignChef = false,
  canChangePriority = false,
  canPrint = false,
  busyItemId = null,
  busyTicketId = null,
  onAdvanceItem,
  onTransitionTicket,
  onOpenDetails,
  onOpenPrint,
  onOpenAssignChef,
  onOpenPriority,
  className,
}: KitchenTicketCardProps) {
  const statusMeta = TICKET_STATUS_META[ticket.status];
  const priorityMeta = PRIORITY_BADGE_MAP[ticket.priority];
  const progress = deriveKitchenTicketProgress(ticket.items);
  const isStopped = ticket.status === 'READY' || ticket.status === 'COMPLETED' || ticket.status === 'CANCELLED';
  const stoppedAt = ticket.readyAt ?? ticket.completedAt ?? ticket.cancelledAt;
  const isTouchLarge = density === 'TOUCH_LARGE';
  const isCompact = density === 'COMPACT';
  const isTicketBusy = busyTicketId === ticket.id;

  const hasQueued = ticket.items.some(
    (it) =>
      it.status !== 'CANCELLED' &&
      it.orderedQuantity - it.cancelledQuantity - it.readyQuantity - it.preparingQuantity > 0
  );
  const hasUnfinished = ticket.items.some(
    (it) =>
      it.status !== 'CANCELLED' &&
      it.orderedQuantity - it.cancelledQuantity - it.readyQuantity > 0
  );

  return (
    <article
      className={cn(
        'orbit-card-interactive relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-subtle',
        statusMeta.borderClass,
        ticket.priority === 'URGENT' && ticket.status !== 'CANCELLED' && ticket.status !== 'COMPLETED'
          ? 'ring-2 ring-red-500/35'
          : ticket.priority === 'HIGH' && ticket.status !== 'CANCELLED'
            ? 'ring-1 ring-amber-500/35'
            : '',
        isCompact ? 'p-3' : isTouchLarge ? 'p-5' : 'p-4',
        className
      )}
    >
      <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-1.5', statusMeta.railClass)} />

      <div className="space-y-3 pt-0.5">
        {/* Top Header: KOT#, Order#, Table & Timers */}
        <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2.5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenDetails?.(ticket)}
                className={cn(
                  'font-mono font-extrabold tracking-tight text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isTouchLarge ? 'text-lg' : 'text-base'
                )}
              >
                {ticket.ticketNumber}
              </button>
              <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                {ticket.orderNumberSnapshot}
              </span>
              {ticket.priority !== 'NORMAL' ? (
                <StatusBadge
                  label={priorityMeta.label}
                  tone={priorityMeta.tone}
                  pulse={ticket.priority === 'URGENT' && !isStopped}
                />
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{ticket.tableLabelSnapshot}</span>
              {ticket.floorSectionSnapshot ? (
                <span>· {ticket.floorSectionSnapshot}</span>
              ) : null}
              <span className="rounded border px-1.5 py-0.2 text-[10px] font-bold uppercase tracking-wider">
                {ticket.orderSource.replace('_', ' ')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  borderColor: `${ticket.stationColorSnapshot}55`,
                  backgroundColor: `${ticket.stationColorSnapshot}18`,
                }}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: ticket.stationColorSnapshot }}
                />
                <span>{ticket.stationNameSnapshot}</span>
              </span>
              {ticket.isFallbackUnassigned ? (
                <StatusBadge label="Unassigned Route" tone="warning" dot={false} />
              ) : null}
              {ticket.reprintCount > 0 ? (
                <StatusBadge label={`Reprint x${ticket.reprintCount}`} tone="neutral" dot={false} />
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <StatusBadge
              label={statusMeta.label}
              tone={statusMeta.tone}
              pulse={ticket.status === 'QUEUED'}
            />
            <KitchenLiveTimer
              acceptedAt={ticket.acceptedAt}
              prepStartedAt={ticket.prepStartedAt}
              stoppedAt={stoppedAt}
              expectedPrepMinutes={ticket.expectedPrepMinutes}
              delayWarningMinutes={delayWarningMinutes}
              urgentDelayMinutes={urgentDelayMinutes}
              isStopped={isStopped}
              large={isTouchLarge}
            />
          </div>
        </div>

        {/* Assigned Chef / Escalation Info */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <ChefHat className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{ticket.assignedChefName || 'Unassigned chef'}</span>
          </div>
          <span className="font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
            {progress.totalReady}/{progress.totalOrdered - progress.totalCancelled} Ready ({progress.percentReady}%)
          </span>
        </div>

        {ticket.priorityReason && ticket.priority !== 'NORMAL' ? (
          <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-800 dark:text-amber-200">
            <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
            <span>
              <strong>Escalation:</strong> {ticket.priorityReason}
            </span>
          </div>
        ) : null}

        {ticket.status === 'CANCELLED' && ticket.cancellationReason ? (
          <div className="flex items-start gap-1.5 rounded-lg border border-red-500/40 bg-red-500/12 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>STOP / CANCELLED:</strong> {ticket.cancellationReason}
            </span>
          </div>
        ) : null}

        {/* Line Items with Allergens, Add-ons, Instructions & Partial Prep Controls */}
        <ul className={cn('space-y-2', isTouchLarge && 'space-y-2.5')}>
          {ticket.items.map((item) => {
            const netOrdered = Math.max(0, item.orderedQuantity - item.cancelledQuantity);
            const remainingToFinish = Math.max(0, netOrdered - item.readyQuantity);
            const remainingQueued = Math.max(
              0,
              netOrdered - item.readyQuantity - item.preparingQuantity
            );
            const isItemBusy = busyItemId === item.id;
            const isCancelled = item.status === 'CANCELLED';
            const isReady = item.status === 'READY';

            return (
              <li
                key={item.id}
                className={cn(
                  'rounded-xl border px-3 py-2 transition-colors',
                  isCancelled
                    ? 'border-red-500/35 bg-red-500/8 opacity-85'
                    : isReady
                      ? 'border-emerald-500/35 bg-emerald-500/8'
                      : item.status === 'PREPARING'
                        ? 'border-primary/35 bg-primary/8'
                        : 'border-border/70 bg-muted/20'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span
                        className={cn(
                          'inline-flex min-w-7 items-center justify-center rounded-md px-1.5 py-0.5 font-mono font-extrabold tabular-nums',
                          isTouchLarge ? 'text-sm' : 'text-xs',
                          isCancelled
                            ? 'bg-red-500/15 text-red-600 line-through dark:text-red-300'
                            : isReady
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : 'bg-primary/15 text-primary'
                        )}
                      >
                        {item.orderedQuantity}x
                      </span>
                      <span
                        className={cn(
                          'font-semibold',
                          isTouchLarge ? 'text-base' : 'text-sm',
                          isCancelled && 'line-through text-muted-foreground'
                        )}
                      >
                        {item.itemNameSnapshot}
                        {item.variantNameSnapshot ? ` (${item.variantNameSnapshot})` : ''}
                      </span>
                      {!isCancelled && item.readyQuantity > 0 && remainingToFinish > 0 ? (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          {item.readyQuantity}/{netOrdered} ready
                        </span>
                      ) : null}
                      {isCancelled ? (
                        <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-red-700 dark:text-red-300">
                          Cancelled
                        </span>
                      ) : null}
                    </div>

                    {/* Add-ons */}
                    {item.addonsSummary.length > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        + {item.addonsSummary.map((a) => `${a.addonName}`).join(', ')}
                      </p>
                    ) : null}

                    {/* Verified Allergen Banner */}
                    {item.allergens.length > 0 || item.allergenNotes ? (
                      <div className="flex flex-wrap items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/12 px-2 py-1 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                        <span>Allergens:</span>
                        <span>{[...item.allergens, item.allergenNotes].filter(Boolean).join(' · ')}</span>
                      </div>
                    ) : null}

                    {/* Customer Special Instructions */}
                    {item.specialInstructions ? (
                      <p className="rounded-md border border-orbit-ember/35 bg-orbit-ember/10 px-2 py-1 text-xs font-medium text-orbit-ember">
                        Note: {item.specialInstructions}
                      </p>
                    ) : null}
                  </div>

                  {/* Per-Item & Partial Quantity Controls */}
                  {canUpdatePrep && !isCancelled && !isReady && ticket.status !== 'COMPLETED' && ticket.status !== 'CANCELLED' ? (
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {remainingQueued > 0 ? (
                        <button
                          type="button"
                          disabled={isItemBusy || isTicketBusy}
                          onClick={() => onAdvanceItem?.(item, 'PREPARING')}
                          className={cn(
                            'rounded-lg border border-primary/40 bg-primary/12 font-semibold text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-50',
                            isTouchLarge ? 'px-3 py-1.5 text-xs' : 'px-2 py-1 text-[11px]'
                          )}
                        >
                          {isItemBusy ? '...' : 'Prep All'}
                        </button>
                      ) : null}

                      <div className="flex items-center gap-1">
                        {remainingToFinish > 1 ? (
                          <button
                            type="button"
                            disabled={isItemBusy || isTicketBusy}
                            onClick={() => onAdvanceItem?.(item, 'READY', 1)}
                            title="Mark 1 unit ready"
                            className={cn(
                              'rounded-lg border border-emerald-500/40 bg-emerald-500/10 font-mono font-bold text-emerald-700 hover:bg-emerald-600 hover:text-white disabled:opacity-50 dark:text-emerald-300',
                              isTouchLarge ? 'px-2.5 py-1.5 text-xs' : 'px-2 py-1 text-[11px]'
                            )}
                          >
                            +1 Ready
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={isItemBusy || isTicketBusy}
                          onClick={() => onAdvanceItem?.(item, 'READY')}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-lg bg-emerald-600 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50',
                            isTouchLarge ? 'px-3 py-1.5 text-xs' : 'px-2 py-1 text-[11px]'
                          )}
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Ready</span>
                        </button>
                      </div>
                    </div>
                  ) : isReady ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Ready
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Footer Actions */}
      <div className="mt-4 space-y-2 border-t border-border/60 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onOpenDetails?.(ticket)}
              className="h-8 px-2 text-xs"
            >
              Details
            </Button>
            {canPrint ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onOpenPrint?.(ticket)}
                className="h-8 px-2 text-xs"
                aria-label={`Print ${ticket.ticketNumber}`}
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Print</span>
              </Button>
            ) : null}
            {canAssignChef && !isStopped ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onOpenAssignChef?.(ticket)}
                className="h-8 px-2 text-xs"
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chef</span>
              </Button>
            ) : null}
            {canChangePriority && ticket.status !== 'COMPLETED' && ticket.status !== 'CANCELLED' ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onOpenPriority?.(ticket)}
                className="h-8 px-2 text-xs"
              >
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Priority</span>
              </Button>
            ) : null}
          </div>
        </div>

        {/* Primary Ticket Bump CTA */}
        {canUpdatePrep && ticket.status !== 'COMPLETED' && ticket.status !== 'CANCELLED' ? (
          <div className="flex flex-wrap gap-2">
            {hasQueued ? (
              <Button
                type="button"
                size={isTouchLarge ? 'lg' : 'sm'}
                variant="glow"
                disabled={isTicketBusy}
                onClick={() => onTransitionTicket?.(ticket, 'PREPARING')}
                className="flex-1"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Start Preparing</span>
              </Button>
            ) : null}
            {hasUnfinished ? (
              <Button
                type="button"
                size={isTouchLarge ? 'lg' : 'sm'}
                disabled={isTicketBusy}
                onClick={() => onTransitionTicket?.(ticket, 'READY')}
                className="flex-1 bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Mark Ticket Ready</span>
              </Button>
            ) : ticket.status === 'READY' ? (
              <Button
                type="button"
                size={isTouchLarge ? 'lg' : 'sm'}
                variant="outline"
                disabled={isTicketBusy}
                onClick={() => onTransitionTicket?.(ticket, 'COMPLETED')}
                className="flex-1"
              >
                <span>Bump From Pass</span>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
