export type CanonicalOrderLifecycleStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY'
  | 'SERVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'NEW'
  | 'CONFIRMED';

export type DiningAuthPolicyMode =
  | 'DISABLED'
  | 'STAFF_ACTIVATED_SESSION'
  | 'SHORT_LIVED_QR_TOKEN';

export interface OrderingPolicyShape {
  dineInEnabled: boolean;
  takeawayEnabled: boolean;
  qrOrderingEnabled: boolean;
  diningAuthPolicy: DiningAuthPolicyMode;
  requireWaiterApproval: boolean;
  requireTablePinForSession: boolean;
  sessionCredentialTtlMinutes: number;
  allowAdditionalOrders: boolean;
  customerCancelWindowMinutes: number;
  customerCanCancelAccepted: boolean;
  maxQuantityPerItem: number;
  maxItemsPerOrder: number;
  allowSpecialInstructions: boolean;
  allowCallWaiter: boolean;
  allowBillRequest: boolean;
  requireCancelApproval: boolean;
  defaultPrepMinutes: number;
  showPrepTimeEstimates: boolean;
  soundAlertNewOrder: boolean;
}

export const DEFAULT_ORDERING_SETTINGS: OrderingPolicyShape = {
  dineInEnabled: true,
  takeawayEnabled: false,
  qrOrderingEnabled: false,
  diningAuthPolicy: 'DISABLED',
  requireWaiterApproval: true,
  requireTablePinForSession: false,
  sessionCredentialTtlMinutes: 120,
  allowAdditionalOrders: true,
  customerCancelWindowMinutes: 5,
  customerCanCancelAccepted: false,
  maxQuantityPerItem: 20,
  maxItemsPerOrder: 40,
  allowSpecialInstructions: true,
  allowCallWaiter: true,
  allowBillRequest: true,
  requireCancelApproval: true,
  defaultPrepMinutes: 15,
  showPrepTimeEstimates: true,
  soundAlertNewOrder: true,
};

export function normalizeOrderingSettings(
  rawOrderingCfg: unknown,
  legacyRow?: {
    dine_in_enabled?: boolean | null;
    takeaway_enabled?: boolean | null;
    allow_customer_self_order?: boolean | null;
    require_waiter_approval?: boolean | null;
    allow_call_waiter?: boolean | null;
    allow_bill_request?: boolean | null;
    allow_special_instructions?: boolean | null;
    require_cancel_approval?: boolean | null;
    default_prep_minutes?: number | null;
  } | null
): OrderingPolicyShape {
  const obj =
    rawOrderingCfg && typeof rawOrderingCfg === 'object'
      ? (rawOrderingCfg as Record<string, unknown>)
      : {};

  const rawPolicy = typeof obj.diningAuthPolicy === 'string' ? obj.diningAuthPolicy.toUpperCase() : '';
  const diningAuthPolicy: DiningAuthPolicyMode =
    rawPolicy === 'STAFF_ACTIVATED_SESSION' || rawPolicy === 'SHORT_LIVED_QR_TOKEN'
      ? rawPolicy
      : 'DISABLED';

  const qrEnabledRaw = obj.qrOrderingEnabled === true;
  const qrOrderingEnabled = qrEnabledRaw && diningAuthPolicy !== 'DISABLED';

  const clampInt = (val: unknown, fallback: number, min: number, max: number) => {
    const n = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };

  return {
    dineInEnabled: legacyRow?.dine_in_enabled ?? DEFAULT_ORDERING_SETTINGS.dineInEnabled,
    takeawayEnabled: legacyRow?.takeaway_enabled ?? DEFAULT_ORDERING_SETTINGS.takeawayEnabled,
    qrOrderingEnabled,
    diningAuthPolicy,
    requireWaiterApproval:
      legacyRow?.require_waiter_approval ?? DEFAULT_ORDERING_SETTINGS.requireWaiterApproval,
    requireTablePinForSession: obj.requireTablePinForSession === true,
    sessionCredentialTtlMinutes: clampInt(obj.sessionCredentialTtlMinutes, 120, 15, 480),
    allowAdditionalOrders: obj.allowAdditionalOrders !== false,
    customerCancelWindowMinutes: clampInt(obj.customerCancelWindowMinutes, 5, 0, 30),
    customerCanCancelAccepted: obj.customerCanCancelAccepted === true,
    maxQuantityPerItem: clampInt(obj.maxQuantityPerItem, 20, 1, 50),
    maxItemsPerOrder: clampInt(obj.maxItemsPerOrder, 40, 1, 100),
    allowSpecialInstructions:
      legacyRow?.allow_special_instructions ?? DEFAULT_ORDERING_SETTINGS.allowSpecialInstructions,
    allowCallWaiter: legacyRow?.allow_call_waiter ?? DEFAULT_ORDERING_SETTINGS.allowCallWaiter,
    allowBillRequest: legacyRow?.allow_bill_request ?? DEFAULT_ORDERING_SETTINGS.allowBillRequest,
    requireCancelApproval:
      legacyRow?.require_cancel_approval ?? DEFAULT_ORDERING_SETTINGS.requireCancelApproval,
    defaultPrepMinutes: clampInt(legacyRow?.default_prep_minutes, 15, 1, 180),
    showPrepTimeEstimates: obj.showPrepTimeEstimates !== false,
    soundAlertNewOrder: obj.soundAlertNewOrder !== false,
  };
}

