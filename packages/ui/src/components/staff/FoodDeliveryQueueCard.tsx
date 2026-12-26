import { Check, CheckCheck, ShieldAlert, Utensils } from 'lucide-react';
import type { KitchenReadyDeliveryItem } from '@restropilot/types';
import { cn } from '@restropilot/utils';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';

export interface FoodDeliveryQueueCardProps {
  item: KitchenReadyDeliveryItem;
  busy?: boolean;
  canConfirm?: boolean;
  onDeliverPartial?: (item: KitchenReadyDeliveryItem, qty: number) => void;
  onDeliverAll?: (item: KitchenReadyDeliveryItem) => void;
  className?: string;
}

export function FoodDeliveryQueueCard({
  item,
  busy = false,
  canConfirm = true,
  onDeliverPartial,
  onDeliverAll,
  className,
}: FoodDeliveryQueueCardProps) {
  return (
    <article
      className={cn(
        'rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/8 p-4 shadow-subtle',
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-sm font-extrabold text-foreground">
              {item.orderNumber}
            </span>
            <StatusBadge label={item.tableDisplayName} tone="emerald" dot={false} />
            <StatusBadge label={item.stationName} tone="info" dot={false} />
          </div>
          <p className="flex items-center gap-1.5 font-heading text-base font-bold text-foreground">
            <Utensils className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>
              {item.pendingDeliveryQuantity}x {item.itemName}
              {item.variantName ? ` (${item.variantName})` : ''}
            </span>
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            Ready {item.readyQuantity}/{item.orderedQuantity} · Delivered {item.servedQuantity} · KOT{' '}
            {item.ticketNumber}
          </p>
        </div>

        <StatusBadge label="Ready Pass" tone="success" pulse />
      </div>

      {item.allergens.length > 0 ? (
        <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/12 px-2.5 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>Allergens: {item.allergens.join(' · ')}</span>
        </div>
      ) : null}

      {item.specialInstructions ? (
        <p className="mt-2 rounded-lg border border-orbit-ember/35 bg-orbit-ember/10 px-2.5 py-1 text-xs font-medium text-orbit-ember">
          Guest Note: {item.specialInstructions}
        </p>
      ) : null}

      {canConfirm ? (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-emerald-500/25 pt-3">
          {item.pendingDeliveryQuantity > 1 && onDeliverPartial ? (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => onDeliverPartial(item, 1)}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>+1 Delivered</span>
            </Button>
          ) : null}
          {onDeliverAll ? (
            <Button
              size="sm"
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              disabled={busy}
              onClick={() => onDeliverAll(item)}
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Confirm Delivered ({item.pendingDeliveryQuantity})</span>
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
