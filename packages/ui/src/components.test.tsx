import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LayoutDashboard } from 'lucide-react';
import {
  AppShell,
  BatchExpiryCard,
  BatchStatusBadge,
  InvoiceStatusBadge,
  PaymentMethodBadge,
  PaymentRecordStatusBadge,
  ReceiptDocumentView,
  RefundStatusBadge,
  RegisterSessionBadge,
  SettlementStatusBadge,
  UpiQrPaymentCard,
  BentoCard,
  BentoGrid,
  BottomSheet,
  BrandLogo,
  Breadcrumb,
  CommandPalette,
  CustomerMenuPreviewSurface,
  DataTable,
  DateRangeFilter,
  DietaryBadgeGroup,
  DietaryMark,
  EmptyState,
  ErrorState,
  FoodMenuCard,
  FoodDeliveryQueueCard,
  FoodReadyBoardView,
  IngredientCard,
  KitchenLiveTimer,
  KitchenTicketCard,
  KotPrintPreview,
  MenuAvailabilityBadge,
  MenuHighlightBadges,
  MenuImageGalleryUploader,
  NotificationDrawer,
  OrbitAreaChart,
  OrbitBarChart,
  OrbitDonutChart,
  OrbitTabs,
  OrderTicket,
  PageHeader,
  QrCodeCardPreview,
  RecipeCostSummaryCard,
  ResponsiveModal,
  SearchInput,
  SegmentedControl,
  ShiftCalendarGrid,
  SideDrawer,
  SkeletonLoader,
  SpiceLevelBadge,
  StaffAvailabilityBadge,
  StaffProfileCard,
  StatCard,
  StockHealthBadge,
  StockHealthBar,
  StatusBadge,
  TableFloorCard,
  TableShapeVisual,
  TableStatusBadge,
  ThemePresetSwitcher,
  ThemeProvider,
  ThemeToggle,
  Toast,
} from './index';

