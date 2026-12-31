import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { getSupabaseEnv, resolveAdminInvitationRedirectUrl } from '@restropilot/config';
import type {
  DemoAvailabilityRule,
  DemoBookingActivityRecord,
  DemoBookingNoteRecord,
  DemoBookingRecord,
  DemoBookingStatus,
  DemoOutboxNotificationRecord,
  DemoRequestType,
  DemoUnavailableDateRecord,
} from '@restropilot/types';
import { sanitizeCsvCell } from '@restropilot/validation';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getDbClient(): any {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase client is not configured');
  }
  return client;
}

function mapBookingRow(row: Record<string, unknown>): DemoBookingRecord {
  return {
    id: String(row.id ?? ''),
    bookingReference: String(row.booking_reference ?? ''),
    requestType: (row.request_type as DemoRequestType) ?? 'LIVE_DEMO',
    fullName: String(row.full_name ?? ''),
    restaurantName: String(row.restaurant_name ?? ''),
    phone: String(row.phone ?? ''),
    email: (row.email as string | null) ?? null,
    city: String(row.city ?? ''),
    state: (row.state as string | null) ?? null,
    businessType: String(row.business_type ?? ''),
    tableRange: (row.table_range as string | null) ?? null,
    preferredDate: (row.preferred_date as string | null) ?? null,
    preferredStartAt: (row.preferred_start_at as string | null) ?? null,
    preferredEndAt: (row.preferred_end_at as string | null) ?? null,
    preferredSlotLabel: (row.preferred_slot_label as string | null) ?? null,
    timezone: String(row.timezone ?? 'Asia/Kolkata'),
    preferredLanguage: (row.preferred_language as DemoBookingRecord['preferredLanguage']) ?? 'English',
    interestedPlan: (row.interested_plan as string | null) ?? null,
    message: (row.message as string | null) ?? null,
    status: (row.status as DemoBookingStatus) ?? 'PENDING',
    source: String(row.source ?? 'public_website'),
    assignedTo: (row.assigned_to as string | null) ?? null,
    confirmedStartAt: (row.confirmed_start_at as string | null) ?? null,
    confirmedEndAt: (row.confirmed_end_at as string | null) ?? null,
    meetingUrl: (row.meeting_url as string | null) ?? null,
    nextFollowUpAt: (row.next_follow_up_at as string | null) ?? null,
    trialStartsAt: (row.trial_starts_at as string | null) ?? null,
    trialEndsAt: (row.trial_ends_at as string | null) ?? null,
    convertedRestaurantId: (row.converted_restaurant_id as string | null) ?? null,
    consentAcceptedAt: String(row.consent_accepted_at ?? ''),
    consentVersion: String(row.consent_version ?? 'v1'),
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
    archivedAt: (row.archived_at as string | null) ?? null,
  };
}

