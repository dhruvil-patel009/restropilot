import * as React from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ChefHat,
  Coffee,
  CupSoda,
  Edit3,
  Flame,
  FolderTree,
  GripVertical,
  IceCream,
  Pizza,
  Plus,
  RotateCcw,
  Salad,
  Sandwich,
  Search,
  Soup,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { MenuCategory, MenuTranslationMap } from '@restropilot/types';
import { cn, slugify } from '@restropilot/utils';
import { menuCategoryFormSchema } from '@restropilot/validation';
import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ImageUpload,
  ResponsiveModal,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { MenuStudioHeader } from '../../components/menu/MenuStudioHeader';
import { useDebouncedValue, useMenuMutations, useMenuStudioBundle } from '../../hooks/useMenuData';
import { uploadMenuAsset } from '../../services/menuService';

const CATEGORY_ICON_OPTIONS = [
  { id: 'utensils', label: 'Utensils', Icon: UtensilsCrossed },
  { id: 'flame', label: 'Flame / Grill', Icon: Flame },
  { id: 'pizza', label: 'Pizza', Icon: Pizza },
  { id: 'sandwich', label: 'Burgers', Icon: Sandwich },
  { id: 'chef-hat', label: 'Chef Special', Icon: ChefHat },
  { id: 'soup', label: 'Bowl / Wok', Icon: Soup },
  { id: 'salad', label: 'Fresh / Salad', Icon: Salad },
  { id: 'cup-soda', label: 'Beverages', Icon: CupSoda },
  { id: 'coffee', label: 'Chai & Coffee', Icon: Coffee },
  { id: 'ice-cream', label: 'Desserts', Icon: IceCream },
  { id: 'sparkles', label: 'Thali / Combo', Icon: Sparkles },
] as const;

function CategoryIconBadge({ iconName }: { iconName: string | null }) {
  const match = CATEGORY_ICON_OPTIONS.find((opt) => opt.id === iconName) ?? CATEGORY_ICON_OPTIONS[0];
  const Icon = match.Icon;
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-[#FDFBF7] text-emeraldDeep dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-primary-accent">
      <Icon className="h-5 w-5" aria-hidden="true" />
    </div>
  );
}

