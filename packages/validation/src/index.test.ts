import { describe, expect, it } from 'vitest';
import {
  bulkCreateTablesFormSchema,
  businessProfileSchema,
  createRestaurantInputSchema,
  customerMenuSettingsSchema,
  customerServiceRequestInputSchema,
  customerSpecialInstructionSchema,
  invoiceSettingsSchema,
  kitchenItemAdvanceSchema,
  kitchenPriorityUpdateSchema,
  kitchenSettingsFormSchema,
  kitchenStationFormSchema,
  manageRestaurantStatusSchema,
  menuAddonGroupFormSchema,
  menuCategoryFormSchema,
  menuItemFormSchema,
  menuScheduleFormSchema,
  menuTranslationsMapSchema,
  openTableSessionSchema,
  orderStatusSchema,
  orderingPolicySettingsSchema,
  paymentMethodSchema,
  qrCardSettingsSchema,
  registerRestaurantSchema,
  restaurantFloorFormSchema,
  restaurantSectionFormSchema,
  restaurantTableFormSchema,
  staffAttendanceCorrectionSchema,
  staffInvitationSchema,
  staffProfileFormSchema,
  staffShiftAssignmentSchema,
  staffShiftTemplateSchema,
  staffTableAssignmentSchema,
  submitManualOrderSchema,
  subscriptionPlanFormSchema,
  taxSettingsSchema,
  transitionOrderStatusSchema,
  validateIntervalsNoOverlap,
  validateMenuImageFile,
  goodsReceiptFormSchema,
  inventoryItemConversionSchema,
  inventoryItemFormSchema,
  inventorySettingsFormSchema,
  purchaseOrderFormSchema,
  recipeFormSchema,
  stockTransferSchema,
  validateInventoryImageFile,
  wastageFormSchema,
  billingSettingsFormSchema,
  closeCashRegisterSessionSchema,
  confirmInvoicePaymentSchema,
  customerDirectoryFormSchema,
  openCashRegisterSessionSchema,
  paymentSettingsFormSchema,
  posOrderSubmitSchema,
  prepareOrFinalizeInvoiceSchema,
  receiptTemplateFormSchema,
  recordCashMovementSchema,
  recordRefundRequestSchema,
  voidInvoiceSchema,
} from './index';

