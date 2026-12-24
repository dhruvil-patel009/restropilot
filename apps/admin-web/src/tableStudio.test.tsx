import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@restropilot/ui';
import type { TableStudioBundle } from './services/tableService';
import { TableOverviewPage } from './pages/tables/TableOverviewPage';
import { FloorStudioPage } from './pages/tables/FloorStudioPage';
import { FloorsSectionsPage } from './pages/tables/FloorsSectionsPage';
import { TableEditorPage } from './pages/tables/TableEditorPage';
import { QrManagementPage } from './pages/tables/QrManagementPage';
import { QrCardDesignerPage } from './pages/tables/QrCardDesignerPage';

const mockTableBundle: TableStudioBundle = {
  restaurant: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Emerald Spice Kitchen',
    tagline: 'Fine Indian Hospitality',
    logoUrl: null,
    primaryColor: '#065F46',
    accentColor: '#D97706',
  },
  qrCardSettings: {
    preset: 'MODERN_EMERALD',
    language: 'en',
    heading: 'SCAN TO VIEW MENU',
    instruction: 'Scan the QR code using your phone camera to explore our menu.',
    primaryColor: '#065F46',
    accentColor: '#D97706',
    backgroundColor: '#FFFFFF',
    textColor: '#111827',
    borderStyle: 'rounded',
    cardSize: '4x4',
    customWidthIn: 4,
    customHeightIn: 4,
    showLogo: true,
    showTableName: true,
    showTableCode: true,
  },
  floors: [
    {
      id: 'floor-1',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      name: 'Ground Floor',
      description: 'Main street-level dining',
      displayOrder: 0,
      canvasWidth: 1200,
      canvasHeight: 800,
      gridSize: 20,
      version: 2,
      isActive: true,
      deletedAt: null,
      createdAt: '2026-12-22T00:00:00Z',
      updatedAt: '2026-12-22T00:00:00Z',
    },
    {
      id: 'floor-2',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      name: 'Rooftop',
      description: 'Open-air terrace',
      displayOrder: 1,
      canvasWidth: 1200,
      canvasHeight: 800,
      gridSize: 20,
      version: 1,
      isActive: true,
      deletedAt: null,
      createdAt: '2026-12-22T00:00:00Z',
      updatedAt: '2026-12-22T00:00:00Z',
    },
  ],
  sections: [
    {
      id: 'sec-1',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      floorId: 'floor-1',
      name: 'AC Dining',
      description: 'Climate-controlled indoor hall',
      colorHex: '#059669',
      displayOrder: 0,
      isActive: true,
      deletedAt: null,
      createdAt: '2026-12-22T00:00:00Z',
      updatedAt: '2026-12-22T00:00:00Z',
    },
  ],
  tables: [
    {
      id: '11111111-1111-4111-8111-222222222201',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      floorId: 'floor-1',
      sectionId: 'sec-1',
      tableCode: 'T01',
      displayName: 'Table 01',
      capacity: 4,
      floorName: 'Ground Floor',
      shape: 'SQUARE',
      positionX: 80,
      positionY: 80,
      width: 96,
      height: 96,
      rotationDeg: 0,
      displayOrder: 1,
      notes: 'Near window',
      status: 'AVAILABLE',
      qrToken: 'AbCdEfGhIjKlMnOpQrStUvWxYz123456',
      isActive: true,
      deletedAt: null,
      createdAt: '2026-12-22T00:00:00Z',
      updatedAt: '2026-12-22T00:00:00Z',
    },
    {
      id: '11111111-1111-4111-8111-222222222202',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      floorId: 'floor-1',
      sectionId: 'sec-1',
      tableCode: 'T02',
      displayName: 'Booth 02',
      capacity: 6,
      floorName: 'Ground Floor',
      shape: 'BOOTH',
      positionX: 220,
      positionY: 80,
      width: 136,
      height: 96,
      rotationDeg: 0,
      displayOrder: 2,
      notes: null,
      status: 'RESERVED',
      qrToken: 'ZyXwVuTsRqPoNmLkJiHgFeDcBa654321',
      isActive: true,
      deletedAt: null,
      createdAt: '2026-12-22T00:00:00Z',
      updatedAt: '2026-12-22T00:00:00Z',
    },
  ],
  layoutElements: [
    {
      id: 'el-1',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      floorId: 'floor-1',
      elementType: 'ENTRANCE',
      label: 'Main Entrance',
      positionX: 40,
      positionY: 40,
      width: 110,
      height: 42,
      rotationDeg: 0,
      colorHex: '#059669',
      zIndex: 1,
      isActive: true,
      deletedAt: null,
      createdAt: '2026-12-22T00:00:00Z',
      updatedAt: '2026-12-22T00:00:00Z',
    },
  ],
  qrCodes: [
    {
      id: 'qr-1',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      tableId: '11111111-1111-4111-8111-222222222201',
      token: 'AbCdEfGhIjKlMnOpQrStUvWxYz123456',
      tokenVersion: 1,
      isActive: true,
      label: null,
      generatedBy: null,
      generatedAt: '2026-12-22T00:00:00Z',
      deactivatedBy: null,
      deactivatedAt: null,
      deactivationReason: null,
      lastScannedAt: null,
      scanCount: 5,
      createdAt: '2026-12-22T00:00:00Z',
      updatedAt: '2026-12-22T00:00:00Z',
    },
  ],
  activeQrByTableId: {
    '11111111-1111-4111-8111-222222222201': {
      id: 'qr-1',
      restaurantId: '11111111-1111-4111-8111-111111111111',
      tableId: '11111111-1111-4111-8111-222222222201',
      token: 'AbCdEfGhIjKlMnOpQrStUvWxYz123456',
      tokenVersion: 1,
      isActive: true,
      label: null,
      generatedBy: null,
      generatedAt: '2026-12-22T00:00:00Z',
      deactivatedBy: null,
      deactivatedAt: null,
      deactivationReason: null,
      lastScannedAt: null,
      scanCount: 5,
      createdAt: '2026-12-22T00:00:00Z',
      updatedAt: '2026-12-22T00:00:00Z',
    },
  },
  latestQrByTableId: {},
  statusHistory: [],
};

