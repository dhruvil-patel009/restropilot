import * as React from 'react';
import type {
  MenuAddonGroup,
  MenuCategory,
  MenuDietaryTag,
  MenuItem,
  MenuSchedule,
} from '@restropilot/types';
import {
  Clock,
  Monitor,
  Search,
  Smartphone,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import {
  cn,
  formatCurrencyFromPaise,
  isMenuItemAvailableAt,
  validateAndComputeMenuSelectionPrice,
} from '@restropilot/utils';
import { Button } from '../Button';
import { ResponsiveModal } from '../ResponsiveModal';
import { StatusBadge } from '../StatusBadge';
import {
  DietaryBadgeGroup,
  DietaryMark,
  MenuAvailabilityBadge,
  MenuHighlightBadges,
  SpiceLevelBadge,
} from './MenuBadges';

export interface CustomerMenuPreviewSurfaceProps {
  restaurantName: string;
  tagline?: string | null;
  currency?: string;
  timezone?: string;
  primaryColor?: string;
  accentColor?: string;
  logoUrl?: string | null;
  coverUrl?: string | null;
  isRestaurantOpenNow?: boolean;
  categories: readonly MenuCategory[];
  items: readonly MenuItem[];
  addonGroups: readonly MenuAddonGroup[];
  schedules: readonly MenuSchedule[];
  previewTime?: Date;
  initialViewport?: 'mobile' | 'desktop';
  hideViewportToggle?: boolean;
}

export function CustomerMenuPreviewSurface({
  restaurantName,
  tagline,
  currency = 'INR',
  timezone = 'Asia/Kolkata',
  primaryColor = '#16A34A',
  accentColor = '#4ADE80',
  logoUrl,
  coverUrl,
  isRestaurantOpenNow = true,
  categories,
  items,
  addonGroups,
  schedules,
  previewTime,
  initialViewport = 'desktop',
  hideViewportToggle = false,
}: CustomerMenuPreviewSurfaceProps) {
  const [viewport, setViewport] = React.useState<'mobile' | 'desktop'>(initialViewport);
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<string>('ALL');
  const [dietaryFilter, setDietaryFilter] = React.useState<MenuDietaryTag | 'ALL'>('ALL');
  const [search, setSearch] = React.useState('');

  // Interactive item configurator state
  const [activeItem, setActiveItem] = React.useState<MenuItem | null>(null);
  const [selectedVariantId, setSelectedVariantId] = React.useState<string | null>(null);
  const [selectedAddonIds, setSelectedAddonIds] = React.useState<string[]>([]);

  const scheduleMap = React.useMemo(
    () => new Map(schedules.map((s) => [s.id, s])),
    [schedules]
  );
  const addonGroupMap = React.useMemo(
    () => new Map(addonGroups.map((g) => [g.id, g])),
    [addonGroups]
  );

  // Exclude HIDDEN and ARCHIVED items from the Customer Menu view
  const customerVisibleItems = React.useMemo(
    () =>
      items.filter(
        (item) =>
          !item.deletedAt &&
          item.availabilityStatus !== 'HIDDEN' &&
          item.availabilityStatus !== 'ARCHIVED'
      ),
    [items]
  );

  const visibleCategories = React.useMemo(
    () =>
      categories
        .filter((c) => !c.deletedAt && c.isActive && !c.parentCategoryId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const childCategoriesByParent = React.useMemo(() => {
    const map = new Map<string, MenuCategory[]>();
    for (const c of categories) {
      if (!c.deletedAt && c.isActive && c.parentCategoryId) {
        const list = map.get(c.parentCategoryId) ?? [];
        list.push(c);
        map.set(c.parentCategoryId, list);
      }
    }
    return map;
  }, [categories]);

  const filteredItems = React.useMemo(() => {
    const term = search.trim().toLowerCase();
    return customerVisibleItems
      .filter((item) => {
        if (selectedCategoryId !== 'ALL') {
          const matchesCat =
            item.categoryId === selectedCategoryId || item.subcategoryId === selectedCategoryId;
          if (!matchesCat) return false;
        }
        if (dietaryFilter !== 'ALL' && !item.dietaryTags.includes(dietaryFilter)) {
          return false;
        }
        if (term) {
          const hay = `${item.name} ${item.description ?? ''} ${item.allergens.join(' ')}`.toLowerCase();
          if (!hay.includes(term)) return false;
        }
        return true;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [customerVisibleItems, selectedCategoryId, dietaryFilter, search]);

  const openItemConfigurator = (item: MenuItem) => {
    const availableVariants = item.variants.filter((v) => v.isAvailable);
    const defaultVar =
      availableVariants.find((v) => v.isDefault) ?? availableVariants[0] ?? null;
    setSelectedVariantId(defaultVar?.id ?? null);
    setSelectedAddonIds([]);
    setActiveItem(item);
  };

  const activeItemGroups = React.useMemo(() => {
    if (!activeItem) return [];
    return activeItem.addonGroupLinks
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((link) => {
        const group = addonGroupMap.get(link.addonGroupId);
        if (!group || !group.isActive || group.deletedAt) return null;
        const effReq = link.isRequiredOverride ?? group.isRequired;
        const effMin = link.minSelectionsOverride ?? group.minSelections;
        const effMax = link.maxSelectionsOverride ?? group.maxSelections;
        return {
          ...group,
          effectiveRequired: effReq,
          effectiveMin: effReq ? Math.max(1, effMin) : effMin,
          effectiveMax: Math.max(effReq ? Math.max(1, effMin) : effMin, effMax),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [activeItem, addonGroupMap]);

  const selectionEvaluation = React.useMemo(() => {
    if (!activeItem) return null;
    const selectedVariant = activeItem.variants.find((v) => v.id === selectedVariantId);
    const allAddons = activeItemGroups.flatMap((g) =>
      g.addons.filter((a) => !a.deletedAt && a.isAvailable)
    );
    return validateAndComputeMenuSelectionPrice({
      basePricePaise: activeItem.basePricePaise,
      promoPricePaise: activeItem.promoPricePaise,
      selectedVariantPricePaise: selectedVariant ? selectedVariant.pricePaise : null,
      addonPricesPaise: allAddons.map((a) => ({ id: a.id, pricePaise: a.pricePaise })),
      groupRules: activeItemGroups.map((g) => ({
        id: g.id,
        name: g.name,
        isRequired: g.effectiveRequired,
        minSelections: g.effectiveMin,
        maxSelections: g.effectiveMax,
        addonIds: g.addons.filter((a) => !a.deletedAt && a.isAvailable).map((a) => a.id),
      })),
      selectedAddonIds,
    });
  }, [activeItem, activeItemGroups, selectedVariantId, selectedAddonIds]);

  const toggleAddon = (groupId: string, addonId: string, maxSelections: number) => {
    const group = activeItemGroups.find((g) => g.id === groupId);
    if (!group) return;
    const groupAddonIds = new Set(group.addons.map((a) => a.id));

    setSelectedAddonIds((prev) => {
      if (prev.includes(addonId)) {
        return prev.filter((id) => id !== addonId);
      }
      const selectedInGroup = prev.filter((id) => groupAddonIds.has(id));
      if (maxSelections === 1) {
        return [...prev.filter((id) => !groupAddonIds.has(id)), addonId];
      }
      if (selectedInGroup.length >= maxSelections) {
        return prev;
      }
      return [...prev, addonId];
    });
  };

  return (
    <div className="space-y-4">
      {!hideViewportToggle ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3 shadow-subtle">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Sparkles className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <span>
              Authenticated Management Preview · Hidden &amp; archived dishes are excluded automatically
            </span>
          </div>
          <div className="inline-flex rounded-lg border bg-background p-1">
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              aria-pressed={viewport === 'mobile'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                viewport === 'mobile'
                  ? 'bg-emeraldDeep text-white'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mobile</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              aria-pressed={viewport === 'desktop'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                viewport === 'desktop'
                  ? 'bg-emeraldDeep text-white'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Desktop</span>
            </button>
          </div>
        </div>
      ) : null}

      <div
        className={cn(
          'mx-auto overflow-hidden rounded-2xl border bg-[#FAF8F5] text-slate-900 shadow-elevated transition-all dark:bg-card dark:text-foreground',
          viewport === 'mobile' ? 'max-w-[400px] border-4 border-slate-900/90' : 'w-full'
        )}
      >
        {/* Branded Cover & Header */}
        <div
          className="relative h-36 w-full bg-emeraldDeep"
          style={
            coverUrl
              ? {
                  backgroundImage: `url(${coverUrl})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }
              : {
                  background: `linear-gradient(135deg, #082C24 0%, ${primaryColor} 100%)`,
                }
          }
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/20" />
          <div className="absolute right-3 top-3 flex items-center gap-2">
            <StatusBadge
              label={isRestaurantOpenNow ? 'Kitchen Open' : 'Currently Closed'}
              tone={isRestaurantOpenNow ? 'success' : 'warning'}
            />
          </div>
          <div className="absolute bottom-3 left-4 right-4 flex items-end gap-3 text-white">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-white/80 bg-white shadow">
              {logoUrl ? (
                <img src={logoUrl} alt={restaurantName} className="h-full w-full object-cover" />
              ) : (
                <span className="font-heading text-lg font-extrabold" style={{ color: primaryColor }}>
                  {restaurantName.slice(0, 2).toUpperCase() || 'RP'}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-heading text-lg font-bold sm:text-xl">{restaurantName}</h2>
              <p className="truncate text-xs text-white/85">
                {tagline || 'Crafted fresh · Scan, customize & enjoy'}
              </p>
            </div>
          </div>
        </div>

        {/* Sticky Search & Category Ribbon */}
        <div className="space-y-3 border-b bg-white/95 p-4 dark:bg-card/95">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes, ingredients..."
                aria-label="Search preview menu"
                className="h-9 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'VEG', label: 'Veg' },
                  { id: 'VEGAN', label: 'Vegan' },
                  { id: 'JAIN', label: 'Jain' },
                  { id: 'GLUTEN_FREE', label: 'GF' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setDietaryFilter(chip.id)}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors',
                    dietaryFilter === chip.id
                      ? 'border-emerald-700 bg-emeraldDeep text-white'
                      : 'bg-background text-muted-foreground hover:text-foreground'
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <nav aria-label="Preview categories" className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('ALL')}
              className={cn(
                'whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                selectedCategoryId === 'ALL'
                  ? 'text-white shadow-subtle'
                  : 'border bg-background text-muted-foreground hover:text-foreground'
              )}
              style={selectedCategoryId === 'ALL' ? { backgroundColor: primaryColor } : undefined}
            >
              All ({customerVisibleItems.length})
            </button>
            {visibleCategories.map((cat) => {
              const count = customerVisibleItems.filter(
                (it) => it.categoryId === cat.id || it.subcategoryId === cat.id
              ).length;
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={cn(
                    'whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                    active
                      ? 'text-white shadow-subtle'
                      : 'border bg-background text-muted-foreground hover:text-foreground'
                  )}
                  style={
                    active
                      ? { backgroundColor: primaryColor }
                      : { borderColor: `${accentColor}60` }
                  }
                >
                  {cat.name} ({count})
                </button>
              );
            })}
          </nav>

          {/* Subcategory pills when a parent with children is selected */}
          {selectedCategoryId !== 'ALL' &&
          (childCategoriesByParent.get(selectedCategoryId)?.length ?? 0) > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-medium text-muted-foreground">Subcategories:</span>
              {childCategoriesByParent.get(selectedCategoryId)!.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(sub.id)}
                  className="rounded-md border bg-muted/50 px-2.5 py-0.5 font-medium hover:bg-muted"
                >
                  {sub.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Dish Cards */}
        <div
          className={cn(
            'grid gap-3.5 p-4',
            viewport === 'desktop' ? 'md:grid-cols-2' : 'grid-cols-1'
          )}
        >
          {filteredItems.length === 0 ? (
            <div className="col-span-full rounded-xl border border-dashed bg-card p-8 text-center">
              <UtensilsCrossed className="mx-auto mb-2 h-7 w-7 text-muted-foreground" />
              <p className="font-heading text-sm font-bold">No matching dishes</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try another category or dietary filter.
              </p>
            </div>
          ) : (
            filteredItems.map((item) => {
              const linkedSchedules = item.scheduleIds
                .map((id) => scheduleMap.get(id))
                .filter((s): s is MenuSchedule => Boolean(s));
              const availableAtTime = isMenuItemAvailableAt(
                item.availabilityStatus,
                linkedSchedules,
                timezone,
                previewTime
              );
              const availableVariants = item.variants.filter((v) => v.isAvailable);
              const minVariantPaise =
                availableVariants.length > 0
                  ? Math.min(...availableVariants.map((v) => v.pricePaise))
                  : null;
              const effectivePrice =
                minVariantPaise ?? item.promoPricePaise ?? item.basePricePaise;
              const primaryImage =
                item.images.find((img) => img.isPrimary)?.signedUrl ??
                item.images[0]?.signedUrl ??
                item.primaryImageUrl;

              return (
                <article
                  key={item.id}
                  className={cn(
                    'flex gap-3.5 rounded-xl border bg-white p-3.5 shadow-subtle transition-colors hover:border-primary/40 dark:bg-card',
                    (!availableAtTime || item.availabilityStatus === 'SOLD_OUT') && 'opacity-70'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => openItemConfigurator(item)}
                    className="flex min-w-0 flex-1 flex-col justify-between text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <DietaryMark tags={item.dietaryTags} />
                        <MenuHighlightBadges
                          isBestseller={item.isBestseller}
                          isChefRecommended={item.isChefRecommended}
                          isFeatured={item.isFeatured}
                        />
                      </div>

                      <h3 className="mt-1.5 font-heading text-base font-bold text-foreground">
                        {item.name}
                      </h3>
                      {item.description ? (
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {item.description}
                        </p>
                      ) : null}

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <DietaryBadgeGroup
                          tags={item.dietaryTags.filter((t) => t !== 'VEG' && t !== 'NON_VEG')}
                          compact
                        />
                        <SpiceLevelBadge spiceLevel={item.spiceLevel} />
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {item.prepTimeMinutes}m
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="font-heading text-sm font-extrabold text-foreground">
                          {minVariantPaise !== null ? 'From ' : ''}
                          {formatCurrencyFromPaise(effectivePrice, currency)}
                        </span>
                        {minVariantPaise === null && item.promoPricePaise !== null ? (
                          <span className="text-xs text-muted-foreground line-through">
                            {formatCurrencyFromPaise(item.basePricePaise, currency)}
                          </span>
                        ) : null}
                      </div>

                      {item.availabilityStatus === 'SOLD_OUT' ? (
                        <MenuAvailabilityBadge status="SOLD_OUT" />
                      ) : !availableAtTime && linkedSchedules.length > 0 ? (
                        <StatusBadge
                          label={`Served ${linkedSchedules[0]!.startTime.slice(0, 5)}–${linkedSchedules[0]!.endTime.slice(0, 5)}`}
                          tone="warning"
                          dot={false}
                        />
                      ) : null}
                    </div>
                  </button>

                  <div className="flex shrink-0 flex-col items-center justify-between gap-2">
                    <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border bg-secondary/40">
                      {primaryImage ? (
                        <img
                          src={primaryImage}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <UtensilsCrossed className="h-7 w-7 text-primary/60" aria-hidden="true" />
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openItemConfigurator(item)}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      {item.variants.length > 0 || item.addonGroupLinks.length > 0
                        ? 'Customize'
                        : 'Inspect'}
                    </Button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Variant & Add-on Interactive Preview Modal */}
      <ResponsiveModal
        open={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={activeItem?.name ?? ''}
        description="Interactive variant & add-on rule preview (management simulation only)"
        footer={
          activeItem ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              <div className="text-left">
                <p className="text-[11px] text-muted-foreground">Calculated Total</p>
                <p className="font-heading text-base font-extrabold text-foreground">
                  {formatCurrencyFromPaise(
                    selectionEvaluation?.totalPricePaise ?? activeItem.basePricePaise,
                    currency
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setActiveItem(null)}>
                  Close
                </Button>
                <Button disabled={!selectionEvaluation?.valid}>
                  {selectionEvaluation?.valid ? 'Selection Valid' : 'Complete Required Choices'}
                </Button>
              </div>
            </div>
          ) : null
        }
      >
        {activeItem ? (
          <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
            {activeItem.description ? (
              <p className="text-xs text-muted-foreground">{activeItem.description}</p>
            ) : null}

            <DietaryBadgeGroup tags={activeItem.dietaryTags} />

            {activeItem.allergens.length > 0 || activeItem.allergenNotes ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <strong>Allergens:</strong>{' '}
                {activeItem.allergens.join(', ') || 'See note'}{' '}
                {activeItem.allergenNotes ? `— ${activeItem.allergenNotes}` : ''}
              </div>
            ) : null}

            {activeItem.variants.filter((v) => v.isAvailable).length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Choose Portion / Size
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {activeItem.variants
                    .filter((v) => v.isAvailable)
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((v) => (
                      <label
                        key={v.id}
                        className={cn(
                          'flex cursor-pointer items-center justify-between rounded-lg border p-2.5 text-xs',
                          selectedVariantId === v.id
                            ? 'border-primary bg-primary/5 font-semibold'
                            : 'bg-background'
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="preview-variant"
                            checked={selectedVariantId === v.id}
                            onChange={() => setSelectedVariantId(v.id)}
                          />
                          {v.name}
                        </span>
                        <span>{formatCurrencyFromPaise(v.pricePaise, currency)}</span>
                      </label>
                    ))}
                </div>
              </div>
            ) : null}

            {activeItemGroups.map((group) => (
              <div key={group.id} className="space-y-2 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-foreground">{group.name}</p>
                  <StatusBadge
                    label={
                      group.effectiveRequired
                        ? `Required (${group.effectiveMin}–${group.effectiveMax})`
                        : `Optional (Max ${group.effectiveMax})`
                    }
                    tone={group.effectiveRequired ? 'warning' : 'neutral'}
                    dot={false}
                  />
                </div>
                <div className="space-y-1.5">
                  {group.addons
                    .filter((a) => !a.deletedAt && a.isAvailable)
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((addon) => {
                      const checked = selectedAddonIds.includes(addon.id);
                      return (
                        <label
                          key={addon.id}
                          className="flex cursor-pointer items-center justify-between rounded-md border bg-background px-2.5 py-2 text-xs"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type={group.effectiveMax === 1 ? 'radio' : 'checkbox'}
                              name={`addon-group-${group.id}`}
                              checked={checked}
                              onChange={() =>
                                toggleAddon(group.id, addon.id, group.effectiveMax)
                              }
                            />
                            <span>{addon.name}</span>
                          </span>
                          <span className="font-semibold text-muted-foreground">
                            +{formatCurrencyFromPaise(addon.pricePaise, currency)}
                          </span>
                        </label>
                      );
                    })}
                </div>
              </div>
            ))}

            {selectionEvaluation && !selectionEvaluation.valid ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">
                {selectionEvaluation.errors.map((err, i) => (
                  <p key={i}>{err}</p>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </ResponsiveModal>
    </div>
  );
}
