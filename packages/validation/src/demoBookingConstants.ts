export const DEMO_REQUEST_TYPES = ['LIVE_DEMO', 'FREE_TRIAL', 'CONTACT_ENQUIRY'] as const;

export const DEMO_STATUSES_INTERNAL = [
  'PENDING',
  'CONTACTED',
  'CONFIRMED',
  'RESCHEDULED',
  'COMPLETED',
  'FOLLOW_UP',
  'TRIAL_ACTIVE',
  'CONVERTED',
  'NOT_INTERESTED',
  'CANCELLED',
  'NO_SHOW',
] as const;

export const DEMO_BUSINESS_TYPES = [
  'Restaurant',
  'Café',
  'Fast Food Centre',
  'Cloud Kitchen',
  'Hotel',
  'Food Court',
  'Bakery',
  'Juice Centre',
  'Other',
] as const;

export const DEMO_LANGUAGES = ['Gujarati', 'Hindi', 'English'] as const;

export const DEMO_PLANS = ['Starter', 'Professional', 'Help Me Choose'] as const;