const mockSaveLayout = vi.fn().mockResolvedValue({ floorId: 'floor-1', version: 3 });
const mockRegenerateQr = vi.fn().mockResolvedValue({ id: 'qr-2', tokenVersion: 2 });
const mockBulkCreateTables = vi.fn().mockResolvedValue({ createdCount: 5 });
const mockSaveQrCardSettings = vi.fn().mockResolvedValue({ preset: 'LUXURY_BLACK_GOLD' });

vi.mock('@restropilot/auth', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/auth')>('@restropilot/auth');
  return {
    ...actual,
    usePermissions: () => [
      'table.read',
      'table.manage',
      'table.status.update',
      'table.layout.manage',
      'table.qr.manage',
    ],
  };
});

vi.mock('./hooks/useTableData', async () => {
  const actual = await vi.importActual<typeof import('./hooks/useTableData')>('./hooks/useTableData');
  return {
    ...actual,
    useTableStudioBundle: () => ({
      data: mockTableBundle,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    }),
    useTableMutations: () => ({
      saveFloor: { isPending: false, mutateAsync: vi.fn() },
      reorderFloors: { isPending: false, mutateAsync: vi.fn() },
      archiveFloor: { isPending: false, mutateAsync: vi.fn() },
      restoreFloor: { isPending: false, mutateAsync: vi.fn() },
      saveSection: { isPending: false, mutateAsync: vi.fn() },
      archiveSection: { isPending: false, mutateAsync: vi.fn() },
      restoreSection: { isPending: false, mutateAsync: vi.fn() },
      saveTable: { isPending: false, mutateAsync: vi.fn() },
      bulkCreateTables: { isPending: false, mutateAsync: mockBulkCreateTables },
      duplicateTable: { isPending: false, mutateAsync: vi.fn() },
      archiveTable: { isPending: false, mutateAsync: vi.fn() },
      restoreTable: { isPending: false, mutateAsync: vi.fn() },
      updateStatus: { isPending: false, mutateAsync: vi.fn() },
      bulkUpdateStatus: { isPending: false, mutateAsync: vi.fn() },
      saveLayout: { isPending: false, mutateAsync: mockSaveLayout },
      regenerateQr: { isPending: false, mutateAsync: mockRegenerateQr },
      setQrActive: { isPending: false, mutateAsync: vi.fn() },
      bulkGenerateQrs: { isPending: false, mutateAsync: vi.fn() },
      saveQrCardSettings: { isPending: false, mutateAsync: mockSaveQrCardSettings },
      seedStarterFloors: { isPending: false, mutateAsync: vi.fn() },
    }),
  };
});

