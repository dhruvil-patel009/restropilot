import * as React from 'react';
import { Archive, Edit3, Layers, Plus, Sparkles, Trash2 } from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { MenuAddonGroup } from '@restropilot/types';
import {
  formatCurrencyFromPaise,
  majorUnitsToPaise,
  paiseToMajorInput,
} from '@restropilot/utils';
import { menuAddonGroupFormSchema } from '@restropilot/validation';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ResponsiveModal,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { MenuStudioHeader } from '../../components/menu/MenuStudioHeader';
import { useMenuMutations, useMenuStudioBundle } from '../../hooks/useMenuData';

interface AddonDraft {
  id?: string;
  name: string;
  priceText: string;
  isVeg: boolean;
  isAvailable: boolean;
}

const ADDON_PRESETS: Array<{
  name: string;
  description: string;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
  addons: Array<{ name: string; pricePaise: number; isVeg: boolean }>;
}> = [
  {
    name: 'Extra Toppings',
    description: 'Fresh toppings & gourmet add-ons',
    isRequired: false,
    minSelections: 0,
    maxSelections: 4,
    addons: [
      { name: 'Roasted Paneer Cubes', pricePaise: 6000, isVeg: true },
      { name: 'Jalapeños & Olives', pricePaise: 3500, isVeg: true },
      { name: 'Crispy Caramelized Onions', pricePaise: 3000, isVeg: true },
    ],
  },
  {
    name: 'Cheese Options',
    description: 'Extra cheese layers and dips',
    isRequired: false,
    minSelections: 0,
    maxSelections: 2,
    addons: [
      { name: 'Extra Mozzarella', pricePaise: 5000, isVeg: true },
      { name: 'Cheese Burst Crust', pricePaise: 8500, isVeg: true },
    ],
  },
  {
    name: 'Spice Preference',
    description: 'Required spice preparation choice',
    isRequired: true,
    minSelections: 1,
    maxSelections: 1,
    addons: [
      { name: 'Mild / Less Spicy', pricePaise: 0, isVeg: true },
      { name: 'Medium Classic', pricePaise: 0, isVeg: true },
      { name: 'Extra Spicy Tadka', pricePaise: 0, isVeg: true },
    ],
  },
];

