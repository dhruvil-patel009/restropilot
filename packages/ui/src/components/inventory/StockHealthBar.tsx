import { cn } from '@restropilot/utils';

export interface StockHealthBarProps {
  currentQuantity: number;
  reservedQuantity?: number;
  lowStockThreshold: number;
  maxStockLevel?: number | null;
  unitCode: string;
  className?: string;
}

export function StockHealthBar({
  currentQuantity,
  reservedQuantity = 0,
  lowStockThreshold,
  maxStockLevel,
  unitCode,
  className,
}: StockHealthBarProps) {
  const ceiling =
    maxStockLevel && maxStockLevel > 0
      ? maxStockLevel
      : Math.max(currentQuantity, lowStockThreshold * 2, 10);
  const fillPct = Math.max(0, Math.min(100, Math.round((currentQuantity / ceiling) * 100)));
  const thresholdPct =
    lowStockThreshold > 0
      ? Math.max(2, Math.min(98, Math.round((lowStockThreshold / ceiling) * 100)))
      : null;
  const available = Math.max(0, Number((currentQuantity - reservedQuantity).toFixed(4)));

  const barTone =
    currentQuantity <= 0
      ? 'bg-red-500'
      : lowStockThreshold > 0 && currentQuantity <= lowStockThreshold
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-foreground">
          {available} {unitCode} free
          {reservedQuantity > 0 ? (
            <span className="ml-1.5 font-normal text-muted-foreground">
              ({reservedQuantity} reserved)
            </span>
          ) : null}
        </span>
        <span className="text-muted-foreground">
          Reorder: {lowStockThreshold} {unitCode}
        </span>
      </div>
      <div
        className="relative h-2 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={fillPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Stock level ${available} ${unitCode}`}
      >
        <div
          className={cn('h-full rounded-full transition-all duration-300', barTone)}
          style={{ width: `${fillPct}%` }}
        />
        {thresholdPct !== null ? (
          <div
            className="absolute inset-y-0 w-0.5 bg-foreground/60"
            style={{ left: `${thresholdPct}%` }}
            title={`Reorder threshold: ${lowStockThreshold} ${unitCode}`}
          />
        ) : null}
      </div>
    </div>
  );
}
