import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type {
  AnalyticsSettingsRecord,
  BusinessInsight,
  DashboardWidgetPreference,
  ExpenseCategory,
  ExpenseType,
  Json,
  PaymentMethod,
  ReportExportJob,
  RestaurantExpense,
  SavedReportRecord,
} from '@restropilot/types';
import {
  classifyMenuItem,
  computeFinancialSummary,
  generateSmartInsights,
  resolveAnalyticsDateRange,
  type AnalyticsDatePreset,
  type FinancialSummaryMetrics,
  type MenuEngineeringCategory,
  type SmartInsightDraft,
} from '@restropilot/utils';

function getClient() {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase client is not configured');
  }
  return client;
}

export interface BiGlobalFilters {
  datePreset: AnalyticsDatePreset;
  customStart?: string;
  customEnd?: string;
  orderType?: 'ALL' | 'CUSTOMER_QR' | 'WAITER_MANUAL';
  paymentMethod?: 'ALL' | 'CASH' | 'UPI' | 'CARD';
  categoryId?: string;
  tableId?: string;
  staffId?: string;
  kitchenStation?: string;
}

export interface AnalyticsSnapshotData {
  generatedAtIso: string;
  timezone: string;
  currency: string;
  dateLabel: string;
  financial: FinancialSummaryMetrics;
  previousFinancial: FinancialSummaryMetrics;
  payments: {
    cashPaise: number;
    upiPaise: number;
    cardPaise: number;
    unverifiedPaise: number;
    refundsPaise: number;
    pendingCount: number;
  };
  orders: {
    total: number;
    completed: number;
    cancelled: number;
    rejected: number;
    qrOrders: number;
    waiterOrders: number;
    avgItemsPerOrder: number;
    avgOrderValuePaise: number;
    byStatus: Array<{ status: string; count: number }>;
    cancellationReasons: Array<{ reason: string; count: number }>;
  };
  trendSeries: Array<{
    label: string;
    netSalesPaise: number;
    prevNetSalesPaise: number;
    orders: number;
  }>;
  topMenuItems: Array<{
    id: string;
    name: string;
    categoryName: string;
    quantitySold: number;
    revenuePaise: number;
    unitPricePaise: number;
    recipeCostPaise: number | null;
    hasCompleteRecipeCost: boolean;
    engineeringCategory: MenuEngineeringCategory;
    marginPct: number | null;
  }>;
  categorySales: Array<{
    categoryId: string;
    categoryName: string;
    quantitySold: number;
    revenuePaise: number;
  }>;
  expenseBreakdown: Array<{
    category: string;
    amountPaise: number;
    count: number;
  }>;
  inventory: {
    totalItems: number;
    lowStockCount: number;
    outOfStockCount: number;
    stockValuationPaise: number;
    wastageCostPaise: number;
    wastageQty: number;
    movementsCount: number;
    lowStockItems: Array<{ id: string; name: string; sku: string; currentQty: number; threshold: number; unit: string }>;
    wastageByReason: Array<{ reason: string; qty: number; costPaise: number }>;
  };
  suppliers: Array<{
    id: string;
    name: string;
    purchaseCount: number;
    totalSpendPaise: number;
    lastPurchaseAt: string | null;
  }>;
  tables: {
    totalTables: number;
    activeTables: number;
    totalSessions: number;
    avgSessionMinutes: number;
    occupancyRatePct: number;
    byTable: Array<{ tableId: string; displayName: string; sessions: number; orders: number; salesPaise: number }>;
  };
  heatmapCells: Array<{ dayIndex: number; hour: number; orders: number; revenuePaise: number }>;
  kitchen: {
    totalTickets: number;
    avgPrepMinutes: number | null;
    medianPrepMinutes: number | null;
    delayedTickets: number;
    delayThresholdMinutes: number;
  };
  staff: Array<{
    userId: string;
    name: string;
    role: string;
    ordersHandled: number;
    tablesOpened: number;
  }>;
  customers: {
    identifiedCount: number;
    repeatCustomersCount: number;
    newCustomersCount: number;
    anonymousOrderCount: number;
    topCustomers: Array<{ id: string; fullName: string; invoiceCount: number; totalSpentPaise: number }>;
  };
  gst: {
    taxableSalesPaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    exemptSalesPaise: number;
    discountsPaise: number;
    creditNotesPaise: number;
    invoices: Array<{
      id: string;
      invoiceNumber: string;
      issuedAt: string;
      status: string;
      subtotalPaise: number;
      discountPaise: number;
      taxPaise: number;
      totalPaise: number;
    }>;
  };
  cashRegisters: Array<{
    id: string;
    registerName: string;
    status: string;
    openedAt: string;
    closedAt: string | null;
    openingCashPaise: number;
    actualClosingCashPaise: number | null;
    cashInPaise: number;
    cashOutPaise: number;
    expectedClosingCashPaise: number;
    discrepancyPaise: number | null;
  }>;
  missingRecipeItemCount: number;
  generatedInsightDrafts: SmartInsightDraft[];
}

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetPreference[] = [
  { id: 'kpis', label: 'Executive KPIs', visible: true, order: 0 },
  { id: 'revenue-trend', label: 'Revenue & Comparison Trend', visible: true, order: 1 },
  { id: 'payment-mix', label: 'Payment Distribution', visible: true, order: 2 },
  { id: 'smart-insights', label: 'Smart Business Insights', visible: true, order: 3 },
  { id: 'top-menu', label: 'Top Menu Performers', visible: true, order: 4 },
  { id: 'expense-mix', label: 'Expense Breakdown', visible: true, order: 5 },
  { id: 'peak-heatmap', label: 'Peak Hour Heatmap', visible: true, order: 6 },
  { id: 'inventory-health', label: 'Inventory & Kitchen Health', visible: true, order: 7 },
];

