import { describe, expect, it } from 'vitest';
import {
  businessProfileSchema,
  createRestaurantInputSchema,
  invoiceSettingsSchema,
  manageRestaurantStatusSchema,
  orderStatusSchema,
  paymentMethodSchema,
  registerRestaurantSchema,
  subscriptionPlanFormSchema,
  taxSettingsSchema,
  validateIntervalsNoOverlap,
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
});
