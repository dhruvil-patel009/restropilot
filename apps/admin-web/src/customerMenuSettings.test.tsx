import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@restropilot/ui';
import { SettingsStudioPage } from './pages/SettingsStudioPage';

const mockSaveCustomerMenu = vi.fn().mockResolvedValue(undefined);
const mockRefetch = vi.fn();

const mockSettingsBundleData = {
  restaurant: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Emerald Spice Kitchen',
    slug: 'emerald-spice',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    business_type: 'RESTAURANT',
    version: 2,
    social_links: {},
  },
  settings: {
    logo_path: null,
    cover_path: null,
    primary_color: '#16A34A',
    accent_color: '#D97706',
    menu_theme: 'emerald',
    default_language: 'en',
    date_format: 'DD/MM/YYYY',
    time_format: '12h',
    gst_enabled: true,
    tax_rate_bps: 500,
    service_charge_bps: 0,
    tax_inclusive: false,
    invoice_prefix: 'INV',
    paper_size: '80mm',
    a4_invoice_enabled: true,
    show_logo_on_receipt: true,
    show_contact_on_receipt: true,
    show_tax_on_receipt: true,
    dine_in_enabled: true,
    takeaway_enabled: false,
    allow_customer_self_order: true,
    require_waiter_approval: true,
    allow_call_waiter: true,
    allow_bill_request: true,
    allow_special_instructions: true,
    require_cancel_approval: true,
    default_prep_minutes: 15,
    notify_new_order: true,
    notify_waiter_request: true,
    notify_food_ready: true,
    notify_bill_request: true,
    notify_low_stock: true,
    notify_subscription_expiry: true,
    sound_enabled: true,
    customer_menu_settings: {
      isPublicMenuEnabled: true,
      showWelcomeScreen: true,
      welcomeMessage: 'Namaste!',
      displayStyle: 'GRID',
      supportedLanguages: ['en', 'hi', 'gu'],
    },
  },
  logoUrl: null,
  coverUrl: null,
  weeklyHours: [],
  specialHours: [],
  subscription: null,
  paymentSettingsSummary: null,
};

const mockSettingsBundleResult = {
  isLoading: false,
  error: null,
  refetch: mockRefetch,
  data: mockSettingsBundleData,
};

const mockSettingsMutationsResult = {
  saveBusinessProfile: { isPending: false, mutateAsync: vi.fn() },
  saveBranding: { isPending: false, mutateAsync: vi.fn() },
  saveOperatingHours: { isPending: false, mutateAsync: vi.fn() },
  saveSpecialHours: { isPending: false, mutateAsync: vi.fn() },
  removeSpecialHours: { isPending: false, mutateAsync: vi.fn() },
  saveRegional: { isPending: false, mutateAsync: vi.fn() },
  saveTax: { isPending: false, mutateAsync: vi.fn() },
  saveInvoice: { isPending: false, mutateAsync: vi.fn() },
  saveOrders: { isPending: false, mutateAsync: vi.fn() },
  saveNotifications: { isPending: false, mutateAsync: vi.fn() },
  saveOnboardingProgress: { isPending: false, mutateAsync: vi.fn() },
  saveCustomerMenu: { isPending: false, mutateAsync: mockSaveCustomerMenu },
};

vi.mock('@restropilot/auth', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/auth')>('@restropilot/auth');
  return {
    ...actual,
    usePermissions: () => ['restaurant.read', 'restaurant.update'],
  };
});

vi.mock('./hooks/useSettingsData', async () => {
  const actual = await vi.importActual<typeof import('./hooks/useSettingsData')>(
    './hooks/useSettingsData'
  );
  return {
    ...actual,
    useSettingsBundle: () => mockSettingsBundleResult,
    useSettingsMutations: () => mockSettingsMutationsResult,
  };
});

describe('Day 9 Admin Business Studio Customer Menu settings', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders Customer Digital Menu configuration panel and persists updates cleanly', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/settings/customer-menu']}>
          <ThemeProvider defaultTheme="light">
            <Routes>
              <Route path="/settings/:section" element={<SettingsStudioPage />} />
            </Routes>
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(
      screen.getByRole('heading', { name: 'Customer Digital Menu Experience' })
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue('Namaste!')).toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue('Namaste!'), {
      target: { value: 'Welcome to our Gujarati kitchen!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(mockSaveCustomerMenu).toHaveBeenCalledTimes(1);
    expect(mockSaveCustomerMenu.mock.calls[0]?.[0]?.welcomeMessage).toBe(
      'Welcome to our Gujarati kitchen!'
    );
  });
});
