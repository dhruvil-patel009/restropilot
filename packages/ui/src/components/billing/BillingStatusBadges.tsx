import type {
  CashRegisterSessionStatus,
  InvoiceSettlementStatus,
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  RefundStatus,
} from '@restropilot/types';
import { StatusBadge, type StatusTone } from '../StatusBadge';

const INVOICE_STATUS_META: Record<
  InvoiceStatus,
  { label: string; tone: StatusTone; pulse: boolean }
> = {
  DRAFT: { label: 'Draft', tone: 'neutral', pulse: false },
  FINALIZED: { label: 'Finalized', tone: 'info', pulse: false },
  ISSUED: { label: 'Issued', tone: 'info', pulse: false },
  PAYMENT_PENDING: { label: 'Payment Pending', tone: 'warning', pulse: true },
  PAID: { label: 'Settled', tone: 'emerald', pulse: false },
  VOID: { label: 'Voided', tone: 'error', pulse: false },
  CREDITED: { label: 'Credited', tone: 'ember', pulse: false },
};

export function InvoiceStatusBadge({
  status,
  className,
}: {
  status: InvoiceStatus;
  className?: string;
}) {
  const meta = INVOICE_STATUS_META[status] ?? INVOICE_STATUS_META.FINALIZED;
  return (
    <StatusBadge
      label={meta.label}
      tone={meta.tone}
      pulse={meta.pulse}
      className={className}
    />
  );
}

const SETTLEMENT_META: Record<
  InvoiceSettlementStatus,
  { label: string; tone: StatusTone; pulse: boolean }
> = {
  UNPAID: { label: 'Unpaid', tone: 'warning', pulse: true },
  PARTIALLY_PAID: { label: 'Partially Paid', tone: 'ember', pulse: true },
  PAID: { label: 'Paid', tone: 'success', pulse: false },
  PARTIALLY_REFUNDED: { label: 'Partially Refunded', tone: 'warning', pulse: false },
  REFUNDED: { label: 'Refunded', tone: 'error', pulse: false },
};

export function SettlementStatusBadge({
  status,
  className,
}: {
  status: InvoiceSettlementStatus;
  className?: string;
}) {
  const meta = SETTLEMENT_META[status] ?? SETTLEMENT_META.UNPAID;
  return (
    <StatusBadge
      label={meta.label}
      tone={meta.tone}
      pulse={meta.pulse}
      className={className}
    />
  );
}

const PAYMENT_METHOD_META: Record<PaymentMethod, { label: string; tone: StatusTone }> = {
  UPI: { label: 'Direct UPI', tone: 'emerald' },
  CASH: { label: 'Cash Drawer', tone: 'success' },
  CARD: { label: 'External Card', tone: 'info' },
  OTHER: { label: 'Other Method', tone: 'neutral' },
};

export function PaymentMethodBadge({
  method,
  className,
}: {
  method: PaymentMethod;
  className?: string;
}) {
  const meta = PAYMENT_METHOD_META[method] ?? PAYMENT_METHOD_META.OTHER;
  return <StatusBadge label={meta.label} tone={meta.tone} dot={false} className={className} />;
}

const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; tone: StatusTone; pulse: boolean }> = {
  PENDING: { label: 'Pending', tone: 'warning', pulse: true },
  INITIATED: { label: 'Initiated', tone: 'info', pulse: true },
  AWAITING_VERIFICATION: { label: 'Awaiting Verification', tone: 'warning', pulse: true },
  VERIFIED: { label: 'Verified', tone: 'success', pulse: false },
  CONFIRMED: { label: 'Confirmed', tone: 'success', pulse: false },
  FAILED: { label: 'Failed', tone: 'error', pulse: false },
  CANCELLED: { label: 'Cancelled', tone: 'neutral', pulse: false },
  REJECTED: { label: 'Rejected', tone: 'error', pulse: false },
  PARTIALLY_REFUNDED: { label: 'Part. Refunded', tone: 'warning', pulse: false },
  REFUNDED: { label: 'Refunded', tone: 'error', pulse: false },
};

export function PaymentRecordStatusBadge({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) {
  const meta = PAYMENT_STATUS_META[status] ?? PAYMENT_STATUS_META.PENDING;
  return (
    <StatusBadge label={meta.label} tone={meta.tone} pulse={meta.pulse} className={className} />
  );
}

export function RegisterSessionBadge({
  status,
  className,
}: {
  status: CashRegisterSessionStatus;
  className?: string;
}) {
  return (
    <StatusBadge
      label={status === 'OPEN' ? 'Drawer Open' : 'Drawer Closed'}
      tone={status === 'OPEN' ? 'emerald' : 'neutral'}
      pulse={status === 'OPEN'}
      className={className}
    />
  );
}

const REFUND_META: Record<RefundStatus, { label: string; tone: StatusTone; pulse: boolean }> = {
  PENDING_APPROVAL: { label: 'Pending Approval', tone: 'warning', pulse: true },
  CONFIRMED: { label: 'Refund Confirmed', tone: 'success', pulse: false },
  REJECTED: { label: 'Rejected', tone: 'error', pulse: false },
};

export function RefundStatusBadge({
  status,
  className,
}: {
  status: RefundStatus;
  className?: string;
}) {
  const meta = REFUND_META[status] ?? REFUND_META.PENDING_APPROVAL;
  return (
    <StatusBadge label={meta.label} tone={meta.tone} pulse={meta.pulse} className={className} />
  );
}
