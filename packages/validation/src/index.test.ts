import { describe, expect, it } from 'vitest';
import {
  createRestaurantInputSchema,
  manageRestaurantStatusSchema,
  orderStatusSchema,
  paymentMethodSchema,
  registerRestaurantSchema,
  subscriptionPlanFormSchema,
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
});
