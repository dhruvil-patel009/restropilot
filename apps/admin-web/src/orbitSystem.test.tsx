import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@restropilot/ui';
import { SettingsStudioPage } from './pages/SettingsStudioPage';

const mockSettingsBundleResult = {
  isLoading: false,
  error: null,
  refetch: vi.fn(),
  data: {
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
      primary_color: '#4338CA',
      accent_color: '#EA580C',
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
      allow_customer_self_order: false,
      require_waiter_approval: true,
      allow_call_waiter: true,
      allow_bill_request: true,
      allow_special_instructions: true,
      require_cancel_approval: true,
      default_prep_minutes: 15,
      ordering_settings: { qrOrderingEnabled: false, diningAuthPolicy: 'DISABLED' },
    },
    logoUrl: null,
    coverUrl: null,
    weeklyHours: [],
    specialHours: [],
    subscription: null,
    paymentSettingsSummary: null,
  },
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
  saveCustomerMenu: { isPending: false, mutateAsync: vi.fn() },
};

vi.mock('@restropilot/auth', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/auth')>('@restropilot/auth');
  return {
    ...actual,
    usePermissions: () => ['restaurant.read', 'restaurant.update', 'order.read', 'menu.read'],
  };
});

vi.mock('./hooks/useSettingsData', () => ({
  useSettingsBundle: () => mockSettingsBundleResult,
  useSettingsMutations: () => mockSettingsMutationsResult,
}));

describe('Orbit OS Appearance & Security Settings Studio', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('switches Orbit OS color modes and theme presets cleanly from /settings/appearance', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/settings/appearance']}>
          <ThemeProvider defaultTheme="light" defaultPreset="ivory-luxe" storageKey="orbit-admin-test">
            <Routes>
              <Route path="/settings/:section" element={<SettingsStudioPage />} />
            </Routes>
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(
      screen.getByRole('heading', { name: 'Orbit OS Appearance & Theme Studio' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Deep Obsidian & Electric Violet/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.getAttribute('data-orbit-theme')).toBe('orbit-dark');

    fireEvent.click(screen.getByRole('button', { name: /Royal Graphite/i }));
    expect(document.documentElement.getAttribute('data-orbit-theme')).toBe('royal-graphite');
  });

  it('displays read-only verified tenant RBAC & security posture on /settings/security', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/settings/security']}>
          <ThemeProvider defaultTheme="light">
            <Routes>
              <Route path="/settings/:section" element={<SettingsStudioPage />} />
            </Routes>
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(
      screen.getByRole('heading', { name: /Tenant Security & Verified RBAC/i })
    ).toBeInTheDocument();
    expect(screen.getByText('order.read')).toBeInTheDocument();
    expect(screen.getByText('DISABLED (Safe Default)')).toBeInTheDocument();
  });
});
