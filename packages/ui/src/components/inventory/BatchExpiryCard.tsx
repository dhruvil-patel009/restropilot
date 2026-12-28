import { CalendarClock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { cn, formatCurrencyFromPaise } from '@restropilot/utils';
import type { InventoryBatchRecord } from '@restropilot/types';
import { Button } from '../Button';
import { BatchStatusBadge } from './InventoryStatusBadges';

export interface BatchExpiryCardProps {
  batch: InventoryBatchRecord;
  ingredientName: string;
  unitCode: string;
  locationName?: string | null;
  currency?: string;
  showCosts?: boolean;
  canManage?: boolean;
  onQuarantineToggle?: (batch: InventoryBatchRecord) => void;
  className?: string;
}

export function BatchExpiryCard({
  batch,
  ingredientName,
  unitCode,
  locationName,
  currency = 'INR',
  showCosts = true,
  canManage = false,
  onQuarantineToggle,
  className,
}: BatchExpiryCardProps) {
  const isQuarantined = batch.status === 'QUARANTINED';
  const availableQty = Math.max(
    0,
    Number((batch.remainingQuantity - batch.reservedQuantity).toFixed(4))
  );

  return (
    <article
      className={cn(
        'flex flex-col justify-between rounded-xl border border-border/80 bg-card p-4 text-card-foreground shadow-subtle',
        batch.status === 'EXPIRED' && 'border-red-500/40',
        batch.status === 'EXPIRING_SOON' && 'border-amber-500/40',
        className
      )}
    >
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-mono text-xs font-semibold text-primary">{batch.batchNumber}</p>
            <h3 className="font-heading text-sm font-bold text-foreground">{ingredientName}</h3>
          </div>
          <BatchStatusBadge status={batch.status} />
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/60 bg-muted/50 px-3 py-2 text-xs">
          <div>
            <span className="text-muted-foreground">Remaining: </span>
            <strong className="font-semibold text-foreground">
              {availableQty} / {batch.originalQuantity} {unitCode}
            </strong>
          </div>
          <div className="text-right">
            <span className="text-muted-foreground">Location: </span>
            <strong className="font-semibold text-foreground">{locationName ?? 'Primary'}</strong>
          </div>
          <div className="flex items-center gap-1 text-muted-foreground">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exp: {batch.expiryDate ?? 'No Expiry'}</span>
          </div>
          {showCosts ? (
            <div className="text-right text-muted-foreground">
              Cost: {formatCurrencyFromPaise(batch.unitCostPaise, currency)}/{unitCode}
            </div>
          ) : null}
        </div>
      </div>

      {canManage && onQuarantineToggle && batch.status !== 'DEPLETED' ? (
        <div className="mt-3 flex justify-end border-t border-border/60 pt-2.5">
          <Button
            type="button"
            size="sm"
            variant={isQuarantined ? 'secondary' : 'ghost'}
            onClick={() => onQuarantineToggle(batch)}
          >
            {isQuarantined ? (
              <>
                <ShieldCheck className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Release Quarantine
              </>
            ) : (
              <>
                <ShieldAlert className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Quarantine Batch
              </>
            )}
          </Button>
        </div>
      ) : null}
    </article>
  );
}
