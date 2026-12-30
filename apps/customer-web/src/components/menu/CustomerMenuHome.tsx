import * as React from 'react';
import {
  Bell,
  ChefHat,
  Droplets,
  Globe,
  HelpCircle,
  Info,
  LayoutGrid,
  List,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Tag,
  UtensilsCrossed,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  CartRevalidationNotice,
  CustomerCartItem,
  CustomerMenuDisplayStyle,
  CustomerMenuLanguage,
  CustomerOrderingStateResponse,
  CustomerServiceRequestSummary,
  MenuDietaryTag,
  PublicCustomerMenuPayload,
  PublicMenuCategory,
  PublicMenuItem,
  PublicMenuSchedule,
  ServiceRequestType,
} from '@restropilot/types';
import {
  cn,
  formatCurrencyFromPaise,
  isMenuItemAvailableAt,
  resolveLocalizedMenuText,
} from '@restropilot/utils';
import {
  Button,
  DietaryBadgeGroup,
  DietaryMark,
  MenuHighlightBadges,
  SpiceLevelBadge,
  StatusBadge,
  ThemeToggle,
} from '@restropilot/ui';
import { getCustomerUiMessages } from '../../i18n/messages';
import type { MenuSortOrder } from './InfoAndLanguageSheets';

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed || !text) return <>{text}</>;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'ig');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        regex.test(part) ? (
          <mark
            key={idx}
            className="rounded bg-amber-200/80 px-0.5 text-slate-900 dark:bg-amber-400/30 dark:text-amber-100"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export interface CustomerMenuHomeProps {
  menuData: PublicCustomerMenuPayload;
  isRestaurantOpen: boolean;
  isStaleCache: boolean;
  language: CustomerMenuLanguage;
  cartLines: readonly CustomerCartItem[];
  cartNotices: readonly CartRevalidationNotice[];
  cartSubtotalPaise: number;
  cartItemCount: number;
  onRefreshMenu: () => void;
  onOpenLanguageModal: () => void;
  onOpenInfoModal: () => void;
  onOpenFilterModal: () => void;
  onOpenCart: () => void;
  onOpenOrders?: () => void;
  onOpenSessionModal?: () => void;
  trackedOrdersCount?: number;
  orderingState?: CustomerOrderingStateResponse;
  activeServiceRequests?: readonly CustomerServiceRequestSummary[];
  onSendServiceRequest?: (type: ServiceRequestType) => void;
  sendingServiceRequest?: ServiceRequestType | null;
  onSelectDish: (item: PublicMenuItem) => void;
  selectedDietaryTags: readonly MenuDietaryTag[];
  availableOnly: boolean;
  sortOrder: MenuSortOrder;
  onClearAllFilters: () => void;
}

export function CustomerMenuHome({
  menuData,
  isRestaurantOpen,
  isStaleCache,
  language,
  cartLines,
  cartNotices,
  cartSubtotalPaise,
  cartItemCount,
  onRefreshMenu,
  onOpenLanguageModal,
  onOpenInfoModal,
  onOpenFilterModal,
  onOpenCart,
  onOpenOrders,
  onOpenSessionModal,
  trackedOrdersCount = 0,
  orderingState,
  activeServiceRequests = [],
  onSendServiceRequest,
  sendingServiceRequest = null,
  onSelectDish,
  selectedDietaryTags,
  availableOnly,
  sortOrder,
  onClearAllFilters,
}: CustomerMenuHomeProps) {
  const restaurant = menuData.restaurant;
  const table = menuData.table;
  const categories = React.useMemo(() => menuData.categories ?? [], [menuData.categories]);
  const items = React.useMemo(() => menuData.items ?? [], [menuData.items]);
  const schedules = React.useMemo(() => menuData.schedules ?? [], [menuData.schedules]);

  const t = getCustomerUiMessages(language);

  const [rawSearch, setRawSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [selectedParentCategoryId, setSelectedParentCategoryId] = React.useState<string>('ALL');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = React.useState<string>('ALL');
  const [layoutMode, setLayoutMode] = React.useState<CustomerMenuDisplayStyle>(
    restaurant?.displayStyle ?? 'GRID'
  );
  const [assistanceBannerOpen, setAssistanceBannerOpen] = React.useState(false);

  React.useEffect(() => {
    if (restaurant?.displayStyle) {
      setLayoutMode(restaurant.displayStyle);
    }
  }, [restaurant?.displayStyle]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(rawSearch), 200);
    return () => window.clearTimeout(timer);
  }, [rawSearch]);

  const scheduleMap = React.useMemo(
    () => new Map(schedules.map((s) => [s.id, s])),
    [schedules]
  );

  const topCategories = React.useMemo(
    () =>
      categories
        .filter((c) => !c.parentCategoryId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const subCategoriesByParent = React.useMemo(() => {
    const map = new Map<string, PublicMenuCategory[]>();
    for (const c of categories) {
      if (c.parentCategoryId) {
        const list = map.get(c.parentCategoryId) ?? [];
        list.push(c);
        map.set(c.parentCategoryId, list);
      }
    }
    return map;
  }, [categories]);

  const isDishAvailableAtTime = React.useCallback(
    (item: PublicMenuItem) => {
      if (!restaurant) return false;
      const linked = item.scheduleIds
        .map((id) => scheduleMap.get(id))
        .filter((s): s is PublicMenuSchedule => Boolean(s));
      return isMenuItemAvailableAt(item.availabilityStatus, linked, restaurant.timezone);
    },
    [scheduleMap, restaurant]
  );

  const effectiveUnitPaise = (item: PublicMenuItem) => {
    const availableVars = item.variants.filter((v) => v.isAvailable);
    if (availableVars.length > 0) {
      return Math.min(...availableVars.map((v) => v.pricePaise));
    }
    return item.promoPricePaise ?? item.basePricePaise;
  };

  const filteredItems = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = items.filter((item) => {
      if (selectedSubcategoryId !== 'ALL') {
        if (item.subcategoryId !== selectedSubcategoryId) return false;
      } else if (selectedParentCategoryId !== 'ALL') {
        if (
          item.categoryId !== selectedParentCategoryId &&
          item.subcategoryId !== selectedParentCategoryId
        ) {
          return false;
        }
      }

      if (selectedDietaryTags.length > 0) {
        const matchesAllTags = selectedDietaryTags.every((tag) =>
          item.dietaryTags.includes(tag)
        );
        if (!matchesAllTags) return false;
      }

      if (availableOnly && !isDishAvailableAtTime(item)) {
        return false;
      }

      if (q) {
        const lName = resolveLocalizedMenuText(item.name, item.translations, language, 'name');
        const lDesc = resolveLocalizedMenuText(
          item.description,
          item.translations,
          language,
          'description'
        );
        const catObj = categories.find((c) => c.id === item.categoryId);
        const catName = catObj
          ? resolveLocalizedMenuText(catObj.name, catObj.translations, language, 'name')
          : '';
        const haystack = `${item.name} ${item.description ?? ''} ${lName} ${lDesc} ${catName} ${item.allergens.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (sortOrder === 'price_asc') {
      return list.slice().sort((a, b) => effectiveUnitPaise(a) - effectiveUnitPaise(b));
    }
    if (sortOrder === 'price_desc') {
      return list.slice().sort((a, b) => effectiveUnitPaise(b) - effectiveUnitPaise(a));
    }
    return list.slice().sort((a, b) => a.sortOrder - b.sortOrder);
  }, [
    items,
    selectedParentCategoryId,
    selectedSubcategoryId,
    selectedDietaryTags,
    availableOnly,
    debouncedSearch,
    language,
    categories,
    sortOrder,
    isDishAvailableAtTime,
  ]);

  if (!restaurant || !table) return null;

  const isDefaultBrowse =
    debouncedSearch.trim() === '' &&
    selectedParentCategoryId === 'ALL' &&
    selectedDietaryTags.length === 0 &&
    !availableOnly &&
    sortOrder === 'default';

  const featuredItems = items.filter((i) => i.isFeatured && isDishAvailableAtTime(i));
  const bestsellerItems = items.filter((i) => i.isBestseller && isDishAvailableAtTime(i));
  const chefItems = items.filter((i) => i.isChefRecommended && isDishAvailableAtTime(i));

  const activeFiltersCount =
    selectedDietaryTags.length + (availableOnly ? 1 : 0) + (sortOrder !== 'default' ? 1 : 0);

  const assistance = restaurant.assistanceConfig;
  const hasAnyAssistance =
    assistance.allowCallWaiter ||
    assistance.allowRequestWater ||
    assistance.allowRequestAssistance ||
    assistance.allowBillRequest;

  const categorySectionsToRender: PublicMenuCategory[] =
    selectedParentCategoryId === 'ALL'
      ? topCategories
      : topCategories.filter((c) => c.id === selectedParentCategoryId);

  const cartItemQuantityByMenuId = new Map<string, number>();
  for (const line of cartLines) {
    if (line.statusFlag !== 'UNAVAILABLE') {
      cartItemQuantityByMenuId.set(
        line.menuItemId,
        (cartItemQuantityByMenuId.get(line.menuItemId) ?? 0) + line.quantity
      );
    }
  }

  const renderFoodCard = (item: PublicMenuItem) => {
    const lName = resolveLocalizedMenuText(item.name, item.translations, language, 'name');
    const lDesc = resolveLocalizedMenuText(
      item.description,
      item.translations,
      language,
      'description'
    );
    const availableNow = isDishAvailableAtTime(item);
    const unitPaise = effectiveUnitPaise(item);
    const primaryImage =
      item.images.find((img) => img.isPrimary)?.signedUrl ?? item.images[0]?.signedUrl ?? null;
    const inCartQty = cartItemQuantityByMenuId.get(item.id) ?? 0;

    return (
      <article
        key={item.id}
        className={cn(
          'group flex overflow-hidden rounded-2xl border bg-card shadow-subtle transition-all hover:border-primary/40',
          layoutMode === 'LIST' ? 'flex-row gap-3.5 p-3' : 'flex-col',
          layoutMode === 'COMPACT' ? 'flex-row items-center gap-3 p-2.5' : '',
          !availableNow && 'opacity-70'
        )}
      >
        {layoutMode === 'GRID' ? (
          <button
            type="button"
            aria-label={lName}
            onClick={() => onSelectDish(item)}
            className="relative h-40 w-full overflow-hidden bg-muted text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {primaryImage ? (
              <img
                src={primaryImage}
                alt={lName}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="relative flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-amber-500/15 via-card to-emerald-500/15 px-3 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-500">
                  <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="line-clamp-1 font-heading text-xs font-bold text-foreground/80">
                  {lName}
                </span>
              </div>
            )}
            {!availableNow ? (
              <span className="absolute left-2.5 top-2.5 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[11px] font-bold text-white">
                {item.availabilityStatus === 'SOLD_OUT' ? t.soldOut : t.unavailableSchedule}
              </span>
            ) : null}
          </button>
        ) : layoutMode === 'LIST' ? (
          <button
            type="button"
            aria-label={lName}
            onClick={() => onSelectDish(item)}
            className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-muted"
          >
            {primaryImage ? (
              <img
                src={primaryImage}
                alt={lName}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-amber-500/15 via-card to-emerald-500/15 text-amber-500">
                <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-foreground/75">
                  {lName.slice(0, 2)}
                </span>
              </div>
            )}
          </button>
        ) : null}

        <div className={cn('flex min-w-0 flex-1 flex-col justify-between gap-2', layoutMode === 'GRID' ? 'p-3.5' : '')}>
          <button
            type="button"
            onClick={() => onSelectDish(item)}
            className="space-y-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <DietaryMark tags={item.dietaryTags} />
                <SpiceLevelBadge spiceLevel={item.spiceLevel} />
              </div>
              <MenuHighlightBadges
                isBestseller={item.isBestseller}
                isChefRecommended={item.isChefRecommended}
                isFeatured={item.isFeatured}
              />
            </div>

            <h3 className="font-heading text-sm font-bold leading-snug text-foreground sm:text-base">
              <HighlightMatch text={lName} query={debouncedSearch} />
            </h3>

            {lDesc && layoutMode !== 'COMPACT' ? (
              <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                <HighlightMatch text={lDesc} query={debouncedSearch} />
              </p>
            ) : null}

            {layoutMode !== 'COMPACT' ? (
              <DietaryBadgeGroup tags={item.dietaryTags} />
            ) : null}
          </button>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div>
              {item.promoPricePaise !== null && item.variants.length === 0 ? (
                <div className="flex items-center gap-1.5">
                  <span className="font-heading text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                    {formatCurrencyFromPaise(item.promoPricePaise, restaurant.currency)}
                  </span>
                  <span className="text-xs text-muted-foreground line-through">
                    {formatCurrencyFromPaise(item.basePricePaise, restaurant.currency)}
                  </span>
                </div>
              ) : (
                <span className="font-heading text-sm font-extrabold text-foreground">
                  {item.variants.length > 0 ? 'From ' : ''}
                  {formatCurrencyFromPaise(unitPaise, restaurant.currency)}
                </span>
              )}
            </div>

            <Button
              type="button"
              size="sm"
              disabled={!availableNow}
              onClick={() => onSelectDish(item)}
              className="min-h-[36px] rounded-xl text-xs font-bold text-white"
              style={availableNow ? { backgroundColor: restaurant.primaryColor } : undefined}
            >
              {availableNow ? (
                inCartQty > 0 ? (
                  <span>In Cart ({inCartQty})</span>
                ) : (
                  <>
                    <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.addToCart}</span>
                  </>
                )
              ) : (
                <span>{t.soldOut}</span>
              )}
            </Button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="orbit-surface min-h-screen bg-background pb-28 text-foreground">
      {/* Restaurant Hero / Header */}
      <header
        className="relative overflow-hidden text-white"
        style={
          restaurant.coverUrl
            ? {
                backgroundImage: `url(${restaurant.coverUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : {
                background: `linear-gradient(135deg, #090E1A 0%, ${restaurant.primaryColor} 100%)`,
              }
        }
      >
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/45 to-black/75" />
        <div className="relative z-10 mx-auto max-w-5xl px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                {table.displayName}
                {table.sectionName ? ` · ${table.sectionName}` : ''}
              </span>
              <StatusBadge
                label={isRestaurantOpen ? t.openNow : t.closedNow}
                tone={isRestaurantOpen ? 'success' : 'warning'}
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(orderingState?.status === 'AUTHORIZED' || trackedOrdersCount > 0) && onOpenOrders ? (
                <button
                  type="button"
                  onClick={onOpenOrders}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/20 px-3 text-xs font-bold text-white backdrop-blur-sm hover:bg-white/30"
                >
                  <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.myOrdersTitle}{trackedOrdersCount > 0 ? ` (${trackedOrdersCount})` : ''}</span>
                </button>
              ) : null}
              {restaurant.supportedLanguages.length > 1 ? (
                <button
                  type="button"
                  onClick={onOpenLanguageModal}
                  aria-label={t.languageLabel}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-black/35 px-3 text-xs font-semibold text-white shadow-sm backdrop-blur-md transition-colors hover:bg-black/50"
                >
                  <Globe className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  <span>{t.languageName}</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={onOpenInfoModal}
                aria-label={t.restaurantInfo}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm hover:bg-white/25"
              >
                <Info className="h-4 w-4" aria-hidden="true" />
              </button>
              <ThemeToggle />
            </div>
          </div>

          <div className="mt-4 flex items-end gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/80 bg-white shadow">
              {restaurant.logoUrl ? (
                <img
                  src={restaurant.logoUrl}
                  alt={restaurant.publicName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span
                  className="font-heading text-lg font-extrabold"
                  style={{ color: restaurant.primaryColor }}
                >
                  {restaurant.publicName.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-heading text-xl font-extrabold sm:text-2xl">
                {restaurant.publicName}
              </h1>
              {restaurant.tagline ? (
                <p className="truncate text-xs text-white/85 sm:text-sm">{restaurant.tagline}</p>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {/* Stale Offline Cache Warning Banner */}
      {isStaleCache ? (
        <div className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-medium">
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t.staleMenuBanner}
            </span>
            <button
              type="button"
              onClick={onRefreshMenu}
              className="shrink-0 font-bold underline"
            >
              {t.retryAction}
            </button>
          </div>
        </div>
      ) : null}

      {/* Restaurant-Configured Promotional Banner Only */}
      {restaurant.promotionalBannerEnabled && restaurant.promotionalBannerText ? (
        <div
          className="border-b px-4 py-2 text-center text-xs font-semibold text-white"
          style={{ backgroundColor: restaurant.accentColor }}
        >
          <div className="mx-auto flex max-w-5xl items-center justify-center gap-1.5">
            <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{restaurant.promotionalBannerText}</span>
          </div>
        </div>
      ) : null}

      {/* Sticky Search, Filters & Category Navigation */}
      <div className="sticky top-0 z-20 border-b border-border/80 bg-background/95 backdrop-blur-md">
        <div className="mx-auto max-w-5xl space-y-2.5 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={rawSearch}
                onChange={(e) => setRawSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="h-10 w-full rounded-xl border bg-card pl-9 pr-8 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {rawSearch ? (
                <button
                  type="button"
                  onClick={() => {
                    setRawSearch('');
                    setDebouncedSearch('');
                  }}
                  aria-label={t.clearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={onOpenFilterModal}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border bg-card px-3 text-xs font-semibold hover:border-primary"
            >
              <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="hidden sm:inline">{t.dietaryFilters}</span>
              {activeFiltersCount > 0 ? (
                <span className="rounded-full bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary-foreground">
                  {activeFiltersCount}
                </span>
              ) : null}
            </button>

            <div className="hidden rounded-xl border bg-card p-1 sm:inline-flex">
              <button
                type="button"
                onClick={() => setLayoutMode('GRID')}
                aria-label="Grid view"
                className={`rounded-lg p-1.5 ${layoutMode === 'GRID' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('LIST')}
                aria-label="List view"
                className={`rounded-lg p-1.5 ${layoutMode === 'LIST' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Horizontal Scrollable Category Tabs */}
          <nav aria-label="Menu categories" className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => {
                setSelectedParentCategoryId('ALL');
                setSelectedSubcategoryId('ALL');
              }}
              className={cn(
                'inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all',
                selectedParentCategoryId === 'ALL'
                  ? 'text-white shadow-sm'
                  : 'border bg-card text-muted-foreground hover:text-foreground'
              )}
              style={
                selectedParentCategoryId === 'ALL'
                  ? { backgroundColor: restaurant.primaryColor }
                  : undefined
              }
            >
              <span>{t.allCategories}</span>
            </button>

            {topCategories.map((cat) => {
              const catName = resolveLocalizedMenuText(
                cat.name,
                cat.translations,
                language,
                'name'
              );
              const active = selectedParentCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedParentCategoryId(cat.id);
                    setSelectedSubcategoryId('ALL');
                  }}
                  className={cn(
                    'inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all',
                    active
                      ? 'text-white shadow-sm'
                      : 'border bg-card text-muted-foreground hover:text-foreground'
                  )}
                  style={active ? { backgroundColor: restaurant.primaryColor } : undefined}
                >
                  {cat.imageUrl ? (
                    <img
                      src={cat.imageUrl}
                      alt=""
                      loading="lazy"
                      className="h-4 w-4 rounded-full object-cover"
                    />
                  ) : null}
                  <span>{catName}</span>
                </button>
              );
            })}
          </nav>

          {/* Nested Subcategory Chips */}
          {selectedParentCategoryId !== 'ALL' &&
          (subCategoriesByParent.get(selectedParentCategoryId)?.length ?? 0) > 0 ? (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSelectedSubcategoryId('ALL')}
                className={`shrink-0 rounded-lg px-2.5 py-1 font-semibold ${
                  selectedSubcategoryId === 'ALL'
                    ? 'bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200'
                    : 'border bg-card text-muted-foreground'
                }`}
              >
                All
              </button>
              {subCategoriesByParent.get(selectedParentCategoryId)!.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedSubcategoryId(sub.id)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 font-semibold ${
                    selectedSubcategoryId === sub.id
                      ? 'bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200'
                      : 'border bg-card text-muted-foreground'
                  }`}
                >
                  {resolveLocalizedMenuText(sub.name, sub.translations, language, 'name')}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-5 sm:px-6">
        {/* Configurable Customer Assistance & Session Strip */}
        {hasAnyAssistance ? (
          <div className="rounded-2xl border bg-card p-3 shadow-subtle space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
                {([
                  { enabled: assistance.allowCallWaiter, type: 'CALL_WAITER' as const, label: t.callWaiter, Icon: Bell },
                  { enabled: assistance.allowRequestWater, type: 'REQUEST_WATER' as const, label: t.requestWater, Icon: Droplets },
                  { enabled: assistance.allowRequestAssistance, type: 'REQUEST_ASSISTANCE' as const, label: t.requestAssistance, Icon: HelpCircle },
                  { enabled: assistance.allowBillRequest, type: 'REQUEST_BILL' as const, label: t.requestBill, Icon: Receipt },
                ]).filter((x) => x.enabled).map(({ type, label, Icon }) => {
                  const openReq = activeServiceRequests.find(
                    (r) => r.requestType === type && (r.status === 'PENDING' || r.status === 'ACKNOWLEDGED')
                  );
                  const isBusy = sendingServiceRequest === type;
                  const canLiveRequest =
                    Boolean(onSendServiceRequest) && orderingState?.status !== 'ORDERING_DISABLED';
                  return (
                    <button
                      key={type}
                      type="button"
                      disabled={!canLiveRequest || Boolean(openReq) || isBusy}
                      onClick={() => onSendServiceRequest?.(type)}
                      className={cn(
                        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors',
                        openReq
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : canLiveRequest
                            ? 'bg-background text-foreground hover:border-primary'
                            : 'bg-muted/40 text-muted-foreground opacity-80'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{openReq ? `${label} (${openReq.status})` : isBusy ? '...' : label}</span>
                    </button>
                  );
                })}
              </div>
              {orderingState?.status === 'AUTHORIZED' ? (
                <StatusBadge label={`Session ${orderingState.sessionCode ?? 'Active'}`} tone="emerald" />
              ) : orderingState?.status === 'ORDERING_DISABLED' || !orderingState ? (
                <button
                  type="button"
                  onClick={() => setAssistanceBannerOpen((prev) => !prev)}
                  className="text-[11px] font-semibold text-muted-foreground underline"
                >
                  Browse-only mode
                </button>
              ) : onOpenSessionModal ? (
                <button
                  type="button"
                  onClick={onOpenSessionModal}
                  className="text-[11px] font-semibold text-primary underline"
                >
                  {t.authorizeToOrder}
                </button>
              ) : null}
            </div>
            {assistanceBannerOpen ? (
              <p className="text-[11px] text-muted-foreground">{t.assistancePendingNote}</p>
            ) : null}
          </div>
        ) : null}

        {/* Curated Featured / Bestsellers / Chef's Recommendations */}
        {isDefaultBrowse && restaurant.showFeaturedSection && featuredItems.length > 0 ? (
          <section aria-label={t.featuredTitle} className="space-y-2.5">
            <h2 className="flex items-center gap-2 font-heading text-base font-extrabold sm:text-lg">
              <Sparkles className="h-4 w-4 text-amber-500" aria-hidden="true" />
              {t.featuredTitle}
            </h2>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredItems.slice(0, 6).map(renderFoodCard)}
            </div>
          </section>
        ) : null}

        {isDefaultBrowse && restaurant.showBestsellersSection && bestsellerItems.length > 0 ? (
          <section aria-label={t.bestsellersTitle} className="space-y-2.5">
            <h2 className="font-heading text-base font-extrabold sm:text-lg">
              {t.bestsellersTitle}
            </h2>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {bestsellerItems.slice(0, 6).map(renderFoodCard)}
            </div>
          </section>
        ) : null}

        {isDefaultBrowse && restaurant.showChefRecommendedSection && chefItems.length > 0 ? (
          <section aria-label={t.chefRecommendedTitle} className="space-y-2.5">
            <h2 className="flex items-center gap-2 font-heading text-base font-extrabold sm:text-lg">
              <ChefHat className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              {t.chefRecommendedTitle}
            </h2>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {chefItems.slice(0, 6).map(renderFoodCard)}
            </div>
          </section>
        ) : null}

        {/* Filtered Search / Category Catalog */}
        {filteredItems.length === 0 ? (
          <div className="rounded-3xl border border-dashed bg-card p-10 text-center space-y-3">
            <UtensilsCrossed className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <h2 className="font-heading text-base font-bold">{t.noResultsTitle}</h2>
            <p className="text-xs text-muted-foreground">{t.noResultsDesc}</p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setRawSearch('');
                setDebouncedSearch('');
                setSelectedParentCategoryId('ALL');
                setSelectedSubcategoryId('ALL');
                onClearAllFilters();
              }}
            >
              {t.clearSearch}
            </Button>
          </div>
        ) : debouncedSearch.trim() !== '' || activeFiltersCount > 0 ? (
          <section aria-label="Search and filter results" className="space-y-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{filteredItems.length} dish(es) found</span>
              <button
                type="button"
                onClick={() => {
                  setRawSearch('');
                  setDebouncedSearch('');
                  onClearAllFilters();
                }}
                className="font-semibold text-primary hover:underline"
              >
                {t.clearSearch}
              </button>
            </div>
            <div
              className={cn(
                'grid gap-3.5',
                layoutMode === 'GRID'
                  ? 'sm:grid-cols-2 lg:grid-cols-3'
                  : layoutMode === 'LIST'
                    ? 'md:grid-cols-2'
                    : 'grid-cols-1'
              )}
            >
              {filteredItems.map(renderFoodCard)}
            </div>
          </section>
        ) : (
          <div className="space-y-7">
            {categorySectionsToRender.map((cat) => {
              const catItems = filteredItems.filter(
                (i) => i.categoryId === cat.id || i.subcategoryId === cat.id
              );
              const catName = resolveLocalizedMenuText(
                cat.name,
                cat.translations,
                language,
                'name'
              );
              const catDesc = resolveLocalizedMenuText(
                cat.description,
                cat.translations,
                language,
                'description'
              );
              return (
                <section key={cat.id} id={`menu-cat-${cat.id}`} className="space-y-3 scroll-mt-32">
                  <div className="border-b pb-2">
                    <h2 className="font-heading text-lg font-extrabold text-foreground">
                      {catName}
                    </h2>
                    {catDesc ? (
                      <p className="text-xs text-muted-foreground">{catDesc}</p>
                    ) : null}
                  </div>
                  {catItems.length === 0 ? (
                    <div className="rounded-xl border border-dashed bg-card/50 p-5 text-center text-xs text-muted-foreground">
                      No dishes currently listed in {catName}.
                    </div>
                  ) : (
                    <div
                      className={cn(
                        'grid gap-3.5',
                        layoutMode === 'GRID'
                          ? 'sm:grid-cols-2 lg:grid-cols-3'
                          : layoutMode === 'LIST'
                            ? 'md:grid-cols-2'
                            : 'grid-cols-1'
                      )}
                    >
                      {catItems.map(renderFoodCard)}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>

      {/* Sticky Floating Cart Summary Bar */}
      {(cartLines.length > 0 || cartNotices.length > 0) ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 py-3 pb-safe shadow-elevated backdrop-blur-md">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                {cartItemCount} {t.itemsCountLabel}
                {cartNotices.length > 0 ? ' · Cart alerts' : ''}
              </p>
              <p className="font-heading text-base font-extrabold text-foreground">
                {formatCurrencyFromPaise(cartSubtotalPaise, restaurant.currency)}
              </p>
            </div>
            <Button
              type="button"
              onClick={onOpenCart}
              className="min-h-[44px] rounded-2xl px-5 font-bold text-white shadow"
              style={{ backgroundColor: restaurant.primaryColor }}
            >
              <ShoppingBag className="mr-2 h-4 w-4" aria-hidden="true" />
              {t.yourCart}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