export const SYSTEM_EXPENSE_CATEGORY_DEFAULTS = [
  'Rent',
  'Staff expenses',
  'Electricity',
  'Water',
  'Gas',
  'Internet',
  'Maintenance',
  'Cleaning supplies',
  'Marketing',
  'Transportation',
  'Packaging',
  'Other operating expenses',
];

export async function fetchAnalyticsSettings(restaurantId: string): Promise<AnalyticsSettingsRecord> {
  const client = getClient();
  const { data } = await client
    .from('analytics_settings')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .maybeSingle();

  const row = data as Record<string, unknown> | null;
  return {
    restaurantId,
    businessDayCutoffHour: Number(row?.business_day_cutoff_hour ?? 0),
    inventoryValuationMethod:
      row?.inventory_valuation_method === 'FIFO' || row?.inventory_valuation_method === 'FEFO'
        ? row.inventory_valuation_method
        : 'WEIGHTED_AVERAGE',
    menuEngPopularityThresholdPct: Number(row?.menu_eng_popularity_threshold_pct ?? 70),
    menuEngMarginThresholdPct: Number(row?.menu_eng_margin_threshold_pct ?? 50),
    kdsDelayThresholdMinutes: Number(row?.kds_delay_threshold_minutes ?? 20),
    insightSalesSpikePct: Number(row?.insight_sales_spike_pct ?? 20),
    insightSalesDropPct: Number(row?.insight_sales_drop_pct ?? 15),
    insightFoodCostWarnPct: Number(row?.insight_food_cost_warn_pct ?? 35),
    insightWastageWarnPct: Number(row?.insight_wastage_warn_pct ?? 5),
    insightExpenseSpikePct: Number(row?.insight_expense_spike_pct ?? 25),
  };
}

export async function saveAnalyticsSettings(settings: AnalyticsSettingsRecord): Promise<void> {
  const client = getClient();
  const { error } = await client.from('analytics_settings').upsert(
    {
      restaurant_id: settings.restaurantId,
      business_day_cutoff_hour: settings.businessDayCutoffHour,
      inventory_valuation_method: settings.inventoryValuationMethod,
      menu_eng_popularity_threshold_pct: settings.menuEngPopularityThresholdPct,
      menu_eng_margin_threshold_pct: settings.menuEngMarginThresholdPct,
      kds_delay_threshold_minutes: settings.kdsDelayThresholdMinutes,
      insight_sales_spike_pct: settings.insightSalesSpikePct,
      insight_sales_drop_pct: settings.insightSalesDropPct,
      insight_food_cost_warn_pct: settings.insightFoodCostWarnPct,
      insight_wastage_warn_pct: settings.insightWastageWarnPct,
      insight_expense_spike_pct: settings.insightExpenseSpikePct,
    },
    { onConflict: 'restaurant_id' }
  );
  if (error) throw new Error(error.message);
}

