import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChefHat,
  Minus,
  Plus,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { BillingMode, DiscountValueType, MenuItem } from '@restropilot/types';
import {
  calculateInvoicePreview,
  formatCurrencyFromPaise,
  isDiscountApprovalRequired,
} from '@restropilot/utils';
import {
  BentoCard,
  Button,
  DietaryMark,
  ErrorState,
  Input,
  ResponsiveModal,
  SearchInput,
  SelectControl,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import {
  BillingField,
  BillingStudioHeader,
} from '../../components/billing/BillingStudioHeader';
import { useBillingCommandBundle, useBillingMutations } from '../../hooks/useBillingData';
import { useDebouncedValue, useMenuStudioBundle } from '../../hooks/useMenuData';
import { useOrderStudioBundle } from '../../hooks/useOrderData';

interface PosDraftLine {
  lineKey: string;
  menuItemId: string;
  name: string;
  variantId: string | null;
  variantName: string | null;
  addonIds: string[];
  addonSummary: string;
  unitPricePaise: number;
  taxRateBps: number;
  quantity: number;
  specialInstructions: string;
  itemDiscountType: DiscountValueType;
  itemDiscountValue: number;
  itemDiscountReason: string;
}

export function SmartPosWorkspacePage() {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  const billingBundle = useBillingCommandBundle();
  const menuBundle = useMenuStudioBundle();
  const orderBundle = useOrderStudioBundle();
  const mutations = useBillingMutations();

  const canCreateOrder = hasPermission(permissions, 'order.create');
  const canCreateInvoice = hasPermission(permissions, 'invoice.create');
  const canApplyDiscount = hasPermission(permissions, 'billing.discount.apply');
  const canApproveDiscount = hasPermission(permissions, 'billing.discount.approve');

  const [billingMode, setBillingMode] = React.useState<BillingMode>('DINE_IN');
  const [selectedTableId, setSelectedTableId] = React.useState<string>('');
  const [guestCount, setGuestCount] = React.useState(2);
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<string>('ALL');
  const [searchTerm, setSearchTerm] = React.useState('');
  const debouncedSearch = useDebouncedValue(searchTerm, 150);

  const [cart, setCart] = React.useState<PosDraftLine[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = React.useState('');
  const [customerName, setCustomerName] = React.useState('');
  const [customerPhone, setCustomerPhone] = React.useState('');
  const [customerInstructions, setCustomerInstructions] = React.useState('');
  const [staffNotes, setStaffNotes] = React.useState('');
  const [invDiscountType, setInvDiscountType] = React.useState<DiscountValueType>('PERCENTAGE');
  const [invDiscountRaw, setInvDiscountRaw] = React.useState('');
  const [invDiscountReason, setInvDiscountReason] = React.useState('');

  // Customization modal state
  const [customItem, setCustomItem] = React.useState<MenuItem | null>(null);
  const [customVariantId, setCustomVariantId] = React.useState<string | null>(null);
  const [customAddonIds, setCustomAddonIds] = React.useState<string[]>([]);
  const [customQty, setCustomQty] = React.useState(1);
  const [customNote, setCustomNote] = React.useState('');

  const [toast, setToast] = React.useState<{
    title: string;
    desc?: string;
    tone: 'success' | 'error' | 'warning' | 'info';
  } | null>(null);

  const billing = billingBundle.data;
  const menu = menuBundle.data;
  const orders = orderBundle.data;

  const dineInTables = React.useMemo(
    () =>
      (orders?.tables ?? []).filter(
        (t) => t.tableCode.trim().toUpperCase() !== 'POS-COUNTER'
      ),
    [orders?.tables]
  );

  React.useEffect(() => {
    if (billingMode === 'DINE_IN' && !selectedTableId && dineInTables.length > 0) {
      setSelectedTableId(dineInTables[0]!.id);
    }
  }, [billingMode, dineInTables, selectedTableId]);

  const activeSessionForTable = React.useMemo(() => {
    if (billingMode !== 'DINE_IN' || !selectedTableId) return null;
    return (
      (orders?.sessions ?? []).find(
        (s) =>
          s.tableId === selectedTableId &&
          (s.status === 'ACTIVE' || s.status === 'BILL_REQUESTED')
      ) ?? null
    );
  }, [billingMode, orders?.sessions, selectedTableId]);

  const addonGroupMap = React.useMemo(
    () => new Map((menu?.addonGroups ?? []).map((g) => [g.id, g])),
    [menu?.addonGroups]
  );

  const topCategories = React.useMemo(
    () =>
      (menu?.categories ?? [])
        .filter((c) => !c.deletedAt && c.isActive && !c.parentCategoryId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [menu?.categories]
  );

  const filteredItems = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return (menu?.items ?? []).filter((item) => {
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
        const hay = `${item.name} ${item.description ?? ''} ${item.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menu?.items, selectedCategoryId, debouncedSearch]);

  const previewCalc = React.useMemo(() => {
    if (!billing || cart.length === 0) return null;
    const rawNum = Number(invDiscountRaw || 0);
    const invVal =
      Number.isFinite(rawNum) && rawNum > 0
        ? invDiscountType === 'FIXED_PAISE'
          ? Math.round(rawNum * 100)
          : rawNum
        : 0;

    return calculateInvoicePreview({
      gstEnabled: billing.taxConfig.gstEnabled,
      taxInclusive: billing.taxConfig.taxInclusive,
      supplierStateCode: billing.taxConfig.supplierStateCode,
      placeOfSupplyStateCode: billing.taxConfig.supplierStateCode,
      serviceChargeBps: billing.taxConfig.serviceChargeBps,
      roundingMode: billing.taxConfig.invoiceRoundingMode,
      defaultHsnSac: billing.taxConfig.defaultHsnSac,
      invoiceDiscount: invVal > 0 ? { valueType: invDiscountType, value: invVal } : null,
      lines: cart.map((line) => ({
        id: line.lineKey,
        itemName: line.name,
        hsnSacCode: billing.taxConfig.defaultHsnSac,
        unitPricePaise: line.unitPricePaise,
        quantity: line.quantity,
        taxRateBps: line.taxRateBps,
        itemDiscount:
          line.itemDiscountValue > 0
            ? {
                valueType: line.itemDiscountType,
                value:
                  line.itemDiscountType === 'FIXED_PAISE'
                    ? Math.round(line.itemDiscountValue * 100)
                    : line.itemDiscountValue,
              }
            : null,
      })),
    });
  }, [billing, cart, invDiscountRaw, invDiscountType]);

  const resetCartState = React.useCallback(() => {
    setCart([]);
    setCustomerInstructions('');
    setStaffNotes('');
    setInvDiscountRaw('');
    setInvDiscountReason('');
  }, []);

  const handleCheckout = React.useCallback(
    async (mode: 'KOT_ONLY' | 'DRAFT_BILL' | 'FINALIZE_BILL') => {
      if (!billing) return;
      if (cart.length === 0) {
        setToast({ title: 'Cart is empty', desc: 'Tap menu items to build an order.', tone: 'warning' });
        return;
      }
      if (!canCreateOrder) {
        setToast({ title: 'Permission denied', desc: 'Requires order.create permission.', tone: 'error' });
        return;
      }
      if (billingMode === 'DINE_IN' && !selectedTableId && !activeSessionForTable) {
        setToast({ title: 'Select a table', desc: 'Choose an active dine-in table first.', tone: 'warning' });
        return;
      }

      const rawInvNum = Number(invDiscountRaw || 0);
      const invDiscountValue =
        Number.isFinite(rawInvNum) && rawInvNum > 0
          ? invDiscountType === 'FIXED_PAISE'
            ? Math.round(rawInvNum * 100)
            : rawInvNum
          : 0;
      if (mode !== 'KOT_ONLY' && invDiscountValue > 0 && invDiscountReason.trim().length < 2) {
        setToast({
          title: 'Discount reason required',
          desc: 'Enter an audit reason for the applied invoice discount.',
          tone: 'warning',
        });
        return;
      }

      try {
        const orderRes = await mutations.submitPosOrder.mutateAsync({
          billingMode,
          tableId: billingMode === 'DINE_IN' ? selectedTableId : null,
          sessionId: billingMode === 'DINE_IN' ? activeSessionForTable?.id ?? null : null,
          guestCount,
          customerInstructions: customerInstructions.trim() || null,
          staffNotes: staffNotes.trim() || null,
          idempotencyKey: `pos_${billingMode}_${Date.now()}`,
          items: cart.map((l) => ({
            menuItemId: l.menuItemId,
            variantId: l.variantId,
            addonIds: l.addonIds,
            quantity: l.quantity,
            specialInstructions: l.specialInstructions || null,
          })),
        });

        if (mode === 'KOT_ONLY') {
          resetCartState();
          setToast({
            title: `Order ${orderRes.orderNumber} sent to Kitchen`,
            desc: 'KOT tickets generated and inventory rules synchronized.',
            tone: 'success',
          });
          return;
        }

        const invRes = await mutations.prepareOrFinalizeInvoice.mutateAsync({
          action: mode === 'FINALIZE_BILL' ? 'FINALIZE' : 'DRAFT',
          sessionId: orderRes.sessionId,
          customerId: selectedCustomerId || null,
          customerName: customerName.trim() || null,
          customerPhone: customerPhone.trim() || null,
          invoiceDiscountType: invDiscountType,
          invoiceDiscountValue: invDiscountValue,
          invoiceDiscountReason: invDiscountReason.trim() || null,
          idempotencyKey: `posinv_${orderRes.orderId}_${Date.now()}`,
        });

        resetCartState();
        const invoiceId = String((invRes.invoice as { id?: string })?.id ?? '');
        const invoiceNum = String((invRes.invoice as { invoice_number?: string })?.invoice_number ?? 'Invoice');
        setToast({
          title: `${orderRes.orderNumber} · ${invoiceNum} ready`,
          desc: mode === 'FINALIZE_BILL' ? 'Proceed to UPI QR / Cash / Card collection.' : 'Saved as Proforma Draft.',
          tone: 'success',
        });
        if (invoiceId) {
          navigate(`/billing/invoices/${invoiceId}`);
        }
      } catch (err) {
        setToast({
          title: 'POS transaction failed',
          desc: err instanceof Error ? err.message : 'Unable to submit POS order or invoice.',
          tone: 'error',
        });
      }
    },
    [
      activeSessionForTable,
      billing,
      billingMode,
      canCreateOrder,
      cart,
      customerInstructions,
      customerName,
      customerPhone,
      guestCount,
      invDiscountRaw,
      invDiscountReason,
      invDiscountType,
      mutations.prepareOrFinalizeInvoice,
      mutations.submitPosOrder,
      navigate,
      resetCartState,
      selectedCustomerId,
      selectedTableId,
      staffNotes,
    ]
  );

  // Touchscreen / POS keyboard shortcuts (F2 New, F4 Focus Search, F8 Finalize & Collect)
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        resetCartState();
      } else if (e.key === 'F4') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F8') {
        e.preventDefault();
        if (cart.length > 0 && canCreateInvoice) {
          void handleCheckout('FINALIZE_BILL');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canCreateInvoice, cart.length, handleCheckout, resetCartState]);

  if (billingBundle.isLoading || menuBundle.isLoading || orderBundle.isLoading) {
    return <SkeletonLoader lines={8} />;
  }
  if (billingBundle.error || menuBundle.error || orderBundle.error || !billing || !menu || !orders) {
    return (
      <ErrorState
        title="Unable to load Smart POS"
        description="Menu, billing configuration, or tables failed to load."
        onRetry={() => {
          void billingBundle.refetch();
          void menuBundle.refetch();
          void orderBundle.refetch();
        }}
      />
    );
  }

  const currency = billing.taxConfig.currency;
  const counterEnabled = billing.billingSettings?.enableCounterPos ?? true;
  const takeawayEnabled = billing.billingSettings?.enableTakeawayPos ?? true;

  const openCustomModal = (item: MenuItem) => {
    const availVars = item.variants.filter((v) => v.isAvailable);
    const defVar = availVars.find((v) => v.isDefault) ?? availVars[0] ?? null;
    setCustomItem(item);
    setCustomVariantId(defVar?.id ?? null);
    setCustomAddonIds([]);
    setCustomQty(1);
    setCustomNote('');
  };

  const addLineToCart = (line: Omit<PosDraftLine, 'itemDiscountType' | 'itemDiscountValue' | 'itemDiscountReason'>) => {
    setCart((prev) => {
      const idx = prev.findIndex((p) => p.lineKey === line.lineKey);
      if (idx >= 0) {
        const copy = [...prev];
        const existing = copy[idx]!;
        copy[idx] = { ...existing, quantity: existing.quantity + line.quantity };
        return copy;
      }
      return [
        ...prev,
        {
          ...line,
          itemDiscountType: 'PERCENTAGE',
          itemDiscountValue: 0,
          itemDiscountReason: '',
        },
      ];
    });
  };

  const handleTapItem = (item: MenuItem) => {
    if (item.availabilityStatus !== 'AVAILABLE' || !item.isAvailable) return;
    const availVars = item.variants.filter((v) => v.isAvailable);
    if (availVars.length > 0 || item.addonGroupLinks.length > 0) {
      openCustomModal(item);
      return;
    }
    const unitPricePaise = item.promoPricePaise ?? item.basePricePaise;
    addLineToCart({
      lineKey: `${item.id}::base::::`,
      menuItemId: item.id,
      name: item.name,
      variantId: null,
      variantName: null,
      addonIds: [],
      addonSummary: '',
      unitPricePaise,
      taxRateBps: item.taxRateBpsOverride ?? billing.taxConfig.taxRateBps,
      quantity: 1,
      specialInstructions: '',
    });
  };

  const confirmCustomItem = () => {
    if (!customItem) return;
    const selectedVar = customItem.variants.find((v) => v.id === customVariantId) ?? null;
    const basePrice = selectedVar
      ? selectedVar.pricePaise
      : (customItem.promoPricePaise ?? customItem.basePricePaise);

    const selectedAddonObjs: Array<{ id: string; name: string; pricePaise: number }> = [];
    for (const link of customItem.addonGroupLinks) {
      const grp = addonGroupMap.get(link.addonGroupId);
      if (!grp) continue;
      for (const a of grp.addons) {
        if (customAddonIds.includes(a.id)) {
          selectedAddonObjs.push(a);
        }
      }
    }

    const addonsSum = selectedAddonObjs.reduce((s, a) => s + a.pricePaise, 0);
    const sortedAddonIds = [...customAddonIds].sort();
    const key = `${customItem.id}::${selectedVar?.id ?? 'base'}::${sortedAddonIds.join(',')}::${customNote.trim()}`;

    addLineToCart({
      lineKey: key,
      menuItemId: customItem.id,
      name: customItem.name,
      variantId: selectedVar?.id ?? null,
      variantName: selectedVar?.name ?? null,
      addonIds: sortedAddonIds,
      addonSummary: selectedAddonObjs.map((a) => a.name).join(', '),
      unitPricePaise: basePrice + addonsSum,
      taxRateBps: customItem.taxRateBpsOverride ?? billing.taxConfig.taxRateBps,
      quantity: customQty,
      specialInstructions: customNote.trim(),
    });
    setCustomItem(null);
  };

  const needsApproval = Boolean(
    previewCalc &&
      isDiscountApprovalRequired({
        grossSubtotalPaise: previewCalc.grossSubtotalPaise,
        totalDiscountPaise: previewCalc.totalDiscountPaise,
        maxCashierDiscountPct: billing.billingSettings?.maxCashierDiscountPct ?? 10,
        maxCashierDiscountPaise: billing.billingSettings?.maxCashierDiscountPaise ?? 50000,
        requireManagerApprovalAboveLimit:
          billing.billingSettings?.requireManagerApprovalAboveLimit ?? true,
      })
  );

  return (
    <div className="space-y-4">
      <BillingStudioHeader
        restaurantName={billing.taxConfig.restaurantName}
        title="Smart Touchscreen POS"
        description="Unified dine-in, counter & takeaway billing connected to KDS & Inventory"
        realtimeState={billingBundle.realtimeState}
        billRequestCount={billing.billableSessions.filter((s) => s.hasPendingBillRequest).length}
        actions={
          <div className="hidden items-center gap-1.5 text-[11px] font-mono text-muted-foreground md:flex">
            <kbd className="rounded border px-1.5 py-0.5">F2 New</kbd>
            <kbd className="rounded border px-1.5 py-0.5">F4 Search</kbd>
            <kbd className="rounded border px-1.5 py-0.5">F8 Finalize</kbd>
          </div>
        }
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

      <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
        {/* Left/Center Catalog & Mode Selector */}
        <div className="space-y-4">
          <BentoCard className="!p-3.5">
            <div className="grid gap-3 md:grid-cols-[auto_1fr_auto] md:items-end">
              <div className="flex flex-wrap gap-1.5">
                {(['DINE_IN', 'COUNTER', 'TAKEAWAY'] as const).map((m) => {
                  const disabled =
                    (m === 'COUNTER' && !counterEnabled) || (m === 'TAKEAWAY' && !takeawayEnabled);
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={disabled}
                      onClick={() => setBillingMode(m)}
                      className={`h-10 rounded-xl border px-3.5 text-xs font-bold transition-all ${
                        billingMode === m
                          ? 'border-primary bg-primary text-primary-foreground shadow-subtle'
                          : 'border-border bg-card text-foreground hover:border-primary/40 disabled:opacity-40'
                      }`}
                    >
                      {m === 'DINE_IN' ? 'Dine-In Table' : m === 'COUNTER' ? 'Counter POS' : 'Takeaway'}
                    </button>
                  );
                })}
              </div>

              {billingMode === 'DINE_IN' ? (
                <div className="grid gap-2 sm:grid-cols-[1fr_110px]">
                  <SelectControl
                    value={selectedTableId}
                    onChange={(e) => setSelectedTableId(e.target.value)}
                    options={
                      dineInTables.length === 0
                        ? [{ value: '', label: 'No active dine-in tables' }]
                        : dineInTables.map((t) => ({
                            value: t.id,
                            label: `${t.displayName} (${t.tableCode}) · ${t.status}`,
                          }))
                    }
                  />
                  <Input
                    type="number"
                    min={1}
                    max={40}
                    value={guestCount}
                    onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value) || 1))}
                    aria-label="Guest count"
                    placeholder="Guests"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                  <ShoppingBag className="h-4 w-4 text-primary" />
                  <span>
                    Instant {billingMode.toLowerCase()} session with automatic KDS KOT ticket
                  </span>
                </div>
              )}

              {activeSessionForTable ? (
                <StatusBadge
                  label={`Open Session ${activeSessionForTable.sessionCode || ''}`}
                  tone="emerald"
                  pulse
                />
              ) : billingMode === 'DINE_IN' ? (
                <StatusBadge label="Opens New Session" tone="info" dot={false} />
              ) : null}
            </div>
          </BentoCard>

          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              ref={searchInputRef}
              value={searchTerm}
              onChange={setSearchTerm}
              shortcutHint="F4"
              placeholder="Search dishes by name or description..."
              className="min-w-[240px] flex-1"
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearchTerm('');
                setSelectedCategoryId('ALL');
              }}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Reset Filter
            </Button>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('ALL')}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategoryId === 'ALL'
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              All Dishes ({menu.items.filter((i) => !i.deletedAt && i.availabilityStatus !== 'HIDDEN').length})
            </button>
            {topCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategoryId === cat.id
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => {
              const soldOut = item.availabilityStatus === 'SOLD_OUT' || !item.isAvailable;
              const effectivePrice = item.promoPricePaise ?? item.basePricePaise;
              const hasChoices =
                item.variants.some((v) => v.isAvailable) || item.addonGroupLinks.length > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={soldOut}
                  onClick={() => handleTapItem(item)}
                  className={`flex min-h-[96px] flex-col justify-between rounded-2xl border p-3.5 text-left transition-all ${
                    soldOut
                      ? 'cursor-not-allowed border-border/50 bg-muted/40 opacity-60'
                      : 'border-border/80 bg-card hover:border-primary/50 hover:shadow-subtle active:scale-[0.99]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">{item.name}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                        {item.description || (hasChoices ? 'Tap to select variant / add-ons' : 'Ready to order')}
                      </p>
                    </div>
                    <DietaryMark tags={item.dietaryTags} />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-baseline gap-1.5 font-mono">
                      <span className="text-sm font-bold text-foreground">
                        {formatCurrencyFromPaise(effectivePrice, currency)}
                      </span>
                      {item.promoPricePaise !== null && item.promoPricePaise < item.basePricePaise ? (
                        <span className="text-[11px] text-muted-foreground line-through">
                          {formatCurrencyFromPaise(item.basePricePaise, currency)}
                        </span>
                      ) : null}
                    </div>
                    {soldOut ? (
                      <StatusBadge label="Sold Out" tone="error" dot={false} />
                    ) : hasChoices ? (
                      <span className="rounded-lg bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                        Customize +
                      </span>
                    ) : (
                      <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        + Add
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Touchscreen Ticket & Live GST Calculator */}
        <BentoCard
          title="POS Order & GST Summary"
          description={billing.taxConfig.gstEnabled ? 'Live CGST/SGST calculation preview' : 'Non-GST billing mode'}
          className="h-fit xl:sticky xl:top-4"
          action={
            cart.length > 0 ? (
              <Button size="sm" variant="ghost" onClick={resetCartState}>
                <Trash2 className="mr-1 h-3.5 w-3.5" />
                Clear (F2)
              </Button>
            ) : null
          }
        >
          <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <SelectControl
                value={selectedCustomerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedCustomerId(id);
                  const c = billing.customers.find((x) => x.id === id);
                  if (c) {
                    setCustomerName(c.fullName);
                    setCustomerPhone(c.phone ?? '');
                  }
                }}
                options={[
                  { value: '', label: 'Walk-in Guest' },
                  ...billing.customers.map((c) => ({
                    value: c.id,
                    label: `${c.fullName}${c.phone ? ` (${c.phone})` : ''}`,
                  })),
                ]}
              />
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Guest name (optional)"
              />
            </div>

            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed py-10 text-center text-xs text-muted-foreground">
                Tap dishes on the left to start building a KOT + GST bill.
              </div>
            ) : (
              <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
                {cart.map((line) => (
                  <div
                    key={line.lineKey}
                    className="flex items-center justify-between gap-2 rounded-xl border bg-muted/20 p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {line.name}
                        {line.variantName ? ` (${line.variantName})` : ''}
                      </p>
                      {line.addonSummary ? (
                        <p className="truncate text-[11px] text-muted-foreground">
                          + {line.addonSummary}
                        </p>
                      ) : null}
                      <p className="font-mono text-xs text-muted-foreground">
                        {formatCurrencyFromPaise(line.unitPricePaise * line.quantity, currency)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Decrease ${line.name}`}
                        onClick={() =>
                          setCart((prev) =>
                            prev
                              .map((p) =>
                                p.lineKey === line.lineKey
                                  ? { ...p, quantity: p.quantity - 1 }
                                  : p
                              )
                              .filter((p) => p.quantity > 0)
                          )
                        }
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-6 text-center font-mono text-xs font-bold">
                        {line.quantity}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Increase ${line.name}`}
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((p) =>
                              p.lineKey === line.lineKey ? { ...p, quantity: p.quantity + 1 } : p
                            )
                          )
                        }
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                value={customerInstructions}
                onChange={(e) => setCustomerInstructions(e.target.value)}
                placeholder="Kitchen instructions..."
              />
              <Input
                value={staffNotes}
                onChange={(e) => setStaffNotes(e.target.value)}
                placeholder="Cashier / POS note..."
              />
            </div>

            {canApplyDiscount && cart.length > 0 ? (
              <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Tag className="h-3.5 w-3.5 text-primary" />
                  Invoice Discount (Optional)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <SelectControl
                    value={invDiscountType}
                    onChange={(e) => setInvDiscountType(e.target.value as DiscountValueType)}
                    options={[
                      { value: 'PERCENTAGE', label: '% Off' },
                      { value: 'FIXED_PAISE', label: '₹ Off' },
                    ]}
                  />
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={invDiscountRaw}
                    onChange={(e) => setInvDiscountRaw(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <Input
                  value={invDiscountReason}
                  onChange={(e) => setInvDiscountReason(e.target.value)}
                  placeholder="Discount reason (required if > 0)"
                />
                {needsApproval && !canApproveDiscount ? (
                  <p className="text-[11px] font-semibold text-amber-600">
                    Exceeds cashier limit — Manager approval required to finalize with this discount.
                  </p>
                ) : null}
              </div>
            ) : null}

            {previewCalc ? (
              <div className="space-y-1.5 rounded-xl border bg-card p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gross Subtotal</span>
                  <span className="font-mono">
                    {formatCurrencyFromPaise(previewCalc.grossSubtotalPaise, currency)}
                  </span>
                </div>
                {previewCalc.totalDiscountPaise > 0 ? (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount</span>
                    <span className="font-mono">
                      -{formatCurrencyFromPaise(previewCalc.totalDiscountPaise, currency)}
                    </span>
                  </div>
                ) : null}
                {billing.taxConfig.gstEnabled ? (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      GST ({previewCalc.supplyType === 'INTER_STATE' ? 'IGST' : 'CGST + SGST'})
                    </span>
                    <span className="font-mono">
                      {formatCurrencyFromPaise(previewCalc.taxTotalPaise, currency)}
                    </span>
                  </div>
                ) : null}
                {previewCalc.serviceChargePaise > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Service Charge</span>
                    <span className="font-mono">
                      {formatCurrencyFromPaise(previewCalc.serviceChargePaise, currency)}
                    </span>
                  </div>
                ) : null}
                {previewCalc.roundOffPaise !== 0 ? (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Round Off</span>
                    <span className="font-mono">
                      {formatCurrencyFromPaise(previewCalc.roundOffPaise, currency)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t pt-2 text-base font-bold text-foreground">
                  <span>Payable Estimate</span>
                  <span className="font-mono text-primary">
                    {formatCurrencyFromPaise(previewCalc.totalPaise, currency)}
                  </span>
                </div>
              </div>
            ) : null}

            <div className="grid gap-2">
              <Button
                disabled={
                  !canCreateOrder ||
                  !canCreateInvoice ||
                  cart.length === 0 ||
                  (needsApproval && !canApproveDiscount) ||
                  mutations.submitPosOrder.isPending ||
                  mutations.prepareOrFinalizeInvoice.isPending
                }
                onClick={() => void handleCheckout('FINALIZE_BILL')}
              >
                <Sparkles className="mr-1.5 h-4 w-4" />
                {mutations.submitPosOrder.isPending || mutations.prepareOrFinalizeInvoice.isPending
                  ? 'Processing Bill…'
                  : 'Order & Finalize Invoice (F8)'}
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!canCreateOrder || cart.length === 0 || mutations.submitPosOrder.isPending}
                  onClick={() => void handleCheckout('KOT_ONLY')}
                >
                  <ChefHat className="mr-1.5 h-3.5 w-3.5" />
                  Kitchen KOT Only
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!canCreateOrder || !canCreateInvoice || cart.length === 0}
                  onClick={() => void handleCheckout('DRAFT_BILL')}
                >
                  <Receipt className="mr-1.5 h-3.5 w-3.5" />
                  Draft Proforma
                </Button>
              </div>
            </div>
          </div>
        </BentoCard>
      </div>

      {/* Variant & Add-on Picker Modal */}
      <ResponsiveModal
        open={Boolean(customItem)}
        onClose={() => setCustomItem(null)}
        title={customItem ? `Customize ${customItem.name}` : 'Customize Item'}
        description="Server pricing & rules apply cleanly at checkout"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setCustomItem(null)}>
              Cancel
            </Button>
            <Button size="sm" onClick={confirmCustomItem}>
              Add to POS Ticket
            </Button>
          </>
        }
      >
        {customItem ? (
          <div className="space-y-4">
            {customItem.variants.filter((v) => v.isAvailable).length > 0 ? (
              <div>
                <p className="mb-2 text-xs font-bold uppercase text-muted-foreground">Variant</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {customItem.variants
                    .filter((v) => v.isAvailable)
                    .map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setCustomVariantId(v.id)}
                        className={`flex items-center justify-between rounded-xl border p-2.5 text-xs font-semibold ${
                          customVariantId === v.id
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border'
                        }`}
                      >
                        <span>{v.name}</span>
                        <span className="font-mono">
                          {formatCurrencyFromPaise(v.pricePaise, currency)}
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            ) : null}

            {customItem.addonGroupLinks.map((link) => {
              const grp = addonGroupMap.get(link.addonGroupId);
              if (!grp || !grp.isActive) return null;
              return (
                <div key={grp.id}>
                  <p className="mb-2 text-xs font-bold uppercase text-muted-foreground">
                    {grp.name} {grp.isRequired ? '(Required)' : `(Max ${grp.maxSelections})`}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {grp.addons
                      .filter((a) => a.isAvailable)
                      .map((a) => {
                        const checked = customAddonIds.includes(a.id);
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() =>
                              setCustomAddonIds((prev) =>
                                checked ? prev.filter((x) => x !== a.id) : [...prev, a.id]
                              )
                            }
                            className={`flex items-center justify-between rounded-xl border p-2 text-xs ${
                              checked ? 'border-primary bg-primary/10 font-semibold' : 'border-border'
                            }`}
                          >
                            <span>{a.name}</span>
                            <span className="font-mono">
                              +{formatCurrencyFromPaise(a.pricePaise, currency)}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              );
            })}

            <div className="grid grid-cols-[120px_1fr] gap-3">
              <BillingField
                label="Quantity"
                type="number"
                min={1}
                max={99}
                value={customQty}
                onChange={(e) => setCustomQty(Math.max(1, Number(e.target.value) || 1))}
              />
              <BillingField
                label="Item Instruction"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="No onion, extra spicy..."
              />
            </div>
          </div>
        ) : null}
      </ResponsiveModal>
    </div>
  );
}
