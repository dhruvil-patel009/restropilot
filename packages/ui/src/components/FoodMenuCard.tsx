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
        'group flex gap-3.5 rounded-2xl border border-border/80 bg-card p-3.5 shadow-subtle transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-elevated',
        !isAvailable && 'opacity-60',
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
              <StatusBadge
                label="Popular"
                tone="ember"
                dot={false}
                className="px-2 py-0 text-[10px]"
              />
            ) : null}
            {!isAvailable ? (
              <StatusBadge
                label="Unavailable"
                tone="neutral"
                dot={false}
                className="px-2 py-0 text-[10px]"
              />
            ) : null}
          </div>

          <h3 className="mt-1.5 font-heading text-base font-bold text-foreground transition-colors group-hover:text-primary">
            {name}
          </h3>
          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{description}</p>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <span className="font-mono text-sm font-bold text-foreground tabular-nums">
            {priceFormatted}
          </span>
          {isPopular ? <Flame className="h-3.5 w-3.5 text-orbit-ember" aria-hidden="true" /> : null}
        </div>
      </button>

      <div className="flex shrink-0 flex-col items-center justify-between gap-2">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl border bg-secondary/40 transition-transform duration-200 group-hover:scale-105">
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
            <span>Add</span>
          </Button>
        ) : null}
      </div>
    </article>
  );
}
