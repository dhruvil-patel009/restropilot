import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicCustomerMenuPayload } from '@restropilot/types';
import { ThemeProvider } from '@restropilot/ui';
import App from './App';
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

    // 5. Open floating Cart Review sheet & verify Day 10 checkout readiness notice (zero fake submission)
    fireEvent.click(screen.getByRole('button', { name: /आपका कार्ट/i }));
    await waitFor(() => {
      expect(screen.getByText(/ऑनलाइन ऑर्डरिंग Day 10 में शुरू होगी/i)).toBeInTheDocument();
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
});