describe('@restropilot/validation', () => {
  it('validates restaurant creation input', () => {
    const parsed = createRestaurantInputSchema.parse({
      name: 'Royal Spice',
      slug: 'royal-spice',
    });
    expect(parsed.currency).toBe('INR');
    expect(parsed.timezone).toBe('Asia/Kolkata');
  });

  it('rejects invalid slugs', () => {
    expect(() =>
      createRestaurantInputSchema.parse({
        name: 'Royal Spice',
        slug: 'Royal Spice!',
      })
    ).toThrow();
  });

  it('validates order status and payment method enums', () => {
    expect(orderStatusSchema.parse('PREPARING')).toBe('PREPARING');
    expect(paymentMethodSchema.parse('UPI')).toBe('UPI');
  });

  it('normalizes email and slug in registerRestaurantSchema', () => {
    const parsed = registerRestaurantSchema.parse({
      idempotencyKey: 'idem-12345678',
      name: 'Emerald Spice',
      slug: 'emerald-spice',
      businessType: 'RESTAURANT',
      contactName: 'Rohan Patel',
      contactEmail: 'Rohan@Example.COM',
      contactPhone: '+919876543210',
      addressLine: '12 MG Road',
      city: 'Ahmedabad',
      state: 'Gujarat',
      postalCode: '380001',
      adminName: 'Rohan Patel',
      adminEmail: 'Admin@Example.COM',
      planCode: 'starter',
      trialDays: 14,
    });
    expect(parsed.contactEmail).toBe('rohan@example.com');
    expect(parsed.adminEmail).toBe('admin@example.com');
    expect(parsed.planCode).toBe('STARTER');
  });

  it('requires a reason when suspending or archiving a restaurant', () => {
    expect(() =>
      manageRestaurantStatusSchema.parse({
        restaurantId: '11111111-1111-4111-8111-111111111111',
        status: 'SUSPENDED',
      })
    ).toThrow();

    expect(
      manageRestaurantStatusSchema.parse({
        restaurantId: '11111111-1111-4111-8111-111111111111',
        status: 'SUSPENDED',
        reason: 'Payment overdue',
      }).status
    ).toBe('SUSPENDED');
  });

  it('validates subscription plan integer paise and nullable limits', () => {
    const plan = subscriptionPlanFormSchema.parse({
      planCode: 'enterprise',
      name: 'Enterprise',
      pricePaise: 0,
      maxTables: null,
      maxStaff: null,
    });
    expect(plan.planCode).toBe('ENTERPRISE');
    expect(plan.maxTables).toBeNull();
  });

  it('validates businessProfileSchema and rejects invalid GSTIN', () => {
    const valid = businessProfileSchema.parse({
      name: 'Emerald Kitchen',
      businessType: 'RESTAURANT',
      contactName: 'Aarav Shah',
      contactEmail: 'Aarav@Example.com',
      contactPhone: '+919876543210',
      addressLine: '100 CG Road',
      city: 'Ahmedabad',
      state: 'Gujarat',
      postalCode: '380009',
      country: 'India',
      gstin: '24aabcu9603r1zm',
    });
    expect(valid.contactEmail).toBe('aarav@example.com');
    expect(valid.gstin).toBe('24AABCU9603R1ZM');

    expect(() =>
      businessProfileSchema.parse({
        name: 'Emerald Kitchen',
        businessType: 'RESTAURANT',
        contactName: 'Aarav Shah',
        contactEmail: 'aarav@example.com',
        contactPhone: '+919876543210',
        addressLine: '100 CG Road',
        city: 'Ahmedabad',
        state: 'Gujarat',
        postalCode: '380009',
        country: 'India',
        gstin: 'INVALID-GSTIN',
      })
    ).toThrow();
  });

  it('detects overlapping intervals in validateIntervalsNoOverlap', () => {
    expect(
      validateIntervalsNoOverlap([
        { open: '09:00', close: '14:00' },
        { open: '17:00', close: '23:00' },
      ])
    ).toBe(true);

    expect(
      validateIntervalsNoOverlap([
        { open: '09:00', close: '15:00' },
        { open: '14:00', close: '22:00' },
      ])
    ).toBe(false);
  });

  it('validates taxSettingsSchema and invoiceSettingsSchema', () => {
    const tax = taxSettingsSchema.parse({
      gstEnabled: true,
      gstin: '24AABCU9603R1ZM',
      gstLegalName: 'Emerald Hospitality Pvt Ltd',
      gstRegisteredAddress: '100 CG Road, Ahmedabad',
      taxRateBps: 500,
      serviceChargeBps: 0,
      taxInclusive: false,
    });
    expect(tax.taxRateBps).toBe(500);

    const invoice = invoiceSettingsSchema.parse({
      invoicePrefix: 'rp-2026',
      paperSize: '80mm',
      showLogoOnReceipt: true,
      showContactOnReceipt: true,
      showTaxOnReceipt: true,
      a4InvoiceEnabled: false,
    });
    expect(invoice.invoicePrefix).toBe('RP-2026');
  });

  it('validates menu categories and rejects self-parent hierarchies', () => {
    const valid = menuCategoryFormSchema.parse({
      name: 'Gujarati Thali',
      slug: 'gujarati-thali',
      sortOrder: 1,
    });
    expect(valid.isActive).toBe(true);

    expect(() =>
      menuCategoryFormSchema.parse({
        id: '11111111-1111-4111-8111-111111111101',
        name: 'Self Parent',
        parentCategoryId: '11111111-1111-4111-8111-111111111101',
      })
    ).toThrow();
  });

  it('validates menu item prices, dietary tag compatibility, and variant uniqueness', () => {
    const validItem = menuItemFormSchema.parse({
      categoryId: '11111111-1111-4111-8111-111111111101',
      name: 'Kathiyawadi Thali',
      slug: 'kathiyawadi-thali',
      basePricePaise: 32000,
      promoPricePaise: 28000,
      dietaryTags: ['VEG', 'JAIN'],
      variants: [
        { name: 'Mini', pricePaise: 24000 },
        { name: 'Full', pricePaise: 32000 },
      ],
    });
    expect(validItem.variants).toHaveLength(2);

    // Promo >= base price rejected
    expect(() =>
      menuItemFormSchema.parse({
        categoryId: '11111111-1111-4111-8111-111111111101',
        name: 'Bad Promo',
        basePricePaise: 20000,
        promoPricePaise: 20000,
        dietaryTags: ['VEG'],
      })
    ).toThrow();

    // Incompatible dietary tags rejected
    expect(() =>
      menuItemFormSchema.parse({
        categoryId: '11111111-1111-4111-8111-111111111101',
        name: 'Bad Diet',
        basePricePaise: 20000,
        dietaryTags: ['NON_VEG', 'JAIN'],
      })
    ).toThrow();

    // Duplicate variant names rejected
    expect(() =>
      menuItemFormSchema.parse({
        categoryId: '11111111-1111-4111-8111-111111111101',
        name: 'Dup Variants',
        basePricePaise: 20000,
        dietaryTags: ['VEG'],
        variants: [
          { name: 'Regular', pricePaise: 20000 },
          { name: 'regular', pricePaise: 25000 },
        ],
      })
    ).toThrow();
  });

  it('validates add-on groups, schedules, and food image uploads', () => {
    expect(() =>
      menuAddonGroupFormSchema.parse({
        name: 'Required Empty',
        isRequired: true,
        minSelections: 1,
        maxSelections: 2,
        addons: [],
      })
    ).toThrow();

    const sched = menuScheduleFormSchema.parse({
      name: 'Late Night',
      scheduleType: 'CUSTOM',
      daysOfWeek: [4, 5],
      startTime: '22:00',
      endTime: '02:00',
    });
    expect(sched.endTime).toBe('02:00');

    expect(() =>
      menuScheduleFormSchema.parse({
        name: 'Zero Window',
        daysOfWeek: [0],
        startTime: '09:00',
        endTime: '09:00',
      })
    ).toThrow();

    expect(validateMenuImageFile({ type: 'image/webp', size: 1024 * 500 }).valid).toBe(true);
    expect(validateMenuImageFile({ type: 'image/svg+xml', size: 1024 }).valid).toBe(false);
    expect(validateMenuImageFile({ type: 'image/png', size: 6 * 1024 * 1024 }).valid).toBe(false);
  });

  it('validates floors, sections, tables, bulk creation bounds, and QR card presets', () => {
    const floor = restaurantFloorFormSchema.parse({ name: 'Rooftop Lounge', gridSize: 20 });
    expect(floor.canvasWidth).toBe(1200);

    const section = restaurantSectionFormSchema.parse({
      floorId: '11111111-1111-4111-8111-111111111111',
      name: 'VIP Lounge',
      colorHex: '#D97706',
    });
    expect(section.colorHex).toBe('#D97706');

    expect(() =>
      restaurantTableFormSchema.parse({
        floorId: '11111111-1111-4111-8111-111111111111',
        tableCode: 'T01',
        displayName: 'Table 01',
        capacity: 0,
      })
    ).toThrow();

    expect(() =>
      bulkCreateTablesFormSchema.parse({
        floorId: '11111111-1111-4111-8111-111111111111',
        prefix: 'T',
        startNumber: 20,
        endNumber: 5,
      })
    ).toThrow();

    expect(() =>
      bulkCreateTablesFormSchema.parse({
        floorId: '11111111-1111-4111-8111-111111111111',
        prefix: 'T',
        startNumber: 1,
        endNumber: 65,
      })
    ).toThrow();

    const bulkValid = bulkCreateTablesFormSchema.parse({
      floorId: '11111111-1111-4111-8111-111111111111',
      prefix: 'T',
      startNumber: 1,
      endNumber: 20,
      capacity: 4,
    });
    expect(bulkValid.endNumber).toBe(20);

    expect(() =>
      qrCardSettingsSchema.parse({
        preset: 'MODERN_EMERALD',
        language: 'gu',
        heading: 'સ્કેન કરો',
        instruction: 'મેનૂ જોવા માટે સ્કેન કરો',
        primaryColor: 'not-a-hex',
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
      })
    ).toThrow();
  });

  it('validates Day 9 customer menu settings, translation maps, and instructions', () => {
    const valid = customerMenuSettingsSchema.parse({
      isPublicMenuEnabled: true,
      showWelcomeScreen: true,
      welcomeMessage: 'Warm welcome to our kitchen',
      defaultLanguage: 'gu',
      supportedLanguages: ['en', 'gu'],
      displayStyle: 'LIST',
      promotionalBannerEnabled: true,
      promotionalBannerText: 'Special Gujarati Thali Lunch',
    });
    expect(valid.defaultLanguage).toBe('gu');
    expect(valid.displayStyle).toBe('LIST');

    expect(() =>
      customerMenuSettingsSchema.parse({ supportedLanguages: [] })
    ).toThrow();

    const trans = menuTranslationsMapSchema.parse({
      hi: { name: 'दाल मखनी', description: 'धीमी आंच पर पकी दाल' },
    });
    expect(trans.hi?.name).toBe('दाल मखनी');

    expect(() => customerSpecialInstructionSchema.parse('a'.repeat(250))).toThrow();
  });

  it('validates Day 10 ordering policies, table sessions, manual orders, and transitions', () => {
    const basePolicy = {
      dineInEnabled: true,
      takeawayEnabled: false,
      qrOrderingEnabled: false,
      diningAuthPolicy: 'DISABLED' as const,
      requireWaiterApproval: true,
      requireTablePinForSession: false,
      sessionCredentialTtlMinutes: 120,
      allowAdditionalOrders: true,
      customerCancelWindowMinutes: 5,
      customerCanCancelAccepted: false,
      maxQuantityPerItem: 20,
      maxItemsPerOrder: 40,
      allowSpecialInstructions: true,
      allowCallWaiter: true,
      allowBillRequest: true,
      requireCancelApproval: true,
      defaultPrepMinutes: 15,
      showPrepTimeEstimates: true,
      soundAlertNewOrder: true,
    };

    expect(() =>
      orderingPolicySettingsSchema.parse({
        ...basePolicy,
        qrOrderingEnabled: true,
        diningAuthPolicy: 'DISABLED',
      })
    ).toThrow(/dining authorization policy/i);

    const validPolicy = orderingPolicySettingsSchema.parse({
      ...basePolicy,
      qrOrderingEnabled: true,
      diningAuthPolicy: 'STAFF_ACTIVATED_SESSION',
      requireTablePinForSession: true,
    });
    expect(validPolicy.diningAuthPolicy).toBe('STAFF_ACTIVATED_SESSION');

    const validSession = openTableSessionSchema.parse({
      tableId: '11111111-1111-4111-8111-111111111111',
      guestCount: 4,
      pin: '4821',
    });
    expect(validSession.pin).toBe('4821');
    expect(() =>
      openTableSessionSchema.parse({
        tableId: '11111111-1111-4111-8111-111111111111',
        guestCount: 4,
        pin: '12ab',
      })
    ).toThrow();

    expect(() =>
      transitionOrderStatusSchema.parse({
        orderId: '22222222-2222-4222-8222-222222222222',
        toStatus: 'REJECTED',
        reason: 'no',
      })
    ).toThrow();

    const validPrepare = transitionOrderStatusSchema.parse({
      orderId: '22222222-2222-4222-8222-222222222222',
      toStatus: 'PREPARING',
      expectedVersion: 1,
    });
    expect(validPrepare.toStatus).toBe('PREPARING');

    const manualOrder = submitManualOrderSchema.parse({
      tableId: '11111111-1111-4111-8111-111111111111',
      guestCount: 3,
      items: [
        {
          menuItemId: '33333333-3333-4333-8333-333333333333',
          variantId: null,
          addonIds: [],
          quantity: 2,
          specialInstructions: 'Less spicy',
        },
      ],
      idempotencyKey: 'manual_order_test_001',
    });
    expect(manualOrder.items).toHaveLength(1);

    expect(
      customerServiceRequestInputSchema.parse({
        requestType: 'REQUEST_BILL',
        notes: 'Table 4 summary',
      }).requestType
    ).toBe('REQUEST_BILL');
  });

  it('validates Day 11 kitchen stations, priority escalation reasons, item quantity advance, and settings thresholds', () => {
    const station = kitchenStationFormSchema.parse({
      name: 'Tandoor Station',
      code: 'tandoor-01',
      colorHex: '#FF7849',
      defaultPrepMinutes: 18,
    });
    expect(station.code).toBe('TANDOOR-01');

    expect(() =>
      kitchenPriorityUpdateSchema.parse({
        ticketId: '11111111-1111-4111-8111-111111111111',
        priority: 'URGENT',
        reason: 'x',
      })
    ).toThrow();

    expect(
      kitchenPriorityUpdateSchema.parse({
        ticketId: '11111111-1111-4111-8111-111111111111',
        priority: 'HIGH',
        reason: 'Extended wait time check',
      }).priority
    ).toBe('HIGH');

    expect(() =>
      kitchenSettingsFormSchema.parse({
        delayWarningMinutes: 20,
        urgentDelayMinutes: 15,
      })
    ).toThrow();

    expect(
      kitchenItemAdvanceSchema.parse({
        ticketItemId: '22222222-2222-4222-8222-222222222222',
        targetStatus: 'READY',
        deltaQuantity: 2,
      }).deltaQuantity
    ).toBe(2);
  });

  it('validates Day 12 staff invitations, role boundaries, shifts, tables, and attendance corrections', () => {
    // Reject SUPER_ADMIN invitation attempt cleanly
    expect(() =>
      staffInvitationSchema.parse({
        email: 'rogue@example.com',
        recipientName: 'Rogue User',
        intendedRole: 'SUPER_ADMIN',
      })
    ).toThrow();

    const validInvite = staffInvitationSchema.parse({
      email: 'waiter@emerald.example',
      recipientName: 'Aarav Waiter',
      intendedRole: 'WAITER',
      department: 'SERVICE',
      employeeCodeDraft: 'emp-09',
    });
    expect(validInvite.employeeCodeDraft).toBe('EMP-09');

    const profile = staffProfileFormSchema.parse({
      displayName: 'Priya Chef',
      employeeCode: 'chf-12',
      department: 'KITCHEN',
      employmentStatus: 'ACTIVE',
    });
    expect(profile.employeeCode).toBe('CHF-12');

    expect(() =>
      staffShiftTemplateSchema.parse({
        shiftName: 'Bad Zero Shift',
        startTime: '09:00',
        endTime: '09:00',
        daysOfWeek: [1],
      })
    ).toThrow();

    expect(() =>
      staffAttendanceCorrectionSchema.parse({
        attendanceId: '11111111-1111-4111-8111-111111111111',
        checkInAt: '2026-12-26T10:00:00.000Z',
        checkOutAt: '2026-12-26T09:00:00.000Z',
        breakMinutes: 15,
        reason: 'Valid reason here',
      })
    ).toThrow();

    expect(
      staffTableAssignmentSchema.parse({
        tableIds: ['11111111-1111-4111-8111-111111111111'],
        waiterUserId: null,
      }).assignmentRole
    ).toBe('PRIMARY');
    expect(
      staffShiftAssignmentSchema.parse({
        shiftId: '11111111-1111-4111-8111-111111111111',
        userId: '22222222-2222-4222-8222-222222222222',
        shiftDate: '2026-12-26',
      }).shiftDate
    ).toBe('2026-12-26');
  });

  it('validates Day 13 inventory, conversion, PO, GRN, recipe, transfer, wastage, and settings schemas', () => {
    const item = inventoryItemFormSchema.parse({
      name: 'Fresh Paneer',
      sku: 'ing-pan-01',
      unit: 'g',
      openingQuantity: 2000,
      lowStockThreshold: 500,
      maxStockLevel: 5000,
      currentUnitCostPaise: 42,
    });
    expect(item.sku).toBe('ING-PAN-01');

    expect(() =>
      inventoryItemConversionSchema.parse({
        inventoryItemId: '11111111-1111-4111-8111-111111111111',
        fromUnitId: '22222222-2222-4222-8222-222222222222',
        toUnitId: '22222222-2222-4222-8222-222222222222',
        factor: 1000,
      })
    ).toThrow();

    expect(() =>
      stockTransferSchema.parse({
        inventoryItemId: '11111111-1111-4111-8111-111111111111',
        fromLocationId: '33333333-3333-4333-8333-333333333333',
        toLocationId: '33333333-3333-4333-8333-333333333333',
        quantity: 10,
      })
    ).toThrow();

    const po = purchaseOrderFormSchema.parse({
      supplierId: '11111111-1111-4111-8111-111111111111',
      items: [
        {
          inventoryItemId: '22222222-2222-4222-8222-222222222222',
          orderedQuantity: 10,
          purchaseUnitCode: 'kg',
          unitCostPaise: 32000,
        },
      ],
    });
    expect(po.action).toBe('SAVE_DRAFT');

    expect(() =>
      goodsReceiptFormSchema.parse({
        purchaseOrderId: '11111111-1111-4111-8111-111111111111',
        items: [
          {
            purchaseOrderItemId: '22222222-2222-4222-8222-222222222222',
            receivedQuantity: 5,
            manufacturingDate: '2026-12-20',
            expiryDate: '2026-12-10',
          },
        ],
      })
    ).toThrow();

    const recipe = recipeFormSchema.parse({
      menuItemId: '11111111-1111-4111-8111-111111111111',
      recipeName: 'Paneer Tikka',
      ingredients: [
        {
          inventoryItemId: '22222222-2222-4222-8222-222222222222',
          scopeType: 'BASE',
          quantity: 150,
        },
      ],
    });
    expect(recipe.yieldQuantity).toBe(1);

    expect(
      wastageFormSchema.parse({
        inventoryItemId: '11111111-1111-4111-8111-111111111111',
        quantity: 200,
        reason: 'SPOILAGE',
      }).alreadyConsumedInPrep
    ).toBe(false);

    expect(inventorySettingsFormSchema.parse({}).consumptionTrigger).toBe('ON_PREP_START');
    expect(validateInventoryImageFile({ type: 'image/webp', size: 102400 }).valid).toBe(true);
    expect(validateInventoryImageFile({ type: 'image/gif', size: 1024 }).valid).toBe(false);
  });

  it('validates Day 14 POS, GST invoice, UPI payment, register, refund, and settings schemas', () => {
    expect(() =>
      posOrderSubmitSchema.parse({
        restaurantId: '11111111-1111-4111-8111-111111111111',
        billingMode: 'DINE_IN',
        items: [{ menuItemId: '22222222-2222-4222-8222-222222222222', quantity: 1 }],
      })
    ).toThrow();

    const counterPos = posOrderSubmitSchema.parse({
      restaurantId: '11111111-1111-4111-8111-111111111111',
      billingMode: 'COUNTER',
      items: [{ menuItemId: '22222222-2222-4222-8222-222222222222', quantity: 2 }],
    });
    expect(counterPos.billingMode).toBe('COUNTER');

    expect(() =>
      confirmInvoicePaymentSchema.parse({
        restaurantId: '11111111-1111-4111-8111-111111111111',
        invoiceId: '22222222-2222-4222-8222-222222222222',
        method: 'UPI',
        amountPaise: 50000,
      })
    ).toThrow();

    expect(() =>
      confirmInvoicePaymentSchema.parse({
        restaurantId: '11111111-1111-4111-8111-111111111111',
        invoiceId: '22222222-2222-4222-8222-222222222222',
        method: 'CASH',
        amountPaise: 50000,
        cashTenderedPaise: 40000,
      })
    ).toThrow();

    const paySettings = paymentSettingsFormSchema.parse({
      merchantUpiId: 'RestroPilot@SBI',
      merchantPayeeName: 'RestroPilot Kitchen',
      acceptUpi: true,
      confirmUpiOwnershipAck: true,
    });
    expect(paySettings.merchantUpiId).toBe('restropilot@sbi');

    expect(() =>
      paymentSettingsFormSchema.parse({
        merchantUpiId: 'restropilot@sbi',
        merchantPayeeName: 'RestroPilot Kitchen',
        acceptUpi: true,
        confirmUpiOwnershipAck: false,
      })
    ).toThrow();

    expect(() =>
      prepareOrFinalizeInvoiceSchema.parse({
        restaurantId: '11111111-1111-4111-8111-111111111111',
        sessionId: '22222222-2222-4222-8222-222222222222',
        invoiceDiscountValue: 10,
        invoiceDiscountReason: '',
      })
    ).toThrow();

    expect(
      voidInvoiceSchema.parse({
        restaurantId: '11111111-1111-4111-8111-111111111111',
        invoiceId: '22222222-2222-4222-8222-222222222222',
        reason: 'Wrong table selection before payment',
      }).reason
    ).toContain('Wrong table');

    expect(
      openCashRegisterSessionSchema.parse({
        restaurantId: '11111111-1111-4111-8111-111111111111',
        registerId: '22222222-2222-4222-8222-222222222222',
        openingFloatPaise: 200000,
      }).openingFloatPaise
    ).toBe(200000);

    expect(
      recordCashMovementSchema.parse({
        restaurantId: '11111111-1111-4111-8111-111111111111',
        registerSessionId: '22222222-2222-4222-8222-222222222222',
        movementKind: 'CASH_OUT',
        amountPaise: 15000,
        reason: 'Petty cash ice delivery',
      }).movementKind
    ).toBe('CASH_OUT');

    expect(
      closeCashRegisterSessionSchema.parse({
        restaurantId: '11111111-1111-4111-8111-111111111111',
        registerSessionId: '22222222-2222-4222-8222-222222222222',
        countedClosingPaise: 450000,
      }).countedClosingPaise
    ).toBe(450000);

    expect(
      recordRefundRequestSchema.parse({
        restaurantId: '11111111-1111-4111-8111-111111111111',
        action: 'CONFIRM',
        invoiceId: '22222222-2222-4222-8222-222222222222',
        paymentId: '33333333-3333-4333-8333-333333333333',
        amountPaise: 12000,
        reason: 'Duplicate swipe on terminal',
      }).amountPaise
    ).toBe(12000);

    expect(
      customerDirectoryFormSchema.parse({
        fullName: 'Aarav Shah',
        gstin: '24AAACR5055K1Z5',
      }).gstin
    ).toBe('24AAACR5055K1Z5');

    expect(
      billingSettingsFormSchema.parse({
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
      }).defaultPrintFormat
    ).toBe('80mm');

    expect(
      receiptTemplateFormSchema.parse({
        name: '80mm GST Thermal',
        format: '80mm',
      }).showGstin
    ).toBe(true);
  });
});
