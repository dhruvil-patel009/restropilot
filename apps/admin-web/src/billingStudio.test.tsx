import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BillingCommandBundle } from '@restropilot/api-client';
import type { Permission } from '@restropilot/permissions';
import { ThemeProvider } from '@restropilot/ui';
import type { useMenuStudioBundle } from './hooks/useMenuData';
import type { useOrderStudioBundle } from './hooks/useOrderData';
import type { useSettingsBundle } from './hooks/useSettingsData';
import { BillingCommandCenterPage } from './pages/billing/BillingCommandCenterPage';
import { SmartPosWorkspacePage } from './pages/billing/SmartPosWorkspacePage';
import { TableBillingPage } from './pages/billing/TableBillingPage';
import { InvoiceWorkspacePage } from './pages/billing/InvoiceWorkspacePage';
import { CashRegisterPage } from './pages/billing/CashRegisterPage';
import { RefundsCreditNotesPage } from './pages/billing/RefundsCreditNotesPage';
import {
  BillingReportsPage,
  CustomersBillingPage,
} from './pages/billing/BillingCustomersReportsPage';
import { SettingsStudioPage } from './pages/SettingsStudioPage';

type MenuData = NonNullable<ReturnType<typeof useMenuStudioBundle>['data']>;
type OrderData = NonNullable<ReturnType<typeof useOrderStudioBundle>['data']>;
type SettingsData = NonNullable<ReturnType<typeof useSettingsBundle>['data']>;

const REST_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '99999999-9999-4999-8999-000000000001';
const TABLE_ID = '22222222-2222-4222-8222-000000000001';
const SESSION_ID = '33333333-3333-4333-8333-000000000001';
const ORDER_ID = '44444444-4444-4444-8444-000000000001';
const ORDER_ITEM_ID = '44444444-4444-4444-8444-000000000002';
const INVOICE_ID = '55555555-5555-4555-8555-000000000001';
const PAYMENT_ID = '66666666-6666-4666-8666-000000000001';
const REG_ID = '77777777-7777-4777-8777-000000000001';
const REG_SESS_ID = '77777777-7777-4777-8777-000000000002';
const MENU_CAT_ID = '88888888-8888-4888-8888-000000000001';
const MENU_ITEM_ID = '88888888-8888-4888-8888-000000000002';
const CUST_ID = '88888888-8888-4888-8888-000000000003';
const NOW_ISO = new Date().toISOString();

