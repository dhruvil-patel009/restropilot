import * as React from 'react';
import {
  ArrowLeft,
  Clock,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  MENU_COMMON_ALLERGENS,
  MENU_DIETARY_TAGS,
  MENU_ITEM_AVAILABILITY_STATUSES,
  MENU_SPICE_LEVELS,
  type MenuDietaryTag,
  type MenuItemAvailabilityStatus,
  type MenuSpiceLevel,
} from '@restropilot/types';
import {
  cn,
  formatCurrencyFromPaise,
  isMenuItemAvailableAt,
  majorUnitsToPaise,
  paiseToMajorInput,
  resolveMenuItemStationPreview,
  slugify,
} from '@restropilot/utils';
import { menuItemFormSchema } from '@restropilot/validation';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DIETARY_TAG_META,
  DietaryBadgeGroup,
  DietaryMark,
  ErrorState,
  MenuAvailabilityBadge,
  MenuHighlightBadges,
  MenuImageGalleryUploader,
  PreferenceToggle,
  SaveChangesBar,
  SettingsSection,
  SkeletonLoader,
  SpiceLevelBadge,
  StatusBadge,
  Toast,
  UnsavedChangesDialog,
  type MenuImageDraft,
} from '@restropilot/ui';
import { MenuStudioHeader } from '../../components/menu/MenuStudioHeader';
import { useMenuMutations, useMenuStudioBundle } from '../../hooks/useMenuData';
import { uploadMenuAsset } from '../../services/menuService';
import { generateDishImageFile } from '../../utils/dishImageGenerator';

interface VariantDraft {
  id?: string;
  name: string;
  priceText: string;
  isAvailable: boolean;
  isDefault: boolean;
  skuCode: string;
}

interface AddonLinkDraft {
  addonGroupId: string;
  isRequiredOverride: boolean | null;
  minSelectionsOverride: string;
  maxSelectionsOverride: string;
}

const VARIANT_PRESETS: Array<{ label: string; rows: Array<{ name: string; factor: number }> }> = [
  {
    label: 'Small / Medium / Large',
    rows: [
      { name: 'Small', factor: 0.8 },
      { name: 'Medium', factor: 1.0 },
      { name: 'Large', factor: 1.35 },
    ],
  },
  {
    label: 'Half / Full',
    rows: [
      { name: 'Half', factor: 0.6 },
      { name: 'Full', factor: 1.0 },
    ],
  },
  {
    label: 'Regular / Jumbo',
    rows: [
      { name: 'Regular', factor: 1.0 },
      { name: 'Jumbo', factor: 1.45 },
    ],
  },
];