export function MenuAddonsPage() {
  const permissions = usePermissions();
  const canManage = hasPermission(permissions, 'menu.manage');
  const { data, isLoading, error, refetch } = useMenuStudioBundle();
  const mutations = useMenuMutations();

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingGroup, setEditingGroup] = React.useState<MenuAddonGroup | null>(null);
  const [archiveTarget, setArchiveTarget] = React.useState<MenuAddonGroup | null>(null);
  const [form, setForm] = React.useState({
    name: '',
    description: '',
    isRequired: false,
    minSelections: 0,
    maxSelections: 1,
    sortOrder: 0,
    isActive: true,
  });
  const [addons, setAddons] = React.useState<AddonDraft[]>([]);
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error';
  } | null>(null);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load add-on groups"
        description={error instanceof Error ? error.message : 'Check workspace permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const currency = data.restaurant.currency;

  const openCreateModal = () => {
    setEditingGroup(null);
    setForm({
      name: '',
      description: '',
      isRequired: false,
      minSelections: 0,
      maxSelections: 2,
      sortOrder: data.addonGroups.length + 1,
      isActive: true,
    });
    setAddons([{ name: '', priceText: '0.00', isVeg: true, isAvailable: true }]);
    setModalOpen(true);
  };

  const openEditModal = (group: MenuAddonGroup) => {
    setEditingGroup(group);
    setForm({
      name: group.name,
      description: group.description ?? '',
      isRequired: group.isRequired,
      minSelections: group.minSelections,
      maxSelections: group.maxSelections,
      sortOrder: group.sortOrder,
      isActive: group.isActive,
    });
    setAddons(
      group.addons.map((a) => ({
        id: a.id,
        name: a.name,
        priceText: paiseToMajorInput(a.pricePaise),
        isVeg: a.isVeg,
        isAvailable: a.isAvailable,
      }))
    );
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = menuAddonGroupFormSchema.parse({
        id: editingGroup?.id ?? null,
        name: form.name,
        description: form.description,
        isRequired: form.isRequired,
        minSelections: form.minSelections,
        maxSelections: form.maxSelections,
        sortOrder: form.sortOrder,
        isActive: form.isActive,
        addons: addons.map((a, idx) => ({
          ...(a.id ? { id: a.id } : {}),
          name: a.name,
          pricePaise: majorUnitsToPaise(a.priceText),
          isVeg: a.isVeg,
          isAvailable: a.isAvailable,
          sortOrder: idx,
        })),
      });

      await mutations.saveAddonGroup.mutateAsync(parsed);
      setModalOpen(false);
      setToast({
        title: editingGroup ? 'Add-on group updated' : 'Add-on group created',
        desc: `"${parsed.name}" saved with ${parsed.addons.length} option(s).`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Save failed',
        desc: err instanceof Error ? err.message : 'Check min/max rules and option prices.',
        tone: 'error',
      });
    }
  };

  const createPresetGroup = async (preset: (typeof ADDON_PRESETS)[number]) => {
    try {
      const parsed = menuAddonGroupFormSchema.parse({
        name: preset.name,
        description: preset.description,
        isRequired: preset.isRequired,
        minSelections: preset.minSelections,
        maxSelections: preset.maxSelections,
        sortOrder: data.addonGroups.length + 1,
        isActive: true,
        addons: preset.addons.map((a, idx) => ({
          name: a.name,
          pricePaise: a.pricePaise,
          isVeg: a.isVeg,
          isAvailable: true,
          sortOrder: idx,
        })),
      });
      await mutations.saveAddonGroup.mutateAsync(parsed);
      setToast({
        title: 'Preset created',
        desc: `Added "${preset.name}" add-on group.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Could not create preset',
        desc: err instanceof Error ? err.message : 'Unable to save preset.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <MenuStudioHeader
        restaurantName={data.restaurant.name}
        title="Reusable Add-on Groups"
        description="Build toppings, cheese options, beverages, and required customization sets validated server-side."
        badgeLabel={`${data.addonGroups.length} Groups`}
        actions={
          canManage ? (
            <Button size="sm" variant="secondary" onClick={openCreateModal}>
              <Layers className="h-4 w-4" />
              <span>New Add-on Group</span>
            </Button>
          ) : undefined
        }
      />

      {canManage ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 text-xs shadow-subtle">
          <span className="flex items-center gap-1.5 font-semibold text-foreground">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Quick Add Templates:
          </span>
          {ADDON_PRESETS.map((preset) => (
            <Button
              key={preset.name}
              size="sm"
              variant="outline"
              disabled={mutations.saveAddonGroup.isPending}
              onClick={() => void createPresetGroup(preset)}
            >
              + {preset.name}
            </Button>
          ))}
        </div>
      ) : null}

      {data.addonGroups.length === 0 ? (
        <EmptyState
          title="No add-on groups yet"
          description="Create reusable add-on groups like Extra Toppings, Cheese, Beverages, or Spice Preferences and attach them to multiple menu dishes."
          action={
            canManage ? (
              <Button onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                <span>Create Add-on Group</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.addonGroups.map((group) => (
            <Card key={group.id} className="shadow-subtle">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="font-heading text-base">{group.name}</CardTitle>
                      <StatusBadge
                        label={group.isRequired ? 'Required' : 'Optional'}
                        tone={group.isRequired ? 'warning' : 'neutral'}
                        dot={false}
                      />
                      <StatusBadge
                        label={group.isActive ? 'Active' : 'Inactive'}
                        tone={group.isActive ? 'success' : 'neutral'}
                      />
                    </div>
                    <CardDescription className="mt-1">
                      {group.description || 'No description'} · Select {group.minSelections} to{' '}
                      {group.maxSelections}
                    </CardDescription>
                  </div>

                  {canManage ? (
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" onClick={() => openEditModal(group)}>
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setArchiveTarget(group)}
                        title="Archive group"
                      >
                        <Archive className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {group.addons.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No add-ons inside this group yet.</p>
                ) : (
                  group.addons.map((addon) => (
                    <div
                      key={addon.id}
                      className="flex items-center justify-between rounded-lg border bg-background px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            addon.isVeg ? 'bg-emerald-600' : 'bg-red-600'
                          }`}
                        />
                        <span className="font-medium text-foreground">{addon.name}</span>
                        {!addon.isAvailable ? (
                          <StatusBadge label="Paused" tone="warning" dot={false} />
                        ) : null}
                      </div>
                      <span className="font-semibold text-foreground">
                        +{formatCurrencyFromPaise(addon.pricePaise, currency)}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Add-on Group Modal */}
      <ResponsiveModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGroup ? `Edit "${editingGroup.name}"` : 'Create Add-on Group'}
        description="Configure selection rules and individual add-on pricing (validated server-side)."
        className="max-w-2xl"
      >
        <form onSubmit={handleSave} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Group Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Extra Toppings"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold">Description</label>
              <input
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Optional helper text for guests"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 rounded-xl border bg-background p-3 sm:grid-cols-4">
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={form.isRequired}
                onChange={(e) => {
                  const req = e.target.checked;
                  setForm((p) => ({
                    ...p,
                    isRequired: req,
                    minSelections: req ? Math.max(1, p.minSelections) : p.minSelections,
                    maxSelections: req ? Math.max(1, p.maxSelections) : p.maxSelections,
                  }));
                }}
                className="h-4 w-4 accent-primary"
              />
              <span>Required</span>
            </label>

            <div>
              <label className="text-[11px] font-semibold text-muted-foreground">
                Min Selections
              </label>
              <input
                type="number"
                min={form.isRequired ? 1 : 0}
                value={form.minSelections}
                onChange={(e) => setForm((p) => ({ ...p, minSelections: Number(e.target.value) }))}
                className="mt-1 h-8 w-full rounded-md border bg-card px-2 text-xs"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-muted-foreground">
                Max Selections
              </label>
              <input
                type="number"
                min={1}
                value={form.maxSelections}
                onChange={(e) => setForm((p) => ({ ...p, maxSelections: Number(e.target.value) }))}
                className="mt-1 h-8 w-full rounded-md border bg-card px-2 text-xs"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 accent-primary"
              />
              <span>Active</span>
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold">Add-on Options</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setAddons((prev) => [
                    ...prev,
                    { name: '', priceText: '0.00', isVeg: true, isAvailable: true },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Option</span>
              </Button>
            </div>

            {addons.map((addon, idx) => (
              <div
                key={`${addon.id ?? 'new'}-${idx}`}
                className="grid items-center gap-2 rounded-lg border bg-background p-2.5 sm:grid-cols-12"
              >
                <input
                  required
                  placeholder="Option name (e.g. Extra Cheese)"
                  value={addon.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAddons((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, name: val } : x))
                    );
                  }}
                  className="h-8 rounded-md border bg-card px-2.5 text-xs sm:col-span-5"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Price"
                  value={addon.priceText}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAddons((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, priceText: val } : x))
                    );
                  }}
                  className="h-8 rounded-md border bg-card px-2.5 text-xs sm:col-span-2"
                />
                <label className="flex items-center gap-1.5 text-xs sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={addon.isVeg}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setAddons((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, isVeg: val } : x))
                      );
                    }}
                  />
                  <span>Veg</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={addon.isAvailable}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setAddons((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, isAvailable: val } : x))
                      );
                    }}
                  />
                  <span>Avail</span>
                </label>
                <button
                  type="button"
                  onClick={() => setAddons((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove add-on"
                  className="flex justify-end rounded p-1 text-destructive hover:bg-destructive/10 sm:col-span-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.saveAddonGroup.isPending}>
              {mutations.saveAddonGroup.isPending ? 'Saving...' : 'Save Add-on Group'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (!archiveTarget) return;
          void mutations.archiveAddonGroup
            .mutateAsync(archiveTarget.id)
            .then(() =>
              setToast({
                title: 'Add-on group archived',
                desc: `"${archiveTarget.name}" removed from active menu items.`,
                tone: 'success',
              })
            )
            .catch((err) =>
              setToast({
                title: 'Archive failed',
                desc: err instanceof Error ? err.message : 'Unable to archive add-on group.',
                tone: 'error',
              })
            );
        }}
        title={`Archive "${archiveTarget?.name ?? ''}"?`}
        description="This will detach the add-on group from any linked menu items."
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
