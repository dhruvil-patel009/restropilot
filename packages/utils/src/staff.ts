/**
 * Pure deterministic helpers for Day 12 Staff Scheduling, Overnight Shift Windows,
 * Conflict Detection, Attendance Duration, Service SLA & Auditable Metrics.
 * Structurally typed to keep @restropilot/utils free of internal workspace package cycles.
 */

export interface StaffShiftWindowInput {
  shiftDateYmd: string;
  startTimeHHMM: string;
  endTimeHHMM: string;
  timezone: string;
}

function getTimezoneOffsetMinutesAt(timezone: string, utcDate: Date): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'shortOffset',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(utcDate);

    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
    if (tzPart === 'GMT' || tzPart === 'UTC') return 0;
    const match = tzPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (!match) return 0;
    const sign = match[1] === '-' ? -1 : 1;
    const hrs = Number(match[2] ?? 0);
    const mins = Number(match[3] ?? 0);
    return sign * (hrs * 60 + mins);
  } catch {
    return 0;
  }
}

function wallClockToUtcIso(ymd: string, hhmm: string, timezone: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const [hh, mm] = hhmm.slice(0, 5).split(':').map(Number);
  const naiveUtcMs = Date.UTC(y || 2026, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  const approxOffsetMins = getTimezoneOffsetMinutesAt(timezone, new Date(naiveUtcMs));
  const refinedUtcMs = naiveUtcMs - approxOffsetMins * 60_000;
  const finalOffsetMins = getTimezoneOffsetMinutesAt(timezone, new Date(refinedUtcMs));
  return new Date(naiveUtcMs - finalOffsetMins * 60_000).toISOString();
}

function addOneDayYmd(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const next = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + 1));
  return next.toISOString().slice(0, 10);
}

/**
 * Converts a local shift date + HH:mm start/end pair in restaurant timezone
 * into accurate UTC timestamps, handling overnight shifts automatically.
 */
export function computeShiftUtcWindow(input: StaffShiftWindowInput): {
  startsAtUtc: string;
  endsAtUtc: string;
  isOvernight: boolean;
} {
  const startNorm = input.startTimeHHMM.slice(0, 5);
  const endNorm = input.endTimeHHMM.slice(0, 5);
  const isOvernight = endNorm <= startNorm;
  const endYmd = isOvernight ? addOneDayYmd(input.shiftDateYmd) : input.shiftDateYmd;

  return {
    startsAtUtc: wallClockToUtcIso(input.shiftDateYmd, startNorm, input.timezone),
    endsAtUtc: wallClockToUtcIso(endYmd, endNorm, input.timezone),
    isOvernight,
  };
}

export function doUtcIntervalsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a0 = new Date(startA).getTime();
  const a1 = new Date(endA).getTime();
  const b0 = new Date(startB).getTime();
  const b1 = new Date(endB).getTime();
  if (Number.isNaN(a0) || Number.isNaN(a1) || Number.isNaN(b0) || Number.isNaN(b1)) {
    return false;
  }
  return a0 < b1 && b0 < a1;
}

