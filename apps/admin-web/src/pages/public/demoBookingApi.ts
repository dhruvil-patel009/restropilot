import { getSupabaseEnv } from '@restropilot/config';
import type { DemoTimeSlotOption } from '@restropilot/types';

export interface PublicLeadSubmissionResponse {
  replayed: boolean;
  bookingId: string;
  bookingReference: string;
  restaurantName: string;
  preferredDate: string | null;
  preferredSlotLabel: string | null;
  preferredLanguage: string;
  status: string;
}

const DEFAULT_FALLBACK_SLOTS: DemoTimeSlotOption[] = [
  { id: 'slot-10', label: '10:00 AM – 11:00 AM', startTime: '10:00', endTime: '11:00', capacity: 2, bookedCount: 0, available: true },
  { id: 'slot-11', label: '11:00 AM – 12:00 PM', startTime: '11:00', endTime: '12:00', capacity: 2, bookedCount: 0, available: true },
  { id: 'slot-12', label: '12:00 PM – 01:00 PM', startTime: '12:00', endTime: '13:00', capacity: 2, bookedCount: 0, available: true },
  { id: 'slot-14', label: '02:00 PM – 03:00 PM', startTime: '14:00', endTime: '15:00', capacity: 2, bookedCount: 0, available: true },
  { id: 'slot-15', label: '03:00 PM – 04:00 PM', startTime: '15:00', endTime: '16:00', capacity: 2, bookedCount: 0, available: true },
  { id: 'slot-16', label: '04:00 PM – 05:00 PM', startTime: '16:00', endTime: '17:00', capacity: 2, bookedCount: 0, available: true },
  { id: 'slot-17', label: '05:00 PM – 06:00 PM', startTime: '17:00', endTime: '18:00', capacity: 2, bookedCount: 0, available: true },
];

export function getTodayIstDateString(): string {
  const nowIst = new Date(Date.now() + 330 * 60 * 1000);
  return nowIst.toISOString().slice(0, 10);
}

export function getCurrentIstMinutes(): number {
  const nowIst = new Date(Date.now() + 330 * 60 * 1000);
  return nowIst.getUTCHours() * 60 + nowIst.getUTCMinutes();
}

export async function fetchDemoSlotAvailability(dateStr: string): Promise<DemoTimeSlotOption[]> {
  const env = getSupabaseEnv(import.meta.env);
  const todayIst = getTodayIstDateString();
  const nowMinutes = getCurrentIstMinutes();

  const applyClientPastFilter = (slots: DemoTimeSlotOption[]) =>
    slots.map((s) => {
      const [hStr, mStr] = s.startTime.split(':');
      const startMins = Number(hStr ?? 0) * 60 + Number(mStr ?? 0);
      const isPastToday = dateStr === todayIst && startMins <= nowMinutes;
      return {
        ...s,
        available: s.available && !isPastToday && dateStr >= todayIst,
      };
    });

  if (!env.isConfigured) {
    return applyClientPastFilter(DEFAULT_FALLBACK_SLOTS);
  }

  try {
    const res = await fetch(
      `${env.url}/functions/v1/public-demo-booking?date=${encodeURIComponent(dateStr)}`,
      {
        method: 'GET',
        headers: {
          apikey: env.publishableKey,
          Authorization: `Bearer ${env.publishableKey}`,
        },
      }
    );
    if (!res.ok) {
      return applyClientPastFilter(DEFAULT_FALLBACK_SLOTS);
    }
    const json = (await res.json()) as { slots?: DemoTimeSlotOption[] };
    if (!Array.isArray(json.slots) || json.slots.length === 0) {
      return applyClientPastFilter(DEFAULT_FALLBACK_SLOTS);
    }
    return applyClientPastFilter(json.slots);
  } catch {
    return applyClientPastFilter(DEFAULT_FALLBACK_SLOTS);
  }
}

export async function submitPublicLead(
  payload: Record<string, unknown>
): Promise<PublicLeadSubmissionResponse> {
  const env = getSupabaseEnv(import.meta.env);
  if (!env.isConfigured) {
    throw new Error('Booking service is not configured. Please contact us on WhatsApp.');
  }

  const res = await fetch(`${env.url}/functions/v1/public-demo-booking`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.publishableKey,
      Authorization: `Bearer ${env.publishableKey}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<PublicLeadSubmissionResponse> & {
    error?: string;
    issues?: string[];
  };

  if (!res.ok) {
    const detail = data.issues?.[0] ?? data.error ?? 'Could not submit your request. Please try again.';
    throw new Error(detail);
  }

  return data as PublicLeadSubmissionResponse;
}
