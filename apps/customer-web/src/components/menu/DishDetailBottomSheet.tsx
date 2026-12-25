import * as React from 'react';
import {
  AlertCircle,
  Clock,
  Minus,
  Plus,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  CustomerCartAddonSnapshot,
  CustomerCartItem,
  CustomerMenuLanguage,
  PublicMenuAddonGroup,
  PublicMenuItem,
  PublicMenuSchedule,
} from '@restropilot/types';
import {
  formatCurrencyFromPaise,
  isMenuItemAvailableAt,
  resolveLocalizedMenuText,
  validateAndComputeMenuSelectionPrice,
} from '@restropilot/utils';
import {
  Button,
  DietaryBadgeGroup,
  DietaryMark,
  ResponsiveModal,
  SpiceLevelBadge,
  StatusBadge,
} from '@restropilot/ui';
import { getCustomerUiMessages } from '../../i18n/messages';
import type { AddCartSelectionInput } from '../../stores/useCustomerCartStore';

export interface DishDetailBottomSheetProps {
  open: boolean;
  onClose: () => void;
  item: PublicMenuItem | null;
  editingLine?: CustomerCartItem | null;
  addonGroups: readonly PublicMenuAddonGroup[];
  schedules: readonly PublicMenuSchedule[];
  currency: string;
  timezone: string;
  language: CustomerMenuLanguage;
  allowSpecialInstructions: boolean;
  onConfirmSelection: (selection: AddCartSelectionInput, editingCartLineId?: string) => void;
}