export function MenuCategoriesPage() {
  const permissions = usePermissions();
  const canManage = hasPermission(permissions, 'menu.manage');
  const { data, isLoading, error, refetch } = useMenuStudioBundle();
  const mutations = useMenuMutations();

  const [searchInput, setSearchInput] = React.useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 200);
  const [statusFilter, setStatusFilter] = React.useState<'ACTIVE_ONLY' | 'ALL_LIVE' | 'ARCHIVED'>(
    'ALL_LIVE'
  );
  const [draggedId, setDraggedId] = React.useState<string | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingCat, setEditingCat] = React.useState<MenuCategory | null>(null);
  const [uploadingImg, setUploadingImg] = React.useState(false);
  const [form, setForm] = React.useState({
    name: '',
    slug: '',
    description: '',
    hiName: '',
    guName: '',
    parentCategoryId: '' as string,
    defaultKitchenStationId: '' as string,
    imagePath: null as string | null,
    imageUrl: null as string | null,
    iconName: 'utensils',
    sortOrder: 0,
    isActive: true,
  });

  const [archiveTarget, setArchiveTarget] = React.useState<MenuCategory | null>(null);
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error';
  } | null>(null);

  const categories = React.useMemo(() => data?.categories ?? [], [data?.categories]);

  const filteredCategories = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return categories
      .filter((c) => {
        if (statusFilter === 'ARCHIVED') {
          if (!c.deletedAt) return false;
        } else {
          if (c.deletedAt) return false;
          if (statusFilter === 'ACTIVE_ONLY' && !c.isActive) return false;
        }
        if (q) {
          const hay = `${c.name} ${c.slug} ${c.description ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [categories, statusFilter, debouncedSearch]);

  const topLevelFiltered = React.useMemo(
    () => filteredCategories.filter((c) => !c.parentCategoryId),
    [filteredCategories]
  );

  const childrenByParent = React.useMemo(() => {
    const map = new Map<string, MenuCategory[]>();
    for (const c of filteredCategories) {
      if (c.parentCategoryId) {
        const list = map.get(c.parentCategoryId) ?? [];
        list.push(c);
        map.set(c.parentCategoryId, list);
      }
    }
    return map;
  }, [filteredCategories]);

  // Orphaned children when filtering searches a child name whose parent didn't match
  const orphanMatches = React.useMemo(() => {
    const topIds = new Set(topLevelFiltered.map((t) => t.id));
    return filteredCategories.filter((c) => c.parentCategoryId && !topIds.has(c.parentCategoryId));
  }, [filteredCategories, topLevelFiltered]);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load categories"
        description={error instanceof Error ? error.message : 'Try again.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const openCreateModal = (parentId: string | null = null) => {
    setEditingCat(null);
    const liveCount = categories.filter((c) => !c.deletedAt).length;
    setForm({
      name: '',
      slug: '',
      description: '',
      hiName: '',
      guName: '',
      parentCategoryId: parentId ?? '',
      defaultKitchenStationId: '',
      imagePath: null,
      imageUrl: null,
      iconName: 'utensils',
      sortOrder: liveCount + 1,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (cat: MenuCategory) => {
    setEditingCat(cat);
    setForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description ?? '',
      hiName: cat.translations?.hi?.name ?? '',
      guName: cat.translations?.gu?.name ?? '',
      parentCategoryId: cat.parentCategoryId ?? '',
      defaultKitchenStationId: cat.defaultKitchenStationId ?? '',
      imagePath: cat.imagePath,
      imageUrl: cat.imageUrl ?? null,
      iconName: cat.iconName ?? 'utensils',
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    });
    setModalOpen(true);
  };

  const handleUploadCategoryImage = async (file: File) => {
    setUploadingImg(true);
    try {
      const uploaded = await uploadMenuAsset(data.restaurant.id, 'categories', file);
      setForm((p) => ({
        ...p,
        imagePath: uploaded.storagePath,
        imageUrl: uploaded.signedUrl,
      }));
    } catch (err) {
      setToast({
        title: 'Image upload failed',
        desc: err instanceof Error ? err.message : 'Unable to upload category image.',
        tone: 'error',
      });
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = menuCategoryFormSchema.parse({
        id: editingCat?.id ?? null,
        name: form.name,
        slug: form.slug || slugify(form.name),
        description: form.description,
        parentCategoryId: form.parentCategoryId || null,
        imagePath: form.imagePath,
        iconName: form.iconName,
        sortOrder: form.sortOrder,
        isActive: form.isActive,
      });

      const savedCategoryId = await mutations.saveCategory.mutateAsync({
        values: parsed,
        previousImagePath: editingCat?.imagePath ?? null,
      });

      const resolvedCategoryId =
        typeof savedCategoryId === 'string' && savedCategoryId
          ? savedCategoryId
          : savedCategoryId &&
              typeof savedCategoryId === 'object' &&
              'id' in savedCategoryId &&
              typeof (savedCategoryId as { id?: unknown }).id === 'string'
            ? (savedCategoryId as { id: string }).id
            : editingCat?.id;

      if (resolvedCategoryId && mutations.setCategoryStation) {
        const nextStationId = form.defaultKitchenStationId || null;
        if (nextStationId !== (editingCat?.defaultKitchenStationId ?? null)) {
          await mutations.setCategoryStation.mutateAsync({
            categoryId: resolvedCategoryId,
            stationId: nextStationId,
          });
        }
      }
      const translationsPayload: MenuTranslationMap = {};
      if (form.hiName.trim()) {
        translationsPayload.hi = {
          ...(editingCat?.translations?.hi ?? {}),
          name: form.hiName.trim(),
        };
      } else if (editingCat?.translations?.hi?.description) {
        translationsPayload.hi = { description: editingCat.translations.hi.description };
      }
      if (form.guName.trim()) {
        translationsPayload.gu = {
          ...(editingCat?.translations?.gu ?? {}),
          name: form.guName.trim(),
        };
      } else if (editingCat?.translations?.gu?.description) {
        translationsPayload.gu = { description: editingCat.translations.gu.description };
      }
      const hadExistingNames =
        Boolean(editingCat?.translations?.hi?.name) || Boolean(editingCat?.translations?.gu?.name);
      const hasNewNames = Boolean(form.hiName.trim()) || Boolean(form.guName.trim());

      if (
        resolvedCategoryId &&
        mutations.saveCategoryTranslations &&
        (hasNewNames || hadExistingNames)
      ) {
        await mutations.saveCategoryTranslations.mutateAsync({
          categoryId: resolvedCategoryId,
          translations: translationsPayload,
        });
      }

      setModalOpen(false);
      setToast({
        title: editingCat ? 'Category updated' : 'Category created',
        desc: `"${parsed.name}" saved cleanly.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Save failed',
        desc: err instanceof Error ? err.message : 'Check category details.',
        tone: 'error',
      });
    }
  };

  const persistReorder = async (siblingList: MenuCategory[], fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= siblingList.length || fromIdx === toIdx) return;
    const reordered = [...siblingList];
    const [moved] = reordered.splice(fromIdx, 1);
    if (!moved) return;
    reordered.splice(toIdx, 0, moved);

    const payload = reordered.map((c, idx) => ({
      id: c.id,
      sortOrder: idx + 1,
    }));

    try {
      await mutations.reorderCategories.mutateAsync(payload);
      setToast({
        title: 'Order updated',
        desc: 'Category display order saved.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Reorder failed',
        desc: err instanceof Error ? err.message : 'Unable to save new order.',
        tone: 'error',
      });
    }
  };

  const handleDropOnCategory = (targetCat: MenuCategory, siblingList: MenuCategory[]) => {
    if (!draggedId || draggedId === targetCat.id || !canManage) return;
    const fromIdx = siblingList.findIndex((c) => c.id === draggedId);
    const toIdx = siblingList.findIndex((c) => c.id === targetCat.id);
    setDraggedId(null);
    if (fromIdx === -1 || toIdx === -1) return;
    void persistReorder(siblingList, fromIdx, toIdx);
  };

  const parentSelectableCategories = categories.filter(
    (c) => !c.deletedAt && c.id !== editingCat?.id && !c.parentCategoryId
  );

  const renderCategoryCard = (
    cat: MenuCategory,
    idx: number,
    siblingList: MenuCategory[],
    isChild = false
  ) => {
    const childList = childrenByParent.get(cat.id) ?? [];

    return (
      <div key={cat.id} className={cn(isChild && 'ml-6 border-l-2 border-emerald-200 pl-4 dark:border-emerald-800')}>
        <Card
          draggable={canManage && !cat.deletedAt}
          onDragStart={() => setDraggedId(cat.id)}
          onDragEnd={() => setDraggedId(null)}
          onDragOver={(e) => {
            if (canManage && !cat.deletedAt) e.preventDefault();
          }}
          onDrop={() => handleDropOnCategory(cat, siblingList)}
          className={cn(
            'shadow-subtle transition-all',
            draggedId === cat.id && 'opacity-50 ring-2 ring-primary',
            !cat.isActive && !cat.deletedAt && 'opacity-75'
          )}
        >
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              {canManage && !cat.deletedAt ? (
                <span
                  className="cursor-grab text-muted-foreground hover:text-foreground"
                  title="Drag to reorder"
                >
                  <GripVertical className="h-4 w-4" aria-hidden="true" />
                </span>
              ) : null}

              {cat.imageUrl ? (
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="h-12 w-12 shrink-0 rounded-xl border object-cover"
                />
              ) : (
                <CategoryIconBadge iconName={cat.iconName} />
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate font-heading text-base font-bold text-foreground">
                    {cat.name}
                  </h3>
                  <StatusBadge
                    label={`${cat.itemCount ?? 0} dish${(cat.itemCount ?? 0) === 1 ? '' : 'es'}`}
                    tone="emerald"
                    dot={false}
                  />
                  {cat.deletedAt ? (
                    <StatusBadge label="Archived" tone="error" />
                  ) : (
                    <StatusBadge
                      label={cat.isActive ? 'Active' : 'Inactive'}
                      tone={cat.isActive ? 'success' : 'neutral'}
                    />
                  )}
                  {cat.defaultKitchenStationId ? (
                    <StatusBadge
                      label={
                        (data.kitchenStations ?? []).find(
                          (st) => st.id === cat.defaultKitchenStationId
                        )?.name ?? 'Kitchen Station'
                      }
                      tone="info"
                      dot={false}
                    />
                  ) : null}
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  /{cat.slug}
                  {cat.description ? ` · ${cat.description}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {canManage && !cat.deletedAt ? (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={idx === 0 || mutations.reorderCategories.isPending}
                    onClick={() => void persistReorder(siblingList, idx, idx - 1)}
                    aria-label={`Move ${cat.name} up`}
                    title="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={idx === siblingList.length - 1 || mutations.reorderCategories.isPending}
                    onClick={() => void persistReorder(siblingList, idx, idx + 1)}
                    aria-label={`Move ${cat.name} down`}
                    title="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  {!isChild ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openCreateModal(cat.id)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Subcategory</span>
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" onClick={() => openEditModal(cat)}>
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setArchiveTarget(cat)}
                    title="Archive category"
                  >
                    <Archive className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </>
              ) : null}

              {canManage && cat.deletedAt ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={mutations.restoreCategory.isPending}
                  onClick={() =>
                    void mutations.restoreCategory
                      .mutateAsync(cat.id)
                      .then(() =>
                        setToast({
                          title: 'Category restored',
                          desc: `"${cat.name}" is active again.`,
                          tone: 'success',
                        })
                      )
                      .catch((err) =>
                        setToast({
                          title: 'Restore failed',
                          desc: err instanceof Error ? err.message : 'Unable to restore category.',
                          tone: 'error',
                        })
                      )
                  }
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restore</span>
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {childList.length > 0 ? (
          <div className="mt-2.5 space-y-2.5">
            {childList.map((child, childIdx) =>
              renderCategoryCard(child, childIdx, childList, true)
            )}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <MenuStudioHeader
        restaurantName={data.restaurant.name}
        title="Category Architecture"
        description="Organize parent categories, subcategories, images, and drag-and-drop menu order."
        badgeLabel={`${categories.filter((c) => !c.deletedAt).length} Categories`}
        actions={
          canManage ? (
            <Button size="sm" variant="secondary" onClick={() => openCreateModal(null)}>
              <FolderTree className="h-4 w-4" />
              <span>New Category</span>
            </Button>
          ) : undefined
        }
      />

      {/* Search & Status Filter */}
      <Card className="shadow-subtle">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search categories or descriptions..."
              aria-label="Search categories"
              className="h-9 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter categories by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ACTIVE_ONLY' | 'ALL_LIVE' | 'ARCHIVED')
              }
              className="h-9 rounded-md border bg-background px-3 text-xs font-medium"
            >
              <option value="ALL_LIVE">All Non-Archived</option>
              <option value="ACTIVE_ONLY">Active Only</option>
              <option value="ARCHIVED">Archived Categories</option>
            </select>

            {canManage && categories.filter((c) => !c.deletedAt).length === 0 ? (
              <Button
                size="sm"
                variant="outline"
                disabled={mutations.seedStarterCategories.isPending}
                onClick={() => void mutations.seedStarterCategories.mutateAsync()}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Add Starter Categories</span>
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {topLevelFiltered.length === 0 && orphanMatches.length === 0 ? (
        <EmptyState
          title="No categories found"
          description="Create your first category or load starter categories like Starters, Pizza, Gujarati Thali, and Desserts."
          action={
            canManage ? (
              <Button onClick={() => openCreateModal(null)}>
                <Plus className="h-4 w-4" />
                <span>Create Category</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {topLevelFiltered.map((cat, idx) => renderCategoryCard(cat, idx, topLevelFiltered, false))}
          {orphanMatches.map((cat, idx) => renderCategoryCard(cat, idx, orphanMatches, true))}
        </div>
      )}

      {/* Create / Edit Category Modal */}
      <ResponsiveModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCat ? `Edit Category — ${editingCat.name}` : 'Create Menu Category'}
        description="Categories organize your digital menu and support nested subcategories."
      >
        <form onSubmit={handleSaveCategory} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Category Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((p) => ({
                    ...p,
                    name,
                    slug: editingCat ? p.slug : slugify(name),
                  }));
                }}
                placeholder="e.g. Gujarati Thali"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold">URL Slug</label>
              <input
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                placeholder="gujarati-thali"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Short menu subtitle shown to guests..."
              className="mt-1 w-full rounded-md border bg-background p-2.5 text-sm"
            />
          </div>

          <div className="grid gap-3 rounded-xl border bg-muted/20 p-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Hindi Name (हिन्दी — Optional)</label>
              <input
                value={form.hiName}
                onChange={(e) => setForm((p) => ({ ...p, hiName: e.target.value }))}
                placeholder="e.g. गुजराती थाली"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Gujarati Name (ગુજરાતી — Optional)</label>
              <input
                value={form.guName}
                onChange={(e) => setForm((p) => ({ ...p, guName: e.target.value }))}
                placeholder="e.g. ગુજરાતી થાળી"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Parent Category (Optional)</label>
              <select
                value={form.parentCategoryId}
                onChange={(e) => setForm((p) => ({ ...p, parentCategoryId: e.target.value }))}
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">None (Top-Level Category)</option>
                {parentSelectableCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold">Default Kitchen Station (Optional)</label>
              <select
                value={form.defaultKitchenStationId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, defaultKitchenStationId: e.target.value }))
                }
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Use Restaurant Default / Fallback</option>
                {(data.kitchenStations ?? [])
                  .filter((st) => st.isActive && !st.deletedAt)
                  .map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.code})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold">Sort Order</label>
              <input
                type="number"
                min={0}
                value={form.sortOrder}
                onChange={(e) => setForm((p) => ({ ...p, sortOrder: Number(e.target.value) }))}
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold">Category Icon</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {CATEGORY_ICON_OPTIONS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  title={label}
                  onClick={() => setForm((p) => ({ ...p, iconName: id }))}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
                    form.iconName === id
                      ? 'border-primary bg-primary/10 text-primary-dark dark:text-primary-accent'
                      : 'bg-background text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <ImageUpload
            label="Category Photo (Optional, Max 2 MB)"
            hint="JPEG, PNG, or WebP stored in private restaurant-assets."
            previewUrl={form.imageUrl}
            maxSizeBytes={2 * 1024 * 1024}
            uploading={uploadingImg}
            onSelectFile={(f) => void handleUploadCategoryImage(f)}
            onRemove={() => setForm((p) => ({ ...p, imagePath: null, imageUrl: null }))}
          />

          <label className="flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              className="h-4 w-4 accent-primary"
            />
            <span>Category is active and visible on menu</span>
          </label>

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.saveCategory.isPending || uploadingImg}>
              {mutations.saveCategory.isPending ? 'Saving...' : 'Save Category'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (!archiveTarget) return;
          void mutations.archiveCategory
            .mutateAsync(archiveTarget.id)
            .then(() => {
              setToast({
                title: 'Category archived',
                desc: `"${archiveTarget.name}" moved to archive.`,
                tone: 'success',
              });
            })
            .catch((err) => {
              setToast({
                title: 'Cannot archive category',
                desc: err instanceof Error ? err.message : 'Move or archive items first.',
                tone: 'error',
              });
            });
        }}
        title={`Archive "${archiveTarget?.name ?? ''}"?`}
        description="Categories containing active menu items or active subcategories cannot be archived until those items are moved or archived."
        confirmLabel="Archive Category"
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
