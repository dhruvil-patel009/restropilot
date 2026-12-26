export type KitchenDelayState = 'ON_TRACK' | 'WARNING' | 'DELAYED';

export type KitchenPriorityLevel = 'NORMAL' | 'HIGH' | 'URGENT';

export interface KitchenSettingsInputLike {
  defaultStationId: string | null;
  ticketDisplayDensity: 'COMPACT' | 'COMFORTABLE' | 'TOUCH_LARGE';
  defaultPrepMinutes: number;
  delayWarningMinutes: number;
  urgentDelayMinutes: number;
  soundAlertsEnabled: boolean;
  autoPrintOnAccept: boolean;
  defaultPaperSize: '58mm' | '80mm' | 'A4';
  routingMode: 'ITEM_THEN_CATEGORY_THEN_FALLBACK' | 'CATEGORY_ONLY' | 'ALL_TO_DEFAULT';
  foodReadyDisplayEnabled: boolean;
  foodReadyToken: string | null;
  foodReadyChannelKey: string | null;
  kitchenThemePreference: 'orbit-dark' | 'ivory-luxe' | 'midnight-ocean' | 'royal-graphite' | 'system';
  version: number;
}

export interface KitchenStationLike {
  id: string;
  name: string;
  colorHex: string;
  defaultPrepMinutes: number;
  isActive: boolean;
  isDefaultFallback: boolean;
  deletedAt: string | null;
}

export interface KitchenRouteLike {
  menuItemId: string;
  stationId: string;
  isPrimary: boolean;
  prepTimeOverrideMinutes: number | null;
  sortOrder: number;
}

export interface KitchenMenuCategoryLike {
  id: string;
  defaultKitchenStationId?: string | null;
}

export interface KitchenMenuItemLike {
  id: string;
  categoryId: string;
  subcategoryId: string | null;
  prepTimeMinutes: number;
}

export interface KitchenTicketItemProgressLike {
  orderedQuantity: number;
  preparingQuantity: number;
  readyQuantity: number;
  cancelledQuantity: number;
}

export interface KitchenTicketMetricLike {
  id: string;
  stationId: string | null;
  stationNameSnapshot: string;
  stationColorSnapshot: string;
  status: 'QUEUED' | 'PREPARING' | 'READY' | 'COMPLETED' | 'CANCELLED';
  priority: KitchenPriorityLevel;
  expectedPrepMinutes: number;
  acceptedAt: string;
  prepStartedAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  items: readonly KitchenTicketItemProgressLike[];
}

export const DEFAULT_KITCHEN_SETTINGS: KitchenSettingsInputLike = {
  defaultStationId: null,
  ticketDisplayDensity: 'COMFORTABLE',
  defaultPrepMinutes: 15,
  delayWarningMinutes: 12,
  urgentDelayMinutes: 20,
  soundAlertsEnabled: true,
  autoPrintOnAccept: false,
  defaultPaperSize: '80mm',
  routingMode: 'ITEM_THEN_CATEGORY_THEN_FALLBACK',
  foodReadyDisplayEnabled: false,
  foodReadyToken: null,
  foodReadyChannelKey: null,
  kitchenThemePreference: 'orbit-dark',
  version: 1,
};

const PRIORITY_WEIGHT: Record<KitchenPriorityLevel, number> = {
  URGENT: 3,
  HIGH: 2,
  NORMAL: 1,
};

export function computeElapsedSeconds(
  startIso: string | null | undefined,
  nowMs: number = Date.now(),
  stopIso?: string | null
): number {
  if (!startIso) return 0;
  const startMs = new Date(startIso).getTime();
  if (Number.isNaN(startMs)) return 0;
  const endMs = stopIso ? new Date(stopIso).getTime() : nowMs;
  if (Number.isNaN(endMs)) return 0;
  return Math.max(0, Math.floor((endMs - startMs) / 1000));
}

export function computeElapsedMinutes(
  startIso: string | null | undefined,
  nowMs: number = Date.now(),
  stopIso?: string | null
): number {
  return Math.floor(computeElapsedSeconds(startIso, nowMs, stopIso) / 60);
}

export function formatKitchenClockDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function evaluateKitchenDelayState(
  elapsedMinutes: number,
  expectedPrepMinutes: number,
  delayWarningMinutes: number,
  urgentDelayMinutes: number
): KitchenDelayState {
  const warnAt = Math.min(delayWarningMinutes, Math.max(1, expectedPrepMinutes));
  const delayAt = Math.max(urgentDelayMinutes, expectedPrepMinutes);
  if (elapsedMinutes >= delayAt) return 'DELAYED';
  if (elapsedMinutes >= warnAt) return 'WARNING';
  return 'ON_TRACK';
}

