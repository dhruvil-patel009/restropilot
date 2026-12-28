import * as React from 'react';
import { ChefHat, Plus, Save, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  RECIPE_OVERRIDE_MODES,
  RECIPE_SCOPE_TYPES,
  type RecipeOverrideMode,
  type RecipeScopeType,
} from '@restropilot/types';
import {
  BentoCard,
  Button,
  EmptyState,
  ErrorState,
  RecipeCostSummaryCard,
  SearchInput,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { computeRecipeCostSummary } from '@restropilot/utils';
import {
  useInventoryCommandBundle,
  useInventoryMutations,
} from '../../hooks/useInventoryData';
import { useMenuStudioBundle } from '../../hooks/useMenuData';
import { InventoryStudioHeader } from '../../components/inventory/InventoryStudioHeader';
import { LabeledInput, SelectControl } from '../../components/inventory/LabeledInput';

interface EditableRecipeLine {
  inventoryItemId: string;
  scopeType: RecipeScopeType;
  variantId: string | null;
  addonId: string | null;
  overrideMode: RecipeOverrideMode;
  replacesInventoryItemId: string | null;
  quantity: string;
  unitId: string;
  wastageFactorPct: string;
  notes: string;
}

export interface RecipeCostingStudioPageProps {
  restaurantName: string;
  currency: string;
}

export function RecipeCostingStudioPage({
  restaurantName,
  currency,
}: RecipeCostingStudioPageProps) {
  const [searchParams] = useSearchParams();
  const initialMenuItemId = searchParams.get('menuItemId') ?? '';

  const permissions = usePermissions();
  const canManageRecipes = hasPermission(permissions, 'inventory.recipes.manage');

  const invQuery = useInventoryCommandBundle();
  const menuQuery = useMenuStudioBundle();
  const mutations = useInventoryMutations();

  const [menuSearch, setMenuSearch] = React.useState('');
  const [selectedMenuItemId, setSelectedMenuItemId] = React.useState(initialMenuItemId);
  const [previewVariantId, setPreviewVariantId] = React.useState('');
  const [previewAddonId, setPreviewAddonId] = React.useState('');

  const [recipeName, setRecipeName] = React.useState('');
  const [yieldQty, setYieldQty] = React.useState('1');
  const [yieldUnit, setYieldUnit] = React.useState('serving');
  const [prepMinutes, setPrepMinutes] = React.useState('');
  const [prepNotes, setPrepNotes] = React.useState('');
  const [createNewVersion, setCreateNewVersion] = React.useState(true);
  const [lines, setLines] = React.useState<EditableRecipeLine[]>([]);

  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    tone: 'success' | 'error';
  } | null>(null);

  const bundle = invQuery.data;
  const menuBundle = menuQuery.data;

  const activeMenuItems = React.useMemo(
    () => (menuBundle?.items ?? []).filter((item) => !item.deletedAt),
    [menuBundle?.items]
  );

  React.useEffect(() => {
    if (!selectedMenuItemId && activeMenuItems.length > 0) {
      setSelectedMenuItemId(activeMenuItems[0]!.id);
    }
  }, [selectedMenuItemId, activeMenuItems]);

  const selectedMenuItem = activeMenuItems.find((m) => m.id === selectedMenuItemId) ?? null;
  const activeRecipe = React.useMemo(() => {
    if (!bundle || !selectedMenuItem) return null;
    return (
      bundle.recipes.find((r) => r.menuItemId === selectedMenuItem.id && r.isActive) ??
      bundle.recipes.find((r) => r.menuItemId === selectedMenuItem.id) ??
      null
    );
  }, [bundle, selectedMenuItem]);

  const lastLoadedKeyRef = React.useRef<string>('');

  React.useEffect(() => {
    if (!selectedMenuItem) return;
    const nextKey = `${selectedMenuItem.id}:${activeRecipe?.id ?? 'new'}`;
    if (lastLoadedKeyRef.current === nextKey) return;
    lastLoadedKeyRef.current = nextKey;
    setPreviewVariantId('');
    setPreviewAddonId('');
    if (activeRecipe) {
      setRecipeName(activeRecipe.recipeName);
      setYieldQty(String(activeRecipe.yieldQuantity));
      setYieldUnit(activeRecipe.yieldUnit);
      setPrepMinutes(
        activeRecipe.expectedPrepMinutes !== null ? String(activeRecipe.expectedPrepMinutes) : ''
      );
      setPrepNotes(activeRecipe.preparationNotes ?? '');
      setLines(
        activeRecipe.ingredients.map((ing) => ({
          inventoryItemId: ing.inventoryItemId,
          scopeType: ing.scopeType,
          variantId: ing.variantId,
          addonId: ing.addonId,
          overrideMode: ing.overrideMode,
          replacesInventoryItemId: ing.replacesInventoryItemId,
          quantity: String(ing.quantity),
          unitId: ing.unitId ?? '',
          wastageFactorPct: String(ing.wastageFactorPct),
          notes: ing.notes ?? '',
        }))
      );
    } else {
      setRecipeName(`${selectedMenuItem.name} Standard Recipe`);
      setYieldQty('1');
      setYieldUnit('serving');
      setPrepMinutes(String(selectedMenuItem.prepTimeMinutes || 15));
      setPrepNotes('');
      setLines([]);
    }
  }, [selectedMenuItem, activeRecipe]);

  if (invQuery.isLoading || menuQuery.isLoading) {
    return (
      <div className="space-y-6">
        <InventoryStudioHeader
          restaurantName={restaurantName}
          title="Recipe & Food Cost Studio"
          description="Map base ingredients, variant overrides, and add-on recipes with live ingredient margin analytics."
          realtimeState={invQuery.realtimeState}
        />
        <SkeletonLoader className="h-72 w-full" />
      </div>
    );
  }

  if (invQuery.error || menuQuery.error || !bundle || !menuBundle) {
    return (
      <div className="space-y-6">
        <InventoryStudioHeader
          restaurantName={restaurantName}
          title="Recipe & Food Cost Studio"
          description="Map base ingredients, variant overrides, and add-on recipes with live ingredient margin analytics."
          realtimeState={invQuery.realtimeState}
        />
        <ErrorState
          title="Failed to load Recipe Studio"
          description={
            invQuery.error instanceof Error
              ? invQuery.error.message
              : menuQuery.error instanceof Error
                ? menuQuery.error.message
                : 'Unable to fetch menu or inventory data.'
          }
          onRetry={() => {
            void invQuery.refetch();
            void menuQuery.refetch();
          }}
        />
      </div>
    );
  }

  const foodItems = bundle.items.filter(
    (i) => i.isActive && !i.deletedAt && (i.itemType === 'INGREDIENT' || i.itemType === 'BEVERAGE')
  );
  const unitsById = new Map(bundle.units.map((u) => [u.id, u]));
  const itemsById = new Map(bundle.items.map((i) => [i.id, i]));
  const filteredMenuItems = activeMenuItems.filter((item) =>
    item.name.toLowerCase().includes(menuSearch.trim().toLowerCase())
  );

  const availableAddons = menuBundle.addonGroups.flatMap((grp) =>
    grp.addons
      .filter((a) => !a.deletedAt)
      .map((addon) => ({ id: addon.id, label: `${grp.name}: ${addon.name}`, pricePaise: addon.pricePaise }))
  );

  const previewCostBreakdown = selectedMenuItem
    ? computeRecipeCostSummary({
        recipe: {
          id: activeRecipe?.id ?? 'preview',
          yieldQuantity: Math.max(0.001, Number(yieldQty || 1)),
          ingredients: lines
            .filter((line) => line.inventoryItemId && Number(line.quantity) > 0)
            .map((line) => {
              const invItem = itemsById.get(line.inventoryItemId);
              const selectedUnit = unitsById.get(line.unitId || invItem?.baseUnitId || '');
              const baseUnit = unitsById.get(invItem?.baseUnitId ?? '');
              const factor =
                selectedUnit && baseUnit && selectedUnit.unitFamily === baseUnit.unitFamily
                  ? selectedUnit.conversionFactorToBase / Math.max(0.000001, baseUnit.conversionFactorToBase)
                  : 1;
              return {
                inventoryItemId: line.inventoryItemId,
                scopeType: line.scopeType,
                variantId: line.scopeType === 'VARIANT' ? line.variantId : null,
                addonId: line.scopeType === 'ADDON' ? line.addonId : null,
                overrideMode: line.overrideMode,
                replacesInventoryItemId:
                  line.overrideMode === 'REPLACE_BASE_INGREDIENT'
                    ? line.replacesInventoryItemId
                    : null,
                quantity: Number(line.quantity || 0),
                unitCode: selectedUnit?.code ?? invItem?.unit ?? 'g',
                conversionFactorToBase: factor,
                wastageFactorPct: Number(line.wastageFactorPct || 0),
              };
            }),
        },
        selectedVariantId: previewVariantId || null,
        selectedAddonIds: previewAddonId ? [previewAddonId] : [],
        inventoryItemsById: itemsById,
      })
    : null;

  const previewVariant = selectedMenuItem?.variants.find((v) => v.id === previewVariantId);
  const previewAddon = availableAddons.find((a) => a.id === previewAddonId);
  const effectiveSellingPaise =
    (previewVariant ? previewVariant.pricePaise : selectedMenuItem?.promoPricePaise ?? selectedMenuItem?.basePricePaise ?? 0) +
    (previewAddon ? previewAddon.pricePaise : 0);

  const handleSaveRecipe = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedMenuItem) return;
    const validLines = lines.filter((l) => l.inventoryItemId && Number(l.quantity) > 0);
    if (validLines.length === 0) {
      setToast({ title: 'Add at least one valid ingredient line', tone: 'error' });
      return;
    }
    try {
      await mutations.upsertRecipeVersion.mutateAsync({
        menuItemId: selectedMenuItem.id,
        createNewVersion: activeRecipe ? createNewVersion : true,
        recipeName: recipeName.trim() || `${selectedMenuItem.name} Recipe`,
        yieldQuantity: Number(yieldQty || 1),
        yieldUnit: yieldUnit.trim() || 'serving',
        expectedPrepMinutes: prepMinutes ? Number(prepMinutes) : null,
        preparationNotes: prepNotes.trim() || null,
        ingredients: validLines.map((l) => ({
          inventoryItemId: l.inventoryItemId,
          scopeType: l.scopeType,
          variantId: l.scopeType === 'VARIANT' ? l.variantId : null,
          addonId: l.scopeType === 'ADDON' ? l.addonId : null,
          overrideMode: l.overrideMode,
          replacesInventoryItemId:
            l.overrideMode === 'REPLACE_BASE_INGREDIENT' ? l.replacesInventoryItemId : null,
          quantity: Number(l.quantity),
          unitId: l.unitId || itemsById.get(l.inventoryItemId)?.baseUnitId || null,
          unitCode:
            unitsById.get(l.unitId)?.code ?? itemsById.get(l.inventoryItemId)?.unit ?? 'g',
          wastageFactorPct: Number(l.wastageFactorPct || 0),
          notes: l.notes.trim() || null,
        })),
      });
      setToast({
        title: 'Recipe version saved',
        description: `${selectedMenuItem.name} food cost & kitchen deduction rules updated.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Recipe validation failed',
        description: err instanceof Error ? err.message : 'Check unit families & replacements.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <InventoryStudioHeader
        restaurantName={restaurantName}
        title="Recipe & Food Cost Studio"
        description="Build versioned dish BOMs supporting variants, ingredient replacements, add-on deductions, and ingredient gross margins."
        realtimeState={invQuery.realtimeState}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <BentoCard
            title={`Menu Items (${filteredMenuItems.length})`}
            description="Select a menu dish to inspect or author its ingredient recipe."
          >
            <div className="space-y-3">
              <SearchInput
                value={menuSearch}
                onChange={setMenuSearch}
                placeholder="Search dish…"
              />
              <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
                {filteredMenuItems.map((item) => {
                  const rec = bundle.recipes.find(
                    (r) => r.menuItemId === item.id && r.isActive
                  );
                  const isSelected = item.id === selectedMenuItem?.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedMenuItemId(item.id)}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        isSelected
                          ? 'border-primary bg-primary/8'
                          : 'border-border/70 bg-muted/35 hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {item.name}
                        </span>
                        <StatusBadge
                          label={rec ? `v${rec.versionNumber}` : 'Unmapped'}
                          tone={rec ? 'success' : 'warning'}
                          dot={false}
                        />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {rec ? `${rec.ingredients.length} BOM line(s)` : 'No auto-consumption rule yet'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </BentoCard>
        </div>

        <div className="space-y-5 lg:col-span-8">
          {!selectedMenuItem ? (
            <EmptyState
              title="Select a menu item"
              description="Choose a dish on the left to build its versioned ingredient recipe."
              icon={<ChefHat className="h-6 w-6" />}
            />
          ) : (
            <>
              <BentoCard
                title={`Recipe Builder: ${selectedMenuItem.name}`}
                description={
                  activeRecipe
                    ? `Active Version: v${activeRecipe.versionNumber} (historical orders stay locked to their served version)`
                    : 'Drafting Version 1'
                }
              >
                <form onSubmit={(e) => void handleSaveRecipe(e)} className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="sm:col-span-2">
                      <LabeledInput
                        label="Recipe Title"
                        value={recipeName}
                        onChange={(e) => setRecipeName(e.target.value)}
                        required
                      />
                    </div>
                    <LabeledInput
                      label="Yield Qty"
                      type="number"
                      step="0.01"
                      value={yieldQty}
                      onChange={(e) => setYieldQty(e.target.value)}
                    />
                    <LabeledInput
                      label="Yield Unit"
                      value={yieldUnit}
                      onChange={(e) => setYieldUnit(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Ingredient Lines ({lines.length})
                      </h3>
                      {canManageRecipes ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setLines((prev) => [
                              ...prev,
                              {
                                inventoryItemId: foodItems[0]?.id ?? '',
                                scopeType: 'BASE',
                                variantId: null,
                                addonId: null,
                                overrideMode: 'ADD',
                                replacesInventoryItemId: null,
                                quantity: '0.1',
                                unitId: foodItems[0]?.baseUnitId ?? '',
                                wastageFactorPct: '0',
                                notes: '',
                              },
                            ])
                          }
                        >
                          <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          Add Ingredient Row
                        </Button>
                      ) : null}
                    </div>

                    {lines.map((line, idx) => (
                      <div
                        key={idx}
                        className="grid gap-2 rounded-xl border border-border/70 bg-muted/40 p-3 sm:grid-cols-12"
                      >
                        <div className="sm:col-span-3">
                          <SelectControl
                            label="Scope"
                            value={line.scopeType}
                            onChange={(v) =>
                              setLines((prev) =>
                                prev.map((r, rIdx) =>
                                  rIdx === idx
                                    ? {
                                        ...r,
                                        scopeType: v as RecipeScopeType,
                                        variantId:
                                          v === 'VARIANT'
                                            ? selectedMenuItem.variants[0]?.id ?? null
                                            : null,
                                        addonId:
                                          v === 'ADDON'
                                            ? availableAddons[0]?.id ?? null
                                            : null,
                                      }
                                    : r
                                )
                              )
                            }
                            options={RECIPE_SCOPE_TYPES.map((s) => ({ value: s, label: s }))}
                          />
                        </div>

                        {line.scopeType === 'VARIANT' ? (
                          <div className="sm:col-span-3">
                            <SelectControl
                              label="Variant"
                              value={line.variantId ?? ''}
                              onChange={(v) =>
                                setLines((prev) =>
                                  prev.map((r, rIdx) =>
                                    rIdx === idx ? { ...r, variantId: v || null } : r
                                  )
                                )
                              }
                              options={selectedMenuItem.variants.map((v) => ({
                                value: v.id,
                                label: v.name,
                              }))}
                            />
                          </div>
                        ) : line.scopeType === 'ADDON' ? (
                          <div className="sm:col-span-3">
                            <SelectControl
                              label="Add-on"
                              value={line.addonId ?? ''}
                              onChange={(v) =>
                                setLines((prev) =>
                                  prev.map((r, rIdx) =>
                                    rIdx === idx ? { ...r, addonId: v || null } : r
                                  )
                                )
                              }
                              options={availableAddons.map((a) => ({
                                value: a.id,
                                label: a.label,
                              }))}
                            />
                          </div>
                        ) : (
                          <div className="sm:col-span-3">
                            <SelectControl
                              label="Food Ingredient"
                              value={line.inventoryItemId}
                              onChange={(v) => {
                                const found = itemsById.get(v);
                                setLines((prev) =>
                                  prev.map((r, rIdx) =>
                                    rIdx === idx
                                      ? {
                                          ...r,
                                          inventoryItemId: v,
                                          unitId: found?.baseUnitId ?? r.unitId,
                                        }
                                      : r
                                  )
                                );
                              }}
                              options={foodItems.map((i) => ({
                                value: i.id,
                                label: `${i.name} (${i.unit})`,
                              }))}
                            />
                          </div>
                        )}

                        {line.scopeType !== 'BASE' ? (
                          <div className="sm:col-span-3">
                            <SelectControl
                              label="Ingredient"
                              value={line.inventoryItemId}
                              onChange={(v) => {
                                const found = itemsById.get(v);
                                setLines((prev) =>
                                  prev.map((r, rIdx) =>
                                    rIdx === idx
                                      ? {
                                          ...r,
                                          inventoryItemId: v,
                                          unitId: found?.baseUnitId ?? r.unitId,
                                        }
                                      : r
                                  )
                                );
                              }}
                              options={foodItems.map((i) => ({
                                value: i.id,
                                label: `${i.name} (${i.unit})`,
                              }))}
                            />
                          </div>
                        ) : null}

                        <div className="sm:col-span-2">
                          <LabeledInput
                            label="Qty"
                            type="number"
                            step="0.0001"
                            value={line.quantity}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((r, rIdx) =>
                                  rIdx === idx ? { ...r, quantity: e.target.value } : r
                                )
                              )
                            }
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <SelectControl
                            label="Unit"
                            value={line.unitId}
                            onChange={(v) =>
                              setLines((prev) =>
                                prev.map((r, rIdx) =>
                                  rIdx === idx ? { ...r, unitId: v } : r
                                )
                              )
                            }
                            options={bundle.units.map((u) => ({
                              value: u.id,
                              label: u.code,
                            }))}
                          />
                        </div>

                        <div className="sm:col-span-2 flex items-end gap-1.5">
                          <div className="flex-1">
                            <LabeledInput
                              label="Waste%"
                              type="number"
                              step="0.5"
                              value={line.wastageFactorPct}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((r, rIdx) =>
                                    rIdx === idx
                                      ? { ...r, wastageFactorPct: e.target.value }
                                      : r
                                  )
                                )
                              }
                            />
                          </div>
                          {canManageRecipes ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label="Remove recipe ingredient"
                              onClick={() =>
                                setLines((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                              }
                            >
                              <Trash2 className="h-4 w-4 text-red-500" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>

                        {line.scopeType !== 'BASE' ? (
                          <div className="sm:col-span-12 grid gap-2 sm:grid-cols-2 border-t border-border/50 pt-2">
                            <SelectControl
                              label="Variant / Add-on Behavior"
                              value={line.overrideMode}
                              onChange={(v) =>
                                setLines((prev) =>
                                  prev.map((r, rIdx) =>
                                    rIdx === idx
                                      ? { ...r, overrideMode: v as RecipeOverrideMode }
                                      : r
                                  )
                                )
                              }
                              options={RECIPE_OVERRIDE_MODES.map((m) => ({
                                value: m,
                                label:
                                  m === 'ADD'
                                    ? 'Add on top of base recipe'
                                    : 'Replace base ingredient quantity',
                              }))}
                            />
                            {line.overrideMode === 'REPLACE_BASE_INGREDIENT' ? (
                              <SelectControl
                                label="Replaces Base Ingredient"
                                value={line.replacesInventoryItemId ?? ''}
                                onChange={(v) =>
                                  setLines((prev) =>
                                    prev.map((r, rIdx) =>
                                      rIdx === idx
                                        ? { ...r, replacesInventoryItemId: v || null }
                                        : r
                                    )
                                  )
                                }
                                options={[
                                  { value: '', label: 'Select base ingredient to replace…' },
                                  ...foodItems.map((i) => ({ value: i.id, label: i.name })),
                                ]}
                              />
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
                    {activeRecipe ? (
                      <label className="flex items-center gap-2 text-xs text-foreground">
                        <input
                          type="checkbox"
                          checked={createNewVersion}
                          onChange={(e) => setCreateNewVersion(e.target.checked)}
                        />
                        Publish as new immutable version (v{activeRecipe.versionNumber + 1})
                      </label>
                    ) : (
                      <span className="text-xs text-muted-foreground">Will save as Version 1</span>
                    )}
                    {canManageRecipes ? (
                      <Button type="submit" disabled={mutations.upsertRecipeVersion.isPending}>
                        <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        Save Recipe Version
                      </Button>
                    ) : null}
                  </div>
                </form>
              </BentoCard>

              {bundle.hasSensitiveCostingAccess && previewCostBreakdown ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <SelectControl
                      label="Simulate Variant Food Cost"
                      value={previewVariantId}
                      onChange={setPreviewVariantId}
                      options={[
                        { value: '', label: 'Base Item Price (No Variant)' },
                        ...selectedMenuItem.variants.map((v) => ({
                          value: v.id,
                          label: v.name,
                        })),
                      ]}
                    />
                    <SelectControl
                      label="Simulate Add-on Cost"
                      value={previewAddonId}
                      onChange={setPreviewAddonId}
                      options={[
                        { value: '', label: 'No Add-on' },
                        ...availableAddons.map((a) => ({ value: a.id, label: a.label })),
                      ]}
                    />
                  </div>
                  <RecipeCostSummaryCard
                    menuItemName={selectedMenuItem.name}
                    sellingPricePaise={effectiveSellingPaise}
                    taxRateBps={
                      selectedMenuItem.taxRateBpsOverride ??
                      menuBundle.taxConfig.defaultTaxRateBps ??
                      0
                    }
                    costBreakdown={previewCostBreakdown}
                    currency={currency}
                  />
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title={toast.title}
            description={toast.description}
            tone={toast.tone}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}
    </div>
  );
}
