import { describe, expect, it } from 'vitest';
import {
  cn,
  buildCartCustomizationSignature,
  calculateSessionOrderTotals,
  canTransitionOrderStatus,
  computeElapsedMinutes,
  computeKitchenPerformanceMetrics,
  computeShiftUtcWindow,
  computeStaffOperationalMetrics,
  createClientIdempotencyKey,
  deriveKitchenTicketProgress,
  detectMenuScheduleOverlaps,
  doUtcIntervalsOverlap,
  estimateCartTotals,
  evaluateKitchenDelayState,
  formatCurrencyFromPaise,
  formatKitchenClockDuration,
  formatOrderAgeLabel,
  formatWorkedDuration,
  generateBulkTableCodes,
  getAllowedNextOrderStatuses,
  getQrCardDimensionsInches,
  isMenuItemAvailableAt,
  isMenuScheduleActiveAt,
  isRestaurantOpenAt,
  majorUnitsToPaise,
  normalizeCustomerMenuSettings,
  normalizeOrderingSettings,
  normalizeQrCardSettings,
  paiseToMajorInput,
  resolveLocalizedMenuText,
  resolveMenuItemStationPreview,
  revalidateCustomerCart,
  slugify,
  snapToGrid,
  sortKitchenTickets,
  sortWaiterTablesByAssignment,
  validateAndComputeMenuSelectionPrice,
  allocateBatchesFefoFifo,
  buildCsvContent,
  calculateWeightedAverageCostPaise,
  classifyBatchExpiryStatus,
  computeInventoryValuationPaise,
  computeMenuMarginMetrics,
  computeRecipeCostSummary,
  convertInventoryUnit,
} from './index';

