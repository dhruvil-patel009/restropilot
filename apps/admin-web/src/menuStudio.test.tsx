import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@restropilot/ui';
import type { MenuStudioBundle } from './services/menuService';
import { MenuDashboardPage } from './pages/menu/MenuDashboardPage';
import { MenuCategoriesPage } from './pages/menu/MenuCategoriesPage';
import { MenuItemEditorPage } from './pages/menu/MenuItemEditorPage';
import { MenuAddonsPage } from './pages/menu/MenuAddonsPage';
import { MenuSchedulesPage } from './pages/menu/MenuSchedulesPage';
import { CustomerMenuPreviewPage } from './pages/menu/CustomerMenuPreviewPage';

const mockBundle: MenuStudioBundle = {
  restaurant: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Emerald Spice Kitchen',
    slug: 'emerald-spice',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    tagline: 'Authentic Indian Dining',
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
    taxCategories: [{ name: 'Restaurant Food 5%', rateBps: 500 }],
  },
  weeklyHours: [{ dayOfWeek: 0, isOpen: true, intervals: [{ open: '09:00', close: '23:00' }] }],
  specialHours: [],
  categories: [
    {
      id: 'cat-1',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      parentCategoryId: null,
      name: 'Main Course',
      slug: 'main-course',
      description: 'Signature curries and thalis',
      imagePath: null,
      imageUrl: null,
      iconName: 'utensils',
      sortOrder: 1,
      isActive: true,
      version: 1,
      deletedAt: null,
      createdAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-20T00:00:00Z',
      itemCount: 2,
    },
    {
      id: 'cat-2',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      parentCategoryId: 'cat-1',
      name: 'Punjabi Food',
      slug: 'punjabi-food',
      description: 'Rich North Indian curries',
      imagePath: null,
      imageUrl: null,
      iconName: 'chef-hat',
      sortOrder: 1,
      isActive: true,
      version: 1,
      deletedAt: null,
      createdAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-20T00:00:00Z',
      itemCount: 1,
    },
  ],
  items: [
    {
      id: 'item-1',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      categoryId: 'cat-1',
      subcategoryId: 'cat-2',
      name: 'Paneer Tikka Masala',
      slug: 'paneer-tikka-masala',
      description: 'Charred cottage cheese in spiced tomato gravy',
      basePricePaise: 32000,
      promoPricePaise: 29000,
      dietaryTags: ['VEG'],
      allergens: ['DAIRY'],
      allergenNotes: null,
      prepTimeMinutes: 18,
      spiceLevel: 'MEDIUM',
      isVeg: true,
      isAvailable: true,
      isPopular: true,
      isBestseller: true,
      isChefRecommended: true,
      isFeatured: false,
      availabilityStatus: 'AVAILABLE',
      sortOrder: 1,
      taxCategoryName: 'Restaurant Food 5%',
      taxRateBpsOverride: null,
      imagePath: null,
      primaryImageUrl: null,
      version: 1,
      deletedAt: null,
      createdAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-20T00:00:00Z',
      variants: [
        {
          id: 'var-1',
          restaurantId: '11111111-1111-4111-8111-111111111111',
          menuItemId: 'item-1',
          name: 'Half',
          pricePaise: 19000,
          isAvailable: true,
          sortOrder: 0,
          isDefault: true,
          skuCode: null,
        },
        {
          id: 'var-2',
          restaurantId: '11111111-1111-4111-8111-111111111111',
          menuItemId: 'item-1',
          name: 'Full',
          pricePaise: 32000,
          isAvailable: true,
          sortOrder: 1,
          isDefault: false,
          skuCode: null,
        },
      ],
      addonGroupLinks: [],
      images: [],
      scheduleIds: ['sched-1'],
    },
    {
      id: 'item-2',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      categoryId: 'cat-1',
      subcategoryId: null,
      name: 'Jain Dal Tadka',
      slug: 'jain-dal-tadka',
      description: 'Yellow lentils tempered without onion or garlic',
      basePricePaise: 24000,
      promoPricePaise: null,
      dietaryTags: ['VEG', 'JAIN'],
      allergens: [],
      allergenNotes: null,
      prepTimeMinutes: 12,
      spiceLevel: 'MILD',
      isVeg: true,
      isAvailable: false,
      isPopular: false,
      isBestseller: false,
      isChefRecommended: false,
      isFeatured: false,
      availabilityStatus: 'SOLD_OUT',
      sortOrder: 2,
      taxCategoryName: null,
      taxRateBpsOverride: null,
      imagePath: null,
      primaryImageUrl: null,
      version: 1,
      deletedAt: null,
      createdAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-20T00:00:00Z',
      variants: [],
      addonGroupLinks: [],
      images: [],
      scheduleIds: [],
    },
  ],
  addonGroups: [
    {
      id: 'grp-1',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      name: 'Extra Toppings',
      description: 'Add extra paneer or butter',
      isRequired: false,
      minSelections: 0,
      maxSelections: 2,
      sortOrder: 1,
      isActive: true,
      deletedAt: null,
      addons: [
        {
          id: 'ad-1',
          restaurantId: '11111111-1111-4111-8111-111111111111',
          addonGroupId: 'grp-1',
          name: 'Extra Butter Cube',
          pricePaise: 3000,
          isVeg: true,
          isAvailable: true,
          sortOrder: 0,
          deletedAt: null,
        },
      ],
    },
  ],
  schedules: [
    {
      id: 'sched-1',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      name: 'Dinner Menu',
      scheduleType: 'DINNER',
      description: 'Evening service',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startTime: '19:00',
      endTime: '23:30',
      isEnabled: true,
      priority: 10,
      deletedAt: null,
      itemIds: ['item-1'],
    },
    {
      id: 'sched-2',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      name: 'Late Night',
      scheduleType: 'CUSTOM',
      description: 'Overnight menu',
      daysOfWeek: [4, 5],
      startTime: '22:00',
      endTime: '02:00',
      isEnabled: true,
      priority: 5,
      deletedAt: null,
      itemIds: [],
    },
  ],
};