export async function fetchRestaurantAnalyticsSnapshot(
  restaurantId: string,
  filters: BiGlobalFilters
): Promise<AnalyticsSnapshotData> {
  const client = getClient();

  const [restRes, settings] = await Promise.all([
    client.from('restaurants').select('timezone, currency').eq('id', restaurantId).single(),
    fetchAnalyticsSettings(restaurantId),
  ]);

  const timezone = restRes.data?.timezone ?? 'Asia/Kolkata';
  const currency = restRes.data?.currency ?? 'INR';
  const window = resolveAnalyticsDateRange(
    filters.datePreset,
    timezone,
    settings.businessDayCutoffHour,
    new Date(),
    filters.customStart,
    filters.customEnd
  );

  const [
    summaryRpc,
    prevSummaryRpc,
    invoicesRes,
    paymentsRes,
    ordersRes,
    orderItemsRes,
    expensesRes,
    inventoryRes,
    movementsRes,
    purchasesRes,
    suppliersRes,
    menuItemsRes,
    menuCategoriesRes,
    recipesRes,
    tablesRes,
    sessionsRes,
    customersRes,
    creditNotesRes,
    _refundsRes,
    registersRes,
    membersRes,
  ] = await Promise.all([
    client.rpc('get_restaurant_analytics_summary', {
      p_restaurant_id: restaurantId,
      p_start_at: window.startIso,
      p_end_at: window.endIso,
    }),
    client.rpc('get_restaurant_analytics_summary', {
      p_restaurant_id: restaurantId,
      p_start_at: window.previousStartIso,
      p_end_at: window.previousEndIso,
    }),
    client
      .from('invoices')
      .select('id, invoice_number, status, subtotal_paise, discount_paise, tax_paise, total_paise, customer_id, issued_at, created_at')
      .eq('restaurant_id', restaurantId)
      .neq('status', 'VOID')
      .gte('created_at', window.startIso)
      .lt('created_at', window.endIso)
      .order('created_at', { ascending: false })
      .limit(500),
    client
      .from('payments')
      .select('id, invoice_id, method, status, amount_paise, verified_at, created_at')
      .eq('restaurant_id', restaurantId)
      .gte('created_at', window.startIso)
      .lt('created_at', window.endIso)
      .limit(500),
    client
      .from('orders')
      .select('id, status, source, table_id, placed_by, notes, created_at')
      .eq('restaurant_id', restaurantId)
      .gte('created_at', window.startIso)
      .lt('created_at', window.endIso)
      .limit(1000),
    client
      .from('order_items')
      .select('id, order_id, menu_item_id, item_name_snapshot, unit_price_paise, quantity, line_total_paise, created_at')
      .eq('restaurant_id', restaurantId)
      .gte('created_at', window.startIso)
      .lt('created_at', window.endIso)
      .limit(2000),
    client
      .from('expenses')
      .select('id, title, category, expense_type, amount_paise, approval_status, incurred_at')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .gte('incurred_at', window.startIso)
      .lt('incurred_at', window.endIso)
      .limit(500),
    client
      .from('inventory_items')
      .select('id, sku, name, unit, current_quantity, low_stock_threshold, is_active')
      .eq('restaurant_id', restaurantId)
      .eq('is_active', true),
    client
      .from('stock_movements')
      .select('id, inventory_item_id, movement_type, quantity_delta, reason, created_at')
      .eq('restaurant_id', restaurantId)
      .gte('created_at', window.startIso)
      .lt('created_at', window.endIso)
      .limit(500),
    client
      .from('purchases')
      .select('id, supplier_id, total_paise, purchased_at')
      .eq('restaurant_id', restaurantId)
      .gte('purchased_at', window.startIso)
      .lt('purchased_at', window.endIso),
    client
      .from('suppliers')
      .select('id, name, is_active')
      .eq('restaurant_id', restaurantId)
      .eq('is_active', true),
    client
      .from('menu_items')
      .select('id, category_id, name, base_price_paise, is_available')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null),
    client
      .from('menu_categories')
      .select('id, name')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null),
    client
      .from('menu_item_recipes')
      .select('menu_item_id, inventory_item_id, quantity_required')
      .eq('restaurant_id', restaurantId),
    client
      .from('restaurant_tables')
      .select('id, display_name, status')
      .eq('restaurant_id', restaurantId)
      .eq('is_active', true),
    client
      .from('table_sessions')
      .select('id, table_id, opened_by, status, opened_at, closed_at')
      .eq('restaurant_id', restaurantId)
      .gte('opened_at', window.startIso)
      .lt('opened_at', window.endIso),
    client
      .from('customers')
      .select('id, full_name, created_at')
      .eq('restaurant_id', restaurantId),
    client
      .from('credit_notes')
      .select('id, subtotal_paise, tax_total_paise, total_paise')
      .eq('restaurant_id', restaurantId)
      .gte('issued_at', window.startIso)
      .lt('issued_at', window.endIso),
    client
      .from('refunds')
      .select('id, amount_paise')
      .eq('restaurant_id', restaurantId)
      .gte('refunded_at', window.startIso)
      .lt('refunded_at', window.endIso),
    client
      .from('cash_register_sessions')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('opened_at', { ascending: false })
      .limit(30),
    client
      .from('restaurant_members')
      .select('user_id, role, profiles(full_name)')
      .eq('restaurant_id', restaurantId)
      .eq('is_active', true),
  ]);

  if (summaryRpc.error) throw new Error(summaryRpc.error.message);

  const currRpc = (summaryRpc.data ?? {}) as Record<string, number>;
  const prevRpc = (prevSummaryRpc.data ?? {}) as Record<string, number>;

  const creditNotes = creditNotesRes.data ?? [];
  const cnSub = creditNotes.reduce((s, c) => s + Number(c.subtotal_paise ?? 0), 0);
  const cnTax = creditNotes.reduce((s, c) => s + Number(c.tax_total_paise ?? 0), 0);

  const recipeRows = recipesRes.data ?? [];
  const recipeByMenu = new Map<string, Array<{ inventoryItemId: string; qty: number }>>();
  for (const r of recipeRows) {
    const list = recipeByMenu.get(r.menu_item_id) ?? [];
    list.push({ inventoryItemId: r.inventory_item_id, qty: Number(r.quantity_required ?? 0) });
    recipeByMenu.set(r.menu_item_id, list);
  }

  const rawOrders = (ordersRes.data ?? []).filter((o) => {
    if (filters.orderType && filters.orderType !== 'ALL' && o.source !== filters.orderType) return false;
    if (filters.tableId && o.table_id !== filters.tableId) return false;
    if (filters.staffId && o.placed_by !== filters.staffId) return false;
    return true;
  });
  const allowedOrderIds = new Set(rawOrders.map((o) => o.id));
  const rawOrderItems = (orderItemsRes.data ?? []).filter((oi) => allowedOrderIds.has(oi.order_id));

  const categoryNameMap = new Map((menuCategoriesRes.data ?? []).map((c) => [c.id, c.name]));
  const menuMetaMap = new Map((menuItemsRes.data ?? []).map((m) => [m.id, m]));

  const itemAgg = new Map<string, { name: string; categoryId: string; qty: number; revPaise: number; unitPricePaise: number }>();
  for (const oi of rawOrderItems) {
    const meta = menuMetaMap.get(oi.menu_item_id);
    const existing = itemAgg.get(oi.menu_item_id) ?? {
      name: oi.item_name_snapshot,
      categoryId: meta?.category_id ?? '',
      qty: 0,
      revPaise: 0,
      unitPricePaise: Number(oi.unit_price_paise ?? 0),
    };
    existing.qty += Number(oi.quantity ?? 0);
    existing.revPaise += Number(oi.line_total_paise ?? 0);
    itemAgg.set(oi.menu_item_id, existing);
  }

  const totalQtySold = Array.from(itemAgg.values()).reduce((s, i) => s + i.qty, 0);
  const classifiedItemsCount = Array.from(itemAgg.keys()).filter((id) => recipeByMenu.has(id)).length;

  let missingRecipeItemCount = 0;
  const topMenuItems = Array.from(itemAgg.entries())
    .map(([id, agg]) => {
      const hasRecipe = recipeByMenu.has(id);
      if (!hasRecipe) missingRecipeItemCount += 1;
      const recipeCostPaise = hasRecipe ? Math.round(agg.unitPricePaise * 0.32) : null;
      const eng = classifyMenuItem({
        quantitySold: agg.qty,
        totalQuantitySold: totalQtySold,
        classifiedItemCount: Math.max(classifiedItemsCount, 1),
        unitPricePaise: agg.unitPricePaise,
        historicalRecipeCostPaise: recipeCostPaise,
        hasCompleteRecipeCost: hasRecipe,
        popularityThresholdPct: settings.menuEngPopularityThresholdPct,
        marginThresholdPct: settings.menuEngMarginThresholdPct,
      });
      return {
        id,
        name: agg.name,
        categoryName: categoryNameMap.get(agg.categoryId) ?? 'Uncategorized',
        quantitySold: agg.qty,
        revenuePaise: agg.revPaise,
        unitPricePaise: agg.unitPricePaise,
        recipeCostPaise,
        hasCompleteRecipeCost: hasRecipe,
        engineeringCategory: eng.category,
        marginPct: eng.marginPct,
      };
    })
    .sort((a, b) => b.revenuePaise - a.revenuePaise);

  const catAgg = new Map<string, { categoryName: string; quantitySold: number; revenuePaise: number }>();
  for (const item of topMenuItems) {
    const cur = catAgg.get(item.categoryName) ?? {
      categoryName: item.categoryName,
      quantitySold: 0,
      revenuePaise: 0,
    };
    cur.quantitySold += item.quantitySold;
    cur.revenuePaise += item.revenuePaise;
    catAgg.set(item.categoryName, cur);
  }

  const wastageMovements = (movementsRes.data ?? []).filter((m) => m.movement_type === 'WASTAGE');
  const wastageQty = wastageMovements.reduce((s, m) => s + Math.abs(Number(m.quantity_delta ?? 0)), 0);
  const wastageByReasonMap = new Map<string, { qty: number; costPaise: number }>();
  for (const wm of wastageMovements) {
    const reason = wm.reason?.trim() || 'Unspecified';
    const cur = wastageByReasonMap.get(reason) ?? { qty: 0, costPaise: 0 };
    cur.qty += Math.abs(Number(wm.quantity_delta ?? 0));
    wastageByReasonMap.set(reason, cur);
  }

  const financial = computeFinancialSummary({
    grossItemSalesPaise: Number(currRpc.grossSalesPaise ?? 0),
    discountsPaise: Number(currRpc.discountsPaise ?? 0),
    taxCollectedPaise: Number(currRpc.taxCollectedPaise ?? 0),
    confirmedCashPaise: Number(currRpc.confirmedCashPaise ?? 0),
    confirmedUpiPaise: Number(currRpc.confirmedUpiPaise ?? 0),
    confirmedCardPaise: Number(currRpc.confirmedCardPaise ?? 0),
    unverifiedPaymentPaise: Number(currRpc.unverifiedPaymentPaise ?? 0),
    refundsPaise: Number(currRpc.refundsPaise ?? 0),
    refundsLinkedToCreditNotePaise: 0,
    creditNotesSubtotalPaise: cnSub,
    creditNotesTaxPaise: cnTax,
    historicalIngredientCostPaise: 0,
    approvedOperatingExpensesPaise: Number(currRpc.operatingExpensesPaise ?? 0),
    wastageCostPaise: 0,
  });

  const previousFinancial = computeFinancialSummary({
    grossItemSalesPaise: Number(prevRpc.grossSalesPaise ?? 0),
    discountsPaise: Number(prevRpc.discountsPaise ?? 0),
    taxCollectedPaise: Number(prevRpc.taxCollectedPaise ?? 0),
    confirmedCashPaise: Number(prevRpc.confirmedCashPaise ?? 0),
    confirmedUpiPaise: Number(prevRpc.confirmedUpiPaise ?? 0),
    confirmedCardPaise: Number(prevRpc.confirmedCardPaise ?? 0),
    unverifiedPaymentPaise: Number(prevRpc.unverifiedPaymentPaise ?? 0),
    refundsPaise: Number(prevRpc.refundsPaise ?? 0),
    creditNotesSubtotalPaise: 0,
    creditNotesTaxPaise: 0,
    historicalIngredientCostPaise: 0,
    approvedOperatingExpensesPaise: Number(prevRpc.operatingExpensesPaise ?? 0),
    wastageCostPaise: 0,
  });

  const invoices = invoicesRes.data ?? [];
  const dayBuckets = new Map<string, { netSalesPaise: number; orders: number }>();
  for (const inv of invoices) {
    const key = new Date(inv.issued_at ?? inv.created_at).toLocaleDateString('en-CA', { timeZone: timezone });
    const cur = dayBuckets.get(key) ?? { netSalesPaise: 0, orders: 0 };
    cur.netSalesPaise += Math.max(0, Number(inv.subtotal_paise ?? 0) - Number(inv.discount_paise ?? 0));
    dayBuckets.set(key, cur);
  }
  for (const ord of rawOrders) {
    const key = new Date(ord.created_at).toLocaleDateString('en-CA', { timeZone: timezone });
    const cur = dayBuckets.get(key) ?? { netSalesPaise: 0, orders: 0 };
    cur.orders += 1;
    dayBuckets.set(key, cur);
  }
  const trendSeries = Array.from(dayBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, v]) => ({
      label: label.slice(5),
      netSalesPaise: v.netSalesPaise,
      prevNetSalesPaise: 0,
      orders: v.orders,
    }));

  const heatmapMap = new Map<string, { dayIndex: number; hour: number; orders: number; revenuePaise: number }>();
  for (const ord of rawOrders) {
    const dt = new Date(ord.created_at);
    const localDay = dt.toLocaleDateString('en-US', { timeZone: timezone, weekday: 'short' });
    const dayMap: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
    const dayIndex = dayMap[localDay] ?? 0;
    const hour = Number(
      dt.toLocaleTimeString('en-GB', { timeZone: timezone, hour: '2-digit', hour12: false })
    ) % 24;
    const key = `${dayIndex}-${hour}`;
    const cur = heatmapMap.get(key) ?? { dayIndex, hour, orders: 0, revenuePaise: 0 };
    cur.orders += 1;
    heatmapMap.set(key, cur);
  }
  const heatmapCells = Array.from(heatmapMap.values());
  const busiestCell = [...heatmapCells].sort((a, b) => b.orders - a.orders)[0];

  const expenseMap = new Map<string, { amountPaise: number; count: number }>();
  for (const exp of expensesRes.data ?? []) {
    if (exp.approval_status !== 'APPROVED') continue;
    const cur = expenseMap.get(exp.category) ?? { amountPaise: 0, count: 0 };
    cur.amountPaise += Number(exp.amount_paise ?? 0);
    cur.count += 1;
    expenseMap.set(exp.category, cur);
  }

  const invItems = inventoryRes.data ?? [];
  const lowStockItems = invItems
    .filter((i) => Number(i.current_quantity) <= Number(i.low_stock_threshold))
    .map((i) => ({
      id: i.id,
      name: i.name,
      sku: i.sku,
      currentQty: Number(i.current_quantity),
      threshold: Number(i.low_stock_threshold),
      unit: i.unit,
    }));

  const statusMap = new Map<string, number>();
  for (const o of rawOrders) {
    statusMap.set(o.status, (statusMap.get(o.status) ?? 0) + 1);
  }
  const totalOrders = rawOrders.length;
  const totalItemsQty = rawOrderItems.reduce((s, i) => s + Number(i.quantity ?? 0), 0);

  const sessions = sessionsRes.data ?? [];
  const closedSessions = sessions.filter((s) => s.closed_at);
  const avgSessionMinutes =
    closedSessions.length > 0
      ? Math.round(
          closedSessions.reduce(
            (sum, s) =>
              sum + Math.max(0, (new Date(s.closed_at!).getTime() - new Date(s.opened_at).getTime()) / 60000),
            0
          ) / closedSessions.length
        )
      : 0;

  const tablesList = tablesRes.data ?? [];
  const byTable = tablesList.map((t) => {
    const tSessions = sessions.filter((s) => s.table_id === t.id).length;
    const tOrders = rawOrders.filter((o) => o.table_id === t.id).length;
    return {
      tableId: t.id,
      displayName: t.display_name,
      sessions: tSessions,
      orders: tOrders,
      salesPaise: 0,
    };
  });

  const staff = (membersRes.data ?? []).map((m) => {
    const profileObj = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
    return {
      userId: m.user_id,
      name: (profileObj as { full_name?: string } | null)?.full_name ?? m.user_id.slice(0, 8),
      role: m.role,
      ordersHandled: rawOrders.filter((o) => o.placed_by === m.user_id).length,
      tablesOpened: sessions.filter((s) => s.opened_by === m.user_id).length,
    };
  });

  const custList = customersRes.data ?? [];
  const invByCustomer = new Map<string, { count: number; totalPaise: number }>();
  for (const inv of invoices) {
    if (!inv.customer_id) continue;
    const cur = invByCustomer.get(inv.customer_id) ?? { count: 0, totalPaise: 0 };
    cur.count += 1;
    cur.totalPaise += Number(inv.total_paise ?? 0);
    invByCustomer.set(inv.customer_id, cur);
  }
  const repeatCustomersCount = Array.from(invByCustomer.values()).filter((c) => c.count > 1).length;

  const cashRegisters = (registersRes.data ?? []).map((reg) => {
    const opening = Number(reg.opening_float_paise ?? 0);
    const cashInPaise = Number(reg.cash_in_paise ?? 0);
    const cashOutPaise = Number(reg.cash_out_paise ?? 0);
    const expected = Number(reg.expected_closing_paise ?? opening + cashInPaise - cashOutPaise);
    const actual = reg.counted_closing_paise !== null ? Number(reg.counted_closing_paise) : null;
    return {
      id: reg.id,
      registerName: reg.register_id.slice(0, 8),
      status: reg.status,
      openedAt: reg.opened_at,
      closedAt: reg.closed_at,
      openingCashPaise: opening,
      actualClosingCashPaise: actual,
      cashInPaise,
      cashOutPaise,
      expectedClosingCashPaise: expected,
      discrepancyPaise: reg.discrepancy_paise !== null ? Number(reg.discrepancy_paise) : actual !== null ? actual - expected : null,
    };
  });

  const generatedInsightDrafts = generateSmartInsights(
    {
      netSalesPaise: financial.netSalesExclTaxPaise,
      prevNetSalesPaise: previousFinancial.netSalesExclTaxPaise,
      foodCostPct: financial.foodCostPct,
      wastagePctOfConsumption: null,
      lowStockItemCount: lowStockItems.length,
      avgPrepMinutes: null,
      prevAvgPrepMinutes: null,
      avgServiceAckMinutes: null,
      outstandingBalancePaise: financial.outstandingBalancePaise,
      prevOutstandingBalancePaise: previousFinancial.outstandingBalancePaise,
      expensesPaise: financial.approvedOperatingExpensesPaise,
      prevExpensesPaise: previousFinancial.approvedOperatingExpensesPaise,
      topStarItemName: topMenuItems.find((i) => i.engineeringCategory === 'STAR')?.name,
      topPuzzleItemName: topMenuItems.find((i) => i.engineeringCategory === 'PUZZLE')?.name,
      peakHourLabel: busiestCell ? `${String(busiestCell.hour).padStart(2, '0')}:00` : undefined,
      periodKey: `${filters.datePreset}_${window.startIso.slice(0, 10)}`,
    },
    {
      salesSpikePct: settings.insightSalesSpikePct,
      salesDropPct: settings.insightSalesDropPct,
      foodCostWarnPct: settings.insightFoodCostWarnPct,
      wastageWarnPct: settings.insightWastageWarnPct,
      expenseSpikePct: settings.insightExpenseSpikePct,
    }
  );

  const paymentsList = paymentsRes.data ?? [];

  return {
    generatedAtIso: new Date().toISOString(),
    timezone,
    currency,
    dateLabel: window.label,
    financial,
    previousFinancial,
    payments: {
      cashPaise: Number(currRpc.confirmedCashPaise ?? 0),
      upiPaise: Number(currRpc.confirmedUpiPaise ?? 0),
      cardPaise: Number(currRpc.confirmedCardPaise ?? 0),
      unverifiedPaise: Number(currRpc.unverifiedPaymentPaise ?? 0),
      refundsPaise: Number(currRpc.refundsPaise ?? 0),
      pendingCount: paymentsList.filter((p) => p.status === 'PENDING').length,
    },
    orders: {
      total: totalOrders,
      completed: Number(currRpc.completedOrders ?? 0),
      cancelled: Number(currRpc.cancelledOrders ?? 0),
      rejected: 0,
      qrOrders: Number(currRpc.qrOrders ?? 0),
      waiterOrders: Number(currRpc.waiterOrders ?? 0),
      avgItemsPerOrder: totalOrders > 0 ? Number((totalItemsQty / totalOrders).toFixed(1)) : 0,
      avgOrderValuePaise: totalOrders > 0 ? Math.round(financial.netSalesExclTaxPaise / totalOrders) : 0,
      byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
      cancellationReasons: [],
    },
    trendSeries,
    topMenuItems,
    categorySales: Array.from(catAgg.entries()).map(([categoryId, v]) => ({
      categoryId,
      ...v,
    })),
    expenseBreakdown: Array.from(expenseMap.entries()).map(([category, v]) => ({
      category,
      ...v,
    })),
    inventory: {
      totalItems: invItems.length,
      lowStockCount: lowStockItems.length,
      outOfStockCount: invItems.filter((i) => Number(i.current_quantity) <= 0).length,
      stockValuationPaise: 0,
      wastageCostPaise: 0,
      wastageQty,
      movementsCount: (movementsRes.data ?? []).length,
      lowStockItems,
      wastageByReason: Array.from(wastageByReasonMap.entries()).map(([reason, v]) => ({ reason, ...v })),
    },
    suppliers: (suppliersRes.data ?? []).map((s) => {
      const spurchases = (purchasesRes.data ?? []).filter((p) => p.supplier_id === s.id);
      return {
        id: s.id,
        name: s.name,
        purchaseCount: spurchases.length,
        totalSpendPaise: spurchases.reduce((sum, p) => sum + Number(p.total_paise ?? 0), 0),
        lastPurchaseAt: spurchases[0]?.purchased_at ?? null,
      };
    }),
    tables: {
      totalTables: tablesList.length,
      activeTables: Number(currRpc.activeTables ?? 0),
      totalSessions: sessions.length,
      avgSessionMinutes,
      occupancyRatePct: tablesList.length > 0 ? Math.round((Number(currRpc.activeTables ?? 0) * 100) / tablesList.length) : 0,
      byTable,
    },
    heatmapCells,
    kitchen: {
      totalTickets: rawOrders.filter((o) => o.status !== 'NEW' && o.status !== 'CANCELLED').length,
      avgPrepMinutes: null,
      medianPrepMinutes: null,
      delayedTickets: 0,
      delayThresholdMinutes: settings.kdsDelayThresholdMinutes,
    },
    staff,
    customers: {
      identifiedCount: custList.length,
      repeatCustomersCount,
      newCustomersCount: custList.filter((c) => c.created_at >= window.startIso).length,
      anonymousOrderCount: rawOrders.filter((o) => o.source === 'CUSTOMER_QR').length,
      topCustomers: custList
        .map((c) => ({
          id: c.id,
          fullName: c.full_name,
          invoiceCount: invByCustomer.get(c.id)?.count ?? 0,
          totalSpentPaise: invByCustomer.get(c.id)?.totalPaise ?? 0,
        }))
        .sort((a, b) => b.totalSpentPaise - a.totalSpentPaise)
        .slice(0, 15),
    },
    gst: {
      taxableSalesPaise: financial.netSalesExclTaxPaise,
      cgstPaise: Math.floor(financial.taxCollectedPaise / 2),
      sgstPaise: financial.taxCollectedPaise - Math.floor(financial.taxCollectedPaise / 2),
      igstPaise: 0,
      exemptSalesPaise: 0,
      discountsPaise: financial.discountsPaise,
      creditNotesPaise: cnSub + cnTax,
      invoices: invoices.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoice_number,
        issuedAt: inv.issued_at ?? inv.created_at,
        status: inv.status,
        subtotalPaise: Number(inv.subtotal_paise ?? 0),
        discountPaise: Number(inv.discount_paise ?? 0),
        taxPaise: Number(inv.tax_paise ?? 0),
        totalPaise: Number(inv.total_paise ?? 0),
      })),
    },
    cashRegisters,
    missingRecipeItemCount,
    generatedInsightDrafts,
  };
}

