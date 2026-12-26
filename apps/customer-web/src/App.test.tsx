import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomerTrackedOrder, PublicCustomerMenuPayload } from '@restropilot/types';
import { ThemeProvider } from '@restropilot/ui';
import App from './App';
import * as CustomerOrderingService from './services/customerOrderingService';
import * as PublicFoodReadyService from './services/publicFoodReadyService';
import * as PublicMenuService from './services/publicMenuService';
import { useCustomerCartStore } from './stores/useCustomerCartStore';

function buildValidMenuPayload(
  overrides?: Partial<PublicCustomerMenuPayload>
): PublicCustomerMenuPayload {
  return {
    status: 'VALID',
    message: 'Welcome to Emerald Spice Kitchen',
    syncChannelKey: 'a'.repeat(64),
    menuRevision: 4,
    fetchedAt: '2026-12-25T12:00:00Z',
    restaurant: {
      publicKey: 'rest-key-a',
      publicSlug: 'emerald-spice',
      publicName: 'Emerald Spice Kitchen',
      tagline: 'Wood-fired flavours & regional Indian classics',
      description: 'Freshly cooked regional favorites served warm.',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      logoUrl: null,
      coverUrl: null,
      primaryColor: '#065F46',
      accentColor: '#D97706',
      menuTheme: 'emerald',
      defaultLanguage: 'en',
      supportedLanguages: ['en', 'hi', 'gu'],
      showWelcomeScreen: true,
      welcomeMessage: 'Discover freshly ground spices and handcrafted thalis.',
      displayStyle: 'GRID',
      showFeaturedSection: true,
      showBestsellersSection: true,
      showChefRecommendedSection: true,
      promotionalBannerEnabled: true,
      promotionalBannerText: 'Evening Tandoor Grill 6 PM – 11 PM',
      publicAddress: '12 CG Road, Ahmedabad',
      publicPhone: '+91 9876543210',
      publicEmail: 'hello@emerald.example',
      websiteUrl: null,
      publicPolicies: 'Please inform servers of severe nut allergies.',
      dineInEnabled: true,
      takeawayEnabled: true,
      allowSpecialInstructions: true,
      assistanceConfig: {
        allowCallWaiter: true,
        allowRequestWater: true,
        allowRequestAssistance: true,
        allowBillRequest: true,
      },
      taxEstimateConfig: {
        gstEnabled: true,
        taxRateBps: 500,
        serviceChargeBps: 0,
        taxInclusive: false,
        taxCategories: [],
      },
    },
    table: {
      publicTableKey: 'tbl-key-04',
      displayName: 'Table 04',
      tableCode: 'T04',
      floorName: 'Ground Floor',
      sectionName: 'AC Dining',
    },
    weeklyHours: [
      { dayOfWeek: 0, isOpen: true, intervals: [{ open: '00:00', close: '23:59' }] },
      { dayOfWeek: 1, isOpen: true, intervals: [{ open: '00:00', close: '23:59' }] },
      { dayOfWeek: 2, isOpen: true, intervals: [{ open: '00:00', close: '23:59' }] },
      { dayOfWeek: 3, isOpen: true, intervals: [{ open: '00:00', close: '23:59' }] },
      { dayOfWeek: 4, isOpen: true, intervals: [{ open: '00:00', close: '23:59' }] },
      { dayOfWeek: 5, isOpen: true, intervals: [{ open: '00:00', close: '23:59' }] },
      { dayOfWeek: 6, isOpen: true, intervals: [{ open: '00:00', close: '23:59' }] },
    ],
    specialHours: [],
    categories: [
      {
        id: 'cat-main',
        parentCategoryId: null,
        name: 'Main Course',
        slug: 'main-course',
        description: 'Classic curries & thalis',
        imageUrl: null,
        iconName: 'utensils',
        sortOrder: 1,
        translations: {
          hi: { name: 'मुख्य भोजन' },
          gu: { name: 'મુખ્ય ભોજન' },
        },
      },
      {
        id: 'cat-sub',
        parentCategoryId: 'cat-main',
        name: 'Punjabi Specials',
        slug: 'punjabi-specials',
        description: null,
        imageUrl: null,
        iconName: null,
        sortOrder: 2,
        translations: {},
      },
    ],
    items: [
      {
        id: 'item-paneer',
        categoryId: 'cat-main',
        subcategoryId: 'cat-sub',
        name: 'Paneer Tikka Masala',
        slug: 'paneer-tikka-masala',
        description: 'Smoky tandoor paneer simmered in rich tomato gravy.',
        basePricePaise: 32000,
        promoPricePaise: 29000,
        dietaryTags: ['VEG'],
        allergens: ['DAIRY'],
        allergenNotes: null,
        prepTimeMinutes: 18,
        spiceLevel: 'MEDIUM',
        isVeg: true,
        isBestseller: true,
        isChefRecommended: true,
        isFeatured: true,
        availabilityStatus: 'AVAILABLE',
        sortOrder: 1,
        taxCategoryName: 'Food 5%',
        taxRateBpsOverride: null,
        translations: {
          hi: { name: 'पनीर टिक्का मसाला', description: 'स्मोकी पनीर मसाला ग्रेवी में' },
          gu: { name: 'પનીર ટિક્કા મસાલા', description: 'સ્મોકી પનીર મસાલા ગ્રેવીમાં' },
        },
        variants: [
          {
            id: 'var-half',
            name: 'Half',
            pricePaise: 20000,
            isAvailable: true,
            sortOrder: 0,
            isDefault: false,
            translations: {},
          },
          {
            id: 'var-full',
            name: 'Full',
            pricePaise: 32000,
            isAvailable: true,
            sortOrder: 1,
            isDefault: true,
            translations: { hi: { name: 'फुल' }, gu: { name: 'ફુલ' } },
          },
        ],
        images: [],
        addonGroupLinks: [
          {
            id: 'lnk-1',
            addonGroupId: 'grp-spice',
            sortOrder: 0,
            isRequiredOverride: true,
            minSelectionsOverride: 1,
            maxSelectionsOverride: 1,
          },
        ],
        scheduleIds: [],
      },
      {
        id: 'item-soldout',
        categoryId: 'cat-main',
        subcategoryId: null,
        name: 'Kesar Malai Kulfi',
        slug: 'kesar-kulfi',
        description: 'Hand-churned saffron pistachio kulfi.',
        basePricePaise: 14000,
        promoPricePaise: null,
        dietaryTags: ['VEG', 'JAIN'],
        allergens: ['NUTS', 'DAIRY'],
        allergenNotes: null,
        prepTimeMinutes: 5,
        spiceLevel: 'NONE',
        isVeg: true,
        isBestseller: false,
        isChefRecommended: false,
        isFeatured: false,
        availabilityStatus: 'SOLD_OUT',
        sortOrder: 2,
        taxCategoryName: null,
        taxRateBpsOverride: null,
        translations: {},
        variants: [],
        images: [],
        addonGroupLinks: [],
        scheduleIds: [],
      },
    ],
    addonGroups: [
      {
        id: 'grp-spice',
        name: 'Choose Spice Style',
        description: null,
        isRequired: true,
        minSelections: 1,
        maxSelections: 1,
        sortOrder: 0,
        translations: {},
        addons: [
          {
            id: 'ad-med',
            addonGroupId: 'grp-spice',
            name: 'Medium Masala',
            pricePaise: 0,
            isVeg: true,
            isAvailable: true,
            sortOrder: 0,
            translations: {},
          },
          {
            id: 'ad-butter',
            addonGroupId: 'grp-spice',
            name: 'Extra Butter Finish',
            pricePaise: 3000,
            isVeg: true,
            isAvailable: true,
            sortOrder: 1,
            translations: {},
          },
        ],
      },
    ],
    schedules: [],
    ...overrides,
  };
}