const mockSaveCategory = vi.fn().mockResolvedValue({ id: 'cat-new', slug: 'desserts', version: 1 });
const mockReorderCategories = vi.fn().mockResolvedValue({ updated: 2 });
const mockBulkAvailability = vi.fn().mockResolvedValue({ updated: 1 });
const mockSaveItem = vi.fn().mockResolvedValue({ id: 'item-1', slug: 'paneer-tikka-masala', version: 2 });
const mockToggleSchedule = vi.fn().mockResolvedValue({ id: 'sched-1', isEnabled: false });

vi.mock('@restropilot/auth', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/auth')>('@restropilot/auth');
  return {
    ...actual,
    usePermissions: () => ['menu.read', 'menu.manage'],
  };
});

vi.mock('./hooks/useMenuData', async () => {
  const actual = await vi.importActual<typeof import('./hooks/useMenuData')>('./hooks/useMenuData');
  return {
    ...actual,
    useMenuStudioBundle: () => ({
      data: mockBundle,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    }),
    useMenuMutations: () => ({
      saveCategory: { isPending: false, mutateAsync: mockSaveCategory },
      reorderCategories: { isPending: false, mutateAsync: mockReorderCategories },
      archiveCategory: { isPending: false, mutateAsync: vi.fn() },
      restoreCategory: { isPending: false, mutateAsync: vi.fn() },
      saveItem: { isPending: false, mutateAsync: mockSaveItem },
      duplicateItem: { isPending: false, mutateAsync: vi.fn() },
      bulkAvailability: { isPending: false, mutateAsync: mockBulkAvailability },
      saveAddonGroup: { isPending: false, mutateAsync: vi.fn() },
      archiveAddonGroup: { isPending: false, mutateAsync: vi.fn() },
      saveSchedule: { isPending: false, mutateAsync: vi.fn() },
      toggleSchedule: { isPending: false, mutateAsync: mockToggleSchedule },
      archiveSchedule: { isPending: false, mutateAsync: vi.fn() },
      seedStarterCategories: { isPending: false, mutateAsync: vi.fn() },
    }),
  };
});

