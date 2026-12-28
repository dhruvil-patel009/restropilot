import * as React from 'react';
import {
  Archive,
  CheckSquare,
  Copy,
  Edit3,
  FolderTree,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  MENU_DIETARY_TAGS,
  MENU_ITEM_AVAILABILITY_STATUSES,
  MENU_SPICE_LEVELS,
  type MenuDietaryTag,
  type MenuItem,
  type MenuItemAvailabilityStatus,
  type MenuSpiceLevel,
} from '@restropilot/types';
import { cn, formatCurrencyFromPaise } from '@restropilot/utils';
import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  DataTable,
  DietaryBadgeGroup,
  DietaryMark,
  EmptyState,
  ErrorState,
  MenuAvailabilityBadge,
  MenuHighlightBadges,
  SkeletonLoader,
  SpiceLevelBadge,
  StatCard,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { MenuStudioHeader } from '../../components/menu/MenuStudioHeader';
import { useDebouncedValue, useMenuMutations, useMenuStudioBundle } from '../../hooks/useMenuData';

const PAGE_SIZE = 12;

type SortKey = 'sort_order' | 'name_asc' | 'price_asc' | 'price_desc' | 'updated_desc';

export function MenuDashboardPage() {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canManage = hasPermission(permissions, 'menu.manage');

  const { data, isLoading, error, refetch } = useMenuStudioBundle();
  const mutations = useMenuMutations();

  const [viewMode, setViewMode] = React.useState<'grid' | 'table'>('grid');
  const [searchInput, setSearchInput] = React.useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 250);

  const [categoryFilter, setCategoryFilter] = React.useState<string>('ALL');
  const [dietaryFilter, setDietaryFilter] = React.useState<MenuDietaryTag | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<
    MenuItemAvailabilityStatus | 'ACTIVE_ALL'
  >('ACTIVE_ALL');
  const [spiceFilter, setSpiceFilter] = React.useState<MenuSpiceLevel | 'ALL'>('ALL');
  const [highlightFilter, setHighlightFilter] = React.useState<
    'ALL' | 'BESTSELLER' | 'CHEF' | 'FEATURED'
  >('ALL');
  const [sortBy, setSortBy] = React.useState<SortKey>('sort_order');
  const [page, setPage] = React.useState(1);

  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [confirmArchiveIds, setConfirmArchiveIds] = React.useState<string[] | null>(null);
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  React.useEffect(() => {
    setPage(1);
  }, [
    debouncedSearch,
    categoryFilter,
    dietaryFilter,
    statusFilter,
    spiceFilter,
    highlightFilter,
    sortBy,
  ]);

  const categoriesById = React.useMemo(
    () => new Map((data?.categories ?? []).map((c) => [c.id, c])),
    [data?.categories]
  );

  const activeCategories = React.useMemo(
    () =>
      (data?.categories ?? [])
        .filter((c) => !c.deletedAt && c.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [data?.categories]
  );

  const topLevelCategories = React.useMemo(
    () => activeCategories.filter((c) => !c.parentCategoryId),
    [activeCategories]
  );

  const kpis = React.useMemo(() => {
    const allItems = data?.items ?? [];
    const nonArchived = allItems.filter((i) => !i.deletedAt && i.availabilityStatus !== 'ARCHIVED');
    return {
      totalItems: nonArchived.length,
      activeCategories: activeCategories.length,
      availableItems: nonArchived.filter((i) => i.availabilityStatus === 'AVAILABLE').length,
      soldOutItems: nonArchived.filter((i) => i.availabilityStatus === 'SOLD_OUT').length,
    };
  }, [data?.items, activeCategories.length]);

  const filteredItems = React.useMemo(() => {
    const list = (data?.items ?? []).filter((item) => {
      if (statusFilter === 'ACTIVE_ALL') {
        if (item.deletedAt || item.availabilityStatus === 'ARCHIVED') return false;
      } else if (item.availabilityStatus !== statusFilter) {
        return false;
      }

      if (categoryFilter !== 'ALL') {
        if (item.categoryId !== categoryFilter && item.subcategoryId !== categoryFilter) {
          return false;
        }
      }

      if (dietaryFilter !== 'ALL' && !item.dietaryTags.includes(dietaryFilter)) {
        return false;
      }

      if (spiceFilter !== 'ALL' && item.spiceLevel !== spiceFilter) {
        return false;
      }

      if (highlightFilter === 'BESTSELLER' && !item.isBestseller) return false;
      if (highlightFilter === 'CHEF' && !item.isChefRecommended) return false;
      if (highlightFilter === 'FEATURED' && !item.isFeatured) return false;

      if (debouncedSearch.trim()) {
        const q = debouncedSearch.trim().toLowerCase();
        const catName = categoriesById.get(item.categoryId)?.name ?? '';
        const hay = `${item.name} ${item.slug} ${item.description ?? ''} ${catName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.slice().sort((a, b) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'price_asc') {
        return (a.promoPricePaise ?? a.basePricePaise) - (b.promoPricePaise ?? b.basePricePaise);
      }
      if (sortBy === 'price_desc') {
        return (b.promoPricePaise ?? b.basePricePaise) - (a.promoPricePaise ?? a.basePricePaise);
      }
      if (sortBy === 'updated_desc') {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      return a.sortOrder - b.sortOrder;
    });
  }, [
    data?.items,
    statusFilter,
    categoryFilter,
    dietaryFilter,
    spiceFilter,
    highlightFilter,
    debouncedSearch,
    categoriesById,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const pagedItems = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, page]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonLoader lines={3} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonLoader lines={2} />
          <SkeletonLoader lines={2} />
          <SkeletonLoader lines={2} />
          <SkeletonLoader lines={2} />
        </div>
        <SkeletonLoader lines={8} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Menu Studio"
        description={error instanceof Error ? error.message : 'Check workspace permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkStatus = async (status: MenuItemAvailabilityStatus) => {
    if (selectedIds.length === 0) return;
    try {
      await mutations.bulkAvailability.mutateAsync({ itemIds: selectedIds, status });
      setToast({
        title: 'Menu updated',
        desc: `Updated ${selectedIds.length} item(s) to ${status.replace('_', ' ')}.`,
        tone: 'success',
      });
      setSelectedIds([]);
    } catch (err) {
      setToast({
        title: 'Bulk update failed',
        desc: err instanceof Error ? err.message : 'Unable to update selected items.',
        tone: 'error',
      });
    }
  };

  const handleQuickStatus = async (item: MenuItem, nextStatus: MenuItemAvailabilityStatus) => {
    try {
      await mutations.bulkAvailability.mutateAsync({ itemIds: [item.id], status: nextStatus });
      setToast({
        title: `${item.name} updated`,
        desc: `Availability set to ${nextStatus.replace('_', ' ')}.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Status update failed',
        desc: err instanceof Error ? err.message : 'Unable to update status.',
        tone: 'error',
      });
    }
  };

  const handleDuplicate = async (item: MenuItem) => {
    try {
      const res = await mutations.duplicateItem.mutateAsync(item.id);
      setToast({
        title: 'Dish duplicated',
        desc: `Created "${item.name} (Copy)" as Hidden draft.`,
        tone: 'success',
      });
      navigate(`/menu/items/${res.id}`);
    } catch (err) {
      setToast({
        title: 'Duplicate failed',
        desc: err instanceof Error ? err.message : 'Could not duplicate dish.',
        tone: 'error',
      });
    }
  };

  const handleSeedStarters = async () => {
    try {
      const count = await mutations.seedStarterCategories.mutateAsync();
      setToast({
        title: 'Starter categories added',
        desc: `Created ${count} curated categories ready for your menu.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Could not add starter categories',
        desc: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  };

  const currency = data.restaurant.currency;

  return (
    <div className="space-y-6">
      <MenuStudioHeader
        restaurantName={data.restaurant.name}
        title="Menu Management Studio"
        description="Curate categories, dishes, pricing, variants, add-ons, photography, and service schedules."
        badgeLabel={`${kpis.totalItems} Dishes`}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/inventory/recipes')}
          >
            <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
            <span>Recipe Studio</span>
          </Button>
        }
      />

      {/* KPI Cards */}
      <section aria-label="Menu KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Menu Items"
          value={String(kpis.totalItems)}
          hint="Active & hidden catalog items"
          icon={<UtensilsCrossed className="h-5 w-5" />}
        />
        <StatCard
          title="Active Categories"
          value={String(kpis.activeCategories)}
          deltaTone="positive"
          hint="Categories & subcategories"
          icon={<FolderTree className="h-5 w-5" />}
        />
        <StatCard
          title="Available Items"
          value={String(kpis.availableItems)}
          delta={kpis.totalItems > 0 ? `${Math.round((kpis.availableItems / kpis.totalItems) * 100)}% live` : '0%'}
          deltaTone="positive"
          hint="Visible & orderable"
          icon={<Sparkles className="h-5 w-5" />}
        />
        <StatCard
          title="Sold-Out Items"
          value={String(kpis.soldOutItems)}
          delta={kpis.soldOutItems > 0 ? 'Needs restock' : 'All stocked'}
          deltaTone={kpis.soldOutItems > 0 ? 'warning' : 'positive'}
          hint="Temporarily out of stock"
          icon={<XCircle className="h-5 w-5" />}
        />
      </section>

      {/* Quick Category Navigation */}
      {topLevelCategories.length > 0 ? (
        <section
          aria-label="Quick category navigation"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={cn(
              'whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
              categoryFilter === 'ALL'
                ? 'border-emeraldDeep bg-emeraldDeep text-white'
                : 'bg-card text-muted-foreground hover:text-foreground'
            )}
          >
            All Categories ({kpis.totalItems})
          </button>
          {topLevelCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={cn(
                'whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                categoryFilter === cat.id
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:text-foreground'
              )}
            >
              {cat.name} ({cat.itemCount ?? 0})
            </button>
          ))}
        </section>
      ) : null}

      {/* Search, Filters & View Switcher */}
      <Card className="shadow-subtle">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search dishes, slugs, descriptions, or categories..."
                aria-label="Search menu items"
                className="h-9 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg border bg-background p-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold',
                  viewMode === 'grid' ? 'bg-emeraldDeep text-white' : 'text-muted-foreground'
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                aria-pressed={viewMode === 'table'}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold',
                  viewMode === 'table' ? 'bg-emeraldDeep text-white' : 'text-muted-foreground'
                )}
              >
                <List className="h-3.5 w-3.5" />
                <span>Table</span>
              </button>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <select
              aria-label="Filter by availability"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as MenuItemAvailabilityStatus | 'ACTIVE_ALL')
              }
              className="h-9 rounded-md border bg-background px-2.5 text-xs font-medium"
            >
              <option value="ACTIVE_ALL">Status: Active Catalog</option>
              {MENU_ITEM_AVAILABILITY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.replace('_', ' ')}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by dietary tag"
              value={dietaryFilter}
              onChange={(e) => setDietaryFilter(e.target.value as MenuDietaryTag | 'ALL')}
              className="h-9 rounded-md border bg-background px-2.5 text-xs font-medium"
            >
              <option value="ALL">Dietary: All</option>
              {MENU_DIETARY_TAGS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag.replace('_', ' ')}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by spice level"
              value={spiceFilter}
              onChange={(e) => setSpiceFilter(e.target.value as MenuSpiceLevel | 'ALL')}
              className="h-9 rounded-md border bg-background px-2.5 text-xs font-medium"
            >
              <option value="ALL">Spice: Any</option>
              {MENU_SPICE_LEVELS.map((sp) => (
                <option key={sp} value={sp}>
                  {sp.replace('_', ' ')}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by highlight"
              value={highlightFilter}
              onChange={(e) =>
                setHighlightFilter(e.target.value as 'ALL' | 'BESTSELLER' | 'CHEF' | 'FEATURED')
              }
              className="h-9 rounded-md border bg-background px-2.5 text-xs font-medium"
            >
              <option value="ALL">Highlights: All</option>
              <option value="BESTSELLER">Bestsellers Only</option>
              <option value="CHEF">Chef&apos;s Picks</option>
              <option value="FEATURED">Featured Dishes</option>
            </select>

            <select
              aria-label="Sort menu items"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-9 rounded-md border bg-background px-2.5 text-xs font-medium"
            >
              <option value="sort_order">Sort: Display Order</option>
              <option value="name_asc">Sort: Name (A–Z)</option>
              <option value="price_asc">Sort: Price (Low → High)</option>
              <option value="price_desc">Sort: Price (High → Low)</option>
              <option value="updated_desc">Sort: Recently Updated</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Bulk Action Bar */}
      {canManage && selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-emeraldDeep px-4 py-3 text-white shadow-elevated">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <CheckSquare className="h-4 w-4 text-primary-accent" />
            <span>{selectedIds.length} dish(es) selected</span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="ml-2 underline opacity-80 hover:opacity-100"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={mutations.bulkAvailability.isPending}
              onClick={() => void handleBulkStatus('AVAILABLE')}
            >
              Mark Available
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-amber-400/50 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30"
              disabled={mutations.bulkAvailability.isPending}
              onClick={() => void handleBulkStatus('SOLD_OUT')}
            >
              Mark Sold Out
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-white/25 bg-white/10 text-white hover:bg-white/20"
              disabled={mutations.bulkAvailability.isPending}
              onClick={() => void handleBulkStatus('HIDDEN')}
            >
              Hide
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={mutations.bulkAvailability.isPending}
              onClick={() => setConfirmArchiveIds(selectedIds)}
            >
              Archive Selected
            </Button>
          </div>
        </div>
      ) : null}

      {/* Empty States */}
      {data.categories.filter((c) => !c.deletedAt).length === 0 ? (
        <EmptyState
          title="Set up your menu categories first"
          description="Create categories like Starters, Main Course, Gujarati Thali, Pizza, or Beverages — or import our 10 curated starter categories with one click."
          action={
            canManage ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  disabled={mutations.seedStarterCategories.isPending}
                  onClick={() => void handleSeedStarters()}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {mutations.seedStarterCategories.isPending
                      ? 'Adding Starter Categories...'
                      : 'Load 10 Starter Categories'}
                  </span>
                </Button>
                <Button variant="outline" onClick={() => navigate('/menu/categories')}>
                  Manage Categories Manually
                </Button>
              </div>
            ) : undefined
          }
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title="No dishes match your filters"
          description="Try clearing search or filter selections, or add a new dish to your restaurant menu."
          action={
            canManage ? (
              <Button onClick={() => navigate('/menu/items/new')}>
                <Plus className="h-4 w-4" />
                <span>Add Menu Item</span>
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {pagedItems.map((item) => {
            const cat = categoriesById.get(item.categoryId);
            const subcat = item.subcategoryId ? categoriesById.get(item.subcategoryId) : null;
            const selected = selectedIds.includes(item.id);

            return (
              <Card
                key={item.id}
                className={cn(
                  'orbit-card-interactive group flex flex-col overflow-hidden rounded-2xl shadow-subtle',
                  selected && 'ring-2 ring-primary shadow-glow'
                )}
              >
                <div className="relative flex gap-3.5 p-4">
                  {canManage ? (
                    <input
                      type="checkbox"
                      aria-label={`Select ${item.name}`}
                      checked={selected}
                      onChange={() => toggleSelect(item.id)}
                      className="mt-1 h-4 w-4 shrink-0 accent-primary"
                    />
                  ) : null}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DietaryMark tags={item.dietaryTags} />
                      <MenuAvailabilityBadge status={item.availabilityStatus} />
                      <MenuHighlightBadges
                        isBestseller={item.isBestseller}
                        isChefRecommended={item.isChefRecommended}
                        isFeatured={item.isFeatured}
                      />
                    </div>

                    <h3 className="truncate font-heading text-base font-bold text-foreground">
                      {item.name}
                    </h3>
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {cat?.name ?? 'Uncategorized'}
                      {subcat ? ` › ${subcat.name}` : ''} · /{item.slug}
                    </p>
                    {item.description ? (
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {item.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border bg-muted/40">
                    {item.primaryImageUrl ? (
                      <img
                        src={item.primaryImageUrl}
                        alt={item.name}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                        <UtensilsCrossed className="h-6 w-6 opacity-50" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-auto space-y-2.5 border-t bg-muted/20 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-heading text-base font-extrabold text-foreground">
                        {formatCurrencyFromPaise(
                          item.promoPricePaise ?? item.basePricePaise,
                          currency
                        )}
                      </span>
                      {item.promoPricePaise !== null ? (
                        <span className="text-xs text-muted-foreground line-through">
                          {formatCurrencyFromPaise(item.basePricePaise, currency)}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      {item.variants.length > 0 ? (
                        <StatusBadge label={`${item.variants.length} Variants`} tone="info" dot={false} />
                      ) : null}
                      {item.addonGroupLinks.length > 0 ? (
                        <StatusBadge
                          label={`${item.addonGroupLinks.length} Add-on Grps`}
                          tone="neutral"
                          dot={false}
                        />
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <DietaryBadgeGroup
                      tags={item.dietaryTags.filter((t) => t !== 'VEG' && t !== 'NON_VEG')}
                      compact
                    />
                    <SpiceLevelBadge spiceLevel={item.spiceLevel} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {canManage ? (
                      <select
                        aria-label={`Availability for ${item.name}`}
                        value={item.availabilityStatus}
                        disabled={mutations.bulkAvailability.isPending}
                        onChange={(e) => {
                          const val = e.target.value as MenuItemAvailabilityStatus;
                          if (val === 'ARCHIVED') {
                            setConfirmArchiveIds([item.id]);
                          } else {
                            void handleQuickStatus(item, val);
                          }
                        }}
                        className="h-8 rounded-md border bg-card px-2 text-xs font-semibold"
                      >
                        <option value="AVAILABLE">Available</option>
                        <option value="SOLD_OUT">Sold Out</option>
                        <option value="HIDDEN">Hidden</option>
                        <option value="ARCHIVED">Archived</option>
                      </select>
                    ) : (
                      <span className="text-xs text-muted-foreground">Prep: {item.prepTimeMinutes}m</span>
                    )}

                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/menu/items/${item.id}`)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{canManage ? 'Edit' : 'View'}</span>
                      </Button>
                      {canManage ? (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Duplicate dish"
                            disabled={mutations.duplicateItem.isPending}
                            onClick={() => void handleDuplicate(item)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          {item.deletedAt || item.availabilityStatus === 'ARCHIVED' ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Restore dish"
                              onClick={() => void handleQuickStatus(item, 'AVAILABLE')}
                            >
                              <RotateCcw className="h-3.5 w-3.5 text-primary" />
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Archive dish"
                              onClick={() => setConfirmArchiveIds([item.id])}
                            >
                              <Archive className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          )}
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <DataTable<MenuItem>
          rows={pagedItems}
          rowKey={(r) => r.id}
          columns={[
            ...(canManage
              ? [
                  {
                    key: 'select',
                    header: 'Sel',
                    render: (r: MenuItem) => (
                      <input
                        type="checkbox"
                        aria-label={`Select ${r.name}`}
                        checked={selectedIds.includes(r.id)}
                        onChange={() => toggleSelect(r.id)}
                        className="h-4 w-4 accent-primary"
                      />
                    ),
                  },
                ]
              : []),
            {
              key: 'dish',
              header: 'Dish',
              render: (r) => (
                <div className="flex items-center gap-3">
                  <DietaryMark tags={r.dietaryTags} />
                  <div>
                    <p className="font-semibold text-foreground">{r.name}</p>
                    <p className="text-[11px] text-muted-foreground">/{r.slug}</p>
                  </div>
                </div>
              ),
            },
            {
              key: 'category',
              header: 'Category',
              render: (r) => {
                const cat = categoriesById.get(r.categoryId)?.name ?? '—';
                const sub = r.subcategoryId ? categoriesById.get(r.subcategoryId)?.name : null;
                return (
                  <span className="text-xs">
                    {cat}
                    {sub ? ` › ${sub}` : ''}
                  </span>
                );
              },
            },
            {
              key: 'price',
              header: 'Price',
              align: 'right',
              render: (r) => (
                <div className="text-right">
                  <span className="font-semibold">
                    {formatCurrencyFromPaise(r.promoPricePaise ?? r.basePricePaise, currency)}
                  </span>
                  {r.variants.length > 0 ? (
                    <p className="text-[10px] text-muted-foreground">
                      <Tag className="mr-0.5 inline h-2.5 w-2.5" />
                      {r.variants.length} variants
                    </p>
                  ) : null}
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (r) => <MenuAvailabilityBadge status={r.availabilityStatus} />,
            },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              render: (r) => (
                <div className="flex justify-end gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/menu/items/${r.id}`)}
                  >
                    {canManage ? 'Edit' : 'View'}
                  </Button>
                  {canManage ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleDuplicate(r)}
                      title="Duplicate"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      )}

      {/* Pagination */}
      {totalPages > 1 ? (
        <div className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-xs">
          <span className="text-muted-foreground">
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredItems.length)} of{' '}
            {filteredItems.length} dishes
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="font-semibold">
              Page {page} / {totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmArchiveIds)}
        onClose={() => setConfirmArchiveIds(null)}
        onConfirm={() => {
          if (!confirmArchiveIds) return;
          void mutations.bulkAvailability
            .mutateAsync({ itemIds: confirmArchiveIds, status: 'ARCHIVED' })
            .then(() => {
              setToast({
                title: 'Archived',
                desc: `${confirmArchiveIds.length} dish(es) moved to archive.`,
                tone: 'success',
              });
              setSelectedIds((prev) => prev.filter((id) => !confirmArchiveIds.includes(id)));
            })
            .catch((err) => {
              setToast({
                title: 'Archive failed',
                desc: err instanceof Error ? err.message : 'Unable to archive items.',
                tone: 'error',
              });
            });
        }}
        title="Archive Menu Item(s)"
        description="Archived dishes are hidden from staff & customers and can be restored anytime from the Archived filter."
        confirmLabel="Archive"
        destructive
      />

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title={toast.title}
            description={toast.desc}
            tone={toast.tone}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}
    </div>
  );
}