export function sortKitchenTickets<T extends KitchenTicketMetricLike>(
  tickets: readonly T[],
  mode: 'PRIORITY_OLDEST' | 'OLDEST_FIRST' | 'STATION'
): T[] {
  return tickets.slice().sort((a, b) => {
    if (mode === 'PRIORITY_OLDEST') {
      const pDiff = (PRIORITY_WEIGHT[b.priority] ?? 1) - (PRIORITY_WEIGHT[a.priority] ?? 1);
      if (pDiff !== 0) return pDiff;
    } else if (mode === 'STATION') {
      const stCmp = a.stationNameSnapshot.localeCompare(b.stationNameSnapshot);
      if (stCmp !== 0) return stCmp;
    }
    return new Date(a.acceptedAt).getTime() - new Date(b.acceptedAt).getTime();
  });
}

export function deriveKitchenTicketProgress(items: readonly KitchenTicketItemProgressLike[]): {
  totalOrdered: number;
  totalReady: number;
  totalPreparing: number;
  totalCancelled: number;
  activeRemaining: number;
  percentReady: number;
} {
  let totalOrdered = 0;
  let totalReady = 0;
  let totalPreparing = 0;
  let totalCancelled = 0;

  for (const it of items) {
    totalOrdered += it.orderedQuantity;
    totalReady += it.readyQuantity;
    totalPreparing += it.preparingQuantity;
    totalCancelled += it.cancelledQuantity;
  }

  const netOrdered = Math.max(0, totalOrdered - totalCancelled);
  const activeRemaining = Math.max(0, netOrdered - totalReady);
  const percentReady =
    netOrdered === 0 ? 100 : Math.min(100, Math.round((totalReady / netOrdered) * 100));

  return {
    totalOrdered,
    totalReady,
    totalPreparing,
    totalCancelled,
    activeRemaining,
    percentReady,
  };
}

export interface ResolvedMenuStationPreview {
  source: 'ITEM_ROUTE' | 'CATEGORY_DEFAULT' | 'RESTAURANT_DEFAULT' | 'UNASSIGNED_FALLBACK';
  stations: Array<{ id: string | null; name: string; colorHex: string; expectedPrepMinutes: number }>;
}

/**
 * Pure mirror of PostgreSQL `day11_generate_kots_for_order` routing precedence:
 * 1) Item-level routes -> 2) Subcategory/Category default -> 3) Default fallback station -> 4) Unassigned queue.
 */
export function resolveMenuItemStationPreview(
  item: KitchenMenuItemLike,
  categories: readonly KitchenMenuCategoryLike[],
  itemRoutes: readonly KitchenRouteLike[],
  stations: readonly KitchenStationLike[],
  settings?: Pick<KitchenSettingsInputLike, 'routingMode' | 'defaultStationId' | 'defaultPrepMinutes'> | null
): ResolvedMenuStationPreview {
  const activeStations = stations.filter((s) => !s.deletedAt && s.isActive);
  const stationMap = new Map(activeStations.map((s) => [s.id, s]));
  const routingMode = settings?.routingMode ?? 'ITEM_THEN_CATEGORY_THEN_FALLBACK';
  const defaultPrep = settings?.defaultPrepMinutes ?? 15;

  if (routingMode === 'ITEM_THEN_CATEGORY_THEN_FALLBACK') {
    const matchedRoutes = itemRoutes
      .filter((r) => r.menuItemId === item.id && stationMap.has(r.stationId))
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder);

    if (matchedRoutes.length > 0) {
      return {
        source: 'ITEM_ROUTE',
        stations: matchedRoutes.map((r) => {
          const st = stationMap.get(r.stationId)!;
          return {
            id: st.id,
            name: st.name,
            colorHex: st.colorHex,
            expectedPrepMinutes:
              r.prepTimeOverrideMinutes ?? item.prepTimeMinutes ?? st.defaultPrepMinutes,
          };
        }),
      };
    }
  }

  if (routingMode === 'ITEM_THEN_CATEGORY_THEN_FALLBACK' || routingMode === 'CATEGORY_ONLY') {
    const subCat = item.subcategoryId
      ? categories.find((c) => c.id === item.subcategoryId)
      : undefined;
    const parentCat = categories.find((c) => c.id === item.categoryId);
    const catStationId =
      (subCat?.defaultKitchenStationId && stationMap.has(subCat.defaultKitchenStationId)
        ? subCat.defaultKitchenStationId
        : null) ??
      (parentCat?.defaultKitchenStationId && stationMap.has(parentCat.defaultKitchenStationId)
        ? parentCat.defaultKitchenStationId
        : null);

    if (catStationId) {
      const st = stationMap.get(catStationId)!;
      return {
        source: 'CATEGORY_DEFAULT',
        stations: [
          {
            id: st.id,
            name: st.name,
            colorHex: st.colorHex,
            expectedPrepMinutes: item.prepTimeMinutes ?? st.defaultPrepMinutes,
          },
        ],
      };
    }
  }

  const fallback =
    (settings?.defaultStationId ? stationMap.get(settings.defaultStationId) : undefined) ??
    activeStations.find((s) => s.isDefaultFallback);

  if (fallback) {
    return {
      source: 'RESTAURANT_DEFAULT',
      stations: [
        {
          id: fallback.id,
          name: fallback.name,
          colorHex: fallback.colorHex,
          expectedPrepMinutes: item.prepTimeMinutes ?? fallback.defaultPrepMinutes,
        },
      ],
    };
  }

  return {
    source: 'UNASSIGNED_FALLBACK',
    stations: [
      {
        id: null,
        name: 'Unassigned Fallback Queue',
        colorHex: '#F59E0B',
        expectedPrepMinutes: item.prepTimeMinutes ?? defaultPrep,
      },
    ],
  };
}

