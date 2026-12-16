import * as React from 'react';
import { Flame, Plus } from 'lucide-react';
import { cn } from '@restropilot/utils';
import { Button } from './Button';
import { StatusBadge } from './StatusBadge';

export interface FoodMenuCardProps {
  name: string;
  description: string;
  priceFormatted: string;
  isVeg: boolean;
  isPopular?: boolean;
  isAvailable?: boolean;
  artwork?: React.ReactNode;
  onSelect?: () => void;
  onAddPreview?: () => void;
  className?: string;
}

export function FoodMenuCard({
  name,
  description,
  priceFormatted,
  isVeg,
  isPopular = false,
  isAvailable = true,
  artwork,
  onSelect,
  onAddPreview,
  className,
}: FoodMenuCardProps) {
  return (
    <article
      className={cn(
        'flex gap-3.5 rounded-xl border bg-card p-3.5 shadow-subtle transition-colors hover:border-primary/40',
        !isAvailable && 'opacity-65',
        className
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 flex-col justify-between text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              title={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
              aria-label={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
              className={cn(
                'inline-flex h-4 w-4 items-center justify-center rounded-sm border',
                isVeg ? 'border-emerald-600' : 'border-red-600'
              )}
            >
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  isVeg ? 'bg-emerald-600' : 'bg-red-600'
                )}
              />
            </span>
            {isPopular ? (
              <StatusBadge label="Popular" tone="warning" dot={false} className="px-2 py-0 text-[10px]" />
            ) : null}
            {!isAvailable ? (
              <StatusBadge label="Unavailable" tone="neutral" dot={false} className="px-2 py-0 text-[10px]" />
            ) : null}
          </div>

          <h3 className="mt-1.5 font-heading text-base font-semibold text-foreground">{name}</h3>
          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{description}</p>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <span className="font-heading text-sm font-bold text-foreground">{priceFormatted}</span>
          {isPopular ? <Flame className="h-3.5 w-3.5 text-warning" aria-hidden="true" /> : null}
        </div>
      </button>

      <div className="flex shrink-0 flex-col items-center justify-between gap-2">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-lg border bg-secondary/40">
          {artwork}
        </div>
        {onAddPreview ? (
          <Button
            size="sm"
            variant="outline"
            disabled={!isAvailable}
            onClick={onAddPreview}
            className="h-8 px-2.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Preview</span>
          </Button>
        ) : null}
      </div>
    </article>
  );
}