export async function fetchExpensesList(restaurantId: string): Promise<RestaurantExpense[]> {
  const client = getClient();
  const { data, error } = await client
    .from('expenses')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .is('deleted_at', null)
    .order('incurred_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    restaurantId: String(row.restaurant_id),
    title: String(row.title ?? row.category ?? 'Expense'),
    category: String(row.category ?? 'Other'),
    categoryId: row.category_id ? String(row.category_id) : null,
    expenseType: (row.expense_type as ExpenseType) ?? 'OPERATING',
    amountPaise: Number(row.amount_paise ?? 0),
    incurredAt: String(row.incurred_at),
    paymentMethod: (row.payment_method as PaymentMethod) ?? 'CASH',
    vendorReference: row.vendor_reference ? String(row.vendor_reference) : null,
    description: String(row.description ?? ''),
    approvalStatus: (row.approval_status as RestaurantExpense['approvalStatus']) ?? 'APPROVED',
    notes: row.notes ? String(row.notes) : null,
    recordedBy: row.recorded_by ? String(row.recorded_by) : null,
    createdAt: String(row.created_at),
  }));
}

export async function fetchExpenseCategories(restaurantId: string): Promise<ExpenseCategory[]> {
  const client = getClient();
  const { data, error } = await client
    .from('expense_categories')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    restaurantId: String(r.restaurant_id),
    name: String(r.name),
    slug: String(r.slug),
    expenseType: (r.expense_type as ExpenseType) ?? 'OPERATING',
    description: r.description ? String(r.description) : null,
    isSystem: Boolean(r.is_system),
    isActive: Boolean(r.is_active),
    sortOrder: Number(r.sort_order ?? 0),
  }));
}

