import { describe, expect, it } from 'vitest';
import {
  bulkCreateTablesFormSchema,
  businessProfileSchema,
  createRestaurantInputSchema,
  customerMenuSettingsSchema,
  customerSpecialInstructionSchema,
  invoiceSettingsSchema,
  manageRestaurantStatusSchema,
  menuAddonGroupFormSchema,
  menuCategoryFormSchema,
  menuItemFormSchema,
  menuScheduleFormSchema,
  menuTranslationsMapSchema,
  orderStatusSchema,
  paymentMethodSchema,
  qrCardSettingsSchema,
  registerRestaurantSchema,
  restaurantFloorFormSchema,
  restaurantSectionFormSchema,
  restaurantTableFormSchema,
  subscriptionPlanFormSchema,
  taxSettingsSchema,
  validateIntervalsNoOverlap,
  validateMenuImageFile,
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
});