describe('@restropilot/ui Emerald Command Center components', () => {
  afterEach(() => {
    cleanup();
  });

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

  it('renders menu badges, image uploader validation, and customer preview surface', () => {
    const onImagesChange = vi.fn();
    render(
      <div>
        <DietaryMark tags={['VEG', 'JAIN']} />
        <DietaryBadgeGroup tags={['VEG', 'JAIN', 'GLUTEN_FREE']} />
        <SpiceLevelBadge spiceLevel="SPICY" />
        <MenuHighlightBadges isBestseller isChefRecommended isFeatured />
        <MenuAvailabilityBadge status="AVAILABLE" />
        <MenuImageGalleryUploader
          images={[
            {
              storagePath: 'rest-1/menu/items/1.webp',
              signedUrl: null,
              isPrimary: true,
              sortOrder: 0,
              altText: 'Thali',
              mimeType: 'image/webp',
              fileSizeBytes: 12000,
            },
          ]}
          onUploadFile={vi.fn()}
          onChange={onImagesChange}
        />
        <CustomerMenuPreviewSurface
          restaurantName="Emerald Spice"
          categories={[
            {
              id: 'cat-1',
              restaurantId: 'r1',
              parentCategoryId: null,
              name: 'Gujarati Thali',
              slug: 'gujarati-thali',
              description: null,
              imagePath: null,
              iconName: 'sparkles',
              sortOrder: 1,
              isActive: true,
              version: 1,
              deletedAt: null,
              createdAt: '',
              updatedAt: '',
            },
          ]}
          items={[
            {
              id: 'item-1',
              restaurantId: 'r1',
              categoryId: 'cat-1',
              subcategoryId: null,
              name: 'Special Thali',
              slug: 'special-thali',
              description: 'Unlimited traditional feast',
              basePricePaise: 32000,
              promoPricePaise: 28000,
              dietaryTags: ['VEG', 'JAIN'],
              allergens: ['DAIRY'],
              allergenNotes: null,
              prepTimeMinutes: 15,
              spiceLevel: 'MILD',
              isVeg: true,
              isAvailable: true,
              isPopular: true,
              isBestseller: true,
              isChefRecommended: false,
              isFeatured: true,
              availabilityStatus: 'AVAILABLE',
              sortOrder: 1,
              taxCategoryName: null,
              taxRateBpsOverride: null,
              imagePath: null,
              version: 1,
              deletedAt: null,
              createdAt: '',
              updatedAt: '',
              variants: [],
              addonGroupLinks: [],
              images: [],
              scheduleIds: [],
            },
            {
              id: 'item-hidden',
              restaurantId: 'r1',
              categoryId: 'cat-1',
              subcategoryId: null,
              name: 'Hidden Chef Test',
              slug: 'hidden-test',
              description: null,
              basePricePaise: 10000,
              promoPricePaise: null,
              dietaryTags: ['VEG'],
              allergens: [],
              allergenNotes: null,
              prepTimeMinutes: 10,
              spiceLevel: 'NONE',
              isVeg: true,
              isAvailable: false,
              isPopular: false,
              isBestseller: false,
              isChefRecommended: false,
              isFeatured: false,
              availabilityStatus: 'HIDDEN',
              sortOrder: 2,
              taxCategoryName: null,
              taxRateBpsOverride: null,
              imagePath: null,
              version: 1,
              deletedAt: null,
              createdAt: '',
              updatedAt: '',
              variants: [],
              addonGroupLinks: [],
              images: [],
              scheduleIds: [],
            },
          ]}
          addonGroups={[]}
          schedules={[]}
        />
      </div>
    );

    expect(screen.getByText('Special Thali')).toBeInTheDocument();
    expect(screen.queryByText('Hidden Chef Test')).not.toBeInTheDocument();
    expect(screen.getByText('Primary')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /mobile/i }));
    expect(screen.getByRole('button', { name: /mobile/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('renders Day 8 TableStatusBadge, TableShapeVisual, and multilingual QrCodeCardPreview', () => {
    render(
      <div>
        <TableStatusBadge status="RESERVED" />
        <TableStatusBadge status="OUT_OF_SERVICE" />
        <TableShapeVisual
          tableCode="R04"
          displayName="Booth 04"
          capacity={6}
          shape="BOOTH"
          status="AVAILABLE"
          rotationDeg={15}
        />
        <QrCodeCardPreview
          restaurantName="Saffron Haveli"
          tableDisplayName="Garden Booth 4"
          tableCode="G04"
          qrUrl="https://menu.restropilot.app/q/AbCdEfGhIjKlMnOpQrStUvWxYz123456"
          settings={{
            preset: 'LUXURY_BLACK_GOLD',
            language: 'gu',
            heading: 'મેનૂ જોવા માટે સ્કેન કરો',
            instruction: 'અમારું મેનૂ જોવા માટે સ્કેન કરો',
            primaryColor: '#111827',
            accentColor: '#D97706',
            backgroundColor: '#18181B',
            textColor: '#F9FAFB',
            borderStyle: 'double',
            cardSize: '4x4',
            customWidthIn: 4,
            customHeightIn: 4,
            showLogo: true,
            showTableName: true,
            showTableCode: true,
          }}
        />
      </div>
    );

    expect(screen.getByText('Reserved')).toBeInTheDocument();
    expect(screen.getByText('Out of service')).toBeInTheDocument();
    expect(screen.getByText('R04')).toBeInTheDocument();
    expect(screen.getByText('Saffron Haveli')).toBeInTheDocument();
    expect(screen.getByText('Garden Booth 4')).toBeInTheDocument();
    expect(screen.getByText('મેનૂ જોવા માટે સ્કેન કરો')).toBeInTheDocument();
  });

  it('supports Orbit OS themes, BentoGrid, interactive charts, drawers, bottom sheets, and command navigation', () => {
    const onSegChange = vi.fn();
    const onCommand = vi.fn();
    const onDrawerClose = vi.fn();

    render(
      <ThemeProvider defaultTheme="light" defaultPreset="ivory-luxe" storageKey="orbit-ui-test">
        <div>
          <ThemePresetSwitcher />
          <SegmentedControl
            options={[
              { value: 'kanban', label: 'Kanban' },
              { value: 'list', label: 'List' },
            ]}
            value="kanban"
            onChange={onSegChange}
          />
          <OrbitTabs
            tabs={[
              { id: 'overview', label: 'Overview', badge: 2 },
              { id: 'orders', label: 'Orders' },
            ]}
            activeId="overview"
            onSelect={vi.fn()}
          />
          <SearchInput value="" onChange={vi.fn()} placeholder="Search Orbit" shortcutHint="F2" />
          <BentoGrid columns={2}>
            <BentoCard title="Hourly Volume" highlight="primary">
              <OrbitBarChart data={[{ label: '12 PM', value: 14, formattedValue: '14' }]} />
              <OrbitAreaChart data={[{ label: 'Mon', value: 120 }, { label: 'Tue', value: 180 }]} />
            </BentoCard>
            <BentoCard title="Occupancy" highlight="ember">
              <OrbitDonutChart
                segments={[{ label: 'Occupied', value: 6, color: '#8B5CF6' }]}
                centerValue="6/10"
                centerLabel="Tables"
              />
            </BentoCard>
          </BentoGrid>
          <SideDrawer open={true} onClose={onDrawerClose} title="Order Details Drawer">
            <p>ORD-000015</p>
          </SideDrawer>
          <BottomSheet open={true} onClose={vi.fn()} title="Dish Sheet">
            <p>Select portion</p>
          </BottomSheet>
          <CommandPalette
            open={true}
            onClose={vi.fn()}
            items={[
              { id: 'pos', label: 'Open Manual POS', group: 'Actions', onSelect: onCommand },
            ]}
          />
        </div>
      </ThemeProvider>
    );

    // Theme preset switcher sets Midnight Ocean CSS attribute
    fireEvent.click(screen.getByRole('button', { name: /open theme studio switcher/i }));
    fireEvent.click(screen.getByText('Midnight Ocean'));
    expect(document.documentElement.getAttribute('data-orbit-theme')).toBe('midnight-ocean');

    fireEvent.click(screen.getByRole('tab', { name: 'List' }));
    expect(onSegChange).toHaveBeenCalledWith('list');

    expect(screen.getByText('ORD-000015')).toBeInTheDocument();
    expect(screen.getByText('Select portion')).toBeInTheDocument();
    expect(screen.getByText('6/10')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onCommand).toHaveBeenCalledTimes(1);
  });

  it('renders Day 11 KitchenTicketCard, KitchenLiveTimer, KotPrintPreview, and FoodReadyBoardView', () => {
    const onAdvanceItem = vi.fn();
    const onPrint = vi.fn();
    render(
      <div>
        <KitchenLiveTimer acceptedAt="2026-12-26T00:00:00Z" expectedPrepMinutes={15} isStopped />
        <KitchenTicketCard
          ticket={{
            id: 'kt-1',
            restaurantId: 'rest-1',
            orderId: 'ord-1',
            tableId: 'tbl-1',
            sessionId: 'sess-1',
            stationId: 'st-1',
            ticketNumber: 'KOT-000021',
            orderNumberSnapshot: 'ORD-000014',
            tableLabelSnapshot: 'Table 04',
            floorSectionSnapshot: 'AC Dining',
            stationNameSnapshot: 'Tandoor Station',
            stationColorSnapshot: '#FF7849',
            orderSource: 'CUSTOMER_QR',
            status: 'PREPARING',
            priority: 'URGENT',
            priorityReason: 'Long wait time',
            assignedChefId: null,
            assignedChefName: 'Chef Arjun',
            isFallbackUnassigned: false,
            expectedPrepMinutes: 15,
            acceptedAt: '2026-12-26T00:00:00Z',
            prepStartedAt: '2026-12-26T00:02:00Z',
            readyAt: null,
            completedAt: null,
            cancelledAt: null,
            cancellationReason: null,
            reprintCount: 1,
            lastPrintedAt: '2026-12-26T00:01:00Z',
            version: 2,
            createdAt: '2026-12-26T00:00:00Z',
            updatedAt: '2026-12-26T00:02:00Z',
            items: [
              {
                id: 'kti-1',
                restaurantId: 'rest-1',
                ticketId: 'kt-1',
                orderId: 'ord-1',
                orderItemId: 'oi-1',
                menuItemId: 'mi-1',
                stationId: 'st-1',
                itemNameSnapshot: 'Paneer Tikka',
                variantNameSnapshot: 'Full',
                addonsSummary: [{ groupName: 'Finish', addonName: 'Extra Butter' }],
                allergens: ['DAIRY'],
                allergenNotes: 'Served with mint chutney',
                dietaryTags: ['VEG'],
                specialInstructions: 'Well charred',
                orderedQuantity: 3,
                preparingQuantity: 2,
                readyQuantity: 1,
                cancelledQuantity: 0,
                status: 'PREPARING',
                expectedPrepMinutes: 15,
                startedAt: '2026-12-26T00:02:00Z',
                readyAt: null,
                cancelledAt: null,
                cancellationReason: null,
                updatedBy: null,
                version: 1,
                createdAt: '2026-12-26T00:00:00Z',
                updatedAt: '2026-12-26T00:02:00Z',
              },
            ],
          }}
          canUpdatePrep
          canPrint
          onAdvanceItem={onAdvanceItem}
        />
        <KotPrintPreview
          paperSize="80mm"
          onExecutePrint={onPrint}
          documentData={{
            restaurantName: 'Emerald Spice',
            ticketNumber: 'KOT-000021',
            orderNumber: 'ORD-000014',
            tableLabel: 'Table 04',
            floorSection: 'AC Dining',
            stationName: 'Tandoor Station',
            orderSource: 'CUSTOMER_QR',
            acceptedAt: '2026-12-26T00:00:00Z',
            priority: 'URGENT',
            isReprint: true,
            printSequence: 2,
            paperSize: '80mm',
            items: [
              {
                name: 'Paneer Tikka',
                variant: 'Full',
                quantity: 3,
                addons: ['Extra Butter'],
                allergens: ['DAIRY'],
                specialInstructions: 'Well charred',
              },
            ],
          }}
        />
        <FoodReadyBoardView
          restaurantName="Emerald Spice"
          orders={[
            { orderNumber: 'ORD-000014', status: 'PREPARING', updatedAt: '2026-12-26T00:05:00Z' },
            { orderNumber: 'ORD-000013', status: 'READY', updatedAt: '2026-12-26T00:04:00Z' },
          ]}
        />
      </div>
    );

    expect(screen.getAllByText('KOT-000021').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/\*\*\* REPRINT #2 \*\*\*/)).toBeInTheDocument();
    expect(screen.getByText(/ALLERGEN: DAIRY/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+1 Ready' }));
    expect(onAdvanceItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'kti-1' }), 'READY', 1);
    fireEvent.click(screen.getByRole('button', { name: /Reprint KOT \(80mm\)/i }));
    expect(onPrint).toHaveBeenCalledWith('80mm');
  });

  it('renders Day 12 StaffProfileCard, StaffAvailabilityBadge, FoodDeliveryQueueCard, and ShiftCalendarGrid', () => {
    const onDeliverPartial = vi.fn();
    const onDeliverAll = vi.fn();
    const onQuickAssign = vi.fn();

    render(
      <div>
        <StaffAvailabilityBadge status="AVAILABLE" />
        <StaffProfileCard
          profile={{
            id: 'sp-1',
            restaurantId: 'r-1',
            userId: 'u-1',
            membershipId: 'm-1',
            email: 'aarav@restro.example',
            role: 'WAITER',
            isMembershipActive: true,
            employeeCode: 'WTR-01',
            displayName: 'Aarav Patel',
            phone: '+91 9876543210',
            avatarPath: null,
            department: 'SERVICE',
            jobTitle: 'Senior Waiter',
            joiningDate: '2026-01-01',
            employmentStatus: 'ACTIVE',
            availabilityStatus: 'AVAILABLE',
            availabilityNote: null,
            availabilityUpdatedAt: '2026-12-26T08:00:00Z',
            defaultStationId: null,
            defaultSectionId: null,
            preferredLanguage: 'en',
            version: 1,
            createdAt: '2026-12-26T08:00:00Z',
            updatedAt: '2026-12-26T08:00:00Z',
          }}
          roleLabel="Waiter"
          assignedTablesCount={4}
          currentShiftLabel="Morning 09:00–17:00"
        />
        <FoodDeliveryQueueCard
          item={{
            ticketItemId: 'kti-9',
            ticketId: 'kt-9',
            ticketNumber: 'KOT-000044',
            orderId: 'ord-9',
            orderNumber: 'ORD-000050',
            tableId: 'tbl-4',
            tableDisplayName: 'Table 04',
            stationName: 'Indian Kitchen',
            assignedWaiterId: 'u-1',
            itemName: 'Masala Dosa',
            variantName: 'Ghee Roast',
            specialInstructions: 'Extra sambar',
            allergens: ['Dairy'],
            orderedQuantity: 3,
            readyQuantity: 2,
            servedQuantity: 0,
            pendingDeliveryQuantity: 2,
            readyAt: '2026-12-26T10:15:00Z',
          }}
          onDeliverPartial={onDeliverPartial}
          onDeliverAll={onDeliverAll}
        />
        <ShiftCalendarGrid
          dates={['2026-12-26']}
          profiles={[
            {
              id: 'sp-1',
              restaurantId: 'r-1',
              userId: 'u-1',
              membershipId: 'm-1',
              email: null,
              role: 'WAITER',
              isMembershipActive: true,
              employeeCode: 'WTR-01',
              displayName: 'Aarav Patel',
              phone: null,
              avatarPath: null,
              department: 'SERVICE',
              jobTitle: null,
              joiningDate: null,
              employmentStatus: 'ACTIVE',
              availabilityStatus: 'AVAILABLE',
              availabilityNote: null,
              availabilityUpdatedAt: '2026-12-26T08:00:00Z',
              defaultStationId: null,
              defaultSectionId: null,
              preferredLanguage: 'en',
              version: 1,
              createdAt: '2026-12-26T08:00:00Z',
              updatedAt: '2026-12-26T08:00:00Z',
            },
          ]}
          assignments={[
            {
              id: 'sa-1',
              restaurantId: 'r-1',
              shiftId: 'sh-1',
              shiftName: 'Night Closing',
              startTime: '21:00',
              endTime: '02:00',
              userId: 'u-1',
              shiftDate: '2026-12-26',
              department: 'SERVICE',
              startsAtUtc: '2026-12-26T15:30:00Z',
              endsAtUtc: '2026-12-26T20:30:00Z',
              isOvernight: true,
              plannedBreakMinutes: 30,
              status: 'SCHEDULED',
              notes: null,
              assignedBy: null,
              createdAt: '2026-12-26T08:00:00Z',
              updatedAt: '2026-12-26T08:00:00Z',
            },
          ]}
          canManage
          onQuickAssign={onQuickAssign}
        />
      </div>
    );

    expect(screen.getAllByText('Aarav Patel').length).toBeGreaterThan(0);
    expect(screen.getByText('Night Closing')).toBeInTheDocument();
    expect(screen.getByText('+1d')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+1 Delivered' }));
    expect(onDeliverPartial).toHaveBeenCalledWith(
      expect.objectContaining({ ticketItemId: 'kti-9' }),
      1
    );
    fireEvent.click(screen.getByRole('button', { name: /Confirm Delivered \(2\)/i }));
    expect(onDeliverAll).toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: /Assign shift to Aarav Patel on 2026-12-26/i })
    );
    expect(onQuickAssign).toHaveBeenCalledWith('u-1', '2026-12-26');
  });

  it('renders Day 13 Inventory badges, health bar, ingredient card, recipe costing & batch expiry cards', () => {
    const onQuickMove = vi.fn();
    const onQuarantineToggle = vi.fn();
    render(
      <div>
        <StockHealthBadge currentQuantity={4} lowStockThreshold={5} />
        <BatchStatusBadge status="EXPIRING_SOON" />
        <StockHealthBar currentQuantity={8} reservedQuantity={2} lowStockThreshold={5} maxStockLevel={20} unitCode="kg" />
        <IngredientCard
          item={{
            id: 'ing-1',
            restaurantId: 'rest-1',
            sku: 'TOM-01',
            name: 'Roma Tomatoes',
            categoryId: null,
            itemType: 'INGREDIENT',
            imagePath: null,
            unit: 'kg',
            baseUnitId: null,
            purchaseUnitId: null,
            purchaseUnit: 'kg',
            purchaseToBaseFactor: 1,
            currentQuantity: 8,
            reservedQuantity: 2,
            availableQuantity: 6,
            lowStockThreshold: 5,
            maxStockLevel: 20,
            preferredSupplierId: null,
            defaultLocationId: null,
            trackBatches: true,
            trackExpiry: true,
            expiryWarningDays: 5,
            currentUnitCostPaise: 4500,
            averageCostPaise: 4500,
            lastPurchaseCostPaise: 4500,
            estimatedValuationPaise: 36000,
            notes: null,
            isActive: true,
            deletedAt: null,
            version: 1,
            createdAt: '2026-12-27T00:00:00Z',
            updatedAt: '2026-12-27T00:00:00Z',
          }}
          categoryName="Vegetables"
          canManage
          onQuickMove={onQuickMove}
        />
        <RecipeCostSummaryCard
          menuItemName="Paneer Tikka"
          sellingPricePaise={28000}
          taxRateBps={500}
          costBreakdown={{
            recipeId: 'rec-1',
            yieldQuantity: 1,
            totalBatchCostPaise: 7000,
            costPerServingPaise: 7000,
            lines: [
              {
                inventoryItemId: 'ing-1',
                ingredientName: 'Roma Tomatoes',
                baseUnitCode: 'kg',
                scopeType: 'BASE',
                grossBaseQuantity: 0.2,
                wastageAdjustedBaseQuantity: 0.22,
                unitCostPaise: 4500,
                lineCostPaise: 990,
              },
            ],
          }}
        />
        <BatchExpiryCard
          batch={{
            id: 'bat-1',
            restaurantId: 'rest-1',
            inventoryItemId: 'ing-1',
            locationId: 'loc-1',
            supplierId: null,
            goodsReceiptId: null,
            batchNumber: 'LOT-2026-12',
            manufacturingDate: '2026-12-20',
            receivedDate: '2026-12-21',
            expiryDate: '2026-12-29',
            originalQuantity: 10,
            remainingQuantity: 8,
            reservedQuantity: 0,
            unitCostPaise: 4500,
            status: 'EXPIRING_SOON',
            notes: null,
            version: 1,
            createdAt: '2026-12-21T00:00:00Z',
            updatedAt: '2026-12-21T00:00:00Z',
          }}
          ingredientName="Roma Tomatoes"
          unitCode="kg"
          canManage
          onQuarantineToggle={onQuarantineToggle}
        />
      </div>
    );

    expect(screen.getByText('Low Stock')).toBeInTheDocument();
    expect(screen.getAllByText('Expiring Soon').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Roma Tomatoes').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Ingredient gross margin reflects recipe ingredient cost only/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stock IN/OUT' }));
    expect(onQuickMove).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Quarantine Batch' }));
    expect(onQuarantineToggle).toHaveBeenCalled();
  });

  it('renders Day 14 Billing badges, UPI QR payment card, and Tax Receipt document', () => {
    render(
      <div>
        <InvoiceStatusBadge status="FINALIZED" />
        <SettlementStatusBadge status="UNPAID" />
        <PaymentMethodBadge method="UPI" />
        <PaymentRecordStatusBadge status="AWAITING_VERIFICATION" />
        <RegisterSessionBadge status="OPEN" />
        <RefundStatusBadge status="CONFIRMED" />
        <UpiQrPaymentCard
          payeeName="RestroPilot Bistro"
          upiId="restro@sbi"
          amountPaise={52500}
          transactionRef="RPINV2026120001"
          upiUri="upi://pay?pa=restro@sbi&pn=RestroPilot%20Bistro&am=525.00&cu=INR&tr=RPINV2026120001"
          invoiceNumber="RP/2026-27/000001"
        />
        <ReceiptDocumentView
          restaurantName="RestroPilot Bistro"
          format="80mm"
          invoice={{
            invoiceNumber: 'RP/2026-27/000001',
            status: 'FINALIZED',
            settlementStatus: 'UNPAID',
            billingMode: 'DINE_IN',
            tableLabelSnapshot: 'Table T-04',
            cashierNameSnapshot: 'Meera Cashier',
            customerNameSnapshot: 'Kabir Mehta',
            customerPhoneSnapshot: '+919825011122',
            customerGstinSnapshot: null,
            taxSupplyType: 'INTRA_STATE',
            gstEnabledSnapshot: true,
            taxInclusiveSnapshot: false,
            supplierGstinSnapshot: '24AAACR5055K1Z5',
            supplierLegalNameSnapshot: 'RestroPilot Hospitality LLP',
            supplierAddressSnapshot: 'CG Road, Ahmedabad',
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
            upiUriSnapshot: 'upi://pay?pa=restro@sbi&am=525.00&cu=INR&tr=RPINV2026120001',
            finalizedAt: '2026-12-27T12:00:00Z',
            issuedAt: '2026-12-27T12:00:00Z',
            paidAt: null,
            reprintCount: 1,
            items: [
              {
                id: 'ii-1',
                restaurantId: 'r1',
                invoiceId: 'inv-1',
                orderItemId: null,
                menuItemId: null,
                itemNameSnapshot: 'Paneer Tikka',
                variantNameSnapshot: 'Half',
                addonsSummarySnapshot: [{ groupName: 'Dip', addonName: 'Mint Chutney' }],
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
                createdAt: '2026-12-27T12:00:00Z',
              },
            ],
            taxDetails: [
              {
                id: 'td-1',
                restaurantId: 'r1',
                invoiceId: 'inv-1',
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
          }}
        />
      </div>
    );

    expect(screen.getByText('Finalized')).toBeInTheDocument();
    expect(screen.getByText('Direct UPI Payment QR')).toBeInTheDocument();
    expect(screen.getByText(/Scanning or displaying this QR/i)).toBeInTheDocument();
    expect(screen.getByText(/UNPAID TAX INVOICE — PAYMENT DUE/i)).toBeInTheDocument();
    expect(screen.getByText(/REPRINT #1/i)).toBeInTheDocument();
    expect(screen.getByText(/Paneer Tikka \(Half\)/i)).toBeInTheDocument();
  });
});
