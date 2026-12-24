import type { TableShape, TableStatus } from '@restropilot/types';
import { cn } from '@restropilot/utils';
import { TABLE_STATUS_META } from './TableStatusBadge';

export interface TableShapeVisualProps {
  tableCode: string;
  displayName: string;
  capacity: number;
  shape: TableShape;
  status: TableStatus;
  rotationDeg?: number;
  sectionColorHex?: string | null;
  selected?: boolean;
  compact?: boolean;
  className?: string;
}

const SHAPE_CONTAINER_STYLE: Record<TableShape, string> = {
  ROUND: 'rounded-full',
  SQUARE: 'rounded-xl',
  RECTANGLE: 'rounded-xl',
  BOOTH: 'rounded-2xl border-x-4',
  COUNTER: 'rounded-md border-b-4',
};

export function TableShapeVisual({
  tableCode,
  displayName,
  capacity,
  shape,
  status,
  rotationDeg = 0,
  sectionColorHex,
  selected = false,
  compact = false,
  className,
}: TableShapeVisualProps) {
  const statusMeta = TABLE_STATUS_META[status];
  const seatPipCount = Math.min(8, Math.max(1, capacity));

  return (
    <div
      className={cn(
        'relative flex h-full w-full select-none flex-col items-center justify-center border-2 bg-card p-2 text-center shadow-subtle transition-shadow',
        SHAPE_CONTAINER_STYLE[shape],
        selected && 'ring-2 ring-primary ring-offset-2 ring-offset-background shadow-md',
        className
      )}
      style={{
        transform: rotationDeg ? `rotate(${rotationDeg}deg)` : undefined,
        borderColor: selected ? undefined : (sectionColorHex ?? statusMeta.hex),
      }}
      aria-label={`${displayName} (${tableCode}), ${capacity} seats, ${statusMeta.label}`}
    >
      {/* Status indicator dot */}
      <span
        className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border border-background shadow-sm"
        style={{ backgroundColor: statusMeta.hex }}
        aria-hidden="true"
      />

      {/* Counter-rotate text slightly only when helpful; keep crisp */}
      <span className="max-w-full truncate font-heading text-xs font-bold leading-tight text-foreground">
        {tableCode}
      </span>
      {!compact ? (
        <span className="mt-0.5 max-w-full truncate text-[10px] font-medium text-muted-foreground">
          {capacity} seats
        </span>
      ) : null}

      {/* Minimal visual chair pips */}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-0.5" aria-hidden="true">
        {Array.from({ length: seatPipCount }).map((_, idx) => (
          <span
            key={idx}
            className="h-1 w-1 rounded-full bg-muted-foreground/50"
          />
        ))}
        {capacity > seatPipCount ? (
          <span className="text-[8px] font-semibold text-muted-foreground">+{capacity - seatPipCount}</span>
        ) : null}
      </div>
    </div>
  );
}