function renderCustomerApp(initialUrl: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialUrl]}>
        <ThemeProvider defaultTheme="light">
          <App />
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('customer-web Day 9 digital menu & cart system', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useCustomerCartStore.setState({
      restaurantKey: '',
      tableKey: '',
      lines: [],
      notices: [],
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders the public preview route without requiring login', () => {
    renderCustomerApp('/');
    expect(screen.getByText('Paneer Tikka')).toBeInTheDocument();
    expect(screen.queryByText(/sign in/i)).not.toBeInTheDocument();
  });

  it('completes full QR scan -> welcome -> multilingual menu -> customization -> cart review workflow', async () => {
    vi.spyOn(PublicMenuService.publicMenuTransport, 'fetch').mockResolvedValue({
      payload: buildValidMenuPayload(),
      isStaleCache: false,
      isNetworkFailure: false,
    });
    vi.spyOn(CustomerOrderingService.customerOrderingTransport, 'getOrderingState').mockResolvedValue({
      status: 'ORDERING_DISABLED',
      message: '',
    });

    renderCustomerApp('/q/ValidOpaqueToken32CharactersLong_01');

    // 1. Welcome experience shows restaurant branding, table name, and Hindi switcher
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Emerald Spice Kitchen' })).toBeInTheDocument();
    });
    expect(screen.getByText(/Table 04/i)).toBeInTheDocument();

    // Switch to Hindi and enter menu
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    fireEvent.click(screen.getByRole('button', { name: /मेनू देखें/i }));

    // 2. Customer Menu Home shows configured banner & localized Hindi category/item names
    await waitFor(() => {
      expect(screen.getByText(/Evening Tandoor Grill 6 PM – 11 PM/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText('मुख्य भोजन').length).toBeGreaterThan(0);
    expect(screen.getAllByText('पनीर टिक्का मसाला').length).toBeGreaterThan(0);

    // 3. Sold-out item is blocked from cart addition
    const soldOutButtons = screen.getAllByRole('button', { name: /समाप्त/i });
    expect(soldOutButtons[0]).toBeDisabled();

    // 4. Open dish detail configurator; required add-on rule blocks Add until satisfied
    const dishButtons = screen.getAllByRole('button', { name: /कार्ट में जोड़ें/i });
    fireEvent.click(dishButtons[0]!);

    await waitFor(() => {
      expect(screen.getByText('Choose Spice Style')).toBeInTheDocument();
    });
    const addSubmit = screen
      .getAllByRole('button', { name: /कार्ट में जोड़ें/i })
      .find((btn) => btn.textContent?.includes('320.00'));
    expect(addSubmit).toBeDisabled();

    // Select required add-on -> Add button enables with ₹350.00 (₹320 Full + ₹30 Extra Butter)
    fireEvent.click(screen.getByRole('button', { name: /Extra Butter Finish/i }));
    const enabledAdd = screen
      .getAllByRole('button', { name: /कार्ट में जोड़ें/i })
      .find((btn) => btn.textContent?.includes('350.00'));
    expect(enabledAdd).not.toBeDisabled();
    fireEvent.click(enabledAdd!);

    // 5. Open floating Cart Review sheet & verify browse-only status when ordering disabled
    fireEvent.click(screen.getByRole('button', { name: /आपका कार्ट/i }));
    await waitFor(() => {
      expect(screen.getByText(/केवल मेन्यू देखने के लिए/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/₹350\.00/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/₹367\.50/)).toBeInTheDocument(); // 5% GST estimated cleanly
  });

  it('isolates persisted carts cleanly across different restaurants and tables', () => {
    const store = useCustomerCartStore.getState();

    // Table 1 at Restaurant A
    store.setContext('rest-a', 'table-1');
    store.addOrMergeItem({
      menuItemId: 'dish-1',
      itemName: 'Dal Tadka',
      imageUrl: null,
      variantId: null,
      variantName: null,
      addons: [],
      instructions: '',
      quantity: 2,
      unitPricePaise: 18000,
      addonsTotalPaise: 0,
      taxRateBpsOverride: null,
    });
    expect(useCustomerCartStore.getState().lines).toHaveLength(1);

    // Different Table 2 at Restaurant A must not inherit Table 1 items
    store.setContext('rest-a', 'table-2');
    expect(useCustomerCartStore.getState().lines).toHaveLength(0);

    // Different Restaurant B must stay isolated
    store.setContext('rest-b', 'table-1');
    expect(useCustomerCartStore.getState().lines).toHaveLength(0);

    // Returning to Restaurant A Table 1 restores its scoped cart
    store.setContext('rest-a', 'table-1');
    expect(useCustomerCartStore.getState().lines[0]?.itemName).toBe('Dal Tadka');
    expect(useCustomerCartStore.getState().lines[0]?.quantity).toBe(2);
  });

  it('handles regenerated QR codes and disabled menus without leaking data', async () => {
    vi.spyOn(PublicMenuService.publicMenuTransport, 'fetch').mockResolvedValueOnce({
      payload: {
        status: 'REGENERATED',
        message: 'This table QR code has been replaced with an updated card.',
      },
      isStaleCache: false,
      isNetworkFailure: false,
    });

    renderCustomerApp('/q/RegeneratedToken32Characters_001');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Updated QR Card Required' })).toBeInTheDocument();
    });
    expect(screen.getByText(/replaced with an updated card/i)).toBeInTheDocument();
  });

  it('authorizes dining PIN, submits idempotent QR order, clears cart after confirmation, and supports live tracking & assistance', async () => {
    const base = buildValidMenuPayload();
    vi.spyOn(PublicMenuService.publicMenuTransport, 'fetch').mockResolvedValue({
      payload: buildValidMenuPayload({
        restaurant: { ...base.restaurant!, showWelcomeScreen: false },
      }),
      isStaleCache: false,
      isNetworkFailure: false,
    });

    let currentSessionAuthorized = false;
    let currentOrders: CustomerTrackedOrder[] = [];

    vi.spyOn(
      CustomerOrderingService.customerOrderingTransport,
      'getOrderingState'
    ).mockImplementation(async () => {
      if (!currentSessionAuthorized) {
        return {
          status: 'PIN_REQUIRED',
          sessionCode: 'SES-000014',
          message: 'Ask your server for the 4-digit table PIN.',
        };
      }
      return {
        status: 'AUTHORIZED',
        sessionToken: 'cust_sess_token_001',
        trackingChannelKey: 'track_chan_001',
        sessionCode: 'SES-000014',
        expiresAt: '2027-01-01T00:00:00Z',
        message: 'Authorized',
        sessionData: {
          sessionStatus: 'ACTIVE',
          sessionCode: 'SES-000014',
          trackingChannelKey: 'track_chan_001',
          orders: currentOrders,
          serviceRequests: [],
        },
      };
    });

    const establishSpy = vi
      .spyOn(CustomerOrderingService.customerOrderingTransport, 'establishDiningSession')
      .mockImplementation(async (_qr, input) => {
        if (input?.pin !== '4821') {
          return { status: 'INVALID_PIN', message: 'Invalid table PIN.' };
        }
        currentSessionAuthorized = true;
        return {
          status: 'AUTHORIZED',
          sessionToken: 'cust_sess_token_001',
          trackingChannelKey: 'track_chan_001',
          sessionCode: 'SES-000014',
          expiresAt: '2027-01-01T00:00:00Z',
          message: 'Authorized',
          sessionData: {
            sessionStatus: 'ACTIVE',
            sessionCode: 'SES-000014',
            trackingChannelKey: 'track_chan_001',
            orders: [],
            serviceRequests: [],
          },
        };
      });

    const submitSpy = vi
      .spyOn(CustomerOrderingService.customerOrderingTransport, 'submitCustomerOrder')
      .mockResolvedValue({
        idempotentReplay: false,
        order: {
          id: 'ord-1',
          order_number: 'ORD-000001',
          status: 'PENDING',
          subtotal_paise: 35000,
          estimated_tax_paise: 1750,
          total_paise: 36750,
          estimated_prep_minutes: 18,
          created_at: '2026-12-25T12:05:00Z',
        },
      });

    renderCustomerApp('/q/Day10OrderToken32Characters_001');

    // Add dish to cart
    await waitFor(() => {
      expect(screen.getAllByText('Paneer Tikka Masala').length).toBeGreaterThan(0);
    });
    const addButtons = screen.getAllByRole('button', { name: /Add to Cart/i });
    fireEvent.click(addButtons[0]!);
    await waitFor(() => {
      expect(screen.getByText('Choose Spice Style')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Extra Butter Finish/i }));
    const confirmAdd = screen
      .getAllByRole('button', { name: /Add to Cart/i })
      .find((b) => b.textContent?.includes('350.00'));
    fireEvent.click(confirmAdd!);

    // Open cart -> Start Table Session to Order (modal button) -> enter PIN
    fireEvent.click(screen.getByRole('button', { name: /Your Cart/i }));
    await waitFor(() => {
      expect(
        screen.getAllByRole('button', { name: /Start Table Session to Order/i }).length
      ).toBeGreaterThanOrEqual(2);
    });
    const cartAuthButtons = screen.getAllByRole('button', { name: /Start Table Session to Order/i });
    fireEvent.click(cartAuthButtons[cartAuthButtons.length - 1]!);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('4-6 digit PIN')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByPlaceholderText('4-6 digit PIN'), { target: { value: '4821' } });
    fireEvent.click(screen.getByRole('button', { name: /Activate Dining Session/i }));

    await waitFor(() => {
      expect(establishSpy).toHaveBeenCalledWith(
        'Day10OrderToken32Characters_001',
        expect.objectContaining({ pin: '4821' })
      );
    });

    // Update mocked orders after submission
    currentOrders = [
      {
        id: 'ord-1',
        orderNumber: 'ORD-000001',
        status: 'PENDING',
        source: 'CUSTOMER_QR',
        currency: 'INR',
        subtotalPaise: 35000,
        estimatedTaxPaise: 1750,
        totalPaise: 36750,
        estimatedPrepMinutes: 18,
        customerInstructions: 'Less spicy',
        rejectionReason: null,
        cancellationReason: null,
        canCustomerCancel: true,
        createdAt: '2026-12-25T12:05:00Z',
        acceptedAt: null,
        timeline: [
          {
            fromStatus: null,
            toStatus: 'PENDING',
            reason: null,
            createdAt: '2026-12-25T12:05:00Z',
          },
        ],
        items: [
          {
            id: 'oi-1',
            menuItemId: 'item-paneer',
            itemName: 'Paneer Tikka Masala',
            variantName: 'Full',
            quantity: 1,
            unitBasePricePaise: 32000,
            addonsUnitTotalPaise: 3000,
            unitPricePaise: 35000,
            lineTotalPaise: 35000,
            specialInstructions: null,
            addons: [
              {
                addonName: 'Extra Butter Finish',
                groupName: 'Choose Spice Style',
                pricePaise: 3000,
              },
            ],
          },
        ],
      },
    ];

    // Reopened cart allows placing order
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Place Order/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Place Order/i }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledTimes(1);
    });
    expect(useCustomerCartStore.getState().lines).toHaveLength(0);

    // Tracking modal automatically opens with ORD-000001 confirmation
    await waitFor(() => {
      expect(screen.getByText(/Order Placed! \(ORD-000001\)/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/1x Paneer Tikka Masala \(Full\)/i)).toBeInTheDocument();

    // Test customer self-cancellation flow
    const cancelSpy = vi
      .spyOn(CustomerOrderingService.customerOrderingTransport, 'cancelCustomerOrder')
      .mockResolvedValue({ cancelled: true, orderId: 'ord-1', orderNumber: 'ORD-000001' });

    fireEvent.click(screen.getByRole('button', { name: /Cancel Order/i }));
    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(
        'Day10OrderToken32Characters_001',
        'cust_sess_token_001',
        'ord-1',
        expect.any(String)
      );
    });
  });

  it('requires customer confirmation when server reports menu price changes and supports assistance requests', async () => {
    const base = buildValidMenuPayload();
    vi.spyOn(PublicMenuService.publicMenuTransport, 'fetch').mockResolvedValue({
      payload: buildValidMenuPayload({
        restaurant: { ...base.restaurant!, showWelcomeScreen: false },
      }),
      isStaleCache: false,
      isNetworkFailure: false,
    });

    vi.spyOn(CustomerOrderingService.customerOrderingTransport, 'getOrderingState').mockResolvedValue({
      status: 'AUTHORIZED',
      sessionToken: 'auto_sess_token_002',
      trackingChannelKey: 'track_chan_002',
      sessionCode: 'SES-000099',
      expiresAt: '2027-01-01T00:00:00Z',
      message: 'Authorized',
      sessionData: {
        sessionStatus: 'ACTIVE',
        sessionCode: 'SES-000099',
        trackingChannelKey: 'track_chan_002',
        orders: [],
        serviceRequests: [],
      },
    });

    CustomerOrderingService.writeStoredDiningCredential('rest-key-a', 'tbl-key-04', {
      sessionToken: 'auto_sess_token_002',
      trackingChannelKey: 'track_chan_002',
      sessionCode: 'SES-000099',
      expiresAt: '2027-01-01T00:00:00Z',
    });

    // Trigger service request from menu action bar
    const reqSpy = vi
      .spyOn(CustomerOrderingService.customerOrderingTransport, 'sendCustomerServiceRequest')
      .mockResolvedValue({
        duplicate: false,
        request: {
          id: 'req-1',
          request_type: 'CALL_WAITER',
          status: 'PENDING',
          created_at: '2026-12-25T12:10:00Z',
        },
      });

    renderCustomerApp('/q/PriceChangeToken32Chars_002');

    await waitFor(() => {
      expect(screen.getByText(/Session SES-000099/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Call Waiter/i }));
    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith(
        'PriceChangeToken32Chars_002',
        'auto_sess_token_002',
        'CALL_WAITER'
      );
    });

    // Add item and trigger PRICE_CHANGED rejection -> cart must NOT clear
    const addButtons = screen.getAllByRole('button', { name: /Add to Cart/i });
    fireEvent.click(addButtons[0]!);
    await waitFor(() => {
      expect(screen.getByText('Choose Spice Style')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Medium Masala/i }));
    const confirmAdd = screen
      .getAllByRole('button', { name: /Add to Cart/i })
      .find((b) => b.textContent?.includes('320.00'));
    fireEvent.click(confirmAdd!);

    const submitSpy = vi
      .spyOn(CustomerOrderingService.customerOrderingTransport, 'submitCustomerOrder')
      .mockRejectedValueOnce(
        new CustomerOrderingService.CustomerOrderApiError(
          'PRICE_CHANGED',
          'Prices updated on the server. Confirm before placing.',
          409
        )
      )
      .mockResolvedValueOnce({
        idempotentReplay: false,
        order: {
          id: 'ord-2',
          order_number: 'ORD-000002',
          status: 'ACCEPTED',
          subtotal_paise: 32000,
          estimated_tax_paise: 1600,
          total_paise: 33600,
          estimated_prep_minutes: 15,
          created_at: '2026-12-25T12:12:00Z',
        },
      });

    fireEvent.click(screen.getByRole('button', { name: /Your Cart/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Place Order/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Place Order/i }));

    await waitFor(() => {
      expect(screen.getByText(/Prices updated on the server/i)).toBeInTheDocument();
    });
    expect(useCustomerCartStore.getState().lines).toHaveLength(1);

    // Confirm updated prices -> retries with acceptPriceChange: true
    fireEvent.click(screen.getByRole('button', { name: /Review & Confirm Updated Prices/i }));
    await waitFor(() => {
      expect(submitSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ acceptPriceChange: true })
      );
    });
    expect(useCustomerCartStore.getState().lines).toHaveLength(0);
  });

  it('renders restricted /food-ready/:token waiting board with only public order numbers and blocks private exposure', async () => {
    vi.spyOn(PublicFoodReadyService.publicFoodReadyTransport, 'fetch').mockResolvedValueOnce({
      status: 'ACTIVE',
      channelKey: 'b'.repeat(64),
      restaurant: {
        publicName: 'Emerald Spice Kitchen',
        logoUrl: null,
        primaryColor: '#065F46',
        accentColor: '#D97706',
      },
      orders: [
        { orderNumber: 'ORD-000101', status: 'PREPARING', updatedAt: '2026-12-26T10:00:00Z' },
        { orderNumber: 'ORD-000099', status: 'READY', updatedAt: '2026-12-26T10:02:00Z' },
      ],
      fetchedAt: '2026-12-26T10:02:10Z',
    });

    renderCustomerApp('/food-ready/ValidDisplayToken_24Chars');

    await waitFor(() => {
      expect(screen.getByText('Emerald Spice Kitchen')).toBeInTheDocument();
    });
    expect(screen.getByText('ORD-000101')).toBeInTheDocument();
    expect(screen.getByText('ORD-000099')).toBeInTheDocument();
    expect(screen.queryByText(/Table 04/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Paneer/i)).not.toBeInTheDocument();
  });

  it('renders disabled message cleanly on /food-ready/:token when display is turned off', async () => {
    vi.spyOn(PublicFoodReadyService.publicFoodReadyTransport, 'fetch').mockResolvedValueOnce({
      status: 'DISABLED',
      message: 'Food Ready Display is turned off in kitchen settings.',
    });

    renderCustomerApp('/food-ready/DisabledToken_24Chars00');

    await waitFor(() => {
      expect(screen.getByText(/Customer Food Ready Display Disabled/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/turned off in kitchen settings/i)).toBeInTheDocument();
  });
});