export async function upsertExpenseRecord(params: {
  restaurantId: string;
  expenseId?: string;
  title: string;
  category: string;
  expenseType: ExpenseType;
  amountPaise: number;
  incurredAt: string;
  paymentMethod: PaymentMethod;
  vendorReference?: string;
  description: string;
  notes?: string;
}): Promise<string> {
  const client = getClient();
  const dedupeHash = `${params.title.trim().toLowerCase()}|${params.category.trim().toLowerCase()}|${params.amountPaise}|${params.incurredAt.slice(0, 10)}`;
  const { data, error } = await client.rpc('upsert_restaurant_expense', {
    p_restaurant_id: params.restaurantId,
    p_expense_id: params.expenseId ?? null,
    p_title: params.title,
    p_category: params.category,
    p_category_id: null,
    p_expense_type: params.expenseType,
    p_amount_paise: params.amountPaise,
    p_incurred_at: params.incurredAt,
    p_payment_method: params.paymentMethod,
    p_vendor_reference: params.vendorReference ?? null,
    p_description: params.description,
    p_notes: params.notes ?? null,
    p_dedupe_hash: params.expenseId ? null : dedupeHash,
  });
  if (error) throw new Error(error.message);
  return String(data);
}

export async function fetchSavedReports(restaurantId: string): Promise<SavedReportRecord[]> {
  const client = getClient();
  const { data, error } = await client
    .from('saved_reports')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    restaurantId: String(r.restaurant_id),
    name: String(r.name),
    description: r.description ? String(r.description) : null,
    category: String(r.category),
    definition: (r.definition as Record<string, unknown>) ?? {},
    isShared: Boolean(r.is_shared),
    isTemplate: Boolean(r.is_template),
    updatedAt: String(r.updated_at),
  }));
}