function wrap(ui: React.ReactNode, initialPath = '/tables') {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialPath]}>
        <ThemeProvider defaultTheme="light">{ui}</ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Day 8 Table Management, Floor Studio & QR System UI', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders TableOverviewPage KPIs, capacity totals, and opens Bulk Create preview', () => {
    wrap(<TableOverviewPage />);

    expect(screen.getByRole('heading', { name: 'Table Overview' })).toBeInTheDocument();
    expect(screen.getByText('10 seats')).toBeInTheDocument();
    expect(screen.getByText('Table 01')).toBeInTheDocument();
    expect(screen.getByText('Booth 02')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /bulk create/i }));
    expect(screen.getByText(/preview \(10 table codes\)/i)).toBeInTheDocument();
  });

  it('renders FloorsSectionsPage with table capacities and floor archive guard awareness', () => {
    wrap(<FloorsSectionsPage />, '/tables/floors-sections');

    expect(screen.getByRole('heading', { name: 'Floors & Sections' })).toBeInTheDocument();
    expect(screen.getByText('Ground Floor')).toBeInTheDocument();
    expect(screen.getByText('AC Dining')).toBeInTheDocument();
    expect(screen.getAllByText(/2 tables · 10 seats/i).length).toBeGreaterThanOrEqual(2);
  });

  it('renders Interactive FloorStudioPage, fixtures, and saves modified positions', () => {
    wrap(<FloorStudioPage />, '/tables/floor-studio');

    expect(screen.getByRole('heading', { name: 'Interactive Floor Studio' })).toBeInTheDocument();
    expect(screen.getByText('Main Entrance')).toBeInTheDocument();

    // Select T01 and nudge position cleanly via accessible controls
    fireEvent.click(screen.getByRole('button', { name: /table 01 \(t01\)/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Nudge right' }));

    const saveBtn = screen.getByRole('button', { name: /save layout/i });
    expect(saveBtn).not.toBeDisabled();
    fireEvent.click(saveBtn);
    expect(mockSaveLayout).toHaveBeenCalledTimes(1);
  });

  it('renders QrManagementPage with regeneration warning dialog and copyable opaque link', () => {
    wrap(<QrManagementPage />, '/tables/qr');

    expect(screen.getByRole('heading', { name: 'QR Management Studio' })).toBeInTheDocument();
    expect(screen.getAllByText(/\/q\/AbCdEfGhIjKlMnOpQrStUvWxYz123456/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: /regenerate/i })[0]!);
    expect(
      screen.getAllByText(/existing printed qr cards for this table will stop working immediately/i)
        .length
    ).toBeGreaterThan(0);
  });

  it('renders QrCardDesignerPage with 4 presets and Hindi/Gujarati switching', () => {
    wrap(<QrCardDesignerPage />, '/tables/qr-designer');

    expect(screen.getByRole('heading', { name: 'QR Card Designer' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /luxury black & gold/i }));
    fireEvent.change(screen.getByDisplayValue('English'), { target: { value: 'hi' } });

    expect(screen.getByDisplayValue('मेनू देखने के लिए स्कैन करें')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /save template/i }));
    expect(mockSaveQrCardSettings).toHaveBeenCalledTimes(1);
  });

  it('renders TableEditorPage for existing table', () => {
    wrap(
      <Routes>
        <Route path="/tables/:tableId" element={<TableEditorPage />} />
      </Routes>,
      '/tables/11111111-1111-4111-8111-222222222201'
    );

    expect(screen.getByRole('heading', { name: 'Edit Table 01' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('T01')).toBeInTheDocument();
  });
});
