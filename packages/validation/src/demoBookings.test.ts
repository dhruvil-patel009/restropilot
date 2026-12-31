import { describe, expect, it } from 'vitest';
import {
  contactEnquirySchema,
  freeTrialRequestSchema,
  liveDemoBookingSchema,
  normalizeIndianPhoneToE164,
  sanitizeCsvCell,
} from './demoBookings';

describe('normalizeIndianPhoneToE164', () => {
  it('normalizes 10-digit, 0-prefixed, and +91 Indian numbers to +91XXXXXXXXXX', () => {
    expect(normalizeIndianPhoneToE164('9428771385')).toBe('+919428771385');
    expect(normalizeIndianPhoneToE164('09428771385')).toBe('+919428771385');
    expect(normalizeIndianPhoneToE164('+91 94287 71385')).toBe('+919428771385');
    expect(normalizeIndianPhoneToE164('91-9428771385')).toBe('+919428771385');
  });

  it('rejects invalid or non-Indian mobile numbers', () => {
    expect(normalizeIndianPhoneToE164('12345')).toBeNull();
    expect(normalizeIndianPhoneToE164('5123456789')).toBeNull();
    expect(normalizeIndianPhoneToE164('abc')).toBeNull();
  });
});

describe('demo booking & lead schemas', () => {
  it('validates a complete live demo booking payload', () => {
    const parsed = liveDemoBookingSchema.safeParse({
      fullName: 'Dhruvil Patel',
      restaurantName: 'Saffron Kitchen',
      phone: '9428771385',
      email: 'owner@saffron.in',
      city: 'Ahmedabad',
      state: 'Gujarat',
      businessType: 'Restaurant',
      numberOfTables: '11–25',
      preferredDate: '2027-01-15',
      preferredTimeSlot: '10:00 AM – 11:00 AM',
      preferredLanguage: 'Gujarati',
      interestedPlan: 'Professional',
      message: 'Need Gujarati menu & UPI QR demo',
      consentAccepted: true,
      idempotencyKey: 'key-12345678',
    });

    expect(parsed.success).toBe(true);
  });

  it('rejects missing consent or invalid phone', () => {
    const parsed = liveDemoBookingSchema.safeParse({
      fullName: 'A',
      restaurantName: 'Cafe',
      phone: '12345',
      city: 'Surat',
      businessType: 'Café',
      preferredDate: '2027-01-15',
      preferredTimeSlot: '10:00 AM – 11:00 AM',
      preferredLanguage: 'Hindi',
      consentAccepted: false,
      idempotencyKey: 'key-12345678',
    });

    expect(parsed.success).toBe(false);
  });

  it('validates free trial & contact enquiry schemas', () => {
    const trial = freeTrialRequestSchema.safeParse({
      fullName: 'Rohan Shah',
      restaurantName: 'Spice Garden',
      phone: '9876543210',
      email: 'rohan@spice.in',
      city: 'Vadodara',
      businessType: 'Restaurant',
      preferredLanguage: 'English',
      interestedPlan: 'Starter',
      consentAccepted: true,
      idempotencyKey: 'trial-12345678',
    });
    expect(trial.success).toBe(true);

    const enquiry = contactEnquirySchema.safeParse({
      fullName: 'Meera Joshi',
      restaurantName: 'Chai Point',
      phone: '+91 9876543210',
      email: 'meera@chai.in',
      city: 'Rajkot',
      businessType: 'Café',
      preferredLanguage: 'Gujarati',
      message: 'Interested in multi-branch pricing.',
      consentAccepted: true,
      idempotencyKey: 'enq-12345678',
    });
    expect(enquiry.success).toBe(true);
  });
});

describe('sanitizeCsvCell', () => {
  it('neutralizes CSV formula injection prefixes', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+1234')).toBe('"\'+1234"');
    expect(sanitizeCsvCell('-1234')).toBe('"\'-1234"');
    expect(sanitizeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(sanitizeCsvCell('Saffron Kitchen')).toBe('"Saffron Kitchen"');
  });
});
