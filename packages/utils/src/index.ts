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

/**
 * Converts a major currency string/number (e.g. "280.50") into integer minor units (28050 paise).
 * Avoids binary floating-point drift by parsing decimal digits cleanly.
 */
export function majorUnitsToPaise(value: string | number): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) return 0;
    return Math.round(value * 100);
  }
  const cleaned = value.trim();
  if (!cleaned) return 0;
  const match = cleaned.match(/^(\d+)(?:\.(\d{0,2}))?/);
  if (!match) return 0;
  const whole = Number(match[1] ?? '0');
  const frac = (match[2] ?? '').padEnd(2, '0');
  return whole * 100 + Number(frac);
}

/**
 * Converts integer paise (e.g. 28050) to a major-unit string ("280.50") for numeric inputs.
 */
export function paiseToMajorInput(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) return '';
  const safe = Math.max(0, Math.round(paise));
  return (safe / 100).toFixed(2);
}

export interface MenuScheduleWindow {
  id?: string;
  name?: string;
  daysOfWeek: readonly number[]; // 0 = Monday .. 6 = Sunday
  startTime: string; // HH:mm or HH:mm:ss
  endTime: string; // HH:mm or HH:mm:ss
  isEnabled: boolean;
}

export interface MenuScheduleOverlap {
  scheduleAId: string;
  scheduleBId: string;
  scheduleAName: string;
  scheduleBName: string;
  sharedDays: number[];
}

function normalizeTimeToMinutes(timeStr: string): number {
  const [hStr, mStr] = timeStr.split(':');
  return (Number(hStr ?? 0) % 24) * 60 + (Number(mStr ?? 0) % 60);
}

/**
 * Evaluates whether a single menu schedule is active at a given Date in the restaurant timezone.
 * Correctly handles overnight windows (e.g. 22:00 -> 02:00) across day boundaries.
 */
export function isMenuScheduleActiveAt(
  schedule: MenuScheduleWindow,
  timezone = 'Asia/Kolkata',
  at: Date = new Date()
): boolean {
  if (!schedule.isEnabled || schedule.daysOfWeek.length === 0) {
    return false;
  }

  const local = getLocalDateParts(at, timezone);
  const start = normalizeTimeToMinutes(schedule.startTime);
  const end = normalizeTimeToMinutes(schedule.endTime);

  if (start === end) return false;

  if (end > start) {
    return (
      schedule.daysOfWeek.includes(local.dayOfWeek) &&
      local.minutes >= start &&
      local.minutes < end
    );
  }

  // Overnight window: [start, 1440) on scheduled day, or [0, end) the next day
  const activeTodayStart =
    schedule.daysOfWeek.includes(local.dayOfWeek) && local.minutes >= start;
  const activeFromYesterday =
    schedule.daysOfWeek.includes(local.prevDayOfWeek) && local.minutes < end;

  return activeTodayStart || activeFromYesterday;
}

/**
 * Evaluates whether a menu item is currently orderable given its availability status and linked schedules.
 * Items with zero linked schedules are always schedule-eligible when AVAILABLE.
 */
export function isMenuItemAvailableAt(
  availabilityStatus: 'AVAILABLE' | 'SOLD_OUT' | 'HIDDEN' | 'ARCHIVED',
  linkedSchedules: readonly MenuScheduleWindow[],
  timezone = 'Asia/Kolkata',
  at: Date = new Date()
): boolean {
  if (availabilityStatus !== 'AVAILABLE') return false;
  if (linkedSchedules.length === 0) return true;
  return linkedSchedules.some((s) => isMenuScheduleActiveAt(s, timezone, at));
}

function expandWeeklySegments(
  schedule: MenuScheduleWindow
): Array<{ day: number; start: number; end: number }> {
  const start = normalizeTimeToMinutes(schedule.startTime);
  const end = normalizeTimeToMinutes(schedule.endTime);
  if (start === end || !schedule.isEnabled) return [];

  const segments: Array<{ day: number; start: number; end: number }> = [];
  for (const day of schedule.daysOfWeek) {
    if (end > start) {
      segments.push({ day, start, end });
    } else {
      segments.push({ day, start, end: 1440 });
      segments.push({ day: (day + 1) % 7, start: 0, end });
    }
  }
  return segments;
}

/**
 * Detects overlapping enabled menu schedules across days of the week (including overnight spill-over).
 */
