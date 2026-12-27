import type { SupabaseEnvConfig } from '@restropilot/config';
import type {
  BillingAuditLogRecord,
  BillingMode,
  BillingSettingsRecord,
  CashMovementKind,
  CashMovementRecord,
  CashRegisterRecord,
  CashRegisterSessionRecord,
  CreditNoteRecord,
  CustomerBillingRecord,
  DiscountValueType,
  InvoiceDiscountRecord,
  InvoiceItemRecord,
  InvoiceRecord,
  InvoiceRoundingMode,
  InvoiceSettlementStatus,
  InvoiceSplitRecord,
  InvoiceStatus,
  InvoiceTaxDetailRecord,
  Json,
  OrderStatus,
  PaymentAttemptRecord,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PublicCustomerBillPreview,
  PublicDigitalReceiptPayload,
  ReceiptPrintFormat,
  ReceiptTemplateRecord,
  RefundRecord,
  RefundStatus,
  RestaurantPaymentSettingsRecord,
  SplitMode,
  TableStatus,
  TaxSupplyType,
} from '@restropilot/types';
import type { RestroPilotSupabaseClient } from './index';

export interface BillableOrderItemSummary {
  id: string;
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  menuItemId: string;
  itemName: string;
  variantName: string | null;
  addonsSummary: Array<{ groupName: string; addonName: string; pricePaise: number }>;
  unitPricePaise: number;
  orderedQuantity: number;
  alreadyBilledQuantity: number;
  remainingQuantity: number;
  taxRateBps: number;
}

export interface BillableSessionSummary {
  sessionId: string;
  sessionCode: string | null;
  sessionKind: BillingMode;
  status: string;
  tableId: string;
  tableLabel: string;
  tableCode: string;
  isSystemCounter: boolean;
  guestCount: number;
  openedAt: string;
  lastActivityAt: string;
  hasPendingBillRequest: boolean;
  pendingBillRequestId: string | null;
  ordersCount: number;
  billableOrdersCount: number;
  totalEstimatedPaise: number;
  unbilledItems: BillableOrderItemSummary[];
}

export interface BillingTaxConfigurationSnapshot {
  restaurantName: string;
  currency: string;
  gstin: string | null;
  supplierStateCode: string | null;
  supplierStateName: string | null;
  gstEnabled: boolean;
  taxInclusive: boolean;
  taxRateBps: number;
  serviceChargeBps: number;
  invoicePrefix: string;
  financialYearCode: string;
  invoiceRoundingMode: InvoiceRoundingMode;
  defaultHsnSac: string;
  gstLegalName: string | null;
  gstRegisteredAddress: string | null;
}

export interface BillingCommandBundle {
  billingSettings: BillingSettingsRecord | null;
  paymentSettings: RestaurantPaymentSettingsRecord | null;
  receiptTemplates: ReceiptTemplateRecord[];
  taxConfig: BillingTaxConfigurationSnapshot;
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  paymentAttempts: PaymentAttemptRecord[];
  cashRegisters: CashRegisterRecord[];
  registerSessions: CashRegisterSessionRecord[];
  cashMovements: CashMovementRecord[];
  refunds: RefundRecord[];
  creditNotes: CreditNoteRecord[];
  customers: CustomerBillingRecord[];
  auditLogs: BillingAuditLogRecord[];
  billableSessions: BillableSessionSummary[];
}

export interface DesktopReceiptPrintBridgePayload {
  restaurantName: string;
  invoiceNumber: string;
  format: ReceiptPrintFormat;
  totalPaise: number;
  settlementStatus: InvoiceSettlementStatus;
}