const mockBillingBundle: BillingCommandBundle = {
  billingSettings: {
    id: 'bs-1',
    restaurantId: REST_ID,
    maxCashierDiscountPct: 10,
    maxCashierDiscountPaise: 50000,
    requireManagerApprovalAboveLimit: true,
    requireRegisterForCash: false,
    autoLockSessionOnFinalize: false,
    allowPartialSessionInvoices: true,
    allowSessionCloseWithUnpaidOverride: false,
    defaultPrintFormat: '80mm',
    enableCounterPos: true,
    enableTakeawayPos: true,
    receiptLinkTtlHours: 72,
    version: 1,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  paymentSettings: {
    id: 'ps-1',
    restaurantId: REST_ID,
    merchantUpiId: 'emerald@sbi',
    merchantPayeeName: 'Emerald Spice Kitchen',
    acceptCash: true,
    acceptUpi: true,
    acceptCard: true,
    acceptOther: false,
    otherMethodLabel: null,
    defaultPaymentMethod: 'UPI',
    paymentInstructions: 'Confirm UTR credit in merchant UPI app before closing.',
    upiConfirmedBy: USER_ID,
    upiConfirmedAt: NOW_ISO,
    version: 1,
    updatedAt: NOW_ISO,
  },
  receiptTemplates: [
    {
      id: 'tpl-1',
      restaurantId: REST_ID,
      name: 'Standard 80mm',
      format: '80mm',
      headerText: 'Authentic Fine Dining',
      footerText: 'Thank you for visiting!',
      showLogo: true,
      showGstin: true,
      showHsnSac: true,
      showCashierName: true,
      showTableLabel: true,
      showUpiQrWhenUnpaid: true,
      isDefault: true,
      updatedAt: NOW_ISO,
    },
  ],
  taxConfig: {
    restaurantName: 'Emerald Spice Kitchen',
    currency: 'INR',
    gstin: '24AAACR5055K1Z5',
    supplierStateCode: '24',
    supplierStateName: 'Gujarat',
    gstEnabled: true,
    taxInclusive: false,
    taxRateBps: 500,
    serviceChargeBps: 0,
    invoicePrefix: 'RP',
    financialYearCode: '2026-27',
    invoiceRoundingMode: 'NEAREST_RUPEE',
    defaultHsnSac: '996331',
    gstLegalName: 'Emerald Hospitality Pvt Ltd',
    gstRegisteredAddress: '12 CG Road, Ahmedabad',
  },
  invoices: [
    {
      id: INVOICE_ID,
      restaurantId: REST_ID,
      sessionId: SESSION_ID,
      customerId: CUST_ID,
      invoiceNumber: 'RP/2026-27/000001',
      status: 'FINALIZED',
      settlementStatus: 'UNPAID',
      billingMode: 'DINE_IN',
      financialYearCode: '2026-27',
      tableId: TABLE_ID,
      tableLabelSnapshot: 'Table T-01',
      cashierUserId: USER_ID,
      cashierNameSnapshot: 'Asha Cashier',
      customerNameSnapshot: 'Aarav Patel',
      customerPhoneSnapshot: '+919876543210',
      customerGstinSnapshot: '24AABCP1111C1Z2',
      taxSupplyType: 'INTRA_STATE',
      placeOfSupplyStateCode: '24',
      supplierStateCode: '24',
      gstEnabledSnapshot: true,
      taxInclusiveSnapshot: false,
      supplierGstinSnapshot: '24AAACR5055K1Z5',
      supplierLegalNameSnapshot: 'Emerald Hospitality Pvt Ltd',
      supplierAddressSnapshot: '12 CG Road, Ahmedabad',
      subtotalPaise: 50000,
      itemDiscountTotalPaise: 0,
      invoiceDiscountTotalPaise: 0,
      discountPaise: 0,
      taxableSubtotalPaise: 50000,
      cgstTotalPaise: 1250,
      sgstTotalPaise: 1250,
      igstTotalPaise: 0,
      taxPaise: 2500,
      serviceChargePaise: 0,
      roundOffPaise: 0,
      totalPaise: 52500,
      paidPaise: 0,
      refundedPaise: 0,
      outstandingPaise: 52500,
      overpaymentPaise: 0,
      merchantUpiIdSnapshot: 'emerald@sbi',
      merchantPayeeNameSnapshot: 'Emerald Spice Kitchen',
      upiUriSnapshot: 'upi://pay?pa=emerald@sbi&pn=Emerald&am=525.00&cu=INR&tr=RPINV0001',
      publicReceiptExpiresAt: NOW_ISO,
      issuedAt: NOW_ISO,
      finalizedAt: NOW_ISO,
      paidAt: null,
      voidedAt: null,
      voidReason: null,
      reprintCount: 0,
      lastPrintedAt: null,
      notes: null,
      version: 1,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      items: [
        {
          id: 'ii-1',
          restaurantId: REST_ID,
          invoiceId: INVOICE_ID,
          orderItemId: ORDER_ITEM_ID,
          menuItemId: MENU_ITEM_ID,
          itemNameSnapshot: 'Paneer Tikka',
          variantNameSnapshot: null,
          addonsSummarySnapshot: [],
          hsnSacCode: '996331',
          taxRateBps: 500,
          taxInclusive: false,
          taxExempt: false,
          unitPricePaise: 25000,
          quantity: 2,
          lineTotalPaise: 50000,
          grossLinePaise: 50000,
          itemDiscountPaise: 0,
          allocatedInvoiceDiscountPaise: 0,
          taxableValuePaise: 50000,
          cgstPaise: 1250,
          sgstPaise: 1250,
          igstPaise: 0,
          totalTaxPaise: 2500,
          netLineTotalPaise: 52500,
          createdAt: NOW_ISO,
        },
      ],
      taxDetails: [
        {
          id: 'tax-1',
          restaurantId: REST_ID,
          invoiceId: INVOICE_ID,
          hsnSacCode: '996331',
          taxRateBps: 500,
          taxSupplyType: 'INTRA_STATE',
          taxablePaise: 50000,
          cgstPaise: 1250,
          sgstPaise: 1250,
          igstPaise: 0,
          totalTaxPaise: 2500,
        },
      ],
      discounts: [],
      splits: [],
    },
  ],
  payments: [
    {
      id: PAYMENT_ID,
      restaurantId: REST_ID,
      invoiceId: INVOICE_ID,
      splitId: null,
      cashRegisterSessionId: null,
      method: 'UPI',
      status: 'CONFIRMED',
      amountPaise: 20000,
      cashTenderedPaise: null,
      changeGivenPaise: null,
      referenceNumber: 'UTR9988776655',
      externalTerminalRef: null,
      verificationSource: 'STAFF_MANUAL',
      notes: 'Advance verified',
      verifiedBy: USER_ID,
      verifiedAt: NOW_ISO,
      recordedBy: USER_ID,
      refundedPaise: 0,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  paymentAttempts: [],
  cashRegisters: [
    {
      id: REG_ID,
      restaurantId: REST_ID,
      name: 'Main POS Cash Drawer',
      code: 'POS-MAIN',
      locationLabel: 'Front Desk',
      isDefault: true,
      isActive: true,
    },
  ],
  registerSessions: [
    {
      id: REG_SESS_ID,
      restaurantId: REST_ID,
      registerId: REG_ID,
      cashierUserId: USER_ID,
      status: 'OPEN',
      openingFloatPaise: 200000,
      cashSalesPaise: 125000,
      cashInPaise: 0,
      cashOutPaise: 25000,
      cashRefundsPaise: 0,
      expectedClosingPaise: 300000,
      countedClosingPaise: null,
      discrepancyPaise: null,
      openingNotes: 'Morning float',
      closingNotes: null,
      openedAt: NOW_ISO,
      closedAt: null,
      closedBy: null,
      managerReviewedBy: null,
      managerReviewedAt: null,
      version: 1,
    },
  ],
  cashMovements: [
    {
      id: 'mov-1',
      restaurantId: REST_ID,
      registerSessionId: REG_SESS_ID,
      movementKind: 'CASH_OUT',
      signedAmountPaise: -25000,
      balanceAfterPaise: 175000,
      paymentId: null,
      refundId: null,
      reason: 'Ice block delivery',
      recordedBy: USER_ID,
      createdAt: NOW_ISO,
    },
  ],
  refunds: [],
  creditNotes: [
    {
      id: 'cn-1',
      restaurantId: REST_ID,
      invoiceId: INVOICE_ID,
      refundId: null,
      creditNoteNumber: 'CN/2026-27/000001',
      financialYearCode: '2026-27',
      reason: 'Sample credit adjustment',
      subtotalPaise: 10000,
      cgstPaise: 250,
      sgstPaise: 250,
      igstPaise: 0,
      taxTotalPaise: 500,
      roundOffPaise: 0,
      totalPaise: 10500,
      issuedBy: USER_ID,
      issuedAt: NOW_ISO,
    },
  ],
  customers: [
    {
      id: CUST_ID,
      restaurantId: REST_ID,
      fullName: 'Aarav Patel',
      phone: '+919876543210',
      email: 'aarav@example.com',
      gstin: '24AABCP1111C1Z2',
      notes: 'Regular VIP',
      tags: ['VIP'],
      consentMarketing: true,
      visitCount: 4,
      totalSpentPaise: 245000,
      lastVisitedAt: NOW_ISO,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  auditLogs: [
    {
      id: 'aud-1',
      restaurantId: REST_ID,
      eventType: 'INVOICE_FINALIZED',
      invoiceId: INVOICE_ID,
      paymentId: null,
      refundId: null,
      registerSessionId: null,
      actorUserId: USER_ID,
      payload: { invoice_number: 'RP/2026-27/000001' },
      createdAt: NOW_ISO,
    },
  ],
  billableSessions: [
    {
      sessionId: SESSION_ID,
      sessionCode: 'S-101',
      sessionKind: 'DINE_IN',
      status: 'BILL_REQUESTED',
      tableId: TABLE_ID,
      tableLabel: 'Table T-01',
      tableCode: 'T-01',
      isSystemCounter: false,
      guestCount: 4,
      openedAt: NOW_ISO,
      lastActivityAt: NOW_ISO,
      hasPendingBillRequest: true,
      pendingBillRequestId: 'sr-1',
      ordersCount: 1,
      billableOrdersCount: 1,
      totalEstimatedPaise: 52500,
      unbilledItems: [
        {
          id: ORDER_ITEM_ID,
          orderId: ORDER_ID,
          orderNumber: 'ORD-000001',
          orderStatus: 'SERVED',
          menuItemId: MENU_ITEM_ID,
          itemName: 'Paneer Tikka',
          variantName: null,
          addonsSummary: [],
          unitPricePaise: 25000,
          orderedQuantity: 2,
          alreadyBilledQuantity: 0,
          remainingQuantity: 2,
          taxRateBps: 500,
        },
      ],
    },
  ],
};

const mockMenuData: MenuData = {
  restaurant: {
    id: REST_ID,
    name: 'Emerald Spice Kitchen',
    slug: 'emerald-spice',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    tagline: null,
  },
  branding: {
    logoUrl: null,
    coverUrl: null,
    primaryColor: '#16A34A',
    accentColor: '#4ADE80',
    menuTheme: 'emerald',
  },
  taxConfig: {
    gstEnabled: true,
    defaultTaxRateBps: 500,
    taxInclusive: false,
    taxCategories: [],
  },
  weeklyHours: [],
  specialHours: [],
  categories: [
    {
      id: MENU_CAT_ID,
      restaurantId: REST_ID,
      parentCategoryId: null,
      name: 'Starters',
      slug: 'starters',
      description: null,
      imagePath: null,
      iconName: null,
      sortOrder: 1,
      isActive: true,
      version: 1,
      deletedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ],
  items: [
    {
      id: MENU_ITEM_ID,
      restaurantId: REST_ID,
      categoryId: MENU_CAT_ID,
      subcategoryId: null,
      name: 'Paneer Tikka',
      slug: 'paneer-tikka',
      description: 'Charcoal roasted paneer',
      basePricePaise: 25000,
      promoPricePaise: null,
      dietaryTags: ['VEG'],
      allergens: ['DAIRY'],
      allergenNotes: null,
      prepTimeMinutes: 15,
      spiceLevel: 'MEDIUM',
      isVeg: true,
      isAvailable: true,
      isPopular: true,
      isBestseller: true,
      isChefRecommended: false,
      isFeatured: false,
      availabilityStatus: 'AVAILABLE',
      sortOrder: 1,
      taxCategoryName: null,
      taxRateBpsOverride: 500,
      imagePath: null,
      version: 1,
      deletedAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      variants: [],
      addonGroupLinks: [],
      images: [],
      scheduleIds: [],
    },
  ],
  addonGroups: [],
  schedules: [],
};

const mockOrderData: OrderData = {
  restaurant: {
    id: REST_ID,
    name: 'Emerald Spice Kitchen',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
  },
  orderingSettings: {
    dineInEnabled: true,
    takeawayEnabled: true,
    qrOrderingEnabled: true,
    diningAuthPolicy: 'STAFF_ACTIVATED_SESSION',
    sessionCredentialTtlMinutes: 120,
    requireWaiterApproval: true,
    requireTablePinForSession: false,
    allowAdditionalOrders: true,
    customerCancelWindowMinutes: 2,
    customerCanCancelAccepted: false,
    maxQuantityPerItem: 20,
    maxItemsPerOrder: 25,
    allowSpecialInstructions: true,
    allowCallWaiter: true,
    allowBillRequest: true,
    requireCancelApproval: true,
    defaultPrepMinutes: 15,
    showPrepTimeEstimates: true,
    soundAlertNewOrder: true,
  },
  notificationPrefs: {
    soundEnabled: true,
    notifyNewOrder: true,
    notifyWaiterRequest: true,
    notifyFoodReady: true,
    notifyBillRequest: true,
  },
  floors: [],
  sections: [],
  tables: [
    {
      id: TABLE_ID,
      tableCode: 'T-01',
      displayName: 'Table T-01',
      capacity: 4,
      status: 'BILL_REQUESTED',
      floorId: null,
      floorName: 'Ground Floor',
      sectionId: null,
      sectionName: 'Main Hall',
    },
  ],
  staffMembers: [],
  sessions: [
    {
      id: SESSION_ID,
      restaurantId: REST_ID,
      tableId: TABLE_ID,
      sessionCode: 'S-101',
      openedBy: USER_ID,
      hasPin: false,
      status: 'BILL_REQUESTED',
      activationPolicy: 'STAFF_ACTIVATED_SESSION',
      guestCount: 4,
      assignedStaffId: null,
      notes: null,
      openedAt: NOW_ISO,
      lastActivityAt: NOW_ISO,
      closedAt: null,
      closedBy: null,
      version: 1,
    },
  ],
  orders: [],
  serviceRequests: [],
  notifications: [],
};

const mockSettingsBundle: SettingsData = {
  restaurant: {
    id: REST_ID,
    name: 'Emerald Spice Kitchen',
    slug: 'emerald-spice',
    legal_name: 'Emerald Hospitality Pvt Ltd',
    business_type: 'RESTAURANT',
    description: null,
    tagline: null,
    contact_name: 'Rohan',
    contact_email: 'rohan@example.com',
    contact_phone: '+919825011122',
    address_line: '12 CG Road',
    city: 'Ahmedabad',
    state: 'Gujarat',
    postal_code: '380009',
    country: 'India',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    gstin: '24AAACR5055K1Z5',
    fssai_number: null,
    website_url: null,
    social_links: {},
    version: 1,
  },
  settings: null,
  logoUrl: null,
  coverUrl: null,
  weeklyHours: [],
  specialHours: [],
  subscription: null,
  paymentSettingsSummary: null,
  kitchenSettings: undefined,
  kitchenStations: [],
  staffSettings: undefined,
  inventorySettings: undefined,
  inventoryLocations: [],
} as unknown as SettingsData;

const mockPermissions: { current: Permission[] } = {
  current: [
    'restaurant.read',
    'restaurant.update',
    'menu.read',
    'table.read',
    'order.read',
    'order.create',
    'invoice.read',
    'invoice.create',
    'payment.confirm',
    'payment.settings.manage',
    'billing.discount.apply',
    'billing.discount.approve',
    'billing.invoice.void',
    'billing.refund.create',
    'billing.refund.approve',
    'billing.register.manage',
    'billing.reports.read',
    'billing.settings.manage',
    'customer.read',
    'customer.manage',
  ],
};

const mockSubmitPosOrder = vi.fn().mockResolvedValue({
  id: ORDER_ID,
  orderId: ORDER_ID,
  sessionId: SESSION_ID,
  orderNumber: 'ORD-000010',
  status: 'ACCEPTED',
  totalPaise: 26250,
  replayed: false,
});

const mockPrepareFinalize = vi.fn().mockResolvedValue({
  invoice: { id: INVOICE_ID, invoice_number: 'RP/2026-27/000001' },
  publicReceiptToken: 'tok_1234567890abcdef1234567890',
  replayed: false,
});

const mockInitiateUpi = vi.fn().mockResolvedValue({
  id: 'att-1',
  transaction_ref: 'RPINV202600001',
  amount_paise: 52500,
  upi_uri: 'upi://pay?pa=emerald@sbi&pn=Emerald&am=525.00&cu=INR&tr=RPINV202600001',
  expires_at: NOW_ISO,
  status: 'AWAITING_VERIFICATION',
});

const mockConfirmPayment = vi.fn().mockResolvedValue({
  payment: { id: PAYMENT_ID },
  invoice: { id: INVOICE_ID },
  replayed: false,
});

vi.mock('@restropilot/auth', () => ({
  useAuth: () => ({ user: { id: USER_ID, email: 'cashier@emerald.test' } }),
  useTenant: () => ({
    activeRestaurantId: REST_ID,
    activeMembership: { restaurantId: REST_ID, restaurantName: 'Emerald Spice Kitchen', role: 'RESTAURANT_ADMIN' },
  }),
  usePermissions: () => mockPermissions.current,
}));

vi.mock('./hooks/useBillingData', () => ({
  useBillingCommandBundle: () => ({
    data: mockBillingBundle,
    isLoading: false,
    error: null,
    realtimeState: 'CONNECTED' as const,
    refetch: vi.fn(),
  }),
  useBillingMutations: () => ({
    submitPosOrder: { mutateAsync: mockSubmitPosOrder, isPending: false },
    prepareOrFinalizeInvoice: { mutateAsync: mockPrepareFinalize, isPending: false },
    voidInvoice: { mutateAsync: vi.fn(), isPending: false },
    configureInvoiceSplits: { mutateAsync: vi.fn(), isPending: false },
    initiateUpiAttempt: { mutateAsync: mockInitiateUpi, isPending: false },
    confirmPayment: { mutateAsync: mockConfirmPayment, isPending: false },
    openRegisterSession: { mutateAsync: vi.fn(), isPending: false },
    recordCashMovement: { mutateAsync: vi.fn(), isPending: false },
    closeRegisterSession: { mutateAsync: vi.fn(), isPending: false },
    recordRefund: { mutateAsync: vi.fn(), isPending: false },
    recordReprint: { mutateAsync: vi.fn(), isPending: false },
    regenerateReceiptLink: { mutateAsync: vi.fn().mockResolvedValue({ receiptToken: 'tok_abc', expiresAt: NOW_ISO }), isPending: false },
    closeSettledSession: { mutateAsync: vi.fn(), isPending: false },
    upsertCustomer: { mutateAsync: vi.fn(), isPending: false },
    printReceipt: { mutateAsync: vi.fn(), isPending: false },
  }),
}));

vi.mock('./hooks/useMenuData', () => ({
  useDebouncedValue: <T,>(v: T) => v,
  useMenuStudioBundle: () => ({
    data: mockMenuData,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('./hooks/useOrderData', () => ({
  useOrderStudioBundle: () => ({
    data: mockOrderData,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('./hooks/useSettingsData', () => ({
  useSettingsBundle: () => ({
    data: mockSettingsBundle,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useSettingsMutations: () => ({
    saveBusinessProfile: { mutateAsync: vi.fn(), isPending: false },
    saveBranding: { mutateAsync: vi.fn(), isPending: false },
    saveOperatingHours: { mutateAsync: vi.fn(), isPending: false },
    saveSpecialHours: { mutateAsync: vi.fn(), isPending: false },
    removeSpecialHours: { mutateAsync: vi.fn(), isPending: false },
    saveRegional: { mutateAsync: vi.fn(), isPending: false },
    saveTax: { mutateAsync: vi.fn(), isPending: false },
    saveInvoice: { mutateAsync: vi.fn(), isPending: false },
    saveOrders: { mutateAsync: vi.fn(), isPending: false },
    saveNotifications: { mutateAsync: vi.fn(), isPending: false },
    saveOnboardingProgress: { mutateAsync: vi.fn(), isPending: false },
    saveCustomerMenu: { mutateAsync: vi.fn(), isPending: false },
    saveKitchenSettings: { mutateAsync: vi.fn(), isPending: false },
    saveStaffSettings: { mutateAsync: vi.fn(), isPending: false },
    saveInventorySettings: { mutateAsync: vi.fn(), isPending: false },
  }),
}));

function renderWithRouter(ui: React.ReactElement, initialPath = '/billing') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider defaultTheme="light">
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="*" element={ui} />
            <Route path="/billing/invoices/:invoiceId" element={ui} />
            <Route path="/settings/:section" element={ui} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('Day 14 Smart POS, Billing, GST & Direct UPI QR Studio', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPermissions.current = [
      'restaurant.read',
      'restaurant.update',
      'menu.read',
      'table.read',
      'order.read',
      'order.create',
      'invoice.read',
      'invoice.create',
      'payment.confirm',
      'payment.settings.manage',
      'billing.discount.apply',
      'billing.discount.approve',
      'billing.invoice.void',
      'billing.refund.create',
      'billing.refund.approve',
      'billing.register.manage',
      'billing.reports.read',
      'billing.settings.manage',
      'customer.read',
      'customer.manage',
    ];
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Billing Command Center KPIs, bill requests, and invoice ledger', () => {
    renderWithRouter(<BillingCommandCenterPage />, '/billing');
    expect(screen.getByText('Billing, GST & UPI Command Center')).toBeInTheDocument();
    expect(screen.getByText('Finalized Sales')).toBeInTheDocument();
    expect(screen.getByText('Confirmed Collections')).toBeInTheDocument();
    expect(screen.getByText('Guest Requested Bill')).toBeInTheDocument();
    expect(screen.getByText('RP/2026-27/000001')).toBeInTheDocument();
  });

  it('builds a Smart POS order and submits + finalizes invoice atomically', async () => {
    renderWithRouter(<SmartPosWorkspacePage />, '/billing/pos');
    expect(screen.getByRole('heading', { name: 'Smart Touchscreen POS' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Counter POS' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Paneer Tikka/i }));
    expect(screen.getByText(/Payable Estimate/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Order & Finalize Invoice/i }));
    await waitFor(() => {
      expect(mockSubmitPosOrder).toHaveBeenCalledTimes(1);
      expect(mockPrepareFinalize).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'FINALIZE', sessionId: SESSION_ID })
      );
    });
  });

  it('displays unbilled item counts and settlement closure guard in Table Billing', () => {
    renderWithRouter(<TableBillingPage />, '/billing/tables');
    expect(screen.getByText(/2 ordered \/ 0 billed/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Session Settlement Guard/i })).toBeInTheDocument();
  });

  it('renders Invoice Workspace with Dynamic UPI QR non-settling notice, UTR validation & Cash change', async () => {
    renderWithRouter(<InvoiceWorkspacePage />, `/billing/invoices/${INVOICE_ID}`);
    expect(
      screen.getByRole('heading', { name: 'Invoice RP/2026-27/000001' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Generate Dynamic UPI QR/i }));
    await waitFor(() => {
      expect(mockInitiateUpi).toHaveBeenCalledWith(
        expect.objectContaining({ invoiceId: INVOICE_ID })
      );
    });
    expect(screen.getByText('Direct UPI Payment QR')).toBeInTheDocument();
    expect(screen.getByText(/Scanning or displaying this QR/i)).toBeInTheDocument();

    const utrInput = screen.getByLabelText(/Verified UPI UTR \/ Transaction Reference/i);
    fireEvent.change(utrInput, { target: { value: 'UTR4455667788' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm UPI Payment/i }));
    await waitFor(() => {
      expect(mockConfirmPayment).toHaveBeenCalledWith(
        expect.objectContaining({
          invoiceId: INVOICE_ID,
          method: 'UPI',
          referenceNumber: 'UTR4455667788',
        })
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Cash Drawer/i }));
    expect(screen.getByText(/Change Return/i)).toBeInTheDocument();
  });

  it('renders Cash Register Drawer, Refunds & Credit Notes, Customers, and Billing Reports', () => {
    renderWithRouter(<CashRegisterPage />, '/billing/registers');
    expect(
      screen.getByRole('heading', { name: 'Cash Register & Shift Reconciliation' })
    ).toBeInTheDocument();
    expect(screen.getByText('Expected Drawer Balance')).toBeInTheDocument();
    cleanup();

    renderWithRouter(<RefundsCreditNotesPage />, '/billing/refunds');
    expect(screen.getByText('CN/2026-27/000001')).toBeInTheDocument();
    expect(screen.getByText('INVOICE_FINALIZED')).toBeInTheDocument();
    cleanup();

    renderWithRouter(<CustomersBillingPage />, '/billing/customers');
    expect(screen.getByText('Aarav Patel')).toBeInTheDocument();
    expect(screen.getByText('24AABCP1111C1Z2')).toBeInTheDocument();
    cleanup();

    renderWithRouter(<BillingReportsPage />, '/billing/reports');
    expect(
      screen.getByRole('heading', { name: 'Daily Sales, GST Register & Reports' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export GST CSV/i })).toBeInTheDocument();
  });

  it('enforces explicit UPI ownership confirmation in Settings -> Payments and restricts non-admins', () => {
    renderWithRouter(<SettingsStudioPage />, '/settings/payments');
    const saveBtn = screen.getByRole('button', { name: 'Save Payment Settings' });
    expect(saveBtn).toBeDisabled();

    const ackBox = screen.getByLabelText(/Explicit Ownership Confirmation Required/i);
    fireEvent.click(ackBox);
    expect(saveBtn).not.toBeDisabled();
    cleanup();

    mockPermissions.current = ['restaurant.read', 'invoice.read', 'billing.register.manage'];
    renderWithRouter(<SettingsStudioPage />, '/settings/billing');
    const policyBtn = screen.getByRole('button', { name: /Save Billing & GST Policy/i });
    expect(policyBtn).toBeDisabled();
  });
});