async function invokeSuperAdminBookingEdge<T>(body: Record<string, unknown>): Promise<T> {
  const client = getDbClient();
  const env = getSupabaseEnv(import.meta.env);
  const { data: sessionData } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;

  if (!accessToken) {
    throw new Error('Authentication session required');
  }

  const res = await fetch(`${env.url}/functions/v1/super-admin-demo-bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.publishableKey,
      Authorization: `Bearer ${accessToken}`,
      'x-request-id': crypto.randomUUID(),
    },
    body: JSON.stringify(body),
  });

  const rawText = await res.text();
  const parsed = rawText ? (JSON.parse(rawText) as T & { error?: string; message?: string }) : null;
  if (!res.ok) {
    throw new Error(parsed?.error ?? parsed?.message ?? `Request failed (${res.status})`);
  }
  if (!parsed) {
    throw new Error('Empty response from super-admin-demo-bookings');
  }
  return parsed;
}

export interface DemoBookingFilters {
  search?: string;
  requestType?: DemoRequestType | 'ALL';
  status?: DemoBookingStatus | 'ALL';
  language?: string;
  businessType?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
  sortBy?: 'created_at' | 'preferred_date' | 'full_name' | 'status';
  sortDir?: 'asc' | 'desc';
}

export interface DemoBookingListResult {
  items: DemoBookingRecord[];
  total: number;
}

export async function fetchDemoBookings(filters: DemoBookingFilters = {}): Promise<DemoBookingListResult> {
  const client = getDbClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.max(5, Math.min(100, filters.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client.from('demo_bookings').select('*', { count: 'exact' });

  if (filters.requestType && filters.requestType !== 'ALL') {
    query = query.eq('request_type', filters.requestType);
  }
  if (filters.status && filters.status !== 'ALL') {
    query = query.eq('status', filters.status);
  }
  if (filters.language && filters.language !== 'ALL') {
    query = query.eq('preferred_language', filters.language);
  }
  if (filters.businessType && filters.businessType !== 'ALL') {
    query = query.eq('business_type', filters.businessType);
  }
  if (filters.dateFrom) {
    query = query.gte('created_at', `${filters.dateFrom}T00:00:00.000Z`);
  }
  if (filters.dateTo) {
    query = query.lte('created_at', `${filters.dateTo}T23:59:59.999Z`);
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim().replace(/,/g, ' ');
    query = query.or(
      `booking_reference.ilike.%${q}%,full_name.ilike.%${q}%,restaurant_name.ilike.%${q}%,phone.ilike.%${q}%,city.ilike.%${q}%,email.ilike.%${q}%`
    );
  }

  const sortBy = filters.sortBy ?? 'created_at';
  const ascending = filters.sortDir === 'asc';
  query = query.order(sortBy, { ascending }).range(from, to);

  const { data, error, count } = await query;
  if (error) throw new Error(error.message);
  return {
    items: ((data ?? []) as Record<string, unknown>[]).map(mapBookingRow),
    total: count ?? 0,
  };
}

export async function fetchAllDemoBookingsForAnalytics(): Promise<DemoBookingRecord[]> {
  const client = getDbClient();
  const { data, error } = await client
    .from('demo_bookings')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map(mapBookingRow);
}

export async function fetchPendingBookingsBadgeCount(): Promise<number> {
  const client = getDbClient();
  const { count, error } = await client
    .from('demo_bookings')
    .select('id', { count: 'exact', head: true })
    .in('status', ['PENDING', 'FOLLOW_UP']);
  if (error) return 0;
  return count ?? 0;
}

export interface DemoBookingDetailBundle {
  booking: DemoBookingRecord;
  activities: DemoBookingActivityRecord[];
  notes: DemoBookingNoteRecord[];
  outbox: DemoOutboxNotificationRecord[];
}

export async function fetchDemoBookingDetail(bookingId: string): Promise<DemoBookingDetailBundle> {
  const client = getDbClient();
  const [bookingRes, actRes, notesRes, outboxRes] = await Promise.all([
    client.from('demo_bookings').select('*').eq('id', bookingId).single(),
    client
      .from('demo_booking_activities')
      .select('*')
      .eq('booking_id', bookingId)
      .order('created_at', { ascending: false }),
    client
      .from('demo_booking_notes')
      .select('*')
      .eq('booking_id', bookingId)
      .order('created_at', { ascending: false }),
    client
      .from('demo_notification_outbox')
      .select('*')
      .eq('booking_id', bookingId)
      .order('created_at', { ascending: false }),
  ]);

  if (bookingRes.error || !bookingRes.data) {
    throw new Error(bookingRes.error?.message ?? 'Booking not found');
  }

  return {
    booking: mapBookingRow(bookingRes.data as Record<string, unknown>),
    activities: ((actRes.data ?? []) as Record<string, unknown>[]).map((a) => ({
      id: String(a.id ?? ''),
      bookingId: String(a.booking_id ?? ''),
      actionType: String(a.action_type ?? ''),
      previousStatus: (a.previous_status as DemoBookingStatus | null) ?? null,
      newStatus: (a.new_status as DemoBookingStatus | null) ?? null,
      description: String(a.description ?? ''),
      performedBy: (a.performed_by as string | null) ?? null,
      createdAt: String(a.created_at ?? ''),
    })),
    notes: ((notesRes.data ?? []) as Record<string, unknown>[]).map((n) => ({
      id: String(n.id ?? ''),
      bookingId: String(n.booking_id ?? ''),
      note: String(n.note ?? ''),
      createdBy: (n.created_by as string | null) ?? null,
      createdAt: String(n.created_at ?? ''),
      updatedAt: String(n.updated_at ?? ''),
    })),
    outbox: ((outboxRes.data ?? []) as Record<string, unknown>[]).map((o) => ({
      id: String(o.id ?? ''),
      bookingId: String(o.booking_id ?? ''),
      notificationType: String(o.notification_type ?? ''),
      deliveryChannel: String(o.delivery_channel ?? ''),
      recipient: (o.recipient as string | null) ?? null,
      deliveryStatus: String(o.delivery_status ?? ''),
      lastError: (o.last_error as string | null) ?? null,
      retryCount: Number(o.retry_count ?? 0),
      createdAt: String(o.created_at ?? ''),
      sentAt: (o.sent_at as string | null) ?? null,
    })),
  };
}

export async function confirmOrRescheduleDemoBooking(params: {
  bookingId: string;
  date: string;
  startTime: string;
  endTime: string;
  slotLabel: string;
  meetingUrl?: string | null;
  newStatus?: 'CONFIRMED' | 'RESCHEDULED';
}): Promise<void> {
  const client = getDbClient();
  const { error } = await client.rpc('confirm_or_reschedule_demo_booking', {
    p_booking_id: params.bookingId,
    p_preferred_date: params.date,
    p_start_time: params.startTime,
    p_end_time: params.endTime,
    p_slot_label: params.slotLabel,
    p_meeting_url: params.meetingUrl ?? null,
    p_status: params.newStatus ?? 'CONFIRMED',
  });
  if (error) throw new Error(error.message);
}

export async function updateDemoBookingStatus(params: {
  bookingId: string;
  previousStatus: DemoBookingStatus;
  newStatus: DemoBookingStatus;
  followUpAt?: string | null;
  meetingUrl?: string | null;
  description?: string;
}): Promise<void> {
  const client = getDbClient();
  const { data: userData } = await client.auth.getUser();
  const actorId = userData.user?.id ?? null;

  const updates: Record<string, unknown> = {
    status: params.newStatus,
  };
  if (params.followUpAt !== undefined) updates.next_follow_up_at = params.followUpAt;
  if (params.meetingUrl !== undefined) updates.meeting_url = params.meetingUrl;

  const { error } = await client
    .from('demo_bookings')
    .update(updates)
    .eq('id', params.bookingId);
  if (error) throw new Error(error.message);

  await client.from('demo_booking_activities').insert({
    booking_id: params.bookingId,
    performed_by: actorId,
    action_type: 'STATUS_CHANGED',
    previous_status: params.previousStatus,
    new_status: params.newStatus,
    description:
      params.description ??
      `Status changed from ${params.previousStatus} to ${params.newStatus}`,
  });
}

export async function addDemoBookingNote(bookingId: string, note: string): Promise<void> {
  const client = getDbClient();
  const { data: userData } = await client.auth.getUser();
  const authorId = userData.user?.id ?? null;

  const { error } = await client.from('demo_booking_notes').insert({
    booking_id: bookingId,
    created_by: authorId,
    note: note.trim(),
  });
  if (error) throw new Error(error.message);

  await client.from('demo_booking_activities').insert({
    booking_id: bookingId,
    performed_by: authorId,
    action_type: 'NOTE_ADDED',
    description: 'Internal follow-up note added',
  });
}

export async function activateTrialFromLead(params: {
  bookingId: string;
  planCode: 'STARTER' | 'PROFESSIONAL';
  trialDays?: number;
}): Promise<{ restaurantId: string; restaurantName: string; invitationUrl?: string | null }> {
  const redirectUrl = resolveAdminInvitationRedirectUrl(import.meta.env);
  return invokeSuperAdminBookingEdge({
    action: 'activate_trial',
    bookingId: params.bookingId,
    planCode: params.planCode,
    trialDays: params.trialDays ?? 7,
    invitationRedirectUrl: redirectUrl,
  });
}

export async function fetchDemoAvailability(): Promise<DemoAvailabilityRule[]> {
  const client = getDbClient();
  const { data, error } = await client
    .from('demo_availability')
    .select('*')
    .order('day_of_week', { ascending: true })
    .order('start_time', { ascending: true });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id ?? ''),
    dayOfWeek: Number(r.day_of_week ?? 0),
    startTime: String(r.start_time ?? ''),
    endTime: String(r.end_time ?? ''),
    timezone: String(r.timezone ?? 'Asia/Kolkata'),
    capacity: Number(r.capacity ?? 1),
    isActive: Boolean(r.is_active),
  }));
}

export async function updateDemoAvailabilityRule(
  id: string,
  patch: Partial<Pick<DemoAvailabilityRule, 'isActive' | 'capacity'>>
): Promise<void> {
  const client = getDbClient();
  const dbPatch: Record<string, unknown> = {};
  if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
  if (patch.capacity !== undefined) dbPatch.capacity = patch.capacity;
  const { error } = await client.from('demo_availability').update(dbPatch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchDemoUnavailableDates(): Promise<DemoUnavailableDateRecord[]> {
  const client = getDbClient();
  const { data, error } = await client
    .from('demo_unavailable_dates')
    .select('*')
    .order('unavailable_date', { ascending: true });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map((d) => ({
    id: String(d.id ?? ''),
    unavailableDate: String(d.unavailable_date ?? ''),
    reason: (d.reason as string | null) ?? null,
    createdBy: (d.created_by as string | null) ?? null,
    createdAt: String(d.created_at ?? ''),
  }));
}

export async function addDemoUnavailableDate(date: string, reason?: string): Promise<void> {
  const client = getDbClient();
  const { error } = await client.from('demo_unavailable_dates').insert({
    unavailable_date: date,
    reason: reason?.trim() || null,
  });
  if (error) throw new Error(error.message);
}

export async function deleteDemoUnavailableDate(id: string): Promise<void> {
  const client = getDbClient();
  const { error } = await client.from('demo_unavailable_dates').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export function buildDemoBookingsCsv(rows: DemoBookingRecord[]): string {
  const headers = [
    'Reference',
    'Request Type',
    'Status',
    'Full Name',
    'Restaurant Name',
    'Phone (E.164)',
    'Email',
    'City',
    'State',
    'Business Type',
    'Tables',
    'Preferred Date (IST)',
    'Time Slot (IST)',
    'Language',
    'Interested Plan',
    'Source',
    'Created At',
  ];

  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.bookingReference,
        r.requestType,
        r.status,
        r.fullName,
        r.restaurantName,
        r.phone,
        r.email ?? '',
        r.city,
        r.state ?? '',
        r.businessType,
        r.tableRange ?? '',
        r.preferredDate ?? '',
        r.preferredSlotLabel ?? '',
        r.preferredLanguage,
        r.interestedPlan ?? '',
        r.source,
        r.createdAt,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    ),
  ];

  return `\uFEFF${lines.join('\r\n')}`;
}