export interface KitchenPerformanceSummary {
  completedTickets: number;
  activeTickets: number;
  cancelledTickets: number;
  delayedTickets: number;
  completedItemUnits: number;
  avgAcceptanceToReadyMinutes: number | null;
  avgActivePrepMinutes: number | null;
  stationBreakdown: Array<{
    stationId: string | null;
    stationName: string;
    colorHex: string;
    activeTickets: number;
    completedTickets: number;
    delayedTickets: number;
    avgPrepMinutes: number | null;
    completedItemUnits: number;
  }>;
}

/**
 * Computes auditable kitchen KPIs strictly from persisted ticket timestamps (acceptedAt, prepStartedAt, readyAt).
 */
export function computeKitchenPerformanceMetrics(
  tickets: readonly KitchenTicketMetricLike[],
  options?: {
    stationIdFilter?: string | null;
    fromIso?: string | null;
    toIso?: string | null;
    nowMs?: number;
  }
): KitchenPerformanceSummary {
  const nowMs = options?.nowMs ?? Date.now();
  const fromMs = options?.fromIso ? new Date(options.fromIso).getTime() : null;
  const toMs = options?.toIso ? new Date(options.toIso).getTime() : null;

  const filtered = tickets.filter((t) => {
    if (options?.stationIdFilter && t.stationId !== options.stationIdFilter) return false;
    const accMs = new Date(t.acceptedAt).getTime();
    if (fromMs !== null && accMs < fromMs) return false;
    if (toMs !== null && accMs > toMs) return false;
    return true;
  });

  let completedTickets = 0;
  let activeTickets = 0;
  let cancelledTickets = 0;
  let delayedTickets = 0;
  let completedItemUnits = 0;

  let accToReadySumMins = 0;
  let accToReadyCount = 0;
  let activePrepSumMins = 0;
  let activePrepCount = 0;

  const stationAgg = new Map<
    string,
    {
      stationId: string | null;
      stationName: string;
      colorHex: string;
      activeTickets: number;
      completedTickets: number;
      delayedTickets: number;
      prepSumMins: number;
      prepCount: number;
      completedItemUnits: number;
    }
  >();

  for (const t of filtered) {
    const key = t.stationId ?? 'unassigned';
    const st = stationAgg.get(key) ?? {
      stationId: t.stationId,
      stationName: t.stationNameSnapshot,
      colorHex: t.stationColorSnapshot,
      activeTickets: 0,
      completedTickets: 0,
      delayedTickets: 0,
      prepSumMins: 0,
      prepCount: 0,
      completedItemUnits: 0,
    };

    const elapsedMins = computeElapsedMinutes(t.acceptedAt, nowMs, t.readyAt ?? t.completedAt);
    const isDelayed = t.status !== 'CANCELLED' && elapsedMins >= t.expectedPrepMinutes;
    if (isDelayed) {
      delayedTickets += 1;
      st.delayedTickets += 1;
    }

    if (t.status === 'CANCELLED') {
      cancelledTickets += 1;
    } else if (t.status === 'READY' || t.status === 'COMPLETED') {
      completedTickets += 1;
      st.completedTickets += 1;
      for (const it of t.items) {
        completedItemUnits += it.readyQuantity;
        st.completedItemUnits += it.readyQuantity;
      }
      if (t.readyAt) {
        const totalMins = computeElapsedMinutes(t.acceptedAt, nowMs, t.readyAt);
        accToReadySumMins += totalMins;
        accToReadyCount += 1;
        st.prepSumMins += totalMins;
        st.prepCount += 1;

        if (t.prepStartedAt) {
          const workMins = computeElapsedMinutes(t.prepStartedAt, nowMs, t.readyAt);
          activePrepSumMins += workMins;
          activePrepCount += 1;
        }
      }
    } else {
      activeTickets += 1;
      st.activeTickets += 1;
    }

    stationAgg.set(key, st);
  }

  return {
    completedTickets,
    activeTickets,
    cancelledTickets,
    delayedTickets,
    completedItemUnits,
    avgAcceptanceToReadyMinutes:
      accToReadyCount > 0 ? Math.round((accToReadySumMins / accToReadyCount) * 10) / 10 : null,
    avgActivePrepMinutes:
      activePrepCount > 0 ? Math.round((activePrepSumMins / activePrepCount) * 10) / 10 : null,
    stationBreakdown: Array.from(stationAgg.values()).map((s) => ({
      stationId: s.stationId,
      stationName: s.stationName,
      colorHex: s.colorHex,
      activeTickets: s.activeTickets,
      completedTickets: s.completedTickets,
      delayedTickets: s.delayedTickets,
      avgPrepMinutes: s.prepCount > 0 ? Math.round((s.prepSumMins / s.prepCount) * 10) / 10 : null,
      completedItemUnits: s.completedItemUnits,
    })),
  };
}