export function formatWorkedDuration(totalMinutes: number | null | undefined): string {
  if (totalMinutes === null || totalMinutes === undefined || totalMinutes < 0) return '—';
  const hrs = Math.floor(totalMinutes / 60);
  const mins = Math.round(totalMinutes % 60);
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

export function computeMinutesBetween(startIso: string, endIso: string): number | null {
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return null;
  return Number(((endMs - startMs) / 60_000).toFixed(1));
}

export interface StaffMetricsInputMember {
  userId: string;
  displayName: string;
  role: string;
  department: string;
}

export interface StaffMetricsInputOrder {
  id: string;
  placedBy: string | null;
  acceptedBy: string | null;
  createdAt: string;
}

export interface StaffMetricsInputRequest {
  id: string;
  assignedStaffId: string | null;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface StaffMetricsInputAttendance {
  userId: string;
  totalWorkedMinutes: number | null;
  checkInAt: string;
  checkOutAt: string | null;
}

export interface StaffMetricsInputActivity {
  userId: string | null;
  actorUserId: string | null;
  activityType: string;
  createdAt: string;
}

export interface StaffMetricsInputTableAssign {
  userId: string;
  isActive: boolean;
}

/**
 * Computes auditable operational metrics strictly from real database entities.
 * Never produces arbitrary employee scores or synthetic telemetry.
 */
export function computeStaffOperationalMetrics(params: {
  members: readonly StaffMetricsInputMember[];
  orders: readonly StaffMetricsInputOrder[];
  serviceRequests: readonly StaffMetricsInputRequest[];
  attendance: readonly StaffMetricsInputAttendance[];
  activityLogs: readonly StaffMetricsInputActivity[];
  tableAssignments: readonly StaffMetricsInputTableAssign[];
  fromIso?: string | null;
}) {
  const fromMs = params.fromIso ? new Date(params.fromIso).getTime() : null;
  const inRange = (iso: string) =>
    fromMs === null || (!Number.isNaN(fromMs) && new Date(iso).getTime() >= fromMs);

  return params.members.map((m) => {
    const assignedTableCount = params.tableAssignments.filter(
      (ta) => ta.userId === m.userId && ta.isActive
    ).length;

    const ordersHandledCount = params.orders.filter(
      (o) => inRange(o.createdAt) && (o.placedBy === m.userId || o.acceptedBy === m.userId)
    ).length;

    const resolvedReqs = params.serviceRequests.filter(
      (r) =>
        inRange(r.createdAt) &&
        r.resolvedAt !== null &&
        (r.resolvedBy === m.userId || (r.resolvedBy === null && r.assignedStaffId === m.userId))
    );

    const ackMins: number[] = [];
    const resMins: number[] = [];
    for (const r of params.serviceRequests) {
      if (!inRange(r.createdAt)) continue;
      if (r.acknowledgedAt && (r.acknowledgedBy === m.userId || r.assignedStaffId === m.userId)) {
        const d = computeMinutesBetween(r.createdAt, r.acknowledgedAt);
        if (d !== null) ackMins.push(d);
      }
      if (r.resolvedAt && (r.resolvedBy === m.userId || r.assignedStaffId === m.userId)) {
        const d = computeMinutesBetween(r.createdAt, r.resolvedAt);
        if (d !== null) resMins.push(d);
      }
    }

    const foodDeliveriesConfirmedCount = params.activityLogs.filter(
      (a) =>
        inRange(a.createdAt) &&
        a.activityType === 'FOOD_DELIVERY_CONFIRMED' &&
        (a.actorUserId === m.userId || a.userId === m.userId)
    ).length;

    const totalWorkedMinutes = params.attendance
      .filter((att) => att.userId === m.userId && inRange(att.checkInAt))
      .reduce((acc, att) => acc + (att.totalWorkedMinutes ?? 0), 0);

    return {
      userId: m.userId,
      displayName: m.displayName,
      role: m.role,
      department: m.department,
      assignedTableCount,
      ordersHandledCount,
      requestsResolvedCount: resolvedReqs.length,
      avgRequestAckMinutes:
        ackMins.length > 0
          ? Number((ackMins.reduce((a, b) => a + b, 0) / ackMins.length).toFixed(1))
          : null,
      avgRequestResolutionMinutes:
        resMins.length > 0
          ? Number((resMins.reduce((a, b) => a + b, 0) / resMins.length).toFixed(1))
          : null,
      foodDeliveriesConfirmedCount,
      totalWorkedMinutes,
    };
  });
}

export function sortWaiterTablesByAssignment<
  T extends { id: string; displayName: string },
>(
  tables: readonly T[],
  assignedTableIds: ReadonlySet<string>
): T[] {
  return [...tables].sort((a, b) => {
    const aAssigned = assignedTableIds.has(a.id) ? 0 : 1;
    const bAssigned = assignedTableIds.has(b.id) ? 0 : 1;
    if (aAssigned !== bAssigned) return aAssigned - bAssigned;
    return a.displayName.localeCompare(b.displayName);
  });
}
