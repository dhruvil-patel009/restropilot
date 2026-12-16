import { describe, expect, it } from 'vitest';
import { createRestaurantInputSchema, orderStatusSchema, paymentMethodSchema } from './index';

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
});