const VALID_TRANSITIONS: Record<string, readonly string[]> = {
  NEW: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  PENDING: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'READY', 'SERVED', 'CANCELLED'],
  ACCEPTED: ['PREPARING', 'READY', 'SERVED', 'CANCELLED'],
  PREPARING: ['READY', 'SERVED', 'CANCELLED'],
  READY: ['SERVED', 'CANCELLED'],
  SERVED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function getAllowedNextOrderStatuses(current: string): string[] {
  return [...(VALID_TRANSITIONS[current] ?? [])];
}

export function canTransitionOrderStatus(from: string, to: string): boolean {
  return (VALID_TRANSITIONS[from] ?? []).includes(to);
}

export function formatOrderAgeMinutes(createdAtIso: string, now: Date = new Date()): number {
  const createdMs = new Date(createdAtIso).getTime();
  if (!Number.isFinite(createdMs)) return 0;
  return Math.max(0, Math.floor((now.getTime() - createdMs) / 60000));
}

export function formatOrderAgeLabel(createdAtIso: string, now: Date = new Date()): string {
  const mins = formatOrderAgeMinutes(createdAtIso, now);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

export function createClientIdempotencyKey(prefix = 'ord'): string {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function calculateSessionOrderTotals(
  orders: readonly {
    id: string;
    status: string;
    subtotalPaise: number;
    estimatedTaxPaise: number;
    totalPaise: number;
  }[]
): {
  activeOrderCount: number;
  subtotalPaise: number;
  estimatedTaxPaise: number;
  totalPaise: number;
  eligibleOrderIds: string[];
} {
  let activeOrderCount = 0;
  let subtotalPaise = 0;
  let estimatedTaxPaise = 0;
  let totalPaise = 0;
  const eligibleOrderIds: string[] = [];

  for (const order of orders) {
    if (order.status === 'REJECTED' || order.status === 'CANCELLED') continue;
    activeOrderCount += 1;
    subtotalPaise += Math.max(0, order.subtotalPaise);
    estimatedTaxPaise += Math.max(0, order.estimatedTaxPaise);
    totalPaise += Math.max(0, order.totalPaise);
    eligibleOrderIds.push(order.id);
  }

  return {
    activeOrderCount,
    subtotalPaise,
    estimatedTaxPaise,
    totalPaise,
    eligibleOrderIds,
  };
}

/**
 * Plays a gentle dual-tone chime via Web Audio API when permitted by browser autoplay policy.
 * Never throws when blocked prior to user interaction or in SSR/test environments.
 */
export function playNewOrderAlertChime(enabled = true): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    const now = ctx.currentTime;
    const playTone = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };
    playTone(587.33, now, 0.14); // D5
    playTone(880, now + 0.16, 0.22); // A5
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 600);
  } catch {
    // Respect browser autoplay restrictions silently
  }
}