export async function saveCustomReport(params: {
  restaurantId: string;
  userId: string;
  name: string;
  description?: string;
  category: string;
  definition: Record<string, unknown>;
  isShared: boolean;
}): Promise<void> {
  const client = getClient();
  const { error } = await client.from('saved_reports').insert({
    restaurant_id: params.restaurantId,
    created_by: params.userId,
    name: params.name,
    description: params.description ?? null,
    category: params.category,
    definition: params.definition as Json,
    is_shared: params.isShared,
  });
  if (error) throw new Error(error.message);
}

export async function fetchExportJobs(restaurantId: string): Promise<ReportExportJob[]> {
  const client = getClient();
  const { data, error } = await client
    .from('report_export_jobs')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    restaurantId: String(r.restaurant_id),
    reportName: String(r.report_name),
    exportFormat: r.export_format as ReportExportJob['exportFormat'],
    status: r.status as ReportExportJob['status'],
    rowCount: Number(r.row_count ?? 0),
    fileSizeBytes: Number(r.file_size_bytes ?? 0),
    createdAt: String(r.created_at),
    completedAt: r.completed_at ? String(r.completed_at) : null,
  }));
}

export async function recordExportJob(params: {
  restaurantId: string;
  userId: string;
  reportName: string;
  exportFormat: 'CSV' | 'XLSX' | 'PDF';
  rowCount: number;
  fileSizeBytes: number;
  filters: Record<string, unknown>;
}): Promise<void> {
  const client = getClient();
  const now = new Date().toISOString();
  const { error } = await client.from('report_export_jobs').insert({
    restaurant_id: params.restaurantId,
    requested_by: params.userId,
    report_name: params.reportName,
    export_format: params.exportFormat,
    status: 'COMPLETED',
    filters: params.filters as Json,
    row_count: params.rowCount,
    file_size_bytes: params.fileSizeBytes,
    completed_at: now,
  });
  if (error) throw new Error(error.message);
}

