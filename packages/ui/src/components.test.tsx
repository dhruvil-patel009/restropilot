import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LayoutDashboard } from 'lucide-react';
import {
  AppShell,
  BrandLogo,
  Breadcrumb,
  CommandPalette,
  DataTable,
  DateRangeFilter,
  EmptyState,
  ErrorState,
  FoodMenuCard,
  NotificationDrawer,
  OrderTicket,
  PageHeader,
  ResponsiveModal,
  SkeletonLoader,
  StatCard,
  StatusBadge,
  TableFloorCard,
  ThemeProvider,
  ThemeToggle,
  Toast,
} from './index';

describe('@restropilot/ui Emerald Command Center components', () => {
  it('renders BrandLogo, StatCard, StatusBadge, and Breadcrumb', () => {
    render(
      <div>
        <BrandLogo />
        <Breadcrumb items={[{ label: 'Admin' }, { label: 'Overview' }]} />
        <StatCard title="Billed Sales" value="₹42,500.00" delta="+12% preview" deltaTone="positive" />
        <StatusBadge label="Preview Mode" tone="emerald" />
      </div>
    );

    expect(screen.getByText('RestroPilot')).toBeInTheDocument();
    expect(screen.getByText('Billed Sales')).toBeInTheDocument();
    expect(screen.getByText('₹42,500.00')).toBeInTheDocument();
    expect(screen.getByText('Preview Mode')).toBeInTheDocument();
  });

  it('switches themes via ThemeToggle inside ThemeProvider', () => {
    render(
      <ThemeProvider defaultTheme="light" storageKey="test-theme">
        <ThemeToggle />
      </ThemeProvider>
    );

    const toggle = screen.getByRole('button', { name: /switch to dark theme/i });
    fireEvent.click(toggle);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: /switch to light theme/i })).toBeInTheDocument();
  });

  it('renders AppShell with responsive navigation and interactive mobile drawer', () => {
    const onSelectNav = vi.fn();
    render(
      <ThemeProvider defaultTheme="light">
        <AppShell
          navItems={[{ id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> }]}
          activeNavId="overview"
          onSelectNav={onSelectNav}
        >
          <PageHeader title="Emerald Command Center" />
        </AppShell>
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    expect(screen.getByRole('dialog', { name: /mobile navigation/i })).toBeInTheDocument();
  });

  it('renders DataTable, TableFloorCard, FoodMenuCard, OrderTicket, DateRangeFilter, and overlays', () => {
    const onRangeChange = vi.fn();
    render(
      <div>
        <DateRangeFilter value="today" onChange={onRangeChange} />
        <DataTable
          columns={[{ key: 'name', header: 'Item', render: (r: { id: string; name: string }) => r.name }]}
          rows={[{ id: '1', name: 'Paneer Tikka' }]}
          rowKey={(r) => r.id}
        />
        <TableFloorCard tableCode="T-01" displayName="Table 01" capacity={4} status="OCCUPIED" />
        <FoodMenuCard
          name="Dal Makhani"
          description="Slow-simmered lentils"
          priceFormatted="₹320.00"
          isVeg
        />
        <OrderTicket
          orderNumber="#KOT-104"
          tableLabel="Table 01"
          status="PREPARING"
          elapsedMinutes={8}
          items={[{ name: 'Paneer Tikka', quantity: 2 }]}
        />
        <CommandPalette
          open
          onClose={() => {}}
          items={[{ id: '1', label: 'Overview', group: 'Nav', onSelect: () => {} }]}
        />
        <NotificationDrawer
          open
          onClose={() => {}}
          items={[{ id: 'n1', title: 'Preview Alert', body: 'Fixture only', timeLabel: 'Now', isRead: false }]}
        />
        <ResponsiveModal open onClose={() => {}} title="Item Details">
          <p>Modal content</p>
        </ResponsiveModal>
        <EmptyState title="Empty" description="Nothing here" />
        <SkeletonLoader lines={2} />
        <ErrorState description="Sample error" />
        <Toast title="Saved" tone="success" />
      </div>
    );

    fireEvent.click(screen.getByRole('button', { name: '7D' }));
    expect(onRangeChange).toHaveBeenCalledWith('7d');
    expect(screen.getAllByText('Paneer Tikka')).toHaveLength(2);
    expect(screen.getByText('#KOT-104')).toBeInTheDocument();
    expect(screen.getByText('Dal Makhani')).toBeInTheDocument();
  });
});