export function MenuItemEditorPage() {
  const { itemId } = useParams();
  const isNew = !itemId || itemId === 'new';
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canManage = hasPermission(permissions, 'menu.manage');

  const { data, isLoading, error, refetch } = useMenuStudioBundle();
  const mutations = useMenuMutations();

  const existingItem = React.useMemo(
    () => (isNew ? null : (data?.items ?? []).find((i) => i.id === itemId) ?? null),
    [data?.items, isNew, itemId]
  );

  const [dirty, setDirty] = React.useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = React.useState(false);
  const [removedImagePaths, setRemovedImagePaths] = React.useState<string[]>([]);
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [isGeneratingPhoto, setIsGeneratingPhoto] = React.useState(false);
  const [autoGenerateIfEmpty, setAutoGenerateIfEmpty] = React.useState(true);
  const [advancedMode, setAdvancedMode] = React.useState(!isNew);

  const [form, setForm] = React.useState({
    name: '',
    slug: '',
    description: '',
    categoryId: '',
    subcategoryId: '',
    basePriceText: '199.00',
    promoPriceText: '',
    dietaryTags: ['VEG'] as MenuDietaryTag[],
    allergens: [] as string[],
    allergenNotes: '',
    prepTimeMinutes: 15,
    spiceLevel: 'NONE' as MenuSpiceLevel,
    isBestseller: false,
    isChefRecommended: false,
    isFeatured: false,
    availabilityStatus: 'AVAILABLE' as MenuItemAvailabilityStatus,
    sortOrder: 0,
    taxCategoryName: '',
    taxRateBpsOverride: '',
  });
  const [variants, setVariants] = React.useState<VariantDraft[]>([]);
  const [addonLinks, setAddonLinks] = React.useState<AddonLinkDraft[]>([]);
  const [images, setImages] = React.useState<MenuImageDraft[]>([]);
  const [scheduleIds, setScheduleIds] = React.useState<string[]>([]);
  const [stationRoutes, setStationRoutes] = React.useState<
    Array<{ stationId: string; isPrimary: boolean; prepTimeOverrideMinutes: string }>
  >([]);
  const [translations, setTranslations] = React.useState({
    hiName: '',
    hiDescription: '',
    guName: '',
    guDescription: '',
  });

  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error';
  } | null>(null);

  const activeCategories = React.useMemo(
    () =>
      (data?.categories ?? [])
        .filter((c) => !c.deletedAt)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [data?.categories]
  );

  const topCategories = React.useMemo(
    () => activeCategories.filter((c) => !c.parentCategoryId),
    [activeCategories]
  );

  const subcategoriesForSelected = React.useMemo(
    () => activeCategories.filter((c) => c.parentCategoryId === form.categoryId),
    [activeCategories, form.categoryId]
  );

  React.useEffect(() => {
    if (!data) return;
    if (isNew) {
      const firstCat = topCategories[0]?.id ?? activeCategories[0]?.id ?? '';
      setForm((prev) => ({
        ...prev,
        categoryId: prev.categoryId || firstCat,
        sortOrder: data.items.filter((i) => !i.deletedAt).length + 1,
      }));
      setDirty(false);
      return;
    }

    if (!existingItem) return;
    setForm({
      name: existingItem.name,
      slug: existingItem.slug,
      description: existingItem.description ?? '',
      categoryId: existingItem.categoryId,
      subcategoryId: existingItem.subcategoryId ?? '',
      basePriceText: paiseToMajorInput(existingItem.basePricePaise),
      promoPriceText:
        existingItem.promoPricePaise !== null
          ? paiseToMajorInput(existingItem.promoPricePaise)
          : '',
      dietaryTags: existingItem.dietaryTags.length > 0 ? existingItem.dietaryTags : ['VEG'],
      allergens: existingItem.allergens,
      allergenNotes: existingItem.allergenNotes ?? '',
      prepTimeMinutes: existingItem.prepTimeMinutes,
      spiceLevel: existingItem.spiceLevel,
      isBestseller: existingItem.isBestseller,
      isChefRecommended: existingItem.isChefRecommended,
      isFeatured: existingItem.isFeatured,
      availabilityStatus: existingItem.availabilityStatus,
      sortOrder: existingItem.sortOrder,
      taxCategoryName: existingItem.taxCategoryName ?? '',
      taxRateBpsOverride:
        existingItem.taxRateBpsOverride !== null
          ? String(existingItem.taxRateBpsOverride)
          : '',
    });
    setVariants(
      existingItem.variants.map((v) => ({
        id: v.id,
        name: v.name,
        priceText: paiseToMajorInput(v.pricePaise),
        isAvailable: v.isAvailable,
        isDefault: v.isDefault,
        skuCode: v.skuCode ?? '',
      }))
    );
    setAddonLinks(
      existingItem.addonGroupLinks.map((l) => ({
        addonGroupId: l.addonGroupId,
        isRequiredOverride: l.isRequiredOverride,
        minSelectionsOverride:
          l.minSelectionsOverride !== null ? String(l.minSelectionsOverride) : '',
        maxSelectionsOverride:
          l.maxSelectionsOverride !== null ? String(l.maxSelectionsOverride) : '',
      }))
    );
    setImages(
      existingItem.images.map((img) => ({
        id: img.id,
        storagePath: img.storagePath,
        signedUrl: img.signedUrl ?? null,
        isPrimary: img.isPrimary,
        sortOrder: img.sortOrder,
        altText: img.altText,
        mimeType:
          (img.mimeType as 'image/jpeg' | 'image/png' | 'image/webp' | null) ?? null,
        fileSizeBytes: img.fileSizeBytes,
      }))
    );
    setScheduleIds(existingItem.scheduleIds);
    const existingRoutes = (data.menuItemRoutes ?? [])
      .filter((r) => r.menuItemId === existingItem.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    setStationRoutes(
      existingRoutes.map((r) => ({
        stationId: r.stationId,
        isPrimary: r.isPrimary,
        prepTimeOverrideMinutes:
          r.prepTimeOverrideMinutes !== null ? String(r.prepTimeOverrideMinutes) : '',
      }))
    );
    setTranslations({
      hiName: existingItem.translations?.hi?.name ?? '',
      hiDescription: existingItem.translations?.hi?.description ?? '',
      guName: existingItem.translations?.gu?.name ?? '',
      guDescription: existingItem.translations?.gu?.description ?? '',
    });
    setSlugTouched(true);
    setDirty(false);
  }, [data, isNew, existingItem, topCategories, activeCategories]);

  React.useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  if (isLoading) return <SkeletonLoader lines={10} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load menu item editor"
        description={error instanceof Error ? error.message : 'Check workspace permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!isNew && !existingItem) {
    return (
      <ErrorState
        title="Menu item not found"
        description="The requested dish may have been archived or deleted."
        onRetry={() => navigate('/menu')}
        retryLabel="Back to Menu Catalog"
      />
    );
  }

  const basePricePaise = majorUnitsToPaise(form.basePriceText);
  const promoPricePaise = form.promoPriceText.trim()
    ? majorUnitsToPaise(form.promoPriceText)
    : null;
  const currency = data.restaurant.currency;

  const toggleDietaryTag = (tag: MenuDietaryTag) => {
    setDirty(true);
    setForm((prev) => {
      const exists = prev.dietaryTags.includes(tag);
      let next = exists
        ? prev.dietaryTags.filter((t) => t !== tag)
        : [...prev.dietaryTags, tag];

      if (!exists) {
        if (tag === 'NON_VEG') {
          next = next.filter((t) => t !== 'VEG' && t !== 'VEGAN' && t !== 'JAIN');
        } else if (tag === 'VEG' || tag === 'VEGAN' || tag === 'JAIN') {
          next = next.filter((t) => t !== 'NON_VEG');
          if (tag === 'VEGAN') {
            next = next.filter((t) => t !== 'CONTAINS_EGG');
          }
        } else if (tag === 'CONTAINS_EGG') {
          next = next.filter((t) => t !== 'VEGAN');
        }
      }
      if (next.length === 0) next = ['VEG'];
      return { ...prev, dietaryTags: next };
    });
  };

  const toggleAllergen = (allergen: string) => {
    setDirty(true);
    setForm((prev) => ({
      ...prev,
      allergens: prev.allergens.includes(allergen)
        ? prev.allergens.filter((a) => a !== allergen)
        : [...prev.allergens, allergen],
    }));
  };

  const applyVariantPreset = (rows: Array<{ name: string; factor: number }>) => {
    const base = basePricePaise > 0 ? basePricePaise : 20000;
    setVariants(
      rows.map((r, idx) => ({
        name: r.name,
        priceText: paiseToMajorInput(Math.round((base * r.factor) / 100) * 100),
        isAvailable: true,
        isDefault: idx === 0,
        skuCode: '',
      }))
    );
    setDirty(true);
  };

  const generateAndAttachPhoto = async (
    currentImages: MenuImageDraft[]
  ): Promise<MenuImageDraft[] | null> => {
    if (!data?.restaurant.id) return null;
    if (!form.name.trim()) {
      setToast({
        title: 'Enter dish name first',
        desc: 'Type a dish name (e.g. Paneer Tikka) before generating a photo.',
        tone: 'error',
      });
      return null;
    }

    setIsGeneratingPhoto(true);
    try {
      const catName = data.categories.find((c) => c.id === form.categoryId)?.name;
      const isVeg = form.dietaryTags.includes('VEG') && !form.dietaryTags.includes('NON_VEG');
      const { file, source } = await generateDishImageFile({
        dishName: form.name,
        categoryName: catName,
        isVeg,
      });
      const uploaded = await uploadMenuAsset(data.restaurant.id, 'items', file);
      const nextDraft: MenuImageDraft = {
        storagePath: uploaded.storagePath,
        signedUrl: uploaded.signedUrl,
        isPrimary: true,
        sortOrder: 0,
        altText: form.name.trim(),
        mimeType: (uploaded.mimeType as MenuImageDraft['mimeType']) ?? 'image/jpeg',
        fileSizeBytes: uploaded.fileSizeBytes ?? file.size,
      };
      // Replace the current primary image when regenerating so renaming + regenerating updates the preview immediately
      const remaining = currentImages.slice(1).map((img, idx) => ({
        ...img,
        isPrimary: false,
        sortOrder: idx + 1,
      }));
      if (currentImages[0]?.storagePath) {
        setRemovedImagePaths((prev) => [...prev, currentImages[0]!.storagePath]);
      }
      const updated = [nextDraft, ...remaining];
      setImages(updated);
      setDirty(true);
      setToast({
        title: source === 'ai' ? 'AI dish photo generated' : 'Styled dish card generated',
        desc: 'You can keep it, click Regenerate, or upload your own photo manually.',
        tone: 'success',
      });
      return updated;
    } catch (err) {
      setToast({
        title: 'Photo generation failed',
        desc: err instanceof Error ? err.message : 'Please try again or upload a photo manually.',
        tone: 'error',
      });
      return null;
    } finally {
      setIsGeneratingPhoto(false);
    }
  };

  const handleSave = async () => {
    try {
      let effectiveImages = images;
      if (effectiveImages.length === 0 && autoGenerateIfEmpty && form.name.trim()) {
        const generated = await generateAndAttachPhoto(effectiveImages);
        if (generated) {
          effectiveImages = generated;
        }
      }
      const parsed = menuItemFormSchema.parse({
        id: existingItem?.id ?? null,
        expectedVersion: existingItem?.version ?? null,
        categoryId: form.categoryId,
        subcategoryId: form.subcategoryId || null,
        name: form.name,
        slug: form.slug || slugify(form.name),
        description: form.description,
        basePricePaise,
        promoPricePaise,
        dietaryTags: form.dietaryTags,
        allergens: form.allergens,
        allergenNotes: form.allergenNotes,
        prepTimeMinutes: form.prepTimeMinutes,
        spiceLevel: form.spiceLevel,
        isBestseller: form.isBestseller,
        isChefRecommended: form.isChefRecommended,
        isFeatured: form.isFeatured,
        availabilityStatus: form.availabilityStatus,
        sortOrder: form.sortOrder,
        taxCategoryName: form.taxCategoryName || null,
        taxRateBpsOverride: form.taxRateBpsOverride.trim()
          ? Number(form.taxRateBpsOverride)
          : null,
        variants: variants.map((v, idx) => ({
          ...(v.id ? { id: v.id } : {}),
          name: v.name,
          pricePaise: majorUnitsToPaise(v.priceText),
          isAvailable: v.isAvailable,
          sortOrder: idx,
          isDefault: v.isDefault,
          skuCode: v.skuCode.trim() || null,
        })),
        addonGroupLinks: addonLinks.map((l, idx) => ({
          addonGroupId: l.addonGroupId,
          sortOrder: idx,
          isRequiredOverride: l.isRequiredOverride,
          minSelectionsOverride: l.minSelectionsOverride.trim()
            ? Number(l.minSelectionsOverride)
            : null,
          maxSelectionsOverride: l.maxSelectionsOverride.trim()
            ? Number(l.maxSelectionsOverride)
            : null,
        })),
        images: effectiveImages.map((img, idx) => ({
          ...(img.id ? { id: img.id } : {}),
          storagePath: img.storagePath,
          isPrimary: img.isPrimary,
          sortOrder: idx,
          altText: img.altText,
          mimeType: img.mimeType,
          fileSizeBytes: img.fileSizeBytes,
        })),
        scheduleIds,
      });

      const saved = await mutations.saveItem.mutateAsync({
        values: parsed,
        removedImagePaths,
      });

      const targetItemId = existingItem?.id ?? saved?.id;
      if (targetItemId && mutations.setItemStationRoutes) {
        await mutations.setItemStationRoutes.mutateAsync({
          menuItemId: targetItemId,
          routes: stationRoutes.map((r, idx) => ({
            stationId: r.stationId,
            isPrimary: idx === 0 ? true : r.isPrimary,
            prepTimeOverrideMinutes: r.prepTimeOverrideMinutes.trim()
              ? Number(r.prepTimeOverrideMinutes)
              : null,
            sortOrder: idx,
          })),
        });
      }
      const hasTranslations =
        translations.hiName.trim() ||
        translations.hiDescription.trim() ||
        translations.guName.trim() ||
        translations.guDescription.trim();
      if (targetItemId && hasTranslations && 'saveItemTranslations' in mutations && mutations.saveItemTranslations) {
        await mutations.saveItemTranslations.mutateAsync({
          itemId: targetItemId,
          translations: {
            ...(translations.hiName.trim() || translations.hiDescription.trim()
              ? {
                  hi: {
                    name: translations.hiName.trim(),
                    description: translations.hiDescription.trim(),
                  },
                }
              : {}),
            ...(translations.guName.trim() || translations.guDescription.trim()
              ? {
                  gu: {
                    name: translations.guName.trim(),
                    description: translations.guDescription.trim(),
                  },
                }
              : {}),
          },
        });
      }

      setDirty(false);
      setRemovedImagePaths([]);
      setToast({
        title: isNew ? 'Dish created' : 'Dish updated',
        desc: `"${parsed.name}" saved cleanly.`,
        tone: 'success',
      });
      if (isNew && saved?.id) {
        navigate(`/menu/items/${saved.id}`, { replace: true });
      }
    } catch (err) {
      setToast({
        title: 'Save failed',
        desc: err instanceof Error ? err.message : 'Please review your dish configuration.',
        tone: 'error',
      });
    }
  };

  const handleBack = () => {
    if (dirty) {
      setConfirmLeaveOpen(true);
    } else {
      navigate('/menu');
    }
  };

  const primaryPreviewImg =
    images.find((i) => i.isPrimary)?.signedUrl ?? images[0]?.signedUrl ?? null;

  const linkedSchedules = data.schedules.filter((s) => scheduleIds.includes(s.id));
  const liveNow = isMenuItemAvailableAt(
    form.availabilityStatus,
    linkedSchedules,
    data.restaurant.timezone
  );

  const discountPct =
    promoPricePaise !== null && basePricePaise > 0 && promoPricePaise < basePricePaise
      ? Math.round(((basePricePaise - promoPricePaise) / basePricePaise) * 100)
      : null;

  return (
    <div className="space-y-6">
      <MenuStudioHeader
        restaurantName={data.restaurant.name}
        title={isNew ? 'Create Menu Dish' : `Edit Dish — ${existingItem?.name ?? ''}`}
        description="Configure photography, pricing, dietary metadata, variants, add-on rules, and schedule availability."
        badgeLabel={isNew ? 'New Dish' : `v${existingItem?.version ?? 1}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={advancedMode ? 'outline' : 'secondary'}
              size="sm"
              onClick={() => setAdvancedMode((v) => !v)}
            >
              {advancedMode ? 'Switch to Quick Add Mode' : 'Show Advanced Options'}
            </Button>
            <Button variant="outline" size="sm" onClick={handleBack}>
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Catalog</span>
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Main Multi-Section Form */}
        <div className="space-y-6 xl:col-span-8">
          {!advancedMode ? (
            <SettingsSection
              title="Quick Add Dish"
              description="Fill in the dish name, category, and price—we'll auto-generate a real food photo or you can upload your own."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold">Dish Name *</label>
                  <input
                    disabled={!canManage}
                    value={form.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setForm((p) => ({
                        ...p,
                        name,
                        slug: slugTouched ? p.slug : slugify(name),
                      }));
                      setDirty(true);
                    }}
                    placeholder="e.g. Paneer Tikka, Veg Hakka Noodles, Masala Chai"
                    className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold">Category *</label>
                  <select
                    disabled={!canManage}
                    value={form.categoryId}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, categoryId: e.target.value, subcategoryId: '' }));
                      setDirty(true);
                    }}
                    className="mt-1 h-10 w-full rounded-md border bg-card px-3 text-sm text-foreground"
                  >
                    {data.categories
                      .filter((c) => !c.parentCategoryId)
                      .map((c) => (
                        <option key={c.id} value={c.id} className="bg-card text-foreground">
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Price ({currency}) *</label>
                  <input
                    disabled={!canManage}
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.basePriceText}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, basePriceText: e.target.value }));
                      setDirty(true);
                    }}
                    className="mt-1 h-10 w-full rounded-md border bg-background px-3 font-mono text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold">Dietary Type</label>
                  <div className="mt-1 flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canManage}
                      variant={form.dietaryTags.includes('VEG') ? 'default' : 'outline'}
                      onClick={() => {
                        setForm((p) => ({ ...p, dietaryTags: ['VEG'] }));
                        setDirty(true);
                      }}
                      className="flex-1"
                    >
                      Veg
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canManage}
                      variant={form.dietaryTags.includes('NON_VEG') ? 'default' : 'outline'}
                      onClick={() => {
                        setForm((p) => ({ ...p, dietaryTags: ['NON_VEG'] }));
                        setDirty(true);
                      }}
                      className="flex-1"
                    >
                      Non-Veg
                    </Button>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold">Short Description (Optional)</label>
                  <input
                    disabled={!canManage}
                    value={form.description}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, description: e.target.value }));
                      setDirty(true);
                    }}
                    placeholder="Brief description shown to customers..."
                    className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>
              </div>
            </SettingsSection>
          ) : null}

          {/* Section 1: Food Image Gallery */}
          <SettingsSection
            title="1. Food Photography"
            description="Upload up to 6 private JPEG, PNG, or WebP photos—or auto-generate one from the dish name and replace it anytime."
          >
            {canManage ? (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 p-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={isGeneratingPhoto || !form.name.trim()}
                    onClick={() => void generateAndAttachPhoto(images)}
                    className="gap-1.5 font-semibold"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    <span>
                      {isGeneratingPhoto
                        ? 'Generating dish photo…'
                        : images.length > 0
                          ? 'Regenerate AI Photo'
                          : 'Auto-Generate Photo (Free AI)'}
                    </span>
                  </Button>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={autoGenerateIfEmpty}
                      onChange={(e) => setAutoGenerateIfEmpty(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-border accent-primary"
                    />
                    <span>Auto-generate on save if no photo</span>
                  </label>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Manual upload below overrides or replaces anytime
                </span>
              </div>
            ) : null}

            <MenuImageGalleryUploader
              images={images}
              disabled={!canManage}
              onUploadFile={(file, onProgress) =>
                uploadMenuAsset(data.restaurant.id, 'items', file, onProgress)
              }
              onChange={(next) => {
                setImages(next);
                setDirty(true);
              }}
              onRemoveImage={(img) => {
                setRemovedImagePaths((prev) => [...prev, img.storagePath]);
              }}
            />
          </SettingsSection>

          {advancedMode ? (
            <>
              {/* Section 2: Basic Information & Category */}
          <SettingsSection
            title="2. Basic Information & Categorization"
            description="Name, restaurant-unique URL slug, description, category, subcategory, and preparation time."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Dish Name *</label>
                <input
                  disabled={!canManage}
                  value={form.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setForm((p) => ({
                      ...p,
                      name,
                      slug: slugTouched ? p.slug : slugify(name),
                    }));
                    setDirty(true);
                  }}
                  placeholder="e.g. Paneer Tikka Masala"
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold">Unique Slug *</label>
                <input
                  disabled={!canManage}
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setForm((p) => ({ ...p, slug: slugify(e.target.value) }));
                    setDirty(true);
                  }}
                  placeholder="paneer-tikka-masala"
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 font-mono text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Description</label>
                <textarea
                  disabled={!canManage}
                  rows={3}
                  value={form.description}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, description: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="Describe preparation style, ingredients, and serving notes..."
                  className="mt-1 w-full rounded-md border bg-background p-2.5 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold">Primary Category *</label>
                <select
                  disabled={!canManage}
                  value={form.categoryId}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, categoryId: e.target.value, subcategoryId: '' }));
                    setDirty(true);
                  }}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Select category...</option>
                  {topCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold">Subcategory (Optional)</label>
                <select
                  disabled={!canManage || subcategoriesForSelected.length === 0}
                  value={form.subcategoryId}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, subcategoryId: e.target.value }));
                    setDirty(true);
                  }}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm disabled:opacity-60"
                >
                  <option value="">
                    {subcategoriesForSelected.length === 0 ? 'No subcategories' : 'None'}
                  </option>
                  {subcategoriesForSelected.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold">Preparation Time (Minutes)</label>
                <input
                  disabled={!canManage}
                  type="number"
                  min={1}
                  max={240}
                  value={form.prepTimeMinutes}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, prepTimeMinutes: Number(e.target.value) }));
                    setDirty(true);
                  }}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold">Display Order</label>
                <input
                  disabled={!canManage}
                  type="number"
                  min={0}
                  value={form.sortOrder}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, sortOrder: Number(e.target.value) }));
                    setDirty(true);
                  }}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
              </div>

              {(data.kitchenStations ?? []).length > 0 ? (
                <div className="sm:col-span-2 rounded-xl border bg-muted/20 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-foreground">
                        Kitchen Station Routing (Day 11 KDS)
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Leave unchecked to inherit category default; select one or more stations for item-specific or split KOT routing.
                      </p>
                    </div>
                    <StatusBadge
                      label={(() => {
                        const preview = resolveMenuItemStationPreview(
                          {
                            id: existingItem?.id ?? 'draft-item',
                            categoryId: form.categoryId,
                            subcategoryId: form.subcategoryId || null,
                            prepTimeMinutes: form.prepTimeMinutes,
                          },
                          data.categories,
                          stationRoutes.map((r, idx) => ({
                            menuItemId: existingItem?.id ?? 'draft-item',
                            stationId: r.stationId,
                            isPrimary: idx === 0,
                            prepTimeOverrideMinutes: r.prepTimeOverrideMinutes.trim()
                              ? Number(r.prepTimeOverrideMinutes)
                              : null,
                            sortOrder: idx,
                          })),
                          data.kitchenStations ?? []
                        );
                        return `Effective: ${preview.stations.map((s) => s.name).join(' + ')}`;
                      })()}
                      tone="info"
                      dot={false}
                    />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(data.kitchenStations ?? [])
                      .filter((st) => st.isActive && !st.deletedAt)
                      .map((st) => {
                        const selected = stationRoutes.find((r) => r.stationId === st.id);
                        return (
                          <div
                            key={st.id}
                            className={cn(
                              'flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs',
                              selected ? 'border-primary bg-primary/8' : 'bg-background'
                            )}
                          >
                            <label className="flex items-center gap-2 font-medium cursor-pointer">
                              <input
                                type="checkbox"
                                disabled={!canManage}
                                checked={Boolean(selected)}
                                onChange={(e) => {
                                  setStationRoutes((prev) =>
                                    e.target.checked
                                      ? [
                                          ...prev,
                                          {
                                            stationId: st.id,
                                            isPrimary: prev.length === 0,
                                            prepTimeOverrideMinutes: '',
                                          },
                                        ]
                                      : prev.filter((x) => x.stationId !== st.id)
                                  );
                                  setDirty(true);
                                }}
                              />
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: st.colorHex }}
                              />
                              <span>{st.name}</span>
                            </label>
                            {selected ? (
                              <input
                                type="number"
                                min={1}
                                max={180}
                                disabled={!canManage}
                                placeholder={`${form.prepTimeMinutes}m`}
                                title="Station prep minutes override"
                                value={selected.prepTimeOverrideMinutes}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setStationRoutes((prev) =>
                                    prev.map((x) =>
                                      x.stationId === st.id
                                        ? { ...x, prepTimeOverrideMinutes: val }
                                        : x
                                    )
                                  );
                                  setDirty(true);
                                }}
                                className="h-7 w-16 rounded border bg-card px-1.5 text-center font-mono text-[11px]"
                              />
                            ) : null}
                          </div>
                        );
                      })}
                  </div>
                </div>
              ) : null}
            </div>
          </SettingsSection>

          {/* Section 3: Pricing & Tax */}
          <SettingsSection
            title="3. Pricing & Tax Configuration"
            description="Stored safely in integer minor units (paise). Promotional price must be strictly lower than base price."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Base Price ({currency}) *</label>
                <input
                  disabled={!canManage}
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.basePriceText}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, basePriceText: e.target.value }));
                    setDirty(true);
                  }}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Stored as {basePricePaise} minor units
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold">
                  Promotional Price ({currency}, Optional)
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    disabled={!canManage}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Leave blank for none"
                    value={form.promoPriceText}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, promoPriceText: e.target.value }));
                      setDirty(true);
                    }}
                    className="h-9 flex-1 rounded-md border bg-background px-3 text-sm"
                  />
                  {discountPct !== null ? (
                    <StatusBadge label={`-${discountPct}% OFF`} tone="warning" dot={false} />
                  ) : null}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold">
                  Tax Category (from Restaurant Settings)
                </label>
                <select
                  disabled={!canManage}
                  value={form.taxCategoryName}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, taxCategoryName: e.target.value }));
                    setDirty(true);
                  }}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">
                    Restaurant Default ({(data.taxConfig.defaultTaxRateBps / 100).toFixed(2)}%
                    {data.taxConfig.taxInclusive ? ' Inclusive' : ' Exclusive'})
                  </option>
                  {data.taxConfig.taxCategories.map((tc) => (
                    <option key={tc.name} value={tc.name}>
                      {tc.name} ({(tc.rateBps / 100).toFixed(2)}%)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold">
                  Custom Tax Rate Override (Basis Points, Optional)
                </label>
                <input
                  disabled={!canManage}
                  type="number"
                  min={0}
                  max={10000}
                  placeholder={`Default: ${data.taxConfig.defaultTaxRateBps} bps`}
                  value={form.taxRateBpsOverride}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, taxRateBpsOverride: e.target.value }));
                    setDirty(true);
                  }}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
              </div>
            </div>
          </SettingsSection>

          {/* Section 4: Dietary, Allergens & Merchandising */}
          <SettingsSection
            title="4. Dietary Tags, Allergens & Culinary Badges"
            description="Help guests filter by Veg, Non-Veg, Vegan, Jain-friendly, Egg, Gluten-free, spice level, and allergens."
          >
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold">Dietary Tags *</p>
                <div className="flex flex-wrap gap-2">
                  {MENU_DIETARY_TAGS.map((tag) => {
                    const active = form.dietaryTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        disabled={!canManage}
                        onClick={() => toggleDietaryTag(tag)}
                        aria-pressed={active}
                        className={cn(
                          'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                          active
                            ? 'border-emeraldDeep bg-emeraldDeep text-white'
                            : 'bg-background text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {DIETARY_TAG_META[tag].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold">Spice Level</label>
                  <select
                    disabled={!canManage}
                    value={form.spiceLevel}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, spiceLevel: e.target.value as MenuSpiceLevel }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    {MENU_SPICE_LEVELS.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Allergen Notes (Optional)</label>
                  <input
                    disabled={!canManage}
                    value={form.allergenNotes}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, allergenNotes: e.target.value }));
                      setDirty(true);
                    }}
                    placeholder="e.g. Prepared in kitchen handling cashews"
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold">Common Allergens</p>
                <div className="flex flex-wrap gap-1.5">
                  {MENU_COMMON_ALLERGENS.map((allergen) => {
                    const active = form.allergens.includes(allergen);
                    return (
                      <button
                        key={allergen}
                        type="button"
                        disabled={!canManage}
                        onClick={() => toggleAllergen(allergen)}
                        className={cn(
                          'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                          active
                            ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                            : 'bg-background text-muted-foreground'
                        )}
                      >
                        {allergen}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <PreferenceToggle
                  label="Bestseller"
                  description="Highlight as guest favorite"
                  checked={form.isBestseller}
                  disabled={!canManage}
                  onChange={(v) => {
                    setForm((p) => ({ ...p, isBestseller: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Chef Recommended"
                  description="Mark as Chef's Pick"
                  checked={form.isChefRecommended}
                  disabled={!canManage}
                  onChange={(v) => {
                    setForm((p) => ({ ...p, isChefRecommended: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Featured Item"
                  description="Pin in featured spotlight"
                  checked={form.isFeatured}
                  disabled={!canManage}
                  onChange={(v) => {
                    setForm((p) => ({ ...p, isFeatured: v }));
                    setDirty(true);
                  }}
                />
              </div>
            </div>
          </SettingsSection>

          {/* Section 5: Portion / Size Variants */}
          <SettingsSection
            title="5. Variants & Portion Pricing"
            description="Optional sizes or portions (Small/Medium/Large, Half/Full, Regular/Jumbo) with independent pricing."
            action={
              canManage ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setVariants((prev) => [
                      ...prev,
                      {
                        name: '',
                        priceText: form.basePriceText || '0.00',
                        isAvailable: true,
                        isDefault: prev.length === 0,
                        skuCode: '',
                      },
                    ]);
                    setDirty(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Variant</span>
                </Button>
              ) : undefined
            }
          >
            <div className="space-y-3">
              {canManage ? (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-muted-foreground">Quick presets:</span>
                  {VARIANT_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyVariantPreset(preset.rows)}
                      className="rounded-full border bg-background px-2.5 py-1 font-medium hover:bg-muted"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              ) : null}

              {variants.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
                  No variants added. Guests will order at the dish&apos;s base or promotional price.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {variants.map((variant, idx) => (
                    <div
                      key={`${variant.id ?? 'new'}-${idx}`}
                      className="grid items-center gap-2.5 rounded-xl border bg-background p-3 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-4">
                        <label className="text-[11px] font-semibold text-muted-foreground">
                          Variant Name
                        </label>
                        <input
                          disabled={!canManage}
                          value={variant.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, name: val } : x))
                            );
                            setDirty(true);
                          }}
                          placeholder="e.g. Half Portion"
                          className="mt-1 h-8 w-full rounded-md border bg-card px-2.5 text-xs"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="text-[11px] font-semibold text-muted-foreground">
                          Price ({currency})
                        </label>
                        <input
                          disabled={!canManage}
                          type="number"
                          step="0.01"
                          min="0"
                          value={variant.priceText}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, priceText: val } : x))
                            );
                            setDirty(true);
                          }}
                          className="mt-1 h-8 w-full rounded-md border bg-card px-2.5 text-xs"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="flex items-center gap-1.5 pt-4 text-xs font-medium">
                          <input
                            type="radio"
                            name="default-variant"
                            disabled={!canManage}
                            checked={variant.isDefault}
                            onChange={() => {
                              setVariants((prev) =>
                                prev.map((x, i) => ({ ...x, isDefault: i === idx }))
                              );
                              setDirty(true);
                            }}
                          />
                          <span>Default</span>
                        </label>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="flex items-center gap-1.5 pt-4 text-xs font-medium">
                          <input
                            type="checkbox"
                            disabled={!canManage}
                            checked={variant.isAvailable}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setVariants((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, isAvailable: checked } : x))
                              );
                              setDirty(true);
                            }}
                          />
                          <span>Available</span>
                        </label>
                      </div>

                      <div className="flex justify-end pt-4 sm:col-span-1">
                        {canManage ? (
                          <button
                            type="button"
                            onClick={() => {
                              setVariants((prev) => prev.filter((_, i) => i !== idx));
                              setDirty(true);
                            }}
                            aria-label="Remove variant"
                            className="rounded p-1.5 text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </SettingsSection>

          {/* Section 6: Reusable Add-on Groups */}
          <SettingsSection
            title="6. Add-on Groups & Customizations"
            description="Link reusable add-on groups (extra toppings, cheese, spice preferences) with optional per-dish min/max overrides."
            action={
              <Button size="sm" variant="outline" onClick={() => navigate('/menu/addons')}>
                <Layers className="h-3.5 w-3.5" />
                <span>Manage Add-on Library</span>
              </Button>
            }
          >
            {data.addonGroups.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
                No add-on groups created yet. Visit Add-on Groups to create reusable toppings or customization sets.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.addonGroups.map((group) => {
                  const linkIdx = addonLinks.findIndex((l) => l.addonGroupId === group.id);
                  const attached = linkIdx !== -1;
                  const link = attached ? addonLinks[linkIdx]! : null;

                  return (
                    <div
                      key={group.id}
                      className={cn(
                        'rounded-xl border p-3 transition-colors',
                        attached ? 'border-primary/40 bg-primary/5' : 'bg-background'
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex cursor-pointer items-center gap-2.5">
                          <input
                            type="checkbox"
                            disabled={!canManage}
                            checked={attached}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setAddonLinks((prev) => [
                                  ...prev,
                                  {
                                    addonGroupId: group.id,
                                    isRequiredOverride: null,
                                    minSelectionsOverride: '',
                                    maxSelectionsOverride: '',
                                  },
                                ]);
                              } else {
                                setAddonLinks((prev) =>
                                  prev.filter((l) => l.addonGroupId !== group.id)
                                );
                              }
                              setDirty(true);
                            }}
                            className="h-4 w-4 accent-primary"
                          />
                          <div>
                            <p className="text-sm font-semibold text-foreground">{group.name}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {group.addons.length} option(s) · Default:{' '}
                              {group.isRequired ? 'Required' : 'Optional'} ({group.minSelections}–
                              {group.maxSelections})
                            </p>
                          </div>
                        </label>
                        <StatusBadge
                          label={group.isRequired ? 'Required' : 'Optional'}
                          tone={group.isRequired ? 'warning' : 'neutral'}
                          dot={false}
                        />
                      </div>

                      {attached && link ? (
                        <div className="mt-3 grid gap-2 border-t pt-3 sm:grid-cols-3">
                          <div>
                            <label className="text-[11px] font-medium text-muted-foreground">
                              Required Override
                            </label>
                            <select
                              disabled={!canManage}
                              value={
                                link.isRequiredOverride === null
                                  ? 'inherit'
                                  : link.isRequiredOverride
                                    ? 'true'
                                    : 'false'
                              }
                              onChange={(e) => {
                                const val =
                                  e.target.value === 'inherit'
                                    ? null
                                    : e.target.value === 'true';
                                setAddonLinks((prev) =>
                                  prev.map((x) =>
                                    x.addonGroupId === group.id
                                      ? { ...x, isRequiredOverride: val }
                                      : x
                                  )
                                );
                                setDirty(true);
                              }}
                              className="mt-1 h-8 w-full rounded-md border bg-card px-2 text-xs"
                            >
                              <option value="inherit">Inherit Group Default</option>
                              <option value="true">Force Required</option>
                              <option value="false">Force Optional</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] font-medium text-muted-foreground">
                              Min Override
                            </label>
                            <input
                              disabled={!canManage}
                              type="number"
                              min={0}
                              placeholder={`Default: ${group.minSelections}`}
                              value={link.minSelectionsOverride}
                              onChange={(e) => {
                                const val = e.target.value;
                                setAddonLinks((prev) =>
                                  prev.map((x) =>
                                    x.addonGroupId === group.id
                                      ? { ...x, minSelectionsOverride: val }
                                      : x
                                  )
                                );
                                setDirty(true);
                              }}
                              className="mt-1 h-8 w-full rounded-md border bg-card px-2 text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-medium text-muted-foreground">
                              Max Override
                            </label>
                            <input
                              disabled={!canManage}
                              type="number"
                              min={1}
                              placeholder={`Default: ${group.maxSelections}`}
                              value={link.maxSelectionsOverride}
                              onChange={(e) => {
                                const val = e.target.value;
                                setAddonLinks((prev) =>
                                  prev.map((x) =>
                                    x.addonGroupId === group.id
                                      ? { ...x, maxSelectionsOverride: val }
                                      : x
                                  )
                                );
                                setDirty(true);
                              }}
                              className="mt-1 h-8 w-full rounded-md border bg-card px-2 text-xs"
                            />
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </SettingsSection>

          {/* Section 7: Availability & Scheduling */}
          <SettingsSection
            title="7. Availability & Menu Scheduling"
            description={`Evaluated against ${data.restaurant.timezone}. Unchecked schedules mean the dish is available all day.`}
          >
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold">Availability Status</label>
                <div className="mt-1.5 grid gap-2 sm:grid-cols-4">
                  {MENU_ITEM_AVAILABILITY_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={!canManage}
                      onClick={() => {
                        setForm((p) => ({ ...p, availabilityStatus: st }));
                        setDirty(true);
                      }}
                      className={cn(
                        'rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                        form.availabilityStatus === st
                          ? 'border-emeraldDeep bg-emeraldDeep text-white'
                          : 'bg-background text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold">Active Menu Schedules (Optional)</p>
                  <button
                    type="button"
                    onClick={() => navigate('/menu/schedules')}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Configure Schedules →
                  </button>
                </div>

                {data.schedules.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                    No menu schedules defined yet. This item will follow regular restaurant operating hours.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {data.schedules.map((sched) => {
                      const checked = scheduleIds.includes(sched.id);
                      const overnight = sched.endTime < sched.startTime;
                      return (
                        <label
                          key={sched.id}
                          className={cn(
                            'flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs',
                            checked ? 'border-primary bg-primary/5' : 'bg-background'
                          )}
                        >
                          <input
                            type="checkbox"
                            disabled={!canManage}
                            checked={checked}
                            onChange={(e) => {
                              setScheduleIds((prev) =>
                                e.target.checked
                                  ? [...prev, sched.id]
                                  : prev.filter((id) => id !== sched.id)
                              );
                              setDirty(true);
                            }}
                            className="mt-0.5 h-4 w-4 accent-primary"
                          />
                          <div>
                            <p className="font-semibold text-foreground">{sched.name}</p>
                            <p className="text-muted-foreground">
                              {sched.startTime} – {sched.endTime}
                              {overnight ? ' (+1 day)' : ''}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </SettingsSection>

          {/* Section 8: Multilingual Customer Menu Translations */}
          <SettingsSection
            title="8. Hindi & Gujarati Translations (Optional)"
            description="Customer Digital Menu displays localized dish names & descriptions when selected, falling back to English when left blank."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                <p className="text-xs font-bold text-foreground">हिन्दी (Hindi)</p>
                <input
                  disabled={!canManage}
                  value={translations.hiName}
                  onChange={(e) => {
                    setTranslations((p) => ({ ...p, hiName: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="डिश का नाम (उदा. पनीर टिक्का मसाला)"
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
                <textarea
                  disabled={!canManage}
                  rows={2}
                  value={translations.hiDescription}
                  onChange={(e) => {
                    setTranslations((p) => ({ ...p, hiDescription: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="डिश का विवरण (वैकल्पिक)"
                  className="w-full rounded-md border bg-background p-2 text-xs"
                />
              </div>

              <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                <p className="text-xs font-bold text-foreground">ગુજરાતી (Gujarati)</p>
                <input
                  disabled={!canManage}
                  value={translations.guName}
                  onChange={(e) => {
                    setTranslations((p) => ({ ...p, guName: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="વાનગીનું નામ (દા.ત. પનીર ટિક્કા મસાલા)"
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
                <textarea
                  disabled={!canManage}
                  rows={2}
                  value={translations.guDescription}
                  onChange={(e) => {
                    setTranslations((p) => ({ ...p, guDescription: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="વાનગીની વિગત (વૈકલ્પિક)"
                  className="w-full rounded-md border bg-background p-2 text-xs"
                />
              </div>
            </div>
          </SettingsSection>
            </>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-dashed border-border bg-card/50 px-4 py-3 text-xs text-muted-foreground">
              <span>Need variants, add-on groups, kitchen station routing, or Hindi/Gujarati dish translations?</span>
              <Button type="button" variant="outline" size="sm" onClick={() => setAdvancedMode(true)}>
                Show Advanced Options
              </Button>
            </div>
          )}
        </div>

        {/* Sticky Live Dish Preview Panel */}
        <aside className="xl:col-span-4">
          <div className="sticky top-6 space-y-4">
            <Card className="overflow-hidden border-emerald-200 bg-[#FAF8F5] shadow-elevated dark:border-emerald-900 dark:bg-card">
              <CardHeader className="bg-emeraldDeep text-white">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 font-heading text-base">
                    <Sparkles className="h-4 w-4 text-amber-300" />
                    <span>Live Dish Preview</span>
                  </CardTitle>
                  <StatusBadge
                    label={liveNow ? 'Live Now' : 'Scheduled / Off'}
                    tone={liveNow ? 'success' : 'warning'}
                  />
                </div>
                <CardDescription className="text-emerald-100/80">
                  Real-time Customer Menu card preview
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4 p-4">
                <div className="overflow-hidden rounded-xl border bg-card p-3.5 shadow-subtle">
                  <div className="flex gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <DietaryMark tags={form.dietaryTags} />
                        <MenuHighlightBadges
                          isBestseller={form.isBestseller}
                          isChefRecommended={form.isChefRecommended}
                          isFeatured={form.isFeatured}
                        />
                      </div>

                      <h3 className="font-heading text-base font-bold text-foreground">
                        {form.name.trim() || 'Untitled Dish'}
                      </h3>
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {form.description.trim() ||
                          'Dish description will appear here for dining guests.'}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <SpiceLevelBadge spiceLevel={form.spiceLevel} />
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {form.prepTimeMinutes}m
                        </span>
                      </div>

                      <div className="flex items-baseline gap-2 pt-2">
                        <span className="font-heading text-base font-extrabold text-foreground">
                          {formatCurrencyFromPaise(
                            promoPricePaise ?? basePricePaise,
                            currency
                          )}
                        </span>
                        {promoPricePaise !== null && promoPricePaise < basePricePaise ? (
                          <span className="text-xs text-muted-foreground line-through">
                            {formatCurrencyFromPaise(basePricePaise, currency)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border bg-muted">
                      {primaryPreviewImg ? (
                        <img
                          src={primaryPreviewImg}
                          alt={form.name || 'Dish preview'}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                          <UtensilsCrossed className="h-7 w-7 opacity-50" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Availability:</span>
                    <MenuAvailabilityBadge status={form.availabilityStatus} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Portion Variants:</span>
                    <span className="font-semibold">{variants.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Add-on Groups:</span>
                    <span className="font-semibold">{addonLinks.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Active Schedules:</span>
                    <span className="font-semibold">
                      {scheduleIds.length === 0 ? 'All Day' : `${scheduleIds.length} window(s)`}
                    </span>
                  </div>
                </div>

                <DietaryBadgeGroup tags={form.dietaryTags} compact />

                {!isNew && itemId ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/inventory/recipes?menuItemId=${itemId}`)}
                    className="w-full"
                  >
                    Configure Recipe & Food Cost
                  </Button>
                ) : null}

                {canManage ? (
                  <div className="flex gap-2 border-t pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleBack}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      disabled={mutations.saveItem.isPending}
                      onClick={() => void handleSave()}
                      className="flex-1"
                    >
                      {mutations.saveItem.isPending ? 'Saving...' : 'Save Dish'}
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </aside>
      </div>

      {canManage ? (
        <SaveChangesBar
          dirty={dirty}
          saving={mutations.saveItem.isPending}
          onSave={() => void handleSave()}
          onReset={() => {
            void refetch();
            setDirty(false);
          }}
        />
      ) : null}

      <UnsavedChangesDialog
        open={confirmLeaveOpen}
        onCancel={() => setConfirmLeaveOpen(false)}
        onConfirmLeave={() => {
          setDirty(false);
          navigate('/menu');
        }}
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