export function detectMenuScheduleOverlaps(
  schedules: readonly (MenuScheduleWindow & { id: string; name: string })[]
): MenuScheduleOverlap[] {
  const overlaps: MenuScheduleOverlap[] = [];

  for (let i = 0; i < schedules.length; i++) {
    const a = schedules[i]!;
    if (!a.isEnabled) continue;
    const segsA = expandWeeklySegments(a);

    for (let j = i + 1; j < schedules.length; j++) {
      const b = schedules[j]!;
      if (!b.isEnabled) continue;
      const segsB = expandWeeklySegments(b);

      const sharedDays = new Set<number>();
      for (const sa of segsA) {
        for (const sb of segsB) {
          if (sa.day === sb.day && sa.start < sb.end && sb.start < sa.end) {
            sharedDays.add(sa.day);
          }
        }
      }

      if (sharedDays.size > 0) {
        overlaps.push({
          scheduleAId: a.id,
          scheduleBId: b.id,
          scheduleAName: a.name,
          scheduleBName: b.name,
          sharedDays: Array.from(sharedDays).sort((x, y) => x - y),
        });
      }
    }
  }

  return overlaps;
}

export interface AddonGroupRuleInput {
  id: string;
  name: string;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
  addonIds: readonly string[];
}

export interface PricedSelectionInput {
  basePricePaise: number;
  promoPricePaise: number | null;
  selectedVariantPricePaise?: number | null;
  addonPricesPaise: readonly { id: string; pricePaise: number }[];
  groupRules: readonly AddonGroupRuleInput[];
  selectedAddonIds: readonly string[];
}

export function validateAndComputeMenuSelectionPrice(input: PricedSelectionInput): {
  valid: boolean;
  errors: string[];
  unitPricePaise: number;
  addonsTotalPaise: number;
  totalPricePaise: number;
} {
  const errors: string[] = [];
  const selectedSet = new Set(input.selectedAddonIds);
  const priceMap = new Map(input.addonPricesPaise.map((a) => [a.id, a.pricePaise]));

  for (const group of input.groupRules) {
    const groupAddonSet = new Set(group.addonIds);
    let count = 0;
    for (const id of selectedSet) {
      if (groupAddonSet.has(id)) count += 1;
    }
    const min = group.isRequired ? Math.max(1, group.minSelections) : group.minSelections;
    const max = Math.max(min, group.maxSelections);
    if (count < min) {
      errors.push(`${group.name} requires at least ${min} selection(s).`);
    }
    if (count > max) {
      errors.push(`${group.name} allows at most ${max} selection(s).`);
    }
  }

  const unitPricePaise =
    input.selectedVariantPricePaise !== undefined && input.selectedVariantPricePaise !== null
      ? input.selectedVariantPricePaise
      : (input.promoPricePaise ?? input.basePricePaise);

  let addonsTotalPaise = 0;
  for (const id of selectedSet) {
    const price = priceMap.get(id);
    if (price === undefined) {
      errors.push(`Unknown or unavailable add-on selected (${id}).`);
    } else {
      addonsTotalPaise += price;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    unitPricePaise,
    addonsTotalPaise,
    totalPricePaise: unitPricePaise + addonsTotalPaise,
  };
}

export * from './tables';
export * from './customerMenu';
export * from './ordering';
export * from './kitchen';
export * from './staff';
export * from './inventory';
export * from './billing';

export {
  ALLOWED_CHART_TYPES,
  ALLOWED_REPORT_CATEGORIES,
  ALLOWED_REPORT_DIMENSIONS,
  ALLOWED_REPORT_METRICS,
  buildCsvExport,
  buildSpreadsheetXmlExport,
  classifyMenuItem,
  computeFinancialSummary,
  computeGrowthComparison,
  generateSmartInsights,
  resolveAnalyticsDateRange,
  sanitizeSpreadsheetCell,
  validateReportDefinition,
  type AnalyticsDatePreset,
  type CustomReportDefinitionInput,
  type DateWindow,
  type FinancialInput,
  type FinancialSummaryMetrics,
  type GrowthComparison,
  type InsightThresholds,
  type MenuEngineeringCategory,
  type MenuItemEngineeringInput,
  type ReportCategory,
  type ReportExportMetadata,
  type SmartInsightDraft,
  type SmartInsightRuleInput,
} from './analytics';
