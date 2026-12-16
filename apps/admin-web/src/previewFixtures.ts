import type { OrderStatus, PaymentMethod, TableStatus } from '@restropilot/types';
import type { DateRangePreset, NotificationItem, RestaurantOption } from '@restropilot/ui';

export const PREVIEW_RESTAURANTS: RestaurantOption[] = [
  { id: '11111111-1111-4111-8111-111111111111', name: 'Emerald Spice Kitchen (Preview)' },
  { id: '22222222-2222-4222-8222-222222222222', name: 'Saffron Courtyard Bistro (Preview)' },
];

export interface PreviewKpiSet {
  billedSalesPaise: number;
  collectedPaymentsPaise: number;
  activeOrders: number;
  occupiedTables: string;
  pendingPaymentsPaise: number;
}

export const PREVIEW_KPI_BY_RANGE: Record<DateRangePreset, PreviewKpiSet> = {
  today: {
    billedSalesPaise: 4285000,
    collectedPaymentsPaise: 3840000,
    activeOrders: 11,
    occupiedTables: '8 / 14',
    pendingPaymentsPaise: 445000,
  },
  '7d': {
    billedSalesPaise: 28450000,
    collectedPaymentsPaise: 27910000,
    activeOrders: 11,
    occupiedTables: '8 / 14',
    pendingPaymentsPaise: 540000,
  },
  '30d': {
    billedSalesPaise: 114200000,
    collectedPaymentsPaise: 112900000,
    activeOrders: 11,
    occupiedTables: '8 / 14',
    pendingPaymentsPaise: 1300000,
  },
  month: {
    billedSalesPaise: 76400000,
    collectedPaymentsPaise: 75200000,
    activeOrders: 11,
    occupiedTables: '8 / 14',
    pendingPaymentsPaise: 1200000,
  },
};

export const PREVIEW_WEEKLY_REVENUE = [
  { day: 'Mon', amountPaise: 3100000 },
  { day: 'Tue', amountPaise: 2850000 },
  { day: 'Wed', amountPaise: 3420000 },
  { day: 'Thu', amountPaise: 3980000 },
  { day: 'Fri', amountPaise: 4860000 },
  { day: 'Sat', amountPaise: 5940000 },
  { day: 'Sun', amountPaise: 4300000 },
];

export const PREVIEW_PAYMENT_BREAKDOWN: { method: PaymentMethod; sharePct: number; amountPaise: number }[] = [
  { method: 'UPI', sharePct: 62, amountPaise: 2380800 },
  { method: 'CARD', sharePct: 24, amountPaise: 921600 },
  { method: 'CASH', sharePct: 14, amountPaise: 537600 },
];

export interface PreviewTableItem {
  code: string;
  name: string;
  capacity: number;
  status: TableStatus;
  guestCount?: number;
  amountPaise?: number;
}

export const PREVIEW_TABLES: PreviewTableItem[] = [
  { code: 'T-01', name: 'Table 01', capacity: 4, status: 'OCCUPIED', guestCount: 3, amountPaise: 148000 },
  { code: 'T-02', name: 'Table 02', capacity: 2, status: 'AVAILABLE' },
  { code: 'T-03', name: 'Table 03', capacity: 4, status: 'BILL_REQUESTED', guestCount: 4, amountPaise: 264000 },
  { code: 'T-04', name: 'Table 04', capacity: 6, status: 'PAYMENT_PENDING', guestCount: 5, amountPaise: 392000 },
  { code: 'T-05', name: 'Table 05', capacity: 4, status: 'CLEANING' },
  { code: 'T-06', name: 'Table 06', capacity: 2, status: 'OCCUPIED', guestCount: 2, amountPaise: 84000 },
];

export interface PreviewOrderRow {
  id: string;
  orderNumber: string;
  tableName: string;
  source: 'QR' | 'Waiter';
  status: OrderStatus;
  totalPaise: number;
}

export const PREVIEW_RECENT_ORDERS: PreviewOrderRow[] = [
  { id: 'o1', orderNumber: '#ORD-1042', tableName: 'Table 01', source: 'QR', status: 'PREPARING', totalPaise: 88000 },
  { id: 'o2', orderNumber: '#ORD-1041', tableName: 'Table 03', source: 'Waiter', status: 'READY', totalPaise: 142000 },
  { id: 'o3', orderNumber: '#ORD-1040', tableName: 'Table 06', source: 'QR', status: 'CONFIRMED', totalPaise: 84000 },
  { id: 'o4', orderNumber: '#ORD-1039', tableName: 'Table 04', source: 'Waiter', status: 'SERVED', totalPaise: 215000 },
];

export const PREVIEW_LOW_STOCK = [
  { sku: 'INV-PAN-01', name: 'Fresh Paneer', remaining: '2.2 kg', threshold: '3.0 kg' },
  { sku: 'INV-CRM-02', name: 'Cooking Cream', remaining: '1.5 L', threshold: '2.5 L' },
  { sku: 'INV-SAF-01', name: 'Kashmiri Saffron', remaining: '18 g', threshold: '25 g' },
];

export const INITIAL_PREVIEW_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n1',
    title: 'Development Preview Mode',
    body: 'Showing static fixture data. Real-time Supabase queries arrive in Day 3–4.',
    timeLabel: 'System',
    isRead: false,
  },
  {
    id: 'n2',
    title: 'Table 03 Bill Requested (Preview)',
    body: 'Sample waiter/customer notification layout for Emerald Command Center.',
    timeLabel: '2m ago',
    isRead: false,
  },
];