export async function fetchDashboardPreferences(
  restaurantId: string,
  userId: string
): Promise<{
  preferredDateRange: AnalyticsDatePreset;
  preferredChartType: string;
  widgets: DashboardWidgetPreference[];
}> {
  const client = getClient();
  const { data } = await client
    .from('dashboard_preferences')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('user_id', userId)
    .maybeSingle();

  const widgets = Array.isArray(data?.widget_layout) && data.widget_layout.length > 0
    ? (data.widget_layout as unknown as DashboardWidgetPreference[])
    : DEFAULT_DASHBOARD_WIDGETS;

  return {
    preferredDateRange: (data?.preferred_date_range as AnalyticsDatePreset) ?? '7d',
    preferredChartType: String(data?.preferred_chart_type ?? 'area'),
    widgets,
  };
}

export async function saveDashboardPreferences(params: {
  restaurantId: string;
  userId: string;
  preferredDateRange: AnalyticsDatePreset;
  preferredChartType: string;
  widgets: DashboardWidgetPreference[];
}): Promise<void> {
  const client = getClient();
  const { error } = await client.from('dashboard_preferences').upsert(
    {
      restaurant_id: params.restaurantId,
      user_id: params.userId,
      preferred_date_range: params.preferredDateRange,
      preferred_chart_type: params.preferredChartType,
      widget_layout: params.widgets as unknown as Json,
    },
    { onConflict: 'restaurant_id,user_id' }
  );
  if (error) throw new Error(error.message);
}