function wrap(ui: React.ReactNode, initialPath = '/menu') {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialPath]}>
        <ThemeProvider defaultTheme="light">{ui}</ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Day 7 Menu Management Studio UI', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders MenuDashboardPage KPIs, view switcher, and bulk selection controls', () => {
    wrap(<MenuDashboardPage />);

    expect(screen.getByText('Menu Management Studio')).toBeInTheDocument();
    expect(screen.getByText('Paneer Tikka Masala')).toBeInTheDocument();
    expect(screen.getByText('Jain Dal Tadka')).toBeInTheDocument();

    // Switch to Table view
    fireEvent.click(screen.getByRole('button', { name: /table view/i }));
    expect(screen.getByRole('table')).toBeInTheDocument();

    // Bulk select an item and trigger bulk availability
    fireEvent.click(screen.getByLabelText('Select Paneer Tikka Masala'));
    expect(screen.getByText(/1 dish\(es\) selected/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /mark sold out/i }));
    expect(mockBulkAvailability).toHaveBeenCalledWith({
      itemIds: ['item-1'],
      status: 'SOLD_OUT',
    });
  });

  it('renders MenuCategoriesPage hierarchy and opens Create Category modal', () => {
    wrap(<MenuCategoriesPage />, '/menu/categories');

    expect(screen.getByText('Main Course')).toBeInTheDocument();
    expect(screen.getByText('Punjabi Food')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /new category/i }));
    expect(screen.getByRole('dialog', { name: /create menu category/i })).toBeInTheDocument();
  });

  it('renders MenuItemEditorPage with Live Dish Preview and unsaved changes protection', () => {
    wrap(
      <Routes>
        <Route path="/menu/items/:itemId" element={<MenuItemEditorPage />} />
      </Routes>,
      '/menu/items/item-1'
    );

    expect(
      screen.getByRole('heading', { name: 'Edit Dish — Paneer Tikka Masala' })
    ).toBeInTheDocument();
    expect(screen.getByText('Live Dish Preview')).toBeInTheDocument();

    // Modify name -> marks dirty -> clicking Cancel triggers UnsavedChangesDialog
    const nameInput = screen.getByPlaceholderText('e.g. Paneer Tikka Masala');
    fireEvent.change(nameInput, { target: { value: 'Smoked Paneer Tikka Masala' } });
    expect(screen.getByText('You have unsaved configuration changes.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^cancel$/i }));
    expect(screen.getByRole('dialog', { name: /unsaved changes/i })).toBeInTheDocument();
  });

  it('renders MenuAddonsPage, MenuSchedulesPage overlap alerts, and CustomerMenuPreviewPage', () => {
    const addonsView = wrap(<MenuAddonsPage />, '/menu/addons');
    expect(screen.getByText('Extra Toppings')).toBeInTheDocument();
    expect(screen.getByText('Extra Butter Cube')).toBeInTheDocument();
    addonsView.unmount();

    const schedulesView = wrap(<MenuSchedulesPage />, '/menu/schedules');
    expect(screen.getByText('Overlapping Schedules Detected')).toBeInTheDocument();
    expect(screen.getByText('Overnight')).toBeInTheDocument();
    schedulesView.unmount();

    wrap(<CustomerMenuPreviewPage />, '/menu/preview');
    expect(
      screen.getByRole('heading', { name: 'Customer Menu Preview' })
    ).toBeInTheDocument();
    expect(screen.getByText('Paneer Tikka Masala')).toBeInTheDocument();
  });
});