export function DishDetailBottomSheet({
  open,
  onClose,
  item,
  editingLine,
  addonGroups,
  schedules,
  currency,
  timezone,
  language,
  allowSpecialInstructions,
  onConfirmSelection,
}: DishDetailBottomSheetProps) {
  const t = getCustomerUiMessages(language);

  const [activeImageIdx, setActiveImageIdx] = React.useState(0);
  const [selectedVariantId, setSelectedVariantId] = React.useState<string | null>(null);
  const [selectedAddonIds, setSelectedAddonIds] = React.useState<string[]>([]);
  const [quantity, setQuantity] = React.useState(1);
  const [instructions, setInstructions] = React.useState('');

  React.useEffect(() => {
    if (!open || !item) return;
    setActiveImageIdx(0);
    if (editingLine) {
      setSelectedVariantId(editingLine.variantId);
      setSelectedAddonIds(editingLine.addons.map((a) => a.addonId));
      setQuantity(editingLine.quantity);
      setInstructions(editingLine.instructions);
      return;
    }
    const availableVariants = item.variants.filter((v) => v.isAvailable);
    const defaultVar =
      availableVariants.find((v) => v.isDefault) ?? availableVariants[0] ?? null;
    setSelectedVariantId(defaultVar?.id ?? null);
    setSelectedAddonIds([]);
    setQuantity(1);
    setInstructions('');
  }, [open, item, editingLine]);

  const scheduleMap = React.useMemo(
    () => new Map(schedules.map((s) => [s.id, s])),
    [schedules]
  );
  const groupMap = React.useMemo(
    () => new Map(addonGroups.map((g) => [g.id, g])),
    [addonGroups]
  );

  const linkedGroups = React.useMemo(() => {
    if (!item) return [];
    return item.addonGroupLinks
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((link) => {
        const grp = groupMap.get(link.addonGroupId);
        if (!grp) return null;
        const effRequired = link.isRequiredOverride ?? grp.isRequired;
        const effMinRaw = link.minSelectionsOverride ?? grp.minSelections;
        const effMin = effRequired ? Math.max(1, effMinRaw) : effMinRaw;
        const effMax = Math.max(effMin, link.maxSelectionsOverride ?? grp.maxSelections);
        return {
          ...grp,
          effectiveRequired: effRequired,
          effectiveMin: effMin,
          effectiveMax: effMax,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [item, groupMap]);

  if (!item) {
    return null;
  }

  const localizedItemName = resolveLocalizedMenuText(
    item.name,
    item.translations,
    language,
    'name'
  );
  const localizedItemDesc = resolveLocalizedMenuText(
    item.description,
    item.translations,
    language,
    'description'
  );

  const linkedSchedules = item.scheduleIds
    .map((id) => scheduleMap.get(id))
    .filter((s): s is PublicMenuSchedule => Boolean(s));
  const isAvailableNow = isMenuItemAvailableAt(
    item.availabilityStatus,
    linkedSchedules,
    timezone
  );

  const availableAddons = linkedGroups.flatMap((g) => g.addons.filter((a) => a.isAvailable));
  const selectedVariant = item.variants.find((v) => v.id === selectedVariantId) ?? null;

  const evaluation = validateAndComputeMenuSelectionPrice({
    basePricePaise: item.basePricePaise,
    promoPricePaise: item.promoPricePaise,
    selectedVariantPricePaise: selectedVariant ? selectedVariant.pricePaise : null,
    addonPricesPaise: availableAddons.map((a) => ({ id: a.id, pricePaise: a.pricePaise })),
    groupRules: linkedGroups.map((g) => ({
      id: g.id,
      name: resolveLocalizedMenuText(g.name, g.translations, language, 'name'),
      isRequired: g.effectiveRequired,
      minSelections: g.effectiveMin,
      maxSelections: g.effectiveMax,
      addonIds: g.addons.filter((a) => a.isAvailable).map((a) => a.id),
    })),
    selectedAddonIds,
  });

  const variantMissing =
    item.variants.some((v) => v.isAvailable) && (!selectedVariant || !selectedVariant.isAvailable);

  const canSubmit = isAvailableNow && evaluation.valid && !variantMissing;
  const activeImages = item.images.filter((img) => Boolean(img.signedUrl));
  const currentImg = activeImages[activeImageIdx] ?? activeImages[0];

  const toggleAddon = (groupId: string, addonId: string, maxSelections: number) => {
    const group = linkedGroups.find((g) => g.id === groupId);
    if (!group) return;
    const groupAddonSet = new Set(group.addons.map((a) => a.id));

    setSelectedAddonIds((prev) => {
      if (prev.includes(addonId)) {
        return prev.filter((id) => id !== addonId);
      }
      if (maxSelections === 1) {
        return [...prev.filter((id) => !groupAddonSet.has(id)), addonId];
      }
      const selectedCountInGroup = prev.filter((id) => groupAddonSet.has(id)).length;
      if (selectedCountInGroup >= maxSelections) {
        return prev;
      }
      return [...prev, addonId];
    });
  };

  const handleConfirm = () => {
    if (!canSubmit) return;
    const addonSnapshots: CustomerCartAddonSnapshot[] = selectedAddonIds
      .map((id) => {
        const found = availableAddons.find((a) => a.id === id);
        if (!found) return null;
        return {
          addonId: found.id,
          name: resolveLocalizedMenuText(found.name, found.translations, language, 'name'),
          pricePaise: found.pricePaise,
        };
      })
      .filter((x): x is CustomerCartAddonSnapshot => x !== null);

    onConfirmSelection(
      {
        menuItemId: item.id,
        itemName: localizedItemName,
        imageUrl: activeImages.find((i) => i.isPrimary)?.signedUrl ?? activeImages[0]?.signedUrl ?? null,
        variantId: selectedVariant?.id ?? null,
        variantName: selectedVariant
          ? resolveLocalizedMenuText(
              selectedVariant.name,
              selectedVariant.translations,
              language,
              'name'
            )
          : null,
        addons: addonSnapshots,
        instructions: allowSpecialInstructions ? instructions.trim() : '',
        quantity,
        unitPricePaise: evaluation.unitPricePaise,
        addonsTotalPaise: evaluation.addonsTotalPaise,
        taxRateBpsOverride: item.taxRateBpsOverride,
      },
      editingLine?.cartLineId
    );
    onClose();
  };

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title={localizedItemName}
      description={
        item.availabilityStatus === 'SOLD_OUT'
          ? t.soldOut
          : !isAvailableNow
            ? t.unavailableSchedule
            : undefined
      }
    >
      <div className="space-y-4">
        {/* Image Gallery */}
        {currentImg?.signedUrl ? (
          <div className="space-y-2">
            <div className="relative h-52 w-full overflow-hidden rounded-2xl bg-muted">
              <img
                src={currentImg.signedUrl}
                alt={currentImg.altText ?? localizedItemName}
                className="h-full w-full object-cover"
              />
            </div>
            {activeImages.length > 1 ? (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {activeImages.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                      idx === activeImageIdx ? 'border-emerald-700' : 'border-transparent opacity-70'
                    }`}
                  >
                    <img
                      src={img.signedUrl ?? ''}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex h-36 w-full items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground">
            <UtensilsCrossed className="h-8 w-8 opacity-60" aria-hidden="true" />
          </div>
        )}

        {/* Dietary, Prep & Pricing Overview */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <DietaryMark tags={item.dietaryTags} />
              <SpiceLevelBadge spiceLevel={item.spiceLevel} />
              <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {item.prepTimeMinutes} {t.prepTimeMinutes}
              </span>
            </div>
            <div className="text-right">
              {item.promoPricePaise !== null && item.variants.length === 0 ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground line-through">
                    {formatCurrencyFromPaise(item.basePricePaise, currency)}
                  </span>
                  <span className="font-heading text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                    {formatCurrencyFromPaise(item.promoPricePaise, currency)}
                  </span>
                </div>
              ) : (
                <span className="font-heading text-base font-extrabold text-foreground">
                  {formatCurrencyFromPaise(evaluation.unitPricePaise, currency)}
                </span>
              )}
            </div>
          </div>

          <DietaryBadgeGroup tags={item.dietaryTags} />

          {localizedItemDesc ? (
            <p className="text-sm leading-relaxed text-muted-foreground">{localizedItemDesc}</p>
          ) : null}

          {item.allergens.length > 0 || item.allergenNotes ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <span className="font-semibold">{t.allergensLabel}: </span>
              {[...item.allergens, item.allergenNotes].filter(Boolean).join(' · ')}
            </div>
          ) : null}
        </div>

        {/* Variant Selection */}
        {item.variants.length > 0 ? (
          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-foreground">
                {t.variantsLabel}
              </p>
              <StatusBadge label={t.addonsRequired} tone="warning" />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {item.variants
                .slice()
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((variant) => {
                  const selected = selectedVariantId === variant.id;
                  const vName = resolveLocalizedMenuText(
                    variant.name,
                    variant.translations,
                    language,
                    'name'
                  );
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={!variant.isAvailable}
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                        !variant.isAvailable
                          ? 'cursor-not-allowed opacity-45'
                          : selected
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-100'
                            : 'bg-background hover:border-primary/50'
                      }`}
                    >
                      <span>{vName}</span>
                      <span>
                        {variant.isAvailable
                          ? formatCurrencyFromPaise(variant.pricePaise, currency)
                          : t.soldOut}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        ) : null}

        {/* Add-on Groups */}
        {linkedGroups.map((group) => {
          const gName = resolveLocalizedMenuText(
            group.name,
            group.translations,
            language,
            'name'
          );
          const groupAddonIds = new Set(group.addons.map((a) => a.id));
          const chosenCount = selectedAddonIds.filter((id) => groupAddonIds.has(id)).length;
          return (
            <div key={group.id} className="space-y-2 border-t pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-foreground">
                    {gName}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {group.effectiveRequired ? `${t.addonsRequired} (${group.effectiveMin}–${group.effectiveMax})` : `${t.addonsOptional} (max ${group.effectiveMax})`}
                    {' · '}
                    Selected {chosenCount}/{group.effectiveMax}
                  </p>
                </div>
                <StatusBadge
                  label={group.effectiveRequired ? t.addonsRequired : t.addonsOptional}
                  tone={group.effectiveRequired ? 'warning' : 'neutral'}
                />
              </div>

              <div className="space-y-1.5">
                {group.addons
                  .slice()
                  .sort((a, b) => a.sortOrder - b.sortOrder)
                  .map((addon) => {
                    const checked = selectedAddonIds.includes(addon.id);
                    const aName = resolveLocalizedMenuText(
                      addon.name,
                      addon.translations,
                      language,
                      'name'
                    );
                    return (
                      <button
                        key={addon.id}
                        type="button"
                        disabled={!addon.isAvailable}
                        onClick={() => toggleAddon(group.id, addon.id, group.effectiveMax)}
                        className={`flex min-h-[42px] w-full items-center justify-between rounded-xl border px-3 py-2 text-xs transition-all ${
                          !addon.isAvailable
                            ? 'cursor-not-allowed opacity-45'
                            : checked
                              ? 'border-emerald-700 bg-emerald-50/70 font-semibold text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-100'
                              : 'bg-background hover:border-primary/50'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <span
                            className={`inline-block h-2 w-2 rounded-full ${
                              addon.isVeg ? 'bg-emerald-600' : 'bg-red-600'
                            }`}
                            aria-hidden="true"
                          />
                          {aName}
                        </span>
                        <span>
                          {!addon.isAvailable
                            ? t.soldOut
                            : addon.pricePaise > 0
                              ? `+ ${formatCurrencyFromPaise(addon.pricePaise, currency)}`
                              : 'Included'}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          );
        })}

        {/* Special Kitchen Instructions */}
        {allowSpecialInstructions ? (
          <div className="space-y-1.5 border-t pt-3">
            <label htmlFor="dish-special-notes" className="block text-xs font-bold uppercase tracking-wide">
              {t.specialInstructions}
            </label>
            <textarea
              id="dish-special-notes"
              rows={2}
              maxLength={200}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder={t.instructionsPlaceholder}
              className="w-full rounded-xl border bg-background p-2.5 text-sm"
            />
          </div>
        ) : null}

        {/* Validation Feedback */}
        {!evaluation.valid ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{evaluation.errors[0]}</span>
          </div>
        ) : null}

        {/* Quantity Stepper + Dynamic Add CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <div className="inline-flex items-center rounded-xl border bg-background">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-[32px] text-center font-heading text-sm font-bold">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(99, q + 1))}
              aria-label="Increase quantity"
              className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <Button
            type="button"
            disabled={!canSubmit}
            onClick={handleConfirm}
            className="min-h-[44px] flex-1 bg-emeraldDeep text-white hover:bg-emerald-900"
          >
            <Sparkles className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {editingLine ? t.updateItem : t.addToCart} ·{' '}
            {formatCurrencyFromPaise(evaluation.totalPricePaise * quantity, currency)}
          </Button>
        </div>
      </div>
    </ResponsiveModal>
  );
}
