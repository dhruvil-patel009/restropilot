import * as React from 'react';
import { AlertTriangle, Check, Route, Sliders } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { MenuItem } from '@restropilot/types';
import { resolveMenuItemStationPreview } from '@restropilot/utils';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  ResponsiveModal,
  SearchInput,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { KitchenStudioHeader } from '../../components/kitchen/KitchenStudioHeader';
import { useKitchenMutations, useKitchenStudioBundle } from '../../hooks/useKitchenData';
import { useMenuStudioBundle } from '../../hooks/useMenuData';

export function MenuStationRoutingPage() {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canMap =
    hasPermission(permissions, 'kitchen.stations.manage') ||
    hasPermission(permissions, 'menu.manage');

  const kitchenQuery = useKitchenStudioBundle();
  const menuQuery = useMenuStudioBundle();
  const m = useKitchenMutations();

  const [tab, setTab] = React.useState<'categories' | 'items'>('categories');
  const [search, setSearch] = React.useState('');
  const [editingItem, setEditingItem] = React.useState<MenuItem | null>(null);
  const [routeDrafts, setRouteDrafts] = React.useState<
    Array<{ stationId: string; isPrimary: boolean; prepTimeOverrideMinutes: string }>
  >([]);
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error';
  } | null>(null);

  if (kitchenQuery.isLoading || menuQuery.isLoading) return <SkeletonLoader lines={8} />;

  if (kitchenQuery.error || menuQuery.error || !kitchenQuery.data || !menuQuery.data) {
    return (
      <ErrorState
        title="Unable to load menu routing matrix"
        description={
          (kitchenQuery.error ?? menuQuery.error) instanceof Error
            ? ((kitchenQuery.error ?? menuQuery.error) as Error).message
            : 'Check menu and kitchen permissions.'
        }
        onRetry={() => {
          void kitchenQuery.refetch();
          void menuQuery.refetch();
        }}
      />
    );
  }

  const kitchenData = kitchenQuery.data;
  const menuData = menuQuery.data;
  const activeStations = kitchenData.stations.filter((s) => !s.deletedAt && s.isActive);
  const liveCategories = menuData.categories.filter((c) => !c.deletedAt);
  const liveItems = menuData.items.filter((i) => !i.deletedAt);

  const itemPrevs = liveItems.map((item) => ({
    item,
    preview: resolveMenuItemStationPreview(
      item,
      liveCategories,
      kitchenData.menuItemRoutes,
      activeStations,
      kitchenData.settings
    ),
  }));

  const unassignedItemsCount = itemPrevs.filter(
    (entry) => entry.preview.source === 'UNASSIGNED_FALLBACK'
  ).length;

  const filteredItems = itemPrevs.filter(({ item }) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return item.name.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q);
  });

  const openEditItemRoutes = (item: MenuItem) => {
    const current = kitchenData.menuItemRoutes
      .filter((r) => r.menuItemId === item.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    setRouteDrafts(
      current.map((r) => ({
        stationId: r.stationId,
        isPrimary: r.isPrimary,
        prepTimeOverrideMinutes:
          r.prepTimeOverrideMinutes !== null ? String(r.prepTimeOverrideMinutes) : '',
      }))
    );
    setEditingItem(item);
  };

  const handleSaveItemRoutes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      await m.setItemRoutes.mutateAsync({
        menuItemId: editingItem.id,
        routes: routeDrafts.map((r, idx) => ({
          stationId: r.stationId,
          isPrimary: idx === 0 ? true : r.isPrimary,
          prepTimeOverrideMinutes: r.prepTimeOverrideMinutes.trim()
            ? Number(r.prepTimeOverrideMinutes)
            : null,
          sortOrder: idx,
        })),
      });
      setEditingItem(null);
      setToast({
        title: 'Item routing saved',
        desc: `Updated station overrides for "${editingItem.name}".`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Save failed',
        desc: err instanceof Error ? err.message : 'Unable to save routing.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <KitchenStudioHeader
        restaurantName={kitchenData.restaurant.name}
        title="Menu-to-Station KOT Routing"
        description="Configure category defaults and dish-level multi-station routes. Unmapped items safely land in fallback queues without loss."
        realtimeState={kitchenQuery.realtimeState}
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate('/kitchen/stations')}>
            <Sliders className="h-4 w-4" aria-hidden="true" />
            <span>Manage Stations</span>
          </Button>
        }
      />

      {unassignedItemsCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/12 p-4 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <div>
              <p className="font-bold">
                {unassignedItemsCount} menu dish(es) currently resolve to the Unassigned Fallback Queue
              </p>
              <p className="mt-0.5 opacity-90">
                Create or activate a default kitchen station or assign categories below so KOT tickets route directly to station monitors.
              </p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => navigate('/kitchen/stations')}>
            Configure Default Station
          </Button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={tab === 'categories' ? 'default' : 'outline'}
            onClick={() => setTab('categories')}
          >
            Category Default Stations ({liveCategories.length})
          </Button>
          <Button
            size="sm"
            variant={tab === 'items' ? 'default' : 'outline'}
            onClick={() => setTab('items')}
          >
            Menu Item Overrides ({liveItems.length})
          </Button>
        </div>

        <StatusBadge
          label={`Mode: ${kitchenData.settings.routingMode.replace(/_/g, ' ')}`}
          tone="info"
          dot={false}
        />
      </div>

      {tab === 'categories' ? (
        <div className="grid gap-3 md:grid-cols-2">
          {liveCategories.map((cat) => {
            const station = activeStations.find((s) => s.id === cat.defaultKitchenStationId);
            return (
              <Card key={cat.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-heading text-sm font-bold text-foreground">{cat.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {cat.itemCount ?? 0} dish(es) · {cat.parentCategoryId ? 'Subcategory' : 'Primary Category'}
                    </p>
                  </div>

                  {canMap ? (
                    <select
                      aria-label={`Default station for ${cat.name}`}
                      value={cat.defaultKitchenStationId ?? ''}
                      onChange={(e) => {
                        const stationId = e.target.value || null;
                        void m.setCategoryStation
                          .mutateAsync({ categoryId: cat.id, stationId })
                          .then(() =>
                            setToast({
                              title: 'Category station saved',
                              desc: `"${cat.name}" routing updated.`,
                              tone: 'success',
                            })
                          );
                      }}
                      className="h-9 rounded-lg border bg-background px-2.5 text-xs font-semibold"
                    >
                      <option value="">Restaurant Fallback Default</option>
                      {activeStations.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name} ({st.code})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <StatusBadge
                      label={station?.name ?? 'Fallback Default'}
                      tone={station ? 'info' : 'neutral'}
                      dot={false}
                    />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="max-w-md">
            <SearchInput
              value={search}
              onChange={setSearch}
              onClear={() => setSearch('')}
              placeholder="Search dishes to inspect or override station routing..."
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Effective Dish KOT Routing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {filteredItems.map(({ item, preview }) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-heading text-sm font-bold text-foreground">{item.name}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        label={preview.source.replace(/_/g, ' ')}
                        tone={
                          preview.source === 'ITEM_ROUTE'
                            ? 'info'
                            : preview.source === 'UNASSIGNED_FALLBACK'
                              ? 'warning'
                              : 'neutral'
                        }
                        dot={false}
                      />
                      {preview.stations.map((st) => (
                        <span
                          key={`${item.id}-${st.id ?? 'fallback'}`}
                          className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2 py-0.5 font-semibold"
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: st.colorHex }}
                          />
                          <span>
                            {st.name} ({st.expectedPrepMinutes}m)
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {canMap ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditItemRoutes(item)}
                    >
                      <Route className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Configure Override</span>
                    </Button>
                  ) : null}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      <ResponsiveModal
        open={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        title={`Station Overrides — ${editingItem?.name ?? ''}`}
        description="Assign one or multiple active kitchen stations for this dish. Clear all checkboxes to inherit from Category Default."
      >
        <form onSubmit={(e) => void handleSaveItemRoutes(e)} className="space-y-4">
          <div className="space-y-2">
            {activeStations.map((st) => {
              const selected = routeDrafts.find((r) => r.stationId === st.id);
              return (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs"
                >
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selected)}
                      onChange={(e) =>
                        setRouteDrafts((prev) =>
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
                        )
                      }
                    />
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: st.colorHex }}
                    />
                    <span>{st.name}</span>
                  </label>
                  {selected ? (
                    <input
                      type="number"
                      min={1}
                      max={180}
                      placeholder="Prep min"
                      value={selected.prepTimeOverrideMinutes}
                      onChange={(e) =>
                        setRouteDrafts((prev) =>
                          prev.map((x) =>
                            x.stationId === st.id
                              ? { ...x, prepTimeOverrideMinutes: e.target.value }
                              : x
                          )
                        )
                      }
                      className="h-8 w-24 rounded-md border bg-background px-2 font-mono text-xs"
                    />
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => setEditingItem(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="glow" disabled={m.setItemRoutes.isPending}>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{m.setItemRoutes.isPending ? 'Saving...' : 'Save Item Routes'}</span>
            </Button>
          </div>
        </form>
      </ResponsiveModal>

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