describe('@restropilot/utils', () => {
  it('merges conflicting Tailwind classes with cn', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
  });

  it('formats integer paise into currency', () => {
    const formatted = formatCurrencyFromPaise(120000, 'INR', 'en-IN');
    expect(formatted).toContain('1,200.00');
  });

  it('slugifies restaurant names cleanly', () => {
    expect(slugify('  Royal Spice & Grill!  ')).toBe('royal-spice-grill');
  });

  it('evaluates regular, overnight, and special holiday hours in restaurant timezone', () => {
    const weekly = [
      // Monday (0): regular 09:00-22:00
      { dayOfWeek: 0, isOpen: true, intervals: [{ open: '09:00', close: '22:00' }] },
      // Friday (4): overnight 22:00-02:00
      { dayOfWeek: 4, isOpen: true, intervals: [{ open: '22:00', close: '02:00' }] },
      // Saturday (5): closed
      { dayOfWeek: 5, isOpen: false, intervals: [] },
    ];
    const specialHours = [
      { specialDate: '2026-12-21', isClosed: true, intervals: [], reason: 'Staff Offsite' },
    ];

    // Monday 2026-12-14 14:30 IST (09:00 UTC) -> open
    expect(
      isRestaurantOpenAt(weekly, specialHours, 'Asia/Kolkata', new Date('2026-12-14T09:00:00Z'))
    ).toBe(true);

    // Monday 2026-12-14 23:30 IST (18:00 UTC) -> closed
    expect(
      isRestaurantOpenAt(weekly, specialHours, 'Asia/Kolkata', new Date('2026-12-14T18:00:00Z'))
    ).toBe(false);

    // Saturday 2026-12-19 01:00 IST (Friday 19:30 UTC) -> open via Friday overnight interval
    expect(
      isRestaurantOpenAt(weekly, specialHours, 'Asia/Kolkata', new Date('2026-12-18T19:30:00Z'))
    ).toBe(true);

    // Monday 2026-12-21 14:30 IST (09:00 UTC) -> closed due to special holiday override
    expect(
      isRestaurantOpenAt(weekly, specialHours, 'Asia/Kolkata', new Date('2026-12-21T09:00:00Z'))
    ).toBe(false);
  });

  it('converts major units and integer paise without floating-point drift', () => {
    expect(majorUnitsToPaise('19.99')).toBe(1999);
    expect(majorUnitsToPaise(280.5)).toBe(28050);
    expect(paiseToMajorInput(28050)).toBe('280.50');
  });

  it('evaluates standard, overnight, and overlapping menu schedules in restaurant timezone', () => {
    const breakfast = {
      id: 's1',
      name: 'Breakfast',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startTime: '07:00',
      endTime: '11:30',
      isEnabled: true,
    };
    const lateNight = {
      id: 's2',
      name: 'Late Night',
      daysOfWeek: [4], // Friday
      startTime: '22:00',
      endTime: '02:00',
      isEnabled: true,
    };
    const weekendDinner = {
      id: 's3',
      name: 'Weekend Dinner',
      daysOfWeek: [4, 5],
      startTime: '19:00',
      endTime: '23:30',
      isEnabled: true,
    };

    // Monday 2026-12-14 08:30 IST (03:00 UTC) -> Breakfast active
    expect(isMenuScheduleActiveAt(breakfast, 'Asia/Kolkata', new Date('2026-12-14T03:00:00Z'))).toBe(true);
    // Monday 2026-12-14 14:00 IST (08:30 UTC) -> Breakfast inactive
    expect(isMenuScheduleActiveAt(breakfast, 'Asia/Kolkata', new Date('2026-12-14T08:30:00Z'))).toBe(false);

    // Saturday 2026-12-19 01:15 IST (Friday 19:45 UTC) -> Friday overnight Late Night active
    expect(isMenuScheduleActiveAt(lateNight, 'Asia/Kolkata', new Date('2026-12-18T19:45:00Z'))).toBe(true);
    expect(isMenuItemAvailableAt('AVAILABLE', [lateNight], 'Asia/Kolkata', new Date('2026-12-18T19:45:00Z'))).toBe(true);
    expect(isMenuItemAvailableAt('SOLD_OUT', [lateNight], 'Asia/Kolkata', new Date('2026-12-18T19:45:00Z'))).toBe(false);

    const overlaps = detectMenuScheduleOverlaps([breakfast, lateNight, weekendDinner]);
    expect(overlaps).toHaveLength(1);
    expect(overlaps[0]?.sharedDays).toEqual([4]);
  });

  it('validates add-on selection bounds and computes integer pricing accurately', () => {
    const baseInput = {
      basePricePaise: 28000,
      promoPricePaise: 25000,
      selectedVariantPricePaise: 32000,
      addonPricesPaise: [
        { id: 'a1', pricePaise: 5000 },
        { id: 'a2', pricePaise: 3000 },
        { id: 'a3', pricePaise: 0 },
      ],
      groupRules: [
        {
          id: 'g1',
          name: 'Spice Preference',
          isRequired: true,
          minSelections: 1,
          maxSelections: 1,
          addonIds: ['a3'],
        },
        {
          id: 'g2',
          name: 'Extra Toppings',
          isRequired: false,
          minSelections: 0,
          maxSelections: 2,
          addonIds: ['a1', 'a2'],
        },
      ],
    };

    const invalidMissingReq = validateAndComputeMenuSelectionPrice({
      ...baseInput,
      selectedAddonIds: ['a1'],
    });
    expect(invalidMissingReq.valid).toBe(false);
    expect(invalidMissingReq.errors[0]).toContain('Spice Preference');

    const valid = validateAndComputeMenuSelectionPrice({
      ...baseInput,
      selectedAddonIds: ['a3', 'a1', 'a2'],
    });
    expect(valid.valid).toBe(true);
    expect(valid.unitPricePaise).toBe(32000);
    expect(valid.addonsTotalPaise).toBe(8000);
    expect(valid.totalPricePaise).toBe(40000);
  });

  it('generates bulk table identifiers, snaps coordinates, and normalizes QR card configs', () => {
    const codes = generateBulkTableCodes({ prefix: 't', startNumber: 1, endNumber: 20, padWidth: 2 });
    expect(codes).toHaveLength(20);
    expect(codes[0]).toBe('T01');
    expect(codes[19]).toBe('T20');

    expect(snapToGrid(112, 20)).toBe(120);
    expect(snapToGrid(108, 20)).toBe(100);

    expect(getQrCardDimensionsInches('4x6')).toEqual({ widthIn: 4, heightIn: 6 });
    expect(getQrCardDimensionsInches('custom', 5.5, 7)).toEqual({ widthIn: 5.5, heightIn: 7 });

    const hiCard = normalizeQrCardSettings({ preset: 'LUXURY_BLACK_GOLD', language: 'hi' });
    expect(hiCard.preset).toBe('LUXURY_BLACK_GOLD');
    expect(hiCard.language).toBe('hi');
    expect(hiCard.heading).toContain('स्कैन');
    expect(hiCard.backgroundColor).toBe('#18181B');
  });

  it('resolves localized menu fields, revalidates carts for price/availability shifts, and estimates GST cleanly', () => {
    expect(
      resolveLocalizedMenuText(
        'Paneer Tikka',
        { hi: { name: 'पनीर टिक्का' }, gu: { name: '' } },
        'hi',
        'name'
      )
    ).toBe('पनीर टिक्का');
    // Blank Gujarati translation falls back cleanly to restaurant English text
    expect(
      resolveLocalizedMenuText(
        'Paneer Tikka',
        { hi: { name: 'पनीर टिक्का' }, gu: { name: '' } },
        'gu',
        'name'
      )
    ).toBe('Paneer Tikka');

    const cfg = normalizeCustomerMenuSettings({ displayStyle: 'LIST', showWelcomeScreen: false });
    expect(cfg.displayStyle).toBe('LIST');
    expect(cfg.showWelcomeScreen).toBe(false);

    const sigA = buildCartCustomizationSignature({
      menuItemId: 'item-1',
      variantId: 'var-half',
      addonIds: ['ad-2', 'ad-1'],
      instructions: 'Extra crispy',
    });
    const sigB = buildCartCustomizationSignature({
      menuItemId: 'item-1',
      variantId: 'var-half',
      addonIds: ['ad-1', 'ad-2'],
      instructions: ' extra crispy ',
    });
    const sigC = buildCartCustomizationSignature({
      menuItemId: 'item-1',
      variantId: 'var-full',
      addonIds: ['ad-1', 'ad-2'],
      instructions: 'extra crispy',
    });
    expect(sigA).toBe(sigB);
    expect(sigA).not.toBe(sigC);

    const reval = revalidateCustomerCart({
      timezone: 'Asia/Kolkata',
      lines: [
        {
          cartLineId: 'line-price',
          menuItemId: 'item-1',
          itemName: 'Masala Dosa',
          imageUrl: null,
          variantId: null,
          variantName: null,
          addons: [],
          instructions: '',
          quantity: 2,
          unitPricePaise: 15000,
          addonsTotalPaise: 0,
          lineUnitTotalPaise: 15000,
          taxRateBpsOverride: null,
          statusFlag: 'OK',
        },
        {
          cartLineId: 'line-sold',
          menuItemId: 'item-2',
          itemName: 'Kesar Lassi',
          imageUrl: null,
          variantId: null,
          variantName: null,
          addons: [],
          instructions: '',
          quantity: 1,
          unitPricePaise: 9000,
          addonsTotalPaise: 0,
          lineUnitTotalPaise: 9000,
          taxRateBpsOverride: null,
          statusFlag: 'OK',
        },
      ],
      items: [
        {
          id: 'item-1',
          name: 'Masala Dosa',
          basePricePaise: 18000,
          promoPricePaise: null,
          availabilityStatus: 'AVAILABLE',
          taxRateBpsOverride: null,
          scheduleIds: [],
          images: [],
          variants: [],
          addonGroupLinks: [],
        },
        {
          id: 'item-2',
          name: 'Kesar Lassi',
          basePricePaise: 9000,
          promoPricePaise: null,
          availabilityStatus: 'SOLD_OUT',
          taxRateBpsOverride: null,
          scheduleIds: [],
          images: [],
          variants: [],
          addonGroupLinks: [],
        },
      ],
      addonGroups: [],
      schedules: [],
    });

    expect(reval.notices).toHaveLength(2);
    expect(reval.lines[0]?.statusFlag).toBe('PRICE_CHANGED');
    expect(reval.lines[0]?.lineUnitTotalPaise).toBe(18000);
    expect(reval.lines[1]?.statusFlag).toBe('UNAVAILABLE');

    const totals = estimateCartTotals(reval.lines, {
      gstEnabled: true,
      taxRateBps: 500,
      taxInclusive: false,
    });
    expect(totals.activeItemCount).toBe(2);
    expect(totals.subtotalPaise).toBe(36000);
    expect(totals.estimatedTaxPaise).toBe(1800);
    expect(totals.estimatedTotalPaise).toBe(37800);
    expect(totals.hasUnavailableItems).toBe(true);
  });

  it('enforces Day 10 ordering security defaults, state transitions, and session totals', () => {
    const blocked = normalizeOrderingSettings({
      qrOrderingEnabled: true,
      diningAuthPolicy: 'DISABLED',
    });
    expect(blocked.qrOrderingEnabled).toBe(false);
    expect(blocked.diningAuthPolicy).toBe('DISABLED');

    const active = normalizeOrderingSettings(
      {
        qrOrderingEnabled: true,
        diningAuthPolicy: 'STAFF_ACTIVATED_SESSION',
        requireTablePinForSession: true,
        maxQuantityPerItem: 99,
      },
      { dine_in_enabled: true, takeaway_enabled: false, default_prep_minutes: 18 }
    );
    expect(active.qrOrderingEnabled).toBe(true);
    expect(active.diningAuthPolicy).toBe('STAFF_ACTIVATED_SESSION');
    expect(active.requireTablePinForSession).toBe(true);
    expect(active.maxQuantityPerItem).toBe(50); // clamped to policy max
    expect(active.defaultPrepMinutes).toBe(18);

    expect(canTransitionOrderStatus('PENDING', 'ACCEPTED')).toBe(true);
    expect(canTransitionOrderStatus('PENDING', 'REJECTED')).toBe(true);
    expect(canTransitionOrderStatus('PENDING', 'SERVED')).toBe(false);
    expect(canTransitionOrderStatus('SERVED', 'CANCELLED')).toBe(false);
    expect(getAllowedNextOrderStatuses('PREPARING')).toEqual(['READY', 'SERVED', 'CANCELLED']);
    expect(getAllowedNextOrderStatuses('SERVED')).toEqual([]);

    const keyA = createClientIdempotencyKey('cust');
    const keyB = createClientIdempotencyKey('cust');
    expect(keyA.startsWith('cust_')).toBe(true);
    expect(keyA).not.toBe(keyB);

    const now = new Date('2026-12-25T12:15:00Z');
    expect(formatOrderAgeLabel('2026-12-25T12:14:40Z', now)).toBe('Just now');
    expect(formatOrderAgeLabel('2026-12-25T12:03:00Z', now)).toBe('12m ago');

    const sessionTotals = calculateSessionOrderTotals([
      { id: 'o1', status: 'SERVED', subtotalPaise: 40000, estimatedTaxPaise: 2000, totalPaise: 42000 },
      { id: 'o2', status: 'ACCEPTED', subtotalPaise: 20000, estimatedTaxPaise: 1000, totalPaise: 21000 },
      { id: 'o3', status: 'REJECTED', subtotalPaise: 15000, estimatedTaxPaise: 750, totalPaise: 15750 },
      { id: 'o4', status: 'CANCELLED', subtotalPaise: 10000, estimatedTaxPaise: 500, totalPaise: 10500 },
    ]);
    expect(sessionTotals.activeOrderCount).toBe(2);
    expect(sessionTotals.subtotalPaise).toBe(60000);
    expect(sessionTotals.estimatedTaxPaise).toBe(3000);
    expect(sessionTotals.totalPaise).toBe(63000);
    expect(sessionTotals.eligibleOrderIds).toEqual(['o1', 'o2']);
  });

  it('computes Day 11 KDS timers, delay states, sorting, routing precedence, and performance metrics', () => {
    expect(formatKitchenClockDuration(75)).toBe('01:15');
    expect(formatKitchenClockDuration(3665)).toBe('1:01:05');

    const nowMs = new Date('2026-12-26T10:25:00Z').getTime();
    expect(computeElapsedMinutes('2026-12-26T10:10:00Z', nowMs)).toBe(15);
    expect(evaluateKitchenDelayState(8, 15, 12, 20)).toBe('ON_TRACK');
    expect(evaluateKitchenDelayState(13, 15, 12, 20)).toBe('WARNING');
    expect(evaluateKitchenDelayState(21, 15, 12, 20)).toBe('DELAYED');

    const progress = deriveKitchenTicketProgress([
      {
        orderedQuantity: 4,
        preparingQuantity: 1,
        readyQuantity: 2,
        cancelledQuantity: 0,
      },
    ]);
    expect(progress.activeRemaining).toBe(2);
    expect(progress.percentReady).toBe(50);

    const routeRes = resolveMenuItemStationPreview(
      { id: 'mi1', categoryId: 'c1', subcategoryId: null, prepTimeMinutes: 12 },
      [{ id: 'c1', defaultKitchenStationId: 'st-indian' }],
      [],
      [{
        id: 'st-indian',
        name: 'Indian Kitchen',
        colorHex: '#FF7849',
        defaultPrepMinutes: 15,
        isActive: true,
        isDefaultFallback: false,
        deletedAt: null,
      }]
    );
    expect(routeRes.source).toBe('CATEGORY_DEFAULT');
    expect(routeRes.stations[0]?.name).toBe('Indian Kitchen');

    const unassigned = resolveMenuItemStationPreview(
      { id: 'mi-x', categoryId: 'c-none', subcategoryId: null, prepTimeMinutes: 10 },
      [],
      [],
      []
    );
    expect(unassigned.source).toBe('UNASSIGNED_FALLBACK');

    const tickets = sortKitchenTickets(
      [
        {
          id: 'tk-normal',
          stationId: 'st1',
          stationNameSnapshot: 'Indian Kitchen',
          stationColorSnapshot: '#FF7849',
          status: 'READY',
          priority: 'NORMAL',
          expectedPrepMinutes: 15,
          acceptedAt: '2026-12-26T10:00:00Z',
          prepStartedAt: '2026-12-26T10:02:00Z',
          readyAt: '2026-12-26T10:12:00Z',
          completedAt: null,
          items: [
            {
              orderedQuantity: 2,
              preparingQuantity: 0,
              readyQuantity: 2,
              cancelledQuantity: 0,
            },
          ],
        },
        {
          id: 'tk-urgent',
          stationId: 'st1',
          stationNameSnapshot: 'Indian Kitchen',
          stationColorSnapshot: '#FF7849',
          status: 'PREPARING',
          priority: 'URGENT',
          expectedPrepMinutes: 12,
          acceptedAt: '2026-12-26T10:08:00Z',
          prepStartedAt: '2026-12-26T10:09:00Z',
          readyAt: null,
          completedAt: null,
          items: [],
        },
      ],
      'PRIORITY_OLDEST'
    );
    expect(tickets[0]?.id).toBe('tk-urgent');

    const metrics = computeKitchenPerformanceMetrics(tickets, { nowMs });
    expect(metrics.completedTickets).toBe(1);
    expect(metrics.activeTickets).toBe(1);
    expect(metrics.avgAcceptanceToReadyMinutes).toBe(12);
    expect(metrics.avgActivePrepMinutes).toBe(10);
    expect(metrics.completedItemUnits).toBe(2);
    expect(metrics.delayedTickets).toBe(1);
  });

  it('computes overnight shift UTC windows, detects shift overlaps, and calculates staff metrics', () => {
    const overnight = computeShiftUtcWindow({
      shiftDateYmd: '2026-12-26',
      startTimeHHMM: '21:00',
      endTimeHHMM: '02:00',
      timezone: 'Asia/Kolkata',
    });
    expect(overnight.isOvernight).toBe(true);
    expect(new Date(overnight.endsAtUtc).getTime()).toBeGreaterThan(
      new Date(overnight.startsAtUtc).getTime()
    );
    expect(
      Math.round(
        (new Date(overnight.endsAtUtc).getTime() - new Date(overnight.startsAtUtc).getTime()) /
          3_600_000
      )
    ).toBe(5);

    const conflict = computeShiftUtcWindow({
      shiftDateYmd: '2026-12-27',
      startTimeHHMM: '01:00',
      endTimeHHMM: '06:00',
      timezone: 'Asia/Kolkata',
    });
    expect(
      doUtcIntervalsOverlap(
        overnight.startsAtUtc,
        overnight.endsAtUtc,
        conflict.startsAtUtc,
        conflict.endsAtUtc
      )
    ).toBe(true);

    expect(formatWorkedDuration(510)).toBe('8h 30m');

    const rows = computeStaffOperationalMetrics({
      members: [{ userId: 'u1', displayName: 'Aarav', role: 'WAITER', department: 'SERVICE' }],
      orders: [
        { id: 'o1', placedBy: 'u1', acceptedBy: 'm1', createdAt: '2026-12-26T10:00:00Z' },
      ],
      serviceRequests: [
        {
          id: 'r1',
          assignedStaffId: 'u1',
          acknowledgedBy: 'u1',
          acknowledgedAt: '2026-12-26T10:03:00Z',
          resolvedBy: 'u1',
          resolvedAt: '2026-12-26T10:08:00Z',
          createdAt: '2026-12-26T10:00:00Z',
        },
      ],
      attendance: [
        {
          userId: 'u1',
          totalWorkedMinutes: 480,
          checkInAt: '2026-12-26T08:00:00Z',
          checkOutAt: '2026-12-26T16:30:00Z',
        },
      ],
      activityLogs: [
        {
          userId: 'u1',
          actorUserId: 'u1',
          activityType: 'FOOD_DELIVERY_CONFIRMED',
          createdAt: '2026-12-26T10:15:00Z',
        },
      ],
      tableAssignments: [{ userId: 'u1', isActive: true }],
    });
    expect(rows[0]).toMatchObject({
      ordersHandledCount: 1,
      requestsResolvedCount: 1,
      avgRequestAckMinutes: 3,
      avgRequestResolutionMinutes: 8,
      foodDeliveriesConfirmedCount: 1,
      totalWorkedMinutes: 480,
      assignedTableCount: 1,
    });

    const sorted = sortWaiterTablesByAssignment(
      [
        { id: 't2', displayName: 'Table 02' },
        { id: 't1', displayName: 'Table 01' },
      ],
      new Set(['t2'])
    );
    expect(sorted[0]?.id).toBe('t2');
  });

  it('converts compatible units safely and blocks weight-to-volume without custom conversion', () => {
    const kg = {
      id: 'u-kg',
      code: 'kg',
      unitFamily: 'WEIGHT' as const,
      conversionFactorToBase: 1000,
    };
    const g = {
      id: 'u-g',
      code: 'g',
      unitFamily: 'WEIGHT' as const,
      conversionFactorToBase: 1,
    };
    const ml = {
      id: 'u-ml',
      code: 'ml',
      unitFamily: 'VOLUME' as const,
      conversionFactorToBase: 1,
    };
    const box = {
      id: 'u-box',
      code: 'box',
      unitFamily: 'COUNT' as const,
      conversionFactorToBase: 1,
    };

    const kgToG = convertInventoryUnit({ quantity: 2.5, fromUnit: kg, toUnit: g });
    expect(kgToG.ok).toBe(true);
    expect(kgToG.convertedQuantity).toBe(2500);

    const blocked = convertInventoryUnit({ quantity: 1, fromUnit: kg, toUnit: ml });
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain('Incompatible unit conversion');

    const custom = convertInventoryUnit({
      quantity: 2,
      fromUnit: box,
      toUnit: g,
      itemConversions: [
        {
          fromUnitId: 'u-box',
          toUnitId: 'u-g',
          factor: 500,
        },
      ],
    });
    expect(custom.ok).toBe(true);
    expect(custom.convertedQuantity).toBe(1000);
  });

  it('computes weighted-average cost, recipe cost without double-counting variants, and gross margin', () => {
    const nextAvg = calculateWeightedAverageCostPaise({
      currentQuantity: 1000,
      currentAverageCostPaise: 50,
      receivedQuantity: 1000,
      receivedUnitCostPaise: 70,
    });
    expect(nextAvg).toBe(60);

    const items = new Map([
      [
        'ing-paneer',
        {
          id: 'ing-paneer',
          name: 'Paneer',
          unit: 'g',
          averageCostPaise: 40,
          currentUnitCostPaise: 40,
        },
      ],
      [
        'ing-cheese',
        {
          id: 'ing-cheese',
          name: 'Cheese',
          unit: 'g',
          averageCostPaise: 80,
          currentUnitCostPaise: 80,
        },
      ],
    ]);

    const breakdown = computeRecipeCostSummary({
      recipe: {
        id: 'rec-1',
        yieldQuantity: 1,
        ingredients: [
          {
            inventoryItemId: 'ing-paneer',
            scopeType: 'BASE',
            variantId: null,
            addonId: null,
            overrideMode: 'ADD',
            replacesInventoryItemId: null,
            quantity: 100,
            unitCode: 'g',
            conversionFactorToBase: 1,
            wastageFactorPct: 10,
          },
          {
            inventoryItemId: 'ing-paneer',
            scopeType: 'VARIANT',
            variantId: 'var-large',
            addonId: null,
            overrideMode: 'REPLACE_BASE_INGREDIENT',
            replacesInventoryItemId: 'ing-paneer',
            quantity: 200,
            unitCode: 'g',
            conversionFactorToBase: 1,
            wastageFactorPct: 0,
          },
          {
            inventoryItemId: 'ing-cheese',
            scopeType: 'ADDON',
            variantId: null,
            addonId: 'add-cheese',
            overrideMode: 'ADD',
            replacesInventoryItemId: null,
            quantity: 25,
            unitCode: 'g',
            conversionFactorToBase: 1,
            wastageFactorPct: 0,
          },
        ],
      },
      inventoryItemsById: items,
      selectedVariantId: 'var-large',
      selectedAddonIds: ['add-cheese'],
    });
    expect(breakdown.totalBatchCostPaise).toBe(10000);
    expect(breakdown.costPerServingPaise).toBe(10000);

    const margin = computeMenuMarginMetrics({
      sellingPricePaise: 30000,
      ingredientCostPaise: 10000,
    });
    expect(margin.ingredientGrossMarginPaise).toBe(20000);
    expect(margin.foodCostPct).toBe(33.33);
    expect(margin.ingredientGrossMarginPct).toBe(66.67);
  });

  it('never allocates expired or quarantined batches in FEFO simulation and sanitizes CSV cells', () => {
    const today = new Date('2026-12-26T10:00:00Z');
    expect(
      classifyBatchExpiryStatus({
        remainingQuantity: 100,
        currentStatus: 'AVAILABLE',
        expiryDate: '2026-12-25',
        referenceDate: today,
      })
    ).toBe('EXPIRED');

    const alloc = allocateBatchesFefoFifo({
      method: 'FEFO',
      requiredQuantity: 120,
      referenceDate: today,
      batches: [
        {
          id: 'b-expired',
          batchNumber: 'EXP-1',
          remainingQuantity: 500,
          reservedQuantity: 0,
          unitCostPaise: 10,
          status: 'EXPIRED',
          expiryDate: '2026-12-24',
          receivedDate: '2026-12-01',
          createdAt: '2026-12-01T00:00:00Z',
        },
        {
          id: 'b-quarantined',
          batchNumber: 'Q-1',
          remainingQuantity: 500,
          reservedQuantity: 0,
          unitCostPaise: 10,
          status: 'QUARANTINED',
          expiryDate: '2026-12-28',
          receivedDate: '2026-12-10',
          createdAt: '2026-12-10T00:00:00Z',
        },
        {
          id: 'b-good-sooner',
          batchNumber: 'OK-1',
          remainingQuantity: 80,
          reservedQuantity: 0,
          unitCostPaise: 12,
          status: 'EXPIRING_SOON',
          expiryDate: '2026-12-29',
          receivedDate: '2026-12-15',
          createdAt: '2026-12-15T00:00:00Z',
        },
        {
          id: 'b-good-later',
          batchNumber: 'OK-2',
          remainingQuantity: 100,
          reservedQuantity: 0,
          unitCostPaise: 15,
          status: 'AVAILABLE',
          expiryDate: '2027-01-15',
          receivedDate: '2026-12-20',
          createdAt: '2026-12-20T00:00:00Z',
        },
      ],
    });

    expect(alloc.allocations.map((a) => a.batchId)).toEqual(['b-good-sooner', 'b-good-later']);
    expect(alloc.totalAllocated).toBe(120);
    expect(alloc.shortageQuantity).toBe(0);

    expect(
      computeInventoryValuationPaise([
        { currentQuantity: 500, averageCostPaise: 20, currentUnitCostPaise: 25, deletedAt: null },
      ])
    ).toBe(10000);

    const csv = buildCsvContent({
      headers: ['Item', 'Note'],
      rows: [['=CMD()', 'Normal, "quoted"']],
    });
    expect(csv).toContain("'=CMD(),\"Normal, \"\"quoted\"\"\"");
  });
});
