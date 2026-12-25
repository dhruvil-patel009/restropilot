import * as React from 'react';
import { Check, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { MenuItem } from '@restropilot/types';
import {
  createClientIdempotencyKey,
  formatCurrencyFromPaise,
  isMenuItemAvailableAt,
  validateAndComputeMenuSelectionPrice,
} from '@restropilot/utils';
import { submitManualOrderSchema } from '@restropilot/validation';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DietaryMark,
  EmptyState,
  ErrorState,
  ResponsiveModal,
  SearchInput,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { OrdersStudioHeader } from '../../components/orders/OrdersStudioHeader';
import { useDebouncedValue, useMenuStudioBundle } from '../../hooks/useMenuData';
import { useOrderMutations, useOrderStudioBundle } from '../../hooks/useOrderData';

interface PosDraftLine {
  lineKey: string;
  menuItemId: string;
  itemName: string;
  variantId: string | null;
  variantName: string | null;
  addonIds: string[];
  addonNames: string[];
  unitTotalPaise: number;
  quantity: number;
  specialInstructions: string;
}

export function ManualOrderStudioPage() {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canCreate = hasPermission(permissions, 'order.create');

  const orderBundle = useOrderStudioBundle();
  const menuBundle = useMenuStudioBundle();
  const mutations = useOrderMutations();

  const [selectedTableId, setSelectedTableId] = React.useState('');
  const [guestCount, setGuestCount] = React.useState(2);
  const [selectedCategoryId, setSelectedCategoryId] = React.useState('ALL');
  const [searchInput, setSearchInput] = React.useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 180);

  const [draftLines, setDraftLines] = React.useState<PosDraftLine[]>([]);
  const [customerInstructions, setCustomerInstructions] = React.useState('');
  const [staffNotes, setStaffNotes] = React.useState('');
  const [idempotencyKey, setIdempotencyKey] = React.useState(() => createClientIdempotencyKey('pos'));

  // Customization modal for item with variants/add-ons
  const [customItem, setCustomItem] = React.useState<MenuItem | null>(null);
  const [customVariantId, setCustomVariantId] = React.useState<string | null>(null);
  const [customAddonIds, setCustomAddonIds] = React.useState<string[]>([]);
  const [customNote, setCustomNote] = React.useState('');
  const [customQty, setCustomQty] = React.useState(1);

  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error';
  } | null>(null);

  const orderData = orderBundle.data;
  const menuData = menuBundle.data;

  const searchRef = React.useRef<HTMLInputElement>(null);
  const submitHandlerRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        submitHandlerRef.current?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!selectedTableId && orderData?.tables.length) {
    // fallback handled via effect
  }

  React.useEffect(() => {
    if (!selectedTableId && orderData?.tables.length) {
      setSelectedTableId(orderData.tables[0]!.id);
    }
  }, [orderData?.tables, selectedTableId]);

  const activeSessionForTable = React.useMemo(
    () =>
      (orderData?.sessions ?? []).find(
        (s) => s.tableId === selectedTableId && s.status === 'ACTIVE'
      ) ?? null,
    [orderData?.sessions, selectedTableId]
  );

  const scheduleMap = React.useMemo(
    () => new Map((menuData?.schedules ?? []).map((s) => [s.id, s])),
    [menuData?.schedules]
  );

  const addonGroupMap = React.useMemo(
    () => new Map((menuData?.addonGroups ?? []).map((g) => [g.id, g])),
    [menuData?.addonGroups]
  );

  const topCategories = React.useMemo(
    () =>
      (menuData?.categories ?? [])
        .filter((c) => !c.deletedAt && c.isActive && !c.parentCategoryId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [menuData?.categories]
  );

  const filteredItems = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return (menuData?.items ?? []).filter((item) => {
      if (item.deletedAt || item.availabilityStatus === 'HIDDEN' || item.availabilityStatus === 'ARCHIVED') {
        return false;
      }
      if (
        selectedCategoryId !== 'ALL' &&
        item.categoryId !== selectedCategoryId &&
        item.subcategoryId !== selectedCategoryId
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.description ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menuData?.items, selectedCategoryId, debouncedSearch]);

  if (orderBundle.isLoading || menuBundle.isLoading) return <SkeletonLoader lines={8} />;
  if (orderBundle.error || menuBundle.error || !orderData || !menuData) {
    return (
      <ErrorState
        title="Unable to load Manual Order Studio"
        description="Menu or table data could not be loaded."
        onRetry={() => {
          void orderBundle.refetch();
          void menuBundle.refetch();
        }}
      />
    );
  }

  if (!canCreate) {
    return (
      <EmptyState
        title="Manual ordering requires order.create permission"
        description="Ask a Restaurant Admin or Manager for manual POS permissions."
        action={<Button onClick={() => navigate('/orders')}>Back to Orders</Button>}
      />
    );
  }

  const openCustomModal = (item: MenuItem) => {
    const availVars = item.variants.filter((v) => v.isAvailable);
    const defaultVar = availVars.find((v) => v.isDefault) ?? availVars[0] ?? null;
    setCustomItem(item);
    setCustomVariantId(defaultVar?.id ?? null);
    setCustomAddonIds([]);
    setCustomNote('');
    setCustomQty(1);
  };

  const handleQuickAddItem = (item: MenuItem) => {
    const availVars = item.variants.filter((v) => v.isAvailable);
    const hasAddonGroups = item.addonGroupLinks.length > 0;
    if (availVars.length > 0 || hasAddonGroups) {
      openCustomModal(item);
      return;
    }

    const pricePaise = item.promoPricePaise ?? item.basePricePaise;
    const key = `${item.id}::base::::`;
    setDraftLines((prev) => {
      const idx = prev.findIndex((l) => l.lineKey === key);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        {
          lineKey: key,
          menuItemId: item.id,
          itemName: item.name,
          variantId: null,
          variantName: null,
          addonIds: [],
          addonNames: [],
          unitTotalPaise: pricePaise,
          quantity: 1,
          specialInstructions: '',
        },
      ];
    });
  };

  const customEval = customItem
    ? (() => {
        const selectedVar = customItem.variants.find((v) => v.id === customVariantId) ?? null;
        const linkedGroups = customItem.addonGroupLinks
          .map((l) => {
            const g = addonGroupMap.get(l.addonGroupId);
            if (!g || !g.isActive || g.deletedAt) return null;
            return {
              id: g.id,
              name: g.name,
              isRequired: l.isRequiredOverride ?? g.isRequired,
              minSelections: l.minSelectionsOverride ?? g.minSelections,
              maxSelections: l.maxSelectionsOverride ?? g.maxSelections,
              addons: g.addons.filter((a) => a.isAvailable),
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);

        const allAddonPrices = linkedGroups.flatMap((g) =>
          g.addons.map((a) => ({ id: a.id, pricePaise: a.pricePaise, name: a.name }))
        );

        const calc = validateAndComputeMenuSelectionPrice({
          basePricePaise: customItem.basePricePaise,
          promoPricePaise: customItem.promoPricePaise,
          selectedVariantPricePaise: selectedVar?.pricePaise ?? null,
          addonPricesPaise: allAddonPrices,
          groupRules: linkedGroups.map((g) => ({
            id: g.id,
            name: g.name,
            isRequired: g.isRequired,
            minSelections: g.minSelections,
            maxSelections: g.maxSelections,
            addonIds: g.addons.map((a) => a.id),
          })),
          selectedAddonIds: customAddonIds,
        });

        return { calc, selectedVar, linkedGroups, allAddonPrices };
      })()
    : null;

  const confirmCustomModal = () => {
    if (!customItem || !customEval || !customEval.calc.valid) return;
    const sortedAddons = [...customAddonIds].sort();
    const cleanNote = customNote.trim();
    const lineKey = `${customItem.id}::${customVariantId ?? 'base'}::${sortedAddons.join(',')}::${cleanNote.toLowerCase()}`;
    const addonNames = sortedAddons
      .map((id) => customEval.allAddonPrices.find((a) => a.id === id)?.name)
      .filter((x): x is string => Boolean(x));

    setDraftLines((prev) => {
      const idx = prev.findIndex((l) => l.lineKey === lineKey);
      if (idx >= 0) {
        return prev.map((l, i) =>
          i === idx ? { ...l, quantity: l.quantity + customQty } : l
        );
      }
      return [
        ...prev,
        {
          lineKey,
          menuItemId: customItem.id,
          itemName: customItem.name,
          variantId: customVariantId,
          variantName: customEval.selectedVar?.name ?? null,
          addonIds: sortedAddons,
          addonNames,
          unitTotalPaise: customEval.calc.totalPricePaise,
          quantity: customQty,
          specialInstructions: cleanNote,
        },
      ];
    });
    setCustomItem(null);
  };

  const subtotalPaise = draftLines.reduce((acc, l) => acc + l.unitTotalPaise * l.quantity, 0);

  const handleSubmitOrder = async () => {
    try {
      const parsed = submitManualOrderSchema.parse({
        tableId: selectedTableId,
        sessionId: activeSessionForTable?.id ?? null,
        guestCount,
        items: draftLines.map((l) => ({
          menuItemId: l.menuItemId,
          variantId: l.variantId,
          addonIds: l.addonIds,
          quantity: l.quantity,
          specialInstructions: l.specialInstructions,
        })),
        customerInstructions,
        staffNotes,
        idempotencyKey,
      });

      const res = (await mutations.submitManualOrder.mutateAsync(parsed)) as {
        order?: { id?: string; order_number?: string };
      } | null;

      setDraftLines([]);
      setCustomerInstructions('');
      setStaffNotes('');
      setIdempotencyKey(createClientIdempotencyKey('pos'));
      setToast({
        title: `Order ${res?.order?.order_number ?? 'Created'}`,
        desc: 'Validated on server and added to the table session cleanly.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Order submission failed',
        desc: err instanceof Error ? err.message : 'Check table session and items.',
        tone: 'error',
      });
    }
  };

  submitHandlerRef.current =
    draftLines.length > 0 && selectedTableId && !mutations.submitManualOrder.isPending
      ? () => void handleSubmitOrder()
      : null;

  return (
    <div className="space-y-5">
      <OrdersStudioHeader
        restaurantName={orderData.restaurant.name}
        title="Manual Order Studio (POS)"
        description="Desktop & touch POS terminal powered by the exact same server pricing, schedules, and snapshot engine as customer QR."
      />

      <div className="grid gap-5 xl:grid-cols-12">
        {/* Left Rail: Category Quick Jump & Floor Filter (Desktop POS) */}
        <aside className="xl:col-span-2">
          <div className="sticky top-20 rounded-2xl border border-border/80 bg-card p-2.5 shadow-subtle">
            <p className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              POS Categories
            </p>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto xl:flex-col">
              <button
                type="button"
                onClick={() => setSelectedCategoryId('ALL')}
                className={`shrink-0 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  selectedCategoryId === 'ALL'
                    ? 'bg-primary text-primary-foreground shadow-subtle'
                    : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                }`}
              >
                All Dishes ({(menuData.items ?? []).filter((i) => !i.deletedAt && i.availabilityStatus !== 'HIDDEN' && i.availabilityStatus !== 'ARCHIVED').length})
              </button>
              {topCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(c.id)}
                  className={`shrink-0 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    selectedCategoryId === c.id
                      ? 'bg-primary text-primary-foreground shadow-subtle'
                      : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Center: Table Picker + Search + Touch Dish Grid */}
        <div className="space-y-4 xl:col-span-6">
          <Card>
            <CardContent className="grid gap-3 pt-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Dining Table</label>
                <select
                  value={selectedTableId}
                  onChange={(e) => setSelectedTableId(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {orderData.tables.map((t) => {
                    const active = orderData.sessions.find(
                      (s) => s.tableId === t.id && s.status === 'ACTIVE'
                    );
                    return (
                      <option key={t.id} value={t.id}>
                        {t.displayName} ({t.tableCode}) · {active ? `Session ${active.sessionCode ?? 'Active'}` : t.status}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold">
                  {activeSessionForTable ? 'Session Active' : 'Guests (Auto-Opens Session)'}
                </label>
                {activeSessionForTable ? (
                  <div className="mt-1 flex h-9 items-center">
                    <StatusBadge
                      label={`${activeSessionForTable.sessionCode ?? 'Active'} · ${activeSessionForTable.guestCount} guests`}
                      tone="emerald"
                    />
                  </div>
                ) : (
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={guestCount}
                    onChange={(e) => setGuestCount(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="space-y-3 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="font-heading text-base">Menu Selection</CardTitle>
                <StatusBadge
                  label={
                    orderData.orderingSettings.takeawayEnabled
                      ? 'Takeaway Slot Ready (Full Takeaway Day 11+)'
                      : 'Dine-In Session'
                  }
                  tone="neutral"
                />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <SearchInput
                  ref={searchRef}
                  value={searchInput}
                  onChange={setSearchInput}
                  placeholder="Search dishes..."
                  shortcutHint="F2"
                  className="flex-1"
                />
                <select
                  value={selectedCategoryId}
                  onChange={(e) => setSelectedCategoryId(e.target.value)}
                  className="h-10 rounded-xl border bg-background px-3 text-sm xl:hidden"
                >
                  <option value="ALL">All Categories</option>
                  {topCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </CardHeader>

            <CardContent className="grid gap-2.5 sm:grid-cols-2">
              {filteredItems.map((item) => {
                const linked = item.scheduleIds
                  .map((id) => scheduleMap.get(id))
                  .filter((s): s is NonNullable<typeof s> => Boolean(s));
                const availNow = isMenuItemAvailableAt(
                  item.availabilityStatus,
                  linked,
                  menuData.restaurant.timezone
                );
                const pricePaise =
                  item.variants.find((v) => v.isAvailable)?.pricePaise ??
                  item.promoPricePaise ??
                  item.basePricePaise;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!availNow}
                    onClick={() => handleQuickAddItem(item)}
                    className={`flex min-h-[72px] items-center gap-3 rounded-xl border p-3 text-left transition-all duration-150 ${
                      availNow
                        ? 'orbit-card-interactive bg-card hover:border-primary/45'
                        : 'cursor-not-allowed bg-muted/40 opacity-60'
                    }`}
                  >
                    {item.primaryImageUrl ? (
                      <img
                        src={item.primaryImageUrl}
                        alt={item.name}
                        className="h-12 w-12 shrink-0 rounded-lg object-cover"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <DietaryMark tags={item.dietaryTags} />
                        <p className="truncate font-heading text-sm font-bold">{item.name}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatCurrencyFromPaise(pricePaise, orderData.restaurant.currency)}
                        {!availNow ? ' · Unavailable / Off-schedule' : ''}
                      </p>
                    </div>
                    <Plus className="h-4 w-4 shrink-0 text-emerald-700" />
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Right: POS Order Ticket */}
        <div className="xl:col-span-4">
          <Card className="sticky top-20 rounded-2xl shadow-elevated">
            <CardHeader className="border-b">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 font-heading text-base">
                  <ShoppingBag className="h-4 w-4 text-emerald-700" />
                  <span>Current Order Ticket</span>
                </CardTitle>
                <span className="text-xs text-muted-foreground">{draftLines.length} line(s)</span>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 pt-4">
              {draftLines.length === 0 ? (
                <p className="rounded-xl border border-dashed py-8 text-center text-xs text-muted-foreground">
                  Tap dishes on the left to build a table order.
                </p>
              ) : (
                <div className="divide-y rounded-xl border">
                  {draftLines.map((line) => (
                    <div key={line.lineKey} className="space-y-1.5 p-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-heading text-sm font-bold">
                            {line.itemName}
                            {line.variantName ? ` (${line.variantName})` : ''}
                          </p>
                          {line.addonNames.length > 0 ? (
                            <p className="text-muted-foreground">+ {line.addonNames.join(', ')}</p>
                          ) : null}
                          {line.specialInstructions ? (
                            <p className="italic text-muted-foreground">“{line.specialInstructions}”</p>
                          ) : null}
                        </div>
                        <span className="font-heading text-sm font-bold">
                          {formatCurrencyFromPaise(
                            line.unitTotalPaise * line.quantity,
                            orderData.restaurant.currency
                          )}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftLines((prev) => prev.filter((p) => p.lineKey !== line.lineKey))
                          }
                          className="inline-flex items-center gap-1 text-red-600 hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                        <div className="inline-flex items-center rounded border">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftLines((prev) =>
                                prev
                                  .map((p) =>
                                    p.lineKey === line.lineKey
                                      ? { ...p, quantity: p.quantity - 1 }
                                      : p
                                  )
                                  .filter((p) => p.quantity > 0)
                              )
                            }
                            className="p-1.5 hover:bg-muted"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[24px] text-center font-bold">{line.quantity}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftLines((prev) =>
                                prev.map((p) =>
                                  p.lineKey === line.lineKey
                                    ? { ...p, quantity: p.quantity + 1 }
                                    : p
                                )
                              )
                            }
                            className="p-1.5 hover:bg-muted"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold">Guest / Kitchen Instructions</label>
                  <input
                    value={customerInstructions}
                    onChange={(e) => setCustomerInstructions(e.target.value)}
                    placeholder="e.g. No garlic, extra crisp"
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Internal Staff Note</label>
                  <input
                    value={staffNotes}
                    onChange={(e) => setStaffNotes(e.target.value)}
                    placeholder="e.g. VIP corner table"
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl border bg-muted/25 p-3.5 text-sm">
                <div className="flex justify-between font-heading text-base font-extrabold">
                  <span>Estimated Subtotal</span>
                  <span>{formatCurrencyFromPaise(subtotalPaise, orderData.restaurant.currency)}</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Authoritative prices, schedules, and tax snapshots are recalculated atomically on submit.
                </p>
              </div>

              <Button
                variant="glow"
                className="w-full py-5"
                disabled={
                  draftLines.length === 0 ||
                  !selectedTableId ||
                  mutations.submitManualOrder.isPending
                }
                onClick={() => void handleSubmitOrder()}
              >
                <Check className="mr-1.5 h-4 w-4" />
                {mutations.submitManualOrder.isPending ? 'Submitting Order...' : 'Submit Accepted Order'}
                <kbd className="ml-auto hidden rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                  Ctrl+↵
                </kbd>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Variant & Add-on Config Modal */}
      <ResponsiveModal
        open={Boolean(customItem)}
        onClose={() => setCustomItem(null)}
        title={customItem?.name ?? 'Customize Item'}
        description="Select required portion and add-ons."
      >
        {customItem && customEval ? (
          <div className="space-y-4">
            {customItem.variants.filter((v) => v.isAvailable).length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Select Portion
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {customItem.variants
                    .filter((v) => v.isAvailable)
                    .map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setCustomVariantId(v.id)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold ${
                          customVariantId === v.id
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-100'
                            : 'bg-background'
                        }`}
                      >
                        <span>{v.name}</span>
                        <span>{formatCurrencyFromPaise(v.pricePaise, orderData.restaurant.currency)}</span>
                      </button>
                    ))}
                </div>
              </div>
            ) : null}

            {customEval.linkedGroups.map((g) => (
              <div key={g.id} className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">{g.name}</span>
                  <span className="text-muted-foreground">
                    {g.isRequired ? `Required (${g.minSelections}..${g.maxSelections})` : `Optional (max ${g.maxSelections})`}
                  </span>
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {g.addons.map((a) => {
                    const checked = customAddonIds.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setCustomAddonIds((prev) => {
                            if (checked) return prev.filter((id) => id !== a.id);
                            if (g.maxSelections === 1) {
                              const others = g.addons.map((x) => x.id);
                              return [...prev.filter((id) => !others.includes(id)), a.id];
                            }
                            return [...prev, a.id];
                          });
                        }}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                          checked
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-100'
                            : 'bg-background'
                        }`}
                      >
                        <span>{a.name}</span>
                        <span>+{formatCurrencyFromPaise(a.pricePaise, orderData.restaurant.currency)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {!customEval.calc.valid ? (
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                {customEval.calc.errors[0]}
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-semibold">Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={customQty}
                  onChange={(e) => setCustomQty(Math.max(1, Number(e.target.value)))}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Item Note</label>
                <input
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Optional cooking instruction"
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t pt-3">
              <Button variant="outline" onClick={() => setCustomItem(null)}>
                Cancel
              </Button>
              <Button disabled={!customEval.calc.valid} onClick={confirmCustomModal}>
                Add ·{' '}
                {formatCurrencyFromPaise(
                  customEval.calc.totalPricePaise * customQty,
                  orderData.restaurant.currency
                )}
              </Button>
            </div>
          </div>
        ) : null}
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
