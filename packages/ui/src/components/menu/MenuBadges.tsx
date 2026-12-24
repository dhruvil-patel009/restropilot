import type {
  MenuDietaryTag,
  MenuItemAvailabilityStatus,
  MenuSpiceLevel,
} from '@restropilot/types';
import { Award, Flame, Leaf, Sparkles, Star } from 'lucide-react';
import { cn } from '@restropilot/utils';
import { StatusBadge, type StatusTone } from '../StatusBadge';

export const DIETARY_TAG_META: Record<
  MenuDietaryTag,
  { label: string; shortLabel: string; className: string; dotColor?: string }
> = {
  VEG: {
    label: 'Vegetarian',
    shortLabel: 'Veg',
    className:
      'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    dotColor: 'bg-emerald-600',
  },
  NON_VEG: {
    label: 'Non-Vegetarian',
    shortLabel: 'Non-Veg',
    className:
      'border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300',
    dotColor: 'bg-red-600',
  },
  VEGAN: {
    label: 'Vegan',
    shortLabel: 'Vegan',
    className:
      'border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
  },
  JAIN: {
    label: 'Jain-Friendly',
    shortLabel: 'Jain',
    className:
      'border-amber-300 bg-[#FDFBF7] text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200',
  },
  CONTAINS_EGG: {
    label: 'Contains Egg',
    shortLabel: 'Egg',
    className:
      'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    dotColor: 'bg-amber-600',
  },
  GLUTEN_FREE: {
    label: 'Gluten-Free',
    shortLabel: 'GF',
    className:
      'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
  },
};

export const AVAILABILITY_META: Record<
  MenuItemAvailabilityStatus,
  { label: string; tone: StatusTone }
> = {
  AVAILABLE: { label: 'Available', tone: 'success' },
  SOLD_OUT: { label: 'Sold Out', tone: 'warning' },
  HIDDEN: { label: 'Hidden', tone: 'neutral' },
  ARCHIVED: { label: 'Archived', tone: 'error' },
};

export const SPICE_META: Record<MenuSpiceLevel, { label: string; flames: number }> = {
  NONE: { label: 'Mild / No Spice', flames: 0 },
  MILD: { label: 'Mild', flames: 1 },
  MEDIUM: { label: 'Medium', flames: 2 },
  SPICY: { label: 'Spicy', flames: 3 },
  EXTRA_SPICY: { label: 'Extra Spicy', flames: 4 },
};

export function DietaryMark({
  tags,
  className,
}: {
  tags: readonly MenuDietaryTag[];
  className?: string;
}) {
  const isNonVeg = tags.includes('NON_VEG');
  const isEgg = !isNonVeg && tags.includes('CONTAINS_EGG');
  const borderClass = isNonVeg
    ? 'border-red-600'
    : isEgg
      ? 'border-amber-600'
      : 'border-emerald-600';
  const fillClass = isNonVeg
    ? 'bg-red-600'
    : isEgg
      ? 'bg-amber-600'
      : 'bg-emerald-600';
  const title = isNonVeg ? 'Non-Vegetarian' : isEgg ? 'Contains Egg' : 'Vegetarian';

  return (
    <span
      title={title}
      aria-label={title}
      className={cn(
        'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border bg-card',
        borderClass,
        className
      )}
    >
      <span className={cn('h-2 w-2 rounded-full', fillClass)} />
    </span>
  );
}

export function DietaryBadgeGroup({
  tags,
  compact = false,
  className,
}: {
  tags: readonly MenuDietaryTag[];
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {tags.map((tag) => {
        const meta = DIETARY_TAG_META[tag];
        return (
          <span
            key={tag}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
              meta.className
            )}
          >
            {tag === 'VEGAN' || tag === 'JAIN' ? (
              <Leaf className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : meta.dotColor ? (
              <span className={cn('h-1.5 w-1.5 rounded-full', meta.dotColor)} aria-hidden="true" />
            ) : null}
            <span>{compact ? meta.shortLabel : meta.label}</span>
          </span>
        );
      })}
    </div>
  );
}

export function SpiceLevelBadge({
  spiceLevel,
  className,
}: {
  spiceLevel: MenuSpiceLevel;
  className?: string;
}) {
  if (spiceLevel === 'NONE') return null;
  const meta = SPICE_META[spiceLevel];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/80 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
        className
      )}
      title={`Spice level: ${meta.label}`}
    >
      <span className="inline-flex items-center">
        {Array.from({ length: meta.flames }).map((_, idx) => (
          <Flame key={idx} className="h-3 w-3 fill-amber-500 text-amber-600" aria-hidden="true" />
        ))}
      </span>
      <span>{meta.label}</span>
    </span>
  );
}

export function MenuHighlightBadges({
  isBestseller,
  isChefRecommended,
  isFeatured,
  className,
}: {
  isBestseller?: boolean;
  isChefRecommended?: boolean;
  isFeatured?: boolean;
  className?: string;
}) {
  if (!isBestseller && !isChefRecommended && !isFeatured) return null;

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {isBestseller ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
          <Star className="h-3 w-3 fill-amber-500 text-amber-600" aria-hidden="true" />
          <span>Bestseller</span>
        </span>
      ) : null}
      {isChefRecommended ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200">
          <Award className="h-3 w-3 text-emerald-600" aria-hidden="true" />
          <span>Chef&apos;s Pick</span>
        </span>
      ) : null}
      {isFeatured ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300 dark:border-slate-600">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          <span>Featured</span>
        </span>
      ) : null}
    </div>
  );
}

export function MenuAvailabilityBadge({
  status,
  className,
}: {
  status: MenuItemAvailabilityStatus;
  className?: string;
}) {
  const meta = AVAILABILITY_META[status];
  return <StatusBadge label={meta.label} tone={meta.tone} className={className} />;
}