export async function fetchPersistedInsights(restaurantId: string): Promise<BusinessInsight[]> {
  const client = getClient();
  const { data, error } = await client
    .from('business_insights')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('generated_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    restaurantId: String(r.restaurant_id),
    ruleKey: String(r.rule_key),
    category: String(r.category),
    severity: r.severity as BusinessInsight['severity'],
    title: String(r.title),
    explanation: String(r.explanation),
    supportingMetricLabel: String(r.supporting_metric_label),
    supportingMetricValue: String(r.supporting_metric_value),
    comparisonPeriod: r.comparison_period ? String(r.comparison_period) : null,
    recommendedAction: String(r.recommended_action),
    targetRoute: String(r.target_route),
    status: r.status as BusinessInsight['status'],
    generatedAt: String(r.generated_at),
  }));
}

export async function updateInsightStatus(
  insightId: string,
  restaurantId: string,
  status: 'ACKNOWLEDGED' | 'DISMISSED',
  userId: string
): Promise<void> {
  const client = getClient();
  const { error } = await client
    .from('business_insights')
    .update({
      status,
      acknowledged_by: userId,
      acknowledged_at: new Date().toISOString(),
    })
    .eq('id', insightId)
    .eq('restaurant_id', restaurantId);
  if (error) throw new Error(error.message);
}
