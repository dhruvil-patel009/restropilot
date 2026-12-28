import type {
  InventoryAlertStatus,
  InventoryBatchStatus,
  InventoryCountStatus,
  PurchaseOrderStatus,
  StockMovementType,
} from '@restropilot/types';
import { StatusBadge, type StatusTone } from '../StatusBadge';

export function StockHealthBadge({
  currentQuantity,
  lowStockThreshold,
  isActive = true,
  className,
}: {
  currentQuantity: number;
  lowStockThreshold: number;
  isActive?: boolean;
  className?: string;
}) {
  if (!isActive) {
    return <StatusBadge label="Archived" tone="neutral" dot={false} className={className} />;
  }
  if (currentQuantity <= 0) {
    return <StatusBadge label="Out of Stock" tone="error" pulse className={className} />;
  }
  if (lowStockThreshold > 0 && currentQuantity <= lowStockThreshold) {
    return <StatusBadge label="Low Stock" tone="warning" pulse className={className} />;
  }
  return <StatusBadge label="Healthy" tone="success" className={className} />;
}

const BATCH_STATUS_META: Record<
  InventoryBatchStatus,
  { label: string; tone: StatusTone; pulse: boolean }
> = {
  AVAILABLE: { label: 'Available', tone: 'success', pulse: false },
  EXPIRING_SOON: { label: 'Expiring Soon', tone: 'warning', pulse: true },
  EXPIRED: { label: 'Expired', tone: 'error', pulse: true },
  QUARANTINED: { label: 'Quarantined', tone: 'ember', pulse: false },
  DEPLETED: { label: 'Depleted', tone: 'neutral', pulse: false },
};

export function BatchStatusBadge({
  status,
  className,
}: {
  status: InventoryBatchStatus;
  className?: string;
}) {
  const meta = BATCH_STATUS_META[status] ?? BATCH_STATUS_META.AVAILABLE;
  return (
    <StatusBadge
      label={meta.label}
      tone={meta.tone}
      pulse={meta.pulse}
      className={className}
    />
  );
}

const PO_STATUS_META: Record<
  PurchaseOrderStatus,
  { label: string; tone: StatusTone; pulse: boolean }
> = {
  DRAFT: { label: 'Draft', tone: 'neutral', pulse: false },
  ORDERED: { label: 'Ordered', tone: 'info', pulse: true },
  PARTIALLY_RECEIVED: { label: 'Partial GRN', tone: 'warning', pulse: true },
  RECEIVED: { label: 'Received', tone: 'success', pulse: false },
  CANCELLED: { label: 'Cancelled', tone: 'error', pulse: false },
};

export function PurchaseOrderStatusBadge({
  status,
  className,
}: {
  status: PurchaseOrderStatus;
  className?: string;
}) {
  const meta = PO_STATUS_META[status] ?? PO_STATUS_META.DRAFT;
  return (
    <StatusBadge
      label={meta.label}
      tone={meta.tone}
      pulse={meta.pulse}
      className={className}
    />
  );
}

const MOVEMENT_META: Record<
  StockMovementType,
  { label: string; tone: StatusTone }
> = {
  OPENING_STOCK: { label: 'Opening Stock', tone: 'emerald' },
  IN: { label: 'Manual Stock IN', tone: 'success' },
  OUT: { label: 'Manual Stock OUT', tone: 'ember' },
  PURCHASE_RECEIPT: { label: 'GRN Receipt', tone: 'success' },
  RECIPE_CONSUMPTION: { label: 'Recipe Consumption', tone: 'info' },
  WASTAGE: { label: 'Wastage', tone: 'error' },
  ADJUSTMENT: { label: 'Adjustment', tone: 'warning' },
  SUPPLIER_RETURN: { label: 'Supplier Return', tone: 'ember' },
  TRANSFER_OUT: { label: 'Transfer OUT', tone: 'warning' },
  TRANSFER_IN: { label: 'Transfer IN', tone: 'emerald' },
  REVERSAL: { label: 'Reversal', tone: 'info' },
  RESERVATION: { label: 'Reserved', tone: 'neutral' },
  RESERVATION_RELEASE: { label: 'Released', tone: 'neutral' },
};

export function StockMovementTypeBadge({
  movementType,
  className,
}: {
  movementType: StockMovementType;
  className?: string;
}) {
  const meta = MOVEMENT_META[movementType] ?? {
    label: movementType.replace(/_/g, ' '),
    tone: 'neutral' as StatusTone,
  };
  return <StatusBadge label={meta.label} tone={meta.tone} dot={false} className={className} />;
}

const ALERT_META: Record<InventoryAlertStatus, { label: string; tone: StatusTone }> = {
  OPEN: { label: 'Open Alert', tone: 'error' },
  ACKNOWLEDGED: { label: 'Acknowledged', tone: 'warning' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
};

export function InventoryAlertStatusBadge({
  status,
  className,
}: {
  status: InventoryAlertStatus;
  className?: string;
}) {
  const meta = ALERT_META[status] ?? ALERT_META.OPEN;
  return <StatusBadge label={meta.label} tone={meta.tone} className={className} />;
}

const COUNT_META: Record<InventoryCountStatus, { label: string; tone: StatusTone }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  IN_PROGRESS: { label: 'In Progress', tone: 'info' },
  PENDING_APPROVAL: { label: 'Pending Approval', tone: 'warning' },
  APPROVED: { label: 'Approved & Posted', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'error' },
};

export function InventoryCountStatusBadge({
  status,
  className,
}: {
  status: InventoryCountStatus;
  className?: string;
}) {
  const meta = COUNT_META[status] ?? COUNT_META.DRAFT;
  return <StatusBadge label={meta.label} tone={meta.tone} className={className} />;
}
