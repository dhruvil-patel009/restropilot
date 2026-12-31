export const DEMO_REQUEST_TYPES = ['LIVE_DEMO', 'FREE_TRIAL', 'CONTACT_ENQUIRY'] as const;
export type DemoRequestType = (typeof DEMO_REQUEST_TYPES)[number];

export const DEMO_BOOKING_STATUSES = [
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
export type DemoBookingStatus = (typeof DEMO_BOOKING_STATUSES)[number];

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
export type DemoBusinessType = (typeof DEMO_BUSINESS_TYPES)[number];

export const DEMO_TABLE_RANGES = [
  'No tables / Takeaway only',
  '1–10',
  '11–25',
  '26–50',
  '51–100',
  '100+',
] as const;
export type DemoTableRange = (typeof DEMO_TABLE_RANGES)[number];

export const DEMO_LANGUAGES = ['Gujarati', 'Hindi', 'English'] as const;
export type DemoPreferredLanguage = (typeof DEMO_LANGUAGES)[number];

export const DEMO_PLANS = ['Starter', 'Professional', 'Help Me Choose'] as const;
export type DemoInterestedPlan = (typeof DEMO_PLANS)[number];

export const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const;

export interface DemoTimeSlotOption {
  id: string;
  label: string;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  capacity: number;
  bookedCount: number;
  available: boolean;
}

export interface DemoBookingRecord {
  id: string;
  bookingReference: string;
  requestType: DemoRequestType;
  fullName: string;
  restaurantName: string;
  phone: string;
  email: string | null;
  city: string;
  state: string | null;
  businessType: string;
  tableRange: string | null;
  preferredDate: string | null;
  preferredStartAt: string | null;
  preferredEndAt: string | null;
  preferredSlotLabel: string | null;
  timezone: string;
  preferredLanguage: DemoPreferredLanguage;
  interestedPlan: string | null;
  message: string | null;
  status: DemoBookingStatus;
  source: string;
  assignedTo: string | null;
  confirmedStartAt: string | null;
  confirmedEndAt: string | null;
  meetingUrl: string | null;
  nextFollowUpAt: string | null;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  convertedRestaurantId: string | null;
  consentAcceptedAt: string;
  consentVersion: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface DemoBookingActivityRecord {
  id: string;
  bookingId: string;
  actionType: string;
  previousStatus: DemoBookingStatus | null;
  newStatus: DemoBookingStatus | null;
  description: string;
  performedBy: string | null;
  createdAt: string;
}

export interface DemoBookingNoteRecord {
  id: string;
  bookingId: string;
  note: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoAvailabilityRule {
  id: string;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  timezone: string;
  capacity: number;
  isActive: boolean;
}

export interface DemoUnavailableDateRecord {
  id: string;
  unavailableDate: string; // YYYY-MM-DD
  reason: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface DemoOutboxNotificationRecord {
  id: string;
  bookingId: string;
  notificationType: string;
  deliveryChannel: string;
  recipient: string | null;
  deliveryStatus: string;
  lastError: string | null;
  retryCount: number;
  createdAt: string;
  sentAt: string | null;
}

export interface DemoBookingAnalyticsSummary {
  totalRequests: number;
  newToday: number;
  pendingConfirmation: number;
  todaysScheduledDemos: number;
  upcomingDemos: number;
  completedDemos: number;
  pendingFollowUps: number;
  activeFreeTrials: number;
  convertedRestaurants: number;
  demoToTrialRatePct: number;
  trialToPaidRatePct: number;
  overallConversionRatePct: number;
}
