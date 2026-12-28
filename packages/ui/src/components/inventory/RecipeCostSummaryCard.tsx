import { cn, formatCurrencyFromPaise } from '@restropilot/utils';
import type { EffectiveRecipeCostBreakdown } from '@restropilot/types';
import { BentoCard } from '../BentoCard';
import { StatusBadge } from '../StatusBadge';

export interface RecipeCostSummaryCardProps {
  menuItemName: string;
  sellingPricePaise: number;
  taxRateBps?: number;
  costBreakdown: EffectiveRecipeCostBreakdown;
  currency?: string;
  className?: string;
}

export function RecipeCostSummaryCard({
  menuItemName,
  sellingPricePaise,
  taxRateBps = 0,
  costBreakdown,
  currency = 'INR',
  className,
}: RecipeCostSummaryCardProps) {
  const sellingExclTaxPaise =
    taxRateBps > 0
      ? Math.round((sellingPricePaise * 10000) / (10000 + taxRateBps))
      : sellingPricePaise;
  const grossMarginPaise = sellingExclTaxPaise - costBreakdown.costPerServingPaise;
  const foodCostPct =
    sellingExclTaxPaise > 0
      ? Number(((costBreakdown.costPerServingPaise / sellingExclTaxPaise) * 100).toFixed(1))
      : null;
  const grossMarginPct =
    sellingExclTaxPaise > 0
      ? Number(((grossMarginPaise / sellingExclTaxPaise) * 100).toFixed(1))
      : null;

  return (
    <BentoCard
      title={`Costing: ${menuItemName}`}
      description="Live ingredient bill-of-materials estimate using current weighted unit costs."
      badge={
        foodCostPct !== null ? (
          <StatusBadge
            label={`${foodCostPct}% Food Cost`}
            tone={foodCostPct <= 35 ? 'success' : foodCostPct <= 50 ? 'warning' : 'error'}
          />
        ) : undefined
      }
      className={cn(className)}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-border/70 bg-muted/50 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Selling Price (Excl. Tax)</p>
            <p className="mt-1 font-heading text-base font-bold text-foreground">
              {formatCurrencyFromPaise(sellingExclTaxPaise, currency)}
            </p>
          </div>
          <div className="rounded-lg border border-border/70 bg-muted/50 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Cost / Serving</p>
            <p className="mt-1 font-heading text-base font-bold text-orbit-ember">
              {formatCurrencyFromPaise(costBreakdown.costPerServingPaise, currency)}
            </p>
          </div>
          <div className="rounded-lg border border-border/70 bg-muted/50 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Ingredient Gross Margin</p>
            <p className="mt-1 font-heading text-base font-bold text-emerald-500">
              {formatCurrencyFromPaise(grossMarginPaise, currency)}
            </p>
          </div>
          <div className="rounded-lg border border-border/70 bg-muted/50 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Gross Margin %</p>
            <p className="mt-1 font-heading text-base font-bold text-foreground">
              {grossMarginPct !== null ? `${grossMarginPct}%` : 'N/A'}
            </p>
          </div>
        </div>

        {costBreakdown.lines.length > 0 ? (
          <div className="divide-y divide-border/60 rounded-lg border border-border/70">
            {costBreakdown.lines.map((line) => (
              <div
                key={`${line.scopeType}-${line.inventoryItemId}`}
                className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">{line.ingredientName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {line.wastageAdjustedBaseQuantity} {line.baseUnitCode} (incl. prep wastage) •{' '}
                    {line.scopeType}
                  </p>
                </div>
                <span className="shrink-0 font-semibold text-foreground">
                  {formatCurrencyFromPaise(line.lineCostPaise, currency)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Add active recipe ingredients to calculate live serving cost.
          </p>
        )}

        <p className="text-[11px] text-muted-foreground">
          Ingredient gross margin reflects recipe ingredient cost only and excludes kitchen labor,
          utilities, packaging overheads, and unrecorded operational wastage.
        </p>
      </div>
    </BentoCard>
  );
}
