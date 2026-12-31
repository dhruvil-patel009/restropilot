import { z } from 'zod';
import {
  DEMO_BUSINESS_TYPES,
  DEMO_LANGUAGES,
  DEMO_PLANS,
  DEMO_REQUEST_TYPES,
  DEMO_STATUSES_INTERNAL,
} from './demoBookingConstants';

/**
 * Normalizes an Indian mobile number to E.164 format (+91XXXXXXXXXX).
 * Accepts 10 digits starting with 6-9, with optional 0, 91, or +91 prefix and spaces/hyphens.
 */
export function normalizeIndianPhoneToE164(rawInput: string): string | null {
  const digits = rawInput.replace(/[^\d]/g, '');
  let national = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    national = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    national = digits.slice(1);
  }
  if (!/^[6-9]\d{9}$/.test(national)) {
    return null;
  }
  return `+91${national}`;
}

export const indianPhoneSchema = z
  .string()
  .trim()
  .min(10, 'Enter a valid 10-digit Indian mobile number')
  .max(20)
  .refine((val) => normalizeIndianPhoneToE164(val) !== null, {
    message: 'Enter a valid 10-digit Indian mobile number (starting with 6–9)',
  });

export const optionalEmailSchema = z
  .string()
  .trim()
  .max(160)
  .refine((val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
    message: 'Enter a valid email address',
  });

export const demoRequestTypeSchema = z.enum(DEMO_REQUEST_TYPES);
export const demoBookingStatusSchema = z.enum(DEMO_STATUSES_INTERNAL);

const basePublicLeadFields = {
  idempotencyKey: z.string().trim().min(8).max(120),
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  restaurantName: z.string().trim().min(2, 'Restaurant / business name is required').max(150),
  phone: indianPhoneSchema,
  email: optionalEmailSchema.optional().default(''),
  city: z.string().trim().min(2, 'City is required').max(80),
  state: z.string().trim().max(80).optional().default(''),
  businessType: z.enum(DEMO_BUSINESS_TYPES),
  tableRange: z.string().trim().max(60).optional().default(''),
  preferredLanguage: z.enum(DEMO_LANGUAGES).default('English'),
  interestedPlan: z.enum(DEMO_PLANS).optional().default('Help Me Choose'),
  message: z.string().trim().max(1000, 'Message cannot exceed 1000 characters').optional().default(''),
  consentAccepted: z.literal(true, {
    errorMap: () => ({
      message: 'Please agree to be contacted and acknowledge the Privacy Policy',
    }),
  }),
  source: z.string().trim().max(80).optional().default('website'),
  website: z.string().max(200).optional().default(''), // Honeypot
};

export const liveDemoBookingSchema = z.object({
  ...basePublicLeadFields,
  requestType: z.literal('LIVE_DEMO').default('LIVE_DEMO'),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a preferred demo date'),
  preferredTimeSlot: z.string().trim().min(5, 'Select a preferred time slot').max(60),
});

export type LiveDemoBookingInput = z.infer<typeof liveDemoBookingSchema>;

export const freeTrialRequestSchema = z.object({
  ...basePublicLeadFields,
  requestType: z.literal('FREE_TRIAL').default('FREE_TRIAL'),
  email: z
    .string()
    .trim()
    .email('Work email is required to send trial activation details'),
});

export type FreeTrialRequestInput = z.infer<typeof freeTrialRequestSchema>;

export const contactEnquirySchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120),
  requestType: z.literal('CONTACT_ENQUIRY').default('CONTACT_ENQUIRY'),
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  phone: indianPhoneSchema,
  email: optionalEmailSchema.optional().default(''),
  restaurantName: z.string().trim().max(150).optional().default('General Enquiry'),
  city: z.string().trim().max(80).optional().default('India'),
  enquiryType: z.string().trim().min(2).max(60).default('Product Information'),
  message: z.string().trim().min(5, 'Please enter your message').max(1000),
  consentAccepted: z.literal(true, {
    errorMap: () => ({
      message: 'Please agree to be contacted and acknowledge the Privacy Policy',
    }),
  }),
  source: z.string().trim().max(80).optional().default('contact-page'),
  website: z.string().max(200).optional().default(''),
});

export type ContactEnquiryInput = z.infer<typeof contactEnquirySchema>;

/**
 * Neutralizes CSV/Excel formula injection (=, +, -, @, tab, CR) before export.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const needsPrefix = /^[=+\-@\t\r]/.test(raw);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
