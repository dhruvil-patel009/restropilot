import type { DemoBookingStatus, DemoRequestType } from '@restropilot/types';
import { cn } from '@restropilot/utils';

const STATUS_META: Record<DemoBookingStatus, { label: string; className: string }> = {
  PENDING: {
    label: 'Pending',
    className: 'bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300',
  },
  CONFIRMED: {
    label: 'Confirmed',
    className: 'bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300',
  },
  CONTACTED: {
    label: 'Contacted',
    className: 'bg-indigo-500/15 text-indigo-700 border-indigo-500/30 dark:text-indigo-300',
  },
  RESCHEDULED: {
    label: 'Rescheduled',
    className: 'bg-orange-500/15 text-orange-700 border-orange-500/30 dark:text-orange-300',
  },
  COMPLETED: {
    label: 'Demo Completed',
    className: 'bg-teal-500/15 text-teal-700 border-teal-500/30 dark:text-teal-300',
  },
  FOLLOW_UP: {
    label: 'Follow-Up',
    className: 'bg-purple-500/15 text-purple-700 border-purple-500/30 dark:text-purple-300',
  },
  TRIAL_ACTIVE: {
    label: 'Trial Active',
    className: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300',
  },
  CONVERTED: {
    label: 'Converted',
    className: 'bg-emerald-600/15 text-emerald-800 border-emerald-600/30 dark:text-emerald-300',
  },
  NOT_INTERESTED: {
    label: 'Not Interested',
    className: 'bg-zinc-500/15 text-zinc-700 border-zinc-500/30 dark:text-zinc-300',
  },
  CANCELLED: {
    label: 'Cancelled',
    className: 'bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-300',
  },
  NO_SHOW: {
    label: 'No Show',
    className: 'bg-zinc-500/15 text-zinc-700 border-zinc-500/30 dark:text-zinc-300',
  },
};

export function BookingStatusBadge({ status }: { status: DemoBookingStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.PENDING;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

const REQUEST_TYPE_LABELS: Record<DemoRequestType, string> = {
  LIVE_DEMO: 'Live Demo',
  FREE_TRIAL: '7-Day Trial',
  CONTACT_ENQUIRY: 'Contact Enquiry',
};

export function RequestTypeBadge({ type }: { type: DemoRequestType }) {
  return (
    <span className="inline-flex items-center rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-semibold text-foreground">
      {REQUEST_TYPE_LABELS[type] ?? type}
    </span>
  );
}
