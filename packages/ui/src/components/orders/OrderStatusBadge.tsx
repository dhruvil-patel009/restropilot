import { Bell, CheckCircle2, ChefHat, Clock, Droplets, HelpCircle, Receipt, Sparkles, XCircle } from 'lucide-react';
import type { OrderStatus, ServiceRequestStatus, ServiceRequestType } from '@restropilot/types';
import { cn } from '@restropilot/utils';

const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; badgeClass: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  PENDING: {
    label: 'Pending Approval',
    badgeClass:
      'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    Icon: Clock,
  },
  NEW: {
    label: 'New',
    badgeClass:
      'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    Icon: Sparkles,
  },
  ACCEPTED: {
    label: 'Accepted',
    badgeClass:
      'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  CONFIRMED: {
    label: 'Confirmed',
    badgeClass:
      'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  PREPARING: {
    label: 'Preparing',
    badgeClass:
      'border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
    Icon: ChefHat,
  },
  READY: {
    label: 'Ready to Serve',
    badgeClass:
      'border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
    Icon: Sparkles,
  },
  SERVED: {
    label: 'Served',
    badgeClass:
      'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200',
    Icon: CheckCircle2,
  },
  REJECTED: {
    label: 'Rejected',
    badgeClass:
      'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300',
    Icon: XCircle,
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass:
      'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
    Icon: XCircle,
  },
};

export const ORDER_SOURCE_LABELS: Record<string, string> = {
  CUSTOMER_QR: 'Customer QR',
  WAITER: 'Waiter POS',
  WAITER_MANUAL: 'Waiter POS',
  MANAGER: 'Manager POS',
  ADMIN: 'Admin POS',
};

export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  const cfg = ORDER_STATUS_CONFIG[status] ?? ORDER_STATUS_CONFIG.PENDING;
  const Icon = cfg.Icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        cfg.badgeClass,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

const REQUEST_TYPE_META: Record<
  ServiceRequestType,
  { label: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  CALL_WAITER: { label: 'Call Waiter', Icon: Bell },
  REQUEST_WATER: { label: 'Drinking Water', Icon: Droplets },
  REQUEST_ASSISTANCE: { label: 'Table Assistance', Icon: HelpCircle },
  REQUEST_BILL: { label: 'Request Bill', Icon: Receipt },
};

const REQUEST_STATUS_CLASS: Record<ServiceRequestStatus, string> = {
  PENDING:
    'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  ACKNOWLEDGED:
    'border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  IN_PROGRESS:
    'border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  RESOLVED:
    'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  CANCELLED:
    'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function ServiceRequestBadge({
  requestType,
  status,
  className,
}: {
  requestType: ServiceRequestType;
  status?: ServiceRequestStatus;
  className?: string;
}) {
  const meta = REQUEST_TYPE_META[requestType] ?? REQUEST_TYPE_META.REQUEST_ASSISTANCE;
  const Icon = meta.Icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        status
          ? REQUEST_STATUS_CLASS[status]
          : 'border-border bg-muted/50 text-foreground',
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
      {status ? <span className="opacity-75">· {status}</span> : null}
    </span>
  );
}
