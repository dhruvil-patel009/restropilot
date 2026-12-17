import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merges Tailwind CSS class names safely without style conflicts.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats an integer amount in minor currency units (paise/cents) for display.
 */
export function formatCurrencyFromPaise(
  amountInPaise: number,
  currency = 'INR',
  locale = 'en-IN'
): string {
  const safeAmount = Number.isFinite(amountInPaise) ? amountInPaise : 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount / 100);
}

/**
 * Converts a display name into a URL-safe lowercase slug.
 */
export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface ScheduleIntervalInput {
  open: string;
  close: string;
}

export interface ScheduleDayInput {
  dayOfWeek: number; // 0 = Monday .. 6 = Sunday
  isOpen: boolean;
  intervals: ScheduleIntervalInput[];
}

export interface SpecialHoursInput {
  specialDate: string; // YYYY-MM-DD
  isClosed: boolean;
  intervals: ScheduleIntervalInput[];
}

function parseMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  return h * 60 + m;
}

function getLocalDateParts(date: Date, timezone: string): {
  dateStr: string;
  prevDateStr: string;
  dayOfWeek: number; // 0=Mon..6=Sun
  prevDayOfWeek: number;
  minutes: number;
} {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'short',
  });
  const parts = fmt.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  const weekdayMap: Record<string, number> = {
    Mon: 0,
    Tue: 1,
    Wed: 2,
    Thu: 3,
    Fri: 4,
    Sat: 5,
    Sun: 6,
  };
  const dayOfWeek = weekdayMap[get('weekday')] ?? 0;
  const prevDayOfWeek = (dayOfWeek + 6) % 7;

  const prevInstant = new Date(date.getTime() - 24 * 60 * 60 * 1000);
  const prevFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  return {
    dateStr: `${year}-${month}-${day}`,
    prevDateStr: prevFmt.format(prevInstant),
    dayOfWeek,
    prevDayOfWeek,
    minutes: hour * 60 + minute,
  };
}

/**
 * Determines whether a restaurant is open at a given UTC Date in its configured timezone.
 * Supports multiple intervals per day, overnight hours (e.g., 22:00-02:00), and holiday overrides.
 */
export function isRestaurantOpenAt(
  weeklySchedule: readonly ScheduleDayInput[],
  specialHours: readonly SpecialHoursInput[],
  timezone = 'Asia/Kolkata',
  at: Date = new Date()
): boolean {
  const local = getLocalDateParts(at, timezone);

  const resolveDayIntervals = (dateStr: string, dow: number): ScheduleIntervalInput[] => {
    const special = specialHours.find((s) => s.specialDate === dateStr);
    if (special) {
      return special.isClosed ? [] : special.intervals;
    }
    const regular = weeklySchedule.find((d) => d.dayOfWeek === dow);
    if (!regular || !regular.isOpen) {
      return [];
    }
    return regular.intervals;
  };

  // 1. Check today's intervals
  const todayIntervals = resolveDayIntervals(local.dateStr, local.dayOfWeek);
  for (const iv of todayIntervals) {
    const start = parseMinutes(iv.open);
    const end = parseMinutes(iv.close);
    if (end > start) {
      if (local.minutes >= start && local.minutes < end) return true;
    } else if (end < start) {
      // Overnight interval starting today
      if (local.minutes >= start) return true;
    }
  }

  // 2. Check yesterday's overnight spill-over into today
  const prevIntervals = resolveDayIntervals(local.prevDateStr, local.prevDayOfWeek);
  for (const iv of prevIntervals) {
    const start = parseMinutes(iv.open);
    const end = parseMinutes(iv.close);
    if (end < start && local.minutes < end) {
      return true;
    }
  }

  return false;
}
