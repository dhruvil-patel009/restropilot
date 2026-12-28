import { Archive, Edit3, Package2, RotateCcw } from 'lucide-react';
import { cn, formatCurrencyFromPaise } from '@restropilot/utils';
import type { InventoryItemRecord } from '@restropilot/types';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';
import { StockHealthBadge } from './InventoryStatusBadges';
import { StockHealthBar } from './StockHealthBar';

export interface IngredientCardProps {
  item: InventoryItemRecord;
  categoryName?: string | null;
  locationName?: string | null;
  imageUrl?: string | null;
  currency?: string;
  showCosts?: boolean;
  canManage?: boolean;
  onEdit?: (item: InventoryItemRecord) => void;
  onQuickMove?: (item: InventoryItemRecord) => void;
  onArchiveToggle?: (item: InventoryItemRecord) => void;
  className?: string;
}

export function IngredientCard({
  item,
  categoryName,
  locationName,
  imageUrl,
  currency = 'INR',
  showCosts = true,
  canManage = false,
  onEdit,
  onQuickMove,
  onArchiveToggle,
  className,
}: IngredientCardProps) {
  const isArchived = !item.isActive || Boolean(item.deletedAt);

  return (
    <article
      className={cn(
        'flex flex-col justify-between rounded-xl border border-border/80 bg-card p-4 text-card-foreground shadow-subtle transition hover:border-primary/35',
        isArchived && 'opacity-70',
        className
      )}
    >
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-muted/50">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={item.name}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            ) : (
              <Package2 className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="truncate font-heading text-sm font-bold text-foreground">
                {item.name}
              </h3>
              <StockHealthBadge
                currentQuantity={item.currentQuantity}
                lowStockThreshold={item.lowStockThreshold}
                isActive={!isArchived}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                {item.sku}
              </span>
              {categoryName ? <span>• {categoryName}</span> : null}
              {locationName ? <span>• {locationName}</span> : null}
            </div>
          </div>
        </div>

        <StockHealthBar
          currentQuantity={item.currentQuantity}
          reservedQuantity={item.reservedQuantity}
          lowStockThreshold={item.lowStockThreshold}
          maxStockLevel={item.maxStockLevel}
          unitCode={item.unit}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/50 px-3 py-2 text-xs">
          <div>
            <span className="text-muted-foreground">On Hand: </span>
            <strong className="font-semibold text-foreground">
              {item.currentQuantity} {item.unit}
            </strong>
          </div>
          {showCosts ? (
            <div className="text-right">
              <span className="text-muted-foreground">Cost/unit: </span>
              <strong className="font-semibold text-foreground">
                {formatCurrencyFromPaise(item.currentUnitCostPaise, currency)}
              </strong>
            </div>
          ) : (
            <StatusBadge label={item.itemType} tone="neutral" dot={false} />
          )}
        </div>
      </div>

      {canManage ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
          <div className="flex flex-wrap gap-1.5">
            {onQuickMove && !isArchived ? (
              <Button type="button" size="sm" variant="secondary" onClick={() => onQuickMove(item)}>
                Stock IN/OUT
              </Button>
            ) : null}
            {onEdit ? (
              <Button type="button" size="sm" variant="ghost" onClick={() => onEdit(item)}>
                <Edit3 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </Button>
            ) : null}
          </div>
          {onArchiveToggle ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onArchiveToggle(item)}
              aria-label={isArchived ? `Restore ${item.name}` : `Archive ${item.name}`}
            >
              {isArchived ? (
                <>
                  <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  Restore
                </>
              ) : (
                <>
                  <Archive className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  Archive
                </>
              )}
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