function toNum(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim().length > 0) {
    const parsed = Number(v);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

const BILLABLE_ORDER_STATUSES = new Set<string>([
  'ACCEPTED',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'SERVED',
]);

export async function fetchBillingCommandBundle(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  options?: {
    invoiceLimit?: number;
    auditLimit?: number;
  }
): Promise<BillingCommandBundle> {
  const invoiceLimit = options?.invoiceLimit ?? 150;
  const auditLimit = options?.auditLimit ?? 120;

  const [
    restRes,
    settingsRes,
    billingSettingsRes,
    paymentSettingsRes,
    tplRes,
    invRes,
    payRes,
    attRes,
    regRes,
    regSessRes,
    movRes,
    refRes,
    cnRes,
    custRes,
    auditRes,
    sessRes,
    tablesRes,
    ordersRes,
    reqRes,
  ] = await Promise.all([
    client
      .from('restaurants')
      .select('id, name, currency, gstin, state_code, state_name')
      .eq('id', restaurantId)
      .single(),
    client
      .from('restaurant_settings')
      .select(
        'gst_enabled, tax_inclusive, tax_rate_bps, service_charge_bps, invoice_prefix, financial_year_code, invoice_rounding_mode, default_hsn_sac, gst_legal_name, gst_registered_address'
      )
      .eq('restaurant_id', restaurantId)
      .maybeSingle(),
    client
      .from('billing_settings')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .maybeSingle(),
    client
      .from('restaurant_payment_settings')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .maybeSingle(),
    client
      .from('receipt_templates')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('format', { ascending: true }),
    client
      .from('invoices')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(invoiceLimit),
    client
      .from('payments')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(300),
    client
      .from('payment_attempts')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(150),
    client
      .from('cash_registers')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .order('is_default', { ascending: false }),
    client
      .from('cash_register_sessions')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('opened_at', { ascending: false })
      .limit(60),
    client
      .from('cash_movements')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(200),
    client
      .from('refunds')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(120),
    client
      .from('credit_notes')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('issued_at', { ascending: false })
      .limit(120),
    client
      .from('customers')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .order('updated_at', { ascending: false })
      .limit(250),
    client
      .from('billing_audit_logs')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(auditLimit),
    client
      .from('table_sessions')
      .select(
        'id, restaurant_id, table_id, status, session_code, session_kind, guest_count, opened_at, last_activity_at'
      )
      .eq('restaurant_id', restaurantId)
      .in('status', ['ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING'])
      .order('opened_at', { ascending: false }),
    client
      .from('restaurant_tables')
      .select('id, display_name, table_code, is_system_counter')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null),
    client
      .from('orders')
      .select('id, session_id, table_id, order_number, status, total_paise')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(300),
    client
      .from('service_requests')
      .select('id, session_id, table_id, request_type, status')
      .eq('restaurant_id', restaurantId)
      .eq('request_type', 'REQUEST_BILL')
      .in('status', ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS']),
  ]);

  if (restRes.error) throw new Error(restRes.error.message);
  if (invRes.error) throw new Error(invRes.error.message);

  const invoiceRows = invRes.data ?? [];
  const invoiceIds = invoiceRows.map((i) => i.id);
  const activeSessionIds = new Set((sessRes.data ?? []).map((s) => s.id));
  const sessionOrderRows = (ordersRes.data ?? []).filter((o) => activeSessionIds.has(o.session_id));
  const sessionOrderIds = sessionOrderRows.map((o) => o.id);

  const [invItemsRes, invTaxRes, invDiscRes, invSplitsRes, orderItemsRes, orderAddonsRes] =
    await Promise.all([
      invoiceIds.length > 0
        ? client
            .from('invoice_items')
            .select('*')
            .eq('restaurant_id', restaurantId)
            .in('invoice_id', invoiceIds)
        : Promise.resolve({ data: [], error: null }),
      invoiceIds.length > 0
        ? client
            .from('invoice_tax_details')
            .select('*')
            .eq('restaurant_id', restaurantId)
            .in('invoice_id', invoiceIds)
        : Promise.resolve({ data: [], error: null }),
      invoiceIds.length > 0
        ? client
            .from('invoice_discounts')
            .select('*')
            .eq('restaurant_id', restaurantId)
            .in('invoice_id', invoiceIds)
        : Promise.resolve({ data: [], error: null }),
      invoiceIds.length > 0
        ? client
            .from('invoice_splits')
            .select('*')
            .eq('restaurant_id', restaurantId)
            .in('invoice_id', invoiceIds)
            .order('split_index', { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      sessionOrderIds.length > 0
        ? client
            .from('order_items')
            .select(
              'id, order_id, menu_item_id, item_name_snapshot, variant_name_snapshot, unit_price_paise, quantity, tax_rate_bps_snapshot'
            )
            .eq('restaurant_id', restaurantId)
            .in('order_id', sessionOrderIds)
        : Promise.resolve({ data: [], error: null }),
      sessionOrderIds.length > 0
        ? client
            .from('order_item_addons')
            .select('order_item_id, addon_group_name_snapshot, addon_name_snapshot, price_paise_snapshot')
            .eq('restaurant_id', restaurantId)
            .in('order_id', sessionOrderIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

  // Index invoice child records
  const itemsByInv = new Map<string, InvoiceItemRecord[]>();
  const billedQtyByOrderItem = new Map<string, number>();
  const nonVoidInvIds = new Set(
    invoiceRows
      .filter((i) => i.status !== 'VOID' && i.status !== 'CREDITED')
      .map((i) => i.id)
  );

  for (const row of invItemsRes.data ?? []) {
    if (row.order_item_id && nonVoidInvIds.has(row.invoice_id)) {
      billedQtyByOrderItem.set(
        row.order_item_id,
        (billedQtyByOrderItem.get(row.order_item_id) ?? 0) + row.quantity
      );
    }
    const list = itemsByInv.get(row.invoice_id) ?? [];
    const addonsArr = Array.isArray(row.addons_summary_snapshot)
      ? (row.addons_summary_snapshot as Array<{
          groupName: string;
          addonName: string;
          pricePaise?: number;
        }>)
      : [];
    list.push({
      id: row.id,
      restaurantId: row.restaurant_id,
      invoiceId: row.invoice_id,
      orderItemId: row.order_item_id,
      menuItemId: row.menu_item_id,
      itemNameSnapshot: row.item_name_snapshot,
      variantNameSnapshot: row.variant_name_snapshot,
      addonsSummarySnapshot: addonsArr,
      hsnSacCode: row.hsn_sac_code ?? '996331',
      taxRateBps: row.tax_rate_bps,
      taxInclusive: row.tax_inclusive,
      taxExempt: row.tax_exempt,
      unitPricePaise: row.unit_price_paise,
      quantity: row.quantity,
      lineTotalPaise: row.line_total_paise,
      grossLinePaise: row.gross_line_paise,
      itemDiscountPaise: row.item_discount_paise,
      allocatedInvoiceDiscountPaise: row.allocated_invoice_discount_paise,
      taxableValuePaise: row.taxable_value_paise,
      cgstPaise: row.cgst_paise,
      sgstPaise: row.sgst_paise,
      igstPaise: row.igst_paise,
      totalTaxPaise: row.total_tax_paise,
      netLineTotalPaise: row.net_line_total_paise,
      createdAt: row.created_at,
    });
    itemsByInv.set(row.invoice_id, list);
  }

  const taxByInv = new Map<string, InvoiceTaxDetailRecord[]>();
  for (const row of invTaxRes.data ?? []) {
    const list = taxByInv.get(row.invoice_id) ?? [];
    list.push({
      id: row.id,
      restaurantId: row.restaurant_id,
      invoiceId: row.invoice_id,
      hsnSacCode: row.hsn_sac_code,
      taxRateBps: row.tax_rate_bps,
      taxSupplyType: row.tax_supply_type as TaxSupplyType,
      taxablePaise: row.taxable_paise,
      cgstPaise: row.cgst_paise,
      sgstPaise: row.sgst_paise,
      igstPaise: row.igst_paise,
      totalTaxPaise: row.total_tax_paise,
    });
    taxByInv.set(row.invoice_id, list);
  }

  const discByInv = new Map<string, InvoiceDiscountRecord[]>();
  for (const row of invDiscRes.data ?? []) {
    const list = discByInv.get(row.invoice_id) ?? [];
    list.push({
      id: row.id,
      restaurantId: row.restaurant_id,
      invoiceId: row.invoice_id,
      invoiceItemId: row.invoice_item_id,
      scope: row.scope,
      valueType: row.value_type as DiscountValueType,
      discountValue: toNum(row.discount_value),
      computedDiscountPaise: row.computed_discount_paise,
      reason: row.reason,
      appliedBy: row.applied_by,
      approvedBy: row.approved_by,
      createdAt: row.created_at,
    });
    discByInv.set(row.invoice_id, list);
  }

  const splitsByInv = new Map<string, InvoiceSplitRecord[]>();
  for (const row of invSplitsRes.data ?? []) {
    const list = splitsByInv.get(row.invoice_id) ?? [];
    list.push({
      id: row.id,
      restaurantId: row.restaurant_id,
      invoiceId: row.invoice_id,
      splitIndex: row.split_index,
      label: row.label,
      splitMode: row.split_mode as SplitMode,
      allocatedSubtotalPaise: row.allocated_subtotal_paise,
      allocatedTaxPaise: row.allocated_tax_paise,
      allocatedDiscountPaise: row.allocated_discount_paise,
      allocatedRoundOffPaise: row.allocated_round_off_paise,
      allocatedTotalPaise: row.allocated_total_paise,
      paidPaise: row.paid_paise,
      status: row.status as InvoiceSplitRecord['status'],
      itemAllocations: Array.isArray(row.item_allocations)
        ? (row.item_allocations as Array<Record<string, unknown>>)
        : [],
      upiTransactionRef: row.upi_transaction_ref,
      upiUri: row.upi_uri,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
    splitsByInv.set(row.invoice_id, list);
  }

  const invoices: InvoiceRecord[] = invoiceRows.map((i) => ({
    id: i.id,
    restaurantId: i.restaurant_id,
    sessionId: i.session_id,
    customerId: i.customer_id,
    invoiceNumber: i.invoice_number,
    status: i.status as InvoiceStatus,
    settlementStatus: i.settlement_status as InvoiceSettlementStatus,
    billingMode: i.billing_mode as BillingMode,
    financialYearCode: i.financial_year_code,
    tableId: i.table_id,
    tableLabelSnapshot: i.table_label_snapshot,
    cashierUserId: i.cashier_user_id,
    cashierNameSnapshot: i.cashier_name_snapshot,
    customerNameSnapshot: i.customer_name_snapshot,
    customerPhoneSnapshot: i.customer_phone_snapshot,
    customerGstinSnapshot: i.customer_gstin_snapshot,
    taxSupplyType: i.tax_supply_type as TaxSupplyType,
    placeOfSupplyStateCode: i.place_of_supply_state_code,
    supplierStateCode: i.supplier_state_code,
    gstEnabledSnapshot: i.gst_enabled_snapshot,
    taxInclusiveSnapshot: i.tax_inclusive_snapshot,
    supplierGstinSnapshot: i.supplier_gstin_snapshot,
    supplierLegalNameSnapshot: i.supplier_legal_name_snapshot,
    supplierAddressSnapshot: i.supplier_address_snapshot,
    subtotalPaise: i.subtotal_paise,
    itemDiscountTotalPaise: i.item_discount_total_paise,
    invoiceDiscountTotalPaise: i.invoice_discount_total_paise,
    discountPaise: i.discount_paise,
    taxableSubtotalPaise: i.taxable_subtotal_paise,
    cgstTotalPaise: i.cgst_total_paise,
    sgstTotalPaise: i.sgst_total_paise,
    igstTotalPaise: i.igst_total_paise,
    taxPaise: i.tax_paise,
    serviceChargePaise: i.service_charge_paise,
    roundOffPaise: i.round_off_paise,
    totalPaise: i.total_paise,
    paidPaise: i.paid_paise,
    refundedPaise: i.refunded_paise,
    outstandingPaise: i.outstanding_paise,
    overpaymentPaise: i.overpayment_paise,
    merchantUpiIdSnapshot: i.merchant_upi_id_snapshot,
    merchantPayeeNameSnapshot: i.merchant_payee_name_snapshot,
    upiUriSnapshot: i.upi_uri_snapshot,
    publicReceiptExpiresAt: i.public_receipt_expires_at,
    issuedAt: i.issued_at,
    finalizedAt: i.finalized_at,
    paidAt: i.paid_at,
    voidedAt: i.voided_at,
    voidReason: i.void_reason,
    reprintCount: i.reprint_count,
    lastPrintedAt: i.last_printed_at,
    notes: i.notes,
    version: i.version,
    createdAt: i.created_at,
    updatedAt: i.updated_at,
    items: itemsByInv.get(i.id) ?? [],
    taxDetails: taxByInv.get(i.id) ?? [],
    discounts: discByInv.get(i.id) ?? [],
    splits: splitsByInv.get(i.id) ?? [],
  }));

  // Index billable dining sessions
  const tableMap = new Map((tablesRes.data ?? []).map((t) => [t.id, t]));
  const billReqBySession = new Map<string, string>();
  for (const r of reqRes.data ?? []) {
    if (!billReqBySession.has(r.session_id)) {
      billReqBySession.set(r.session_id, r.id);
    }
  }
  const addonsByOrderItem = new Map<
    string,
    Array<{ groupName: string; addonName: string; pricePaise: number }>
  >();
  for (const a of orderAddonsRes.data ?? []) {
    const list = addonsByOrderItem.get(a.order_item_id) ?? [];
    list.push({
      groupName: a.addon_group_name_snapshot,
      addonName: a.addon_name_snapshot,
      pricePaise: a.price_paise_snapshot,
    });
    addonsByOrderItem.set(a.order_item_id, list);
  }
  const orderMap = new Map(sessionOrderRows.map((o) => [o.id, o]));
  const orderItemsBySession = new Map<string, BillableOrderItemSummary[]>();
  const ordersBySession = new Map<string, typeof sessionOrderRows>();
  for (const o of sessionOrderRows) {
    const list = ordersBySession.get(o.session_id) ?? [];
    list.push(o);
    ordersBySession.set(o.session_id, list);
  }
  for (const oi of orderItemsRes.data ?? []) {
    const parentOrder = orderMap.get(oi.order_id);
    if (!parentOrder || !BILLABLE_ORDER_STATUSES.has(parentOrder.status)) continue;
    const billed = billedQtyByOrderItem.get(oi.id) ?? 0;
    const remaining = Math.max(0, oi.quantity - billed);
    const list = orderItemsBySession.get(parentOrder.session_id) ?? [];
    list.push({
      id: oi.id,
      orderId: oi.order_id,
      orderNumber: parentOrder.order_number,
      orderStatus: parentOrder.status as OrderStatus,
      menuItemId: oi.menu_item_id,
      itemName: oi.item_name_snapshot,
      variantName: oi.variant_name_snapshot,
      addonsSummary: addonsByOrderItem.get(oi.id) ?? [],
      unitPricePaise: oi.unit_price_paise,
      orderedQuantity: oi.quantity,
      alreadyBilledQuantity: billed,
      remainingQuantity: remaining,
      taxRateBps: oi.tax_rate_bps_snapshot ?? settingsRes.data?.tax_rate_bps ?? 0,
    });
    orderItemsBySession.set(parentOrder.session_id, list);
  }

  const billableSessions: BillableSessionSummary[] = (sessRes.data ?? []).map((s) => {
    const tbl = tableMap.get(s.table_id);
    const sessOrders = ordersBySession.get(s.id) ?? [];
    const billableOrders = sessOrders.filter((o) => BILLABLE_ORDER_STATUSES.has(o.status));
    const reqId = billReqBySession.get(s.id) ?? null;
    const unbilledItems = (orderItemsBySession.get(s.id) ?? []).filter(
      (it) => it.remainingQuantity > 0
    );
    return {
      sessionId: s.id,
      sessionCode: s.session_code,
      sessionKind: (s.session_kind ?? 'DINE_IN') as BillingMode,
      status: s.status,
      tableId: s.table_id,
      tableLabel: tbl?.display_name ?? 'Table',
      tableCode: tbl?.table_code ?? 'T',
      isSystemCounter: Boolean(tbl?.is_system_counter),
      guestCount: s.guest_count,
      openedAt: s.opened_at,
      lastActivityAt: s.last_activity_at,
      hasPendingBillRequest: Boolean(reqId) || s.status === 'BILL_REQUESTED',
      pendingBillRequestId: reqId,
      ordersCount: sessOrders.length,
      billableOrdersCount: billableOrders.length,
      totalEstimatedPaise: billableOrders.reduce((sum, o) => sum + o.total_paise, 0),
      unbilledItems,
    };
  });

  const bs = billingSettingsRes.data;
  const ps = paymentSettingsRes.data;
  const setRow = settingsRes.data;
  const rest = restRes.data;

  return {
    billingSettings: bs
      ? {
          id: bs.id,
          restaurantId: bs.restaurant_id,
          maxCashierDiscountPct: toNum(bs.max_cashier_discount_pct, 10),
          maxCashierDiscountPaise: bs.max_cashier_discount_paise,
          requireManagerApprovalAboveLimit: bs.require_manager_approval_above_limit,
          requireRegisterForCash: bs.require_register_for_cash,
          autoLockSessionOnFinalize: bs.auto_lock_session_on_finalize,
          allowPartialSessionInvoices: bs.allow_partial_session_invoices,
          allowSessionCloseWithUnpaidOverride: bs.allow_session_close_with_unpaid_override,
          defaultPrintFormat: bs.default_print_format as ReceiptPrintFormat,
          enableCounterPos: bs.enable_counter_pos,
          enableTakeawayPos: bs.enable_takeaway_pos,
          receiptLinkTtlHours: bs.receipt_link_ttl_hours,
          version: bs.version,
          createdAt: bs.created_at,
          updatedAt: bs.updated_at,
        }
      : null,
    paymentSettings: ps
      ? {
          id: ps.id,
          restaurantId: ps.restaurant_id,
          merchantUpiId: ps.merchant_upi_id,
          merchantPayeeName: ps.merchant_payee_name,
          acceptCash: ps.accept_cash,
          acceptUpi: ps.accept_upi,
          acceptCard: ps.accept_card,
          acceptOther: ps.accept_other,
          otherMethodLabel: ps.other_method_label,
          defaultPaymentMethod: ps.default_payment_method as PaymentMethod,
          paymentInstructions: ps.payment_instructions,
          upiConfirmedBy: ps.upi_confirmed_by,
          upiConfirmedAt: ps.upi_confirmed_at,
          version: ps.version,
          updatedAt: ps.updated_at,
        }
      : null,
    receiptTemplates: (tplRes.data ?? []).map((t) => ({
      id: t.id,
      restaurantId: t.restaurant_id,
      name: t.name,
      format: t.format as ReceiptPrintFormat,
      headerText: t.header_text,
      footerText: t.footer_text,
      showLogo: t.show_logo,
      showGstin: t.show_gstin,
      showHsnSac: t.show_hsn_sac,
      showCashierName: t.show_cashier_name,
      showTableLabel: t.show_table_label,
      showUpiQrWhenUnpaid: t.show_upi_qr_when_unpaid,
      isDefault: t.is_default,
      updatedAt: t.updated_at,
    })),
    taxConfig: {
      restaurantName: rest.name,
      currency: rest.currency,
      gstin: rest.gstin,
      supplierStateCode: rest.state_code,
      supplierStateName: rest.state_name,
      gstEnabled: setRow?.gst_enabled ?? false,
      taxInclusive: setRow?.tax_inclusive ?? false,
      taxRateBps: setRow?.tax_rate_bps ?? 500,
      serviceChargeBps: setRow?.service_charge_bps ?? 0,
      invoicePrefix: setRow?.invoice_prefix ?? 'RP',
      financialYearCode: setRow?.financial_year_code ?? '2026-27',
      invoiceRoundingMode: (setRow?.invoice_rounding_mode ?? 'NEAREST_RUPEE') as InvoiceRoundingMode,
      defaultHsnSac: setRow?.default_hsn_sac ?? '996331',
      gstLegalName: setRow?.gst_legal_name ?? null,
      gstRegisteredAddress: setRow?.gst_registered_address ?? null,
    },
    invoices,
    payments: (payRes.data ?? []).map((p) => ({
      id: p.id,
      restaurantId: p.restaurant_id,
      invoiceId: p.invoice_id,
      splitId: p.split_id,
      cashRegisterSessionId: p.cash_register_session_id,
      method: p.method as PaymentMethod,
      status: p.status as PaymentStatus,
      amountPaise: p.amount_paise,
      cashTenderedPaise: p.cash_tendered_paise,
      changeGivenPaise: p.change_given_paise,
      referenceNumber: p.reference_number,
      externalTerminalRef: p.external_terminal_ref,
      verificationSource: p.verification_source,
      notes: p.notes,
      verifiedBy: p.verified_by,
      verifiedAt: p.verified_at,
      recordedBy: p.recorded_by,
      refundedPaise: p.refunded_paise,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    })),
    paymentAttempts: (attRes.data ?? []).map((a) => ({
      id: a.id,
      restaurantId: a.restaurant_id,
      invoiceId: a.invoice_id,
      splitId: a.split_id,
      method: a.method as PaymentMethod,
      amountPaise: a.amount_paise,
      transactionRef: a.transaction_ref,
      upiUri: a.upi_uri,
      status: a.status as PaymentStatus,
      expiresAt: a.expires_at,
      initiatedBy: a.initiated_by,
      verifiedBy: a.verified_by,
      verifiedAt: a.verified_at,
      notes: a.notes,
      createdAt: a.created_at,
      updatedAt: a.updated_at,
    })),
    cashRegisters: (regRes.data ?? []).map((r) => ({
      id: r.id,
      restaurantId: r.restaurant_id,
      name: r.name,
      code: r.code,
      locationLabel: r.location_label,
      isDefault: r.is_default,
      isActive: r.is_active,
    })),
    registerSessions: (regSessRes.data ?? []).map((rs) => ({
      id: rs.id,
      restaurantId: rs.restaurant_id,
      registerId: rs.register_id,
      cashierUserId: rs.cashier_user_id,
      status: rs.status,
      openingFloatPaise: rs.opening_float_paise,
      cashSalesPaise: rs.cash_sales_paise,
      cashInPaise: rs.cash_in_paise,
      cashOutPaise: rs.cash_out_paise,
      cashRefundsPaise: rs.cash_refunds_paise,
      expectedClosingPaise: rs.expected_closing_paise,
      countedClosingPaise: rs.counted_closing_paise,
      discrepancyPaise: rs.discrepancy_paise,
      openingNotes: rs.opening_notes,
      closingNotes: rs.closing_notes,
      openedAt: rs.opened_at,
      closedAt: rs.closed_at,
      closedBy: rs.closed_by,
      managerReviewedBy: rs.manager_reviewed_by,
      managerReviewedAt: rs.manager_reviewed_at,
      version: rs.version,
    })),
    cashMovements: (movRes.data ?? []).map((m) => ({
      id: m.id,
      restaurantId: m.restaurant_id,
      registerSessionId: m.register_session_id,
      movementKind: m.movement_kind as CashMovementKind,
      signedAmountPaise: m.signed_amount_paise,
      balanceAfterPaise: m.balance_after_paise,
      paymentId: m.payment_id,
      refundId: m.refund_id,
      reason: m.reason,
      recordedBy: m.recorded_by,
      createdAt: m.created_at,
    })),
    refunds: (refRes.data ?? []).map((rf) => ({
      id: rf.id,
      restaurantId: rf.restaurant_id,
      invoiceId: rf.invoice_id,
      paymentId: rf.payment_id,
      registerSessionId: rf.register_session_id,
      refundNumber: rf.refund_number,
      method: rf.method as PaymentMethod,
      amountPaise: rf.amount_paise,
      reason: rf.reason,
      status: rf.status as RefundStatus,
      externalRefundRef: rf.external_refund_ref,
      requestedBy: rf.requested_by,
      approvedBy: rf.approved_by,
      approvedAt: rf.approved_at,
      confirmedAt: rf.confirmed_at,
      notes: rf.notes,
      createdAt: rf.created_at,
    })),
    creditNotes: (cnRes.data ?? []).map((cn) => ({
      id: cn.id,
      restaurantId: cn.restaurant_id,
      invoiceId: cn.invoice_id,
      refundId: cn.refund_id,
      creditNoteNumber: cn.credit_note_number,
      financialYearCode: cn.financial_year_code,
      reason: cn.reason,
      subtotalPaise: cn.subtotal_paise,
      cgstPaise: cn.cgst_paise,
      sgstPaise: cn.sgst_paise,
      igstPaise: cn.igst_paise,
      taxTotalPaise: cn.tax_total_paise,
      roundOffPaise: cn.round_off_paise,
      totalPaise: cn.total_paise,
      issuedBy: cn.issued_by,
      issuedAt: cn.issued_at,
    })),
    customers: (custRes.data ?? []).map((c) => ({
      id: c.id,
      restaurantId: c.restaurant_id,
      fullName: c.full_name,
      phone: c.phone,
      email: c.email,
      gstin: c.gstin,
      notes: c.notes,
      tags: c.tags ?? [],
      consentMarketing: c.consent_marketing,
      visitCount: c.visit_count,
      totalSpentPaise: c.total_spent_paise,
      lastVisitedAt: c.last_visited_at,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
    })),
    auditLogs: (auditRes.data ?? []).map((l) => ({
      id: l.id,
      restaurantId: l.restaurant_id,
      eventType: l.event_type,
      invoiceId: l.invoice_id,
      paymentId: l.payment_id,
      refundId: l.refund_id,
      registerSessionId: l.register_session_id,
      actorUserId: l.actor_user_id,
      payload:
        l.payload && typeof l.payload === 'object' && !Array.isArray(l.payload)
          ? (l.payload as Record<string, unknown>)
          : {},
      createdAt: l.created_at,
    })),
    billableSessions,
  };
}

export async function submitPosOrderRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  input: {
    billingMode: BillingMode;
    tableId?: string | null;
    sessionId?: string | null;
    guestCount?: number;
    items: Array<{
      menuItemId: string;
      variantId?: string | null;
      addonIds?: string[];
      quantity: number;
      specialInstructions?: string | null;
    }>;
    customerInstructions?: string | null;
    staffNotes?: string | null;
    idempotencyKey?: string | null;
  }
) {
  const { data, error } = await client.rpc('submit_pos_order', {
    p_restaurant_id: restaurantId,
    p_billing_mode: input.billingMode,
    p_table_id: input.tableId ?? undefined,
    p_session_id: input.sessionId ?? undefined,
    p_guest_count: input.guestCount ?? 1,
    p_items: input.items as Json,
    p_customer_instructions: input.customerInstructions ?? undefined,
    p_staff_notes: input.staffNotes ?? undefined,
    p_idempotency_key: input.idempotencyKey ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data as {
    id: string;
    orderId: string;
    sessionId: string;
    orderNumber: string;
    status: string;
    totalPaise: number;
    replayed: boolean;
  };
}

export async function prepareOrFinalizeSessionInvoiceRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('prepare_or_finalize_session_invoice', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data as {
    invoice: Record<string, unknown>;
    publicReceiptToken: string | null;
    replayed: boolean;
  };
}

export async function voidInvoiceRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  invoiceId: string,
  reason: string
) {
  const { data, error } = await client.rpc('void_invoice', {
    p_restaurant_id: restaurantId,
    p_invoice_id: invoiceId,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function configureInvoiceSplitsRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  invoiceId: string,
  splitMode: SplitMode,
  splits: Array<Record<string, unknown>>
) {
  const { data, error } = await client.rpc('configure_invoice_splits', {
    p_restaurant_id: restaurantId,
    p_invoice_id: invoiceId,
    p_split_mode: splitMode,
    p_splits: splits as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function initiateUpiPaymentAttemptRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  invoiceId: string,
  splitId?: string | null,
  notes?: string | null
) {
  const { data, error } = await client.rpc('initiate_upi_payment_attempt', {
    p_restaurant_id: restaurantId,
    p_invoice_id: invoiceId,
    p_split_id: splitId ?? undefined,
    p_notes: notes ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data as {
    id: string;
    transaction_ref: string;
    amount_paise: number;
    upi_uri: string;
    expires_at: string;
    status: string;
  };
}

export async function confirmInvoicePaymentRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('confirm_invoice_payment', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data as {
    payment: Record<string, unknown>;
    invoice: Record<string, unknown>;
    replayed: boolean;
  };
}

export async function openCashRegisterSessionRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  registerId: string,
  openingFloatPaise: number,
  notes?: string | null
) {
  const { data, error } = await client.rpc('open_cash_register_session', {
    p_restaurant_id: restaurantId,
    p_register_id: registerId,
    p_opening_float_paise: openingFloatPaise,
    p_notes: notes ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function recordCashRegisterMovementRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  registerSessionId: string,
  movementKind: CashMovementKind,
  amountPaise: number,
  reason: string
) {
  const { data, error } = await client.rpc('record_cash_register_movement', {
    p_restaurant_id: restaurantId,
    p_register_session_id: registerSessionId,
    p_movement_kind: movementKind,
    p_amount_paise: amountPaise,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function closeCashRegisterSessionRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  registerSessionId: string,
  countedClosingPaise: number,
  closingNotes?: string | null,
  markManagerReviewed = false
) {
  const { data, error } = await client.rpc('close_cash_register_session', {
    p_restaurant_id: restaurantId,
    p_register_session_id: registerSessionId,
    p_counted_closing_paise: countedClosingPaise,
    p_closing_notes: closingNotes ?? undefined,
    p_mark_manager_reviewed: markManagerReviewed,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function recordRefundAndCreditNoteRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('record_refund_and_credit_note', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function recordInvoiceReprintRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  invoiceId: string,
  format: ReceiptPrintFormat = '80mm'
) {
  const { data, error } = await client.rpc('record_invoice_reprint', {
    p_restaurant_id: restaurantId,
    p_invoice_id: invoiceId,
    p_format: format,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function regenerateInvoiceReceiptLinkRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  invoiceId: string
) {
  const { data, error } = await client.rpc('regenerate_invoice_receipt_link', {
    p_restaurant_id: restaurantId,
    p_invoice_id: invoiceId,
  });
  if (error) throw new Error(error.message);
  return data as { receiptToken: string; expiresAt: string };
}

export async function closeSettledDiningSessionRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  sessionId: string,
  options?: {
    releaseTableStatus?: TableStatus;
    overrideUnpaid?: boolean;
    overrideReason?: string | null;
  }
) {
  const { data, error } = await client.rpc('close_settled_dining_session', {
    p_restaurant_id: restaurantId,
    p_session_id: sessionId,
    p_release_table_status: options?.releaseTableStatus ?? 'CLEANING',
    p_override_unpaid: options?.overrideUnpaid ?? false,
    p_override_reason: options?.overrideReason ?? undefined,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertCustomerRecordRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('upsert_customer_record', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateRestaurantPaymentSettingsSecureRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('update_restaurant_payment_settings_secure', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateBillingSettingsRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('update_billing_settings', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertReceiptTemplateRpc(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: Record<string, unknown>
) {
  const { data, error } = await client.rpc('upsert_receipt_template', {
    p_restaurant_id: restaurantId,
    p_payload: payload as Json,
  });
  if (error) throw new Error(error.message);
  return data;
}

/**
 * Dispatches thermal or A4 receipt printing via Day 17 Electron native bridge when present,
 * falling back cleanly to browser print, and always recording the audit reprint event.
 */
export async function dispatchReceiptPrint(
  client: RestroPilotSupabaseClient,
  restaurantId: string,
  payload: DesktopReceiptPrintBridgePayload & { invoiceId: string }
): Promise<void> {
  const desktopBridge =
    typeof window !== 'undefined'
      ? (
          window as unknown as {
            restropilotDesktop?: {
              printReceipt?: (
                req: DesktopReceiptPrintBridgePayload
              ) => Promise<{ ok: boolean; error?: string }>;
            };
          }
        ).restropilotDesktop
      : undefined;

  if (desktopBridge?.printReceipt) {
    const res = await desktopBridge.printReceipt({
      restaurantName: payload.restaurantName,
      invoiceNumber: payload.invoiceNumber,
      format: payload.format,
      totalPaise: payload.totalPaise,
      settlementStatus: payload.settlementStatus,
    });
    if (!res.ok) {
      throw new Error(res.error || 'Desktop thermal printer reported a print error.');
    }
  } else if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }

  await recordInvoiceReprintRpc(client, restaurantId, payload.invoiceId, payload.format);
}

export async function fetchCustomerBillPreview(
  env: SupabaseEnvConfig,
  params: { qrToken: string; credToken: string }
): Promise<PublicCustomerBillPreview | null> {
  if (!env.isConfigured) return null;
  const endpoint = `${env.url.replace(/\/+$/, '')}/functions/v1/customer-ordering`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.publishableKey,
    },
    body: JSON.stringify({
      action: 'bill-preview',
      qrToken: params.qrToken,
      credToken: params.credToken,
    }),
  });
  const json = (await res.json().catch(() => null)) as
    | { ok?: boolean; billPreview?: PublicCustomerBillPreview }
    | null;
  if (!res.ok || !json?.ok) {
    return null;
  }
  return json.billPreview ?? null;
}

export async function fetchPublicReceiptByToken(
  env: SupabaseEnvConfig,
  receiptToken: string
): Promise<PublicDigitalReceiptPayload> {
  if (!env.isConfigured) {
    return { status: 'UNAVAILABLE' };
  }
  const endpoint = `${env.url.replace(/\/+$/, '')}/functions/v1/public-receipt?token=${encodeURIComponent(
    receiptToken
  )}`;
  const res = await fetch(endpoint, {
    method: 'GET',
    headers: {
      apikey: env.publishableKey,
    },
  });
  const json = (await res.json().catch(() => null)) as PublicDigitalReceiptPayload | null;
  if (!json?.status) {
    return { status: res.status === 404 ? 'INVALID' : 'UNAVAILABLE' };
  }
  return json;
}
