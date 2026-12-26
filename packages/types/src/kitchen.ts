export const KITCHEN_TICKET_STATUSES = [
  'QUEUED',
  'PREPARING',
  'READY',
  'COMPLETED',
  'CANCELLED',
] as const;

export type KitchenTicketStatus = (typeof KITCHEN_TICKET_STATUSES)[number];

export const KITCHEN_ITEM_STATUSES = [
  'QUEUED',
  'PREPARING',
  'READY',
  'CANCELLED',
] as const;

export type KitchenItemStatus = (typeof KITCHEN_ITEM_STATUSES)[number];

export const KITCHEN_PRIORITIES = ['NORMAL', 'HIGH', 'URGENT'] as const;

export type KitchenPriority = (typeof KITCHEN_PRIORITIES)[number];

export const KITCHEN_ROUTING_MODES = [
  'ITEM_THEN_CATEGORY_THEN_FALLBACK',
  'CATEGORY_ONLY',
  'ALL_TO_DEFAULT',
] as const;

export type KitchenRoutingMode = (typeof KITCHEN_ROUTING_MODES)[number];

export const KITCHEN_DISPLAY_DENSITIES = [
  'COMPACT',
  'COMFORTABLE',
  'TOUCH_LARGE',
] as const;

export type KitchenDisplayDensity = (typeof KITCHEN_DISPLAY_DENSITIES)[number];

export const KITCHEN_PAPER_SIZES = ['58mm', '80mm', 'A4'] as const;

export type KitchenPaperSize = (typeof KITCHEN_PAPER_SIZES)[number];

export interface KitchenStationRecord {
  id: string;
  restaurantId: string;
  name: string;
  code: string;
  description: string | null;
  colorHex: string;
  displayOrder: number;
  defaultPrepMinutes: number;
  isActive: boolean;
  isDefaultFallback: boolean;
  deletedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface KitchenStationMemberRecord {
  id: string;
  restaurantId: string;
  stationId: string;
  userId: string;
  fullName?: string;
  role?: string;
  isLead: boolean;
  isActive: boolean;
  assignedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MenuItemStationRouteRecord {
  id: string;
  restaurantId: string;
  menuItemId: string;
  stationId: string;
  isPrimary: boolean;
  prepTimeOverrideMinutes: number | null;
  sortOrder: number;
}

export interface KitchenSettingsRecord {
  id: string | null;
  restaurantId: string;
  defaultStationId: string | null;
  ticketDisplayDensity: KitchenDisplayDensity;
  defaultPrepMinutes: number;
  delayWarningMinutes: number;
  urgentDelayMinutes: number;
  soundAlertsEnabled: boolean;
  autoPrintOnAccept: boolean;
  defaultPaperSize: KitchenPaperSize;
  routingMode: KitchenRoutingMode;
  foodReadyDisplayEnabled: boolean;
  foodReadyToken: string | null;
  foodReadyChannelKey: string | null;
  kitchenThemePreference: 'orbit-dark' | 'ivory-luxe' | 'midnight-ocean' | 'royal-graphite' | 'system';
  version: number;
}

export interface KitchenTicketAddonSnapshot {
  groupName: string;
  addonName: string;
}

export interface KitchenTicketItemRecord {
  id: string;
  restaurantId: string;
  ticketId: string;
  orderId: string;
  orderItemId: string;
  menuItemId: string;
  stationId: string | null;
  itemNameSnapshot: string;
  variantNameSnapshot: string | null;
  addonsSummary: KitchenTicketAddonSnapshot[];
  allergens: string[];
  allergenNotes: string | null;
  dietaryTags: string[];
  specialInstructions: string | null;
  orderedQuantity: number;
  preparingQuantity: number;
  readyQuantity: number;
  servedQuantity?: number;
  cancelledQuantity: number;
  status: KitchenItemStatus;
  expectedPrepMinutes: number;
  startedAt: string | null;
  readyAt: string | null;
  servedAt?: string | null;
  servedBy?: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  updatedBy: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface KitchenTicketRecord {
  id: string;
  restaurantId: string;
  orderId: string;
  tableId: string;
  sessionId: string;
  stationId: string | null;
  ticketNumber: string;
  orderNumberSnapshot: string;
  tableLabelSnapshot: string;
  floorSectionSnapshot: string | null;
  stationNameSnapshot: string;
  stationColorSnapshot: string;
  orderSource: string;
  status: KitchenTicketStatus;
  priority: KitchenPriority;
  priorityReason: string | null;
  assignedChefId: string | null;
  assignedChefName?: string | null;
  isFallbackUnassigned: boolean;
  expectedPrepMinutes: number;
  acceptedAt: string;
  prepStartedAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  reprintCount: number;
  lastPrintedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  items: KitchenTicketItemRecord[];
}

export interface KitchenStatusHistoryRecord {
  id: string;
  restaurantId: string;
  ticketId: string;
  ticketItemId: string | null;
  eventKind:
    | 'TICKET_GENERATED'
    | 'ITEM_STATUS'
    | 'TICKET_STATUS'
    | 'PRIORITY_CHANGED'
    | 'CHEF_ASSIGNED'
    | 'STATION_REASSIGNED'
    | 'ITEM_CANCELLED'
    | 'TICKET_REPRINTED';
  fromStatus: string | null;
  toStatus: string | null;
  quantityDelta: number | null;
  fromPriority: string | null;
  toPriority: string | null;
  changedBy: string | null;
  changedByName?: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface KitchenPrintJobRecord {
  id: string;
  restaurantId: string;
  ticketId: string;
  stationId: string | null;
  paperSize: KitchenPaperSize;
  isReprint: boolean;
  printSequence: number;
  status: 'QUEUED' | 'PRINTED' | 'FAILED';
  errorMessage: string | null;
  printedBy: string | null;
  createdAt: string;
}

export interface PublicFoodReadyOrderEntry {
  orderNumber: string;
  status: 'PREPARING' | 'READY';
  updatedAt: string;
}

export interface PublicFoodReadyPayload {
  status: 'ACTIVE' | 'DISABLED' | 'INVALID' | 'UNAVAILABLE' | 'RATE_LIMITED';
  message?: string;
  channelKey?: string | null;
  themePreference?: string;
  restaurant?: {
    publicName: string;
    logoUrl: string | null;
    primaryColor: string;
    accentColor: string;
  };
  orders?: PublicFoodReadyOrderEntry[];
  fetchedAt?: string;
}

export interface KotPrintDocumentPayload {
  restaurantName: string;
  ticketNumber: string;
  orderNumber: string;
  tableLabel: string;
  floorSection: string | null;
  stationName: string;
  orderSource: string;
  acceptedAt: string;
  priority: KitchenPriority;
  isReprint: boolean;
  printSequence: number;
  paperSize: KitchenPaperSize;
  items: Array<{
    name: string;
    variant: string | null;
    quantity: number;
    addons: string[];
    allergens: string[];
    specialInstructions: string | null;
  }>;
}
