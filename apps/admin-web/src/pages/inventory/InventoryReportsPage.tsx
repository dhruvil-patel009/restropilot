import { Download, Printer } from 'lucide-react';
import type { MenuProfitabilityRow } from '@restropilot/types';
import {
  BentoCard,
  Button,
  DataTable,
  ErrorState,
  SkeletonLoader,
  StatCard,
} from '@restropilot/ui';
import {
  computeInventoryValuationPaise,
  computeMenuMarginMetrics,
  computeRecipeCostSummary,
  formatCurrencyFromPaise,
} from '@restropilot/utils';
import { useInventoryCommandBundle } from '../../hooks/useInventoryData';
import { useMenuStudioBundle } from '../../hooks/useMenuData';
import { downloadInventoryCsvReport } from '../../services/inventoryExportService';
import { InventoryStudioHeader } from '../../components/inventory/InventoryStudioHeader';

export interface InventoryReportsPageProps {
  restaurantName: string;
  currency: string;
}

export function InventoryReportsPage({
  restaurantName,
  currency,
}: InventoryReportsPageProps) {
  const invQuery = useInventoryCommandBundle();
  const menuQuery = useMenuStudioBundle();

  if (invQuery.isLoading || menuQuery.isLoading) {
    return (
      <div className="space-y-6">
        <InventoryStudioHeader
          restaurantName={restaurantName}
          title="Inventory Intelligence Reports"
          description="Formula-safe CSV exports, valuation ledger, food-cost margins, wastage summary, and procurement totals."
          realtimeState={invQuery.realtimeState}
        />
        <SkeletonLoader className="h-72 w-full" />
      </div>
    );
  }

  if (invQuery.error || !invQuery.data) {
    return (
      <div className="space-y-6">
        <InventoryStudioHeader
          restaurantName={restaurantName}
          title="Inventory Intelligence Reports"
          description="Formula-safe CSV exports, valuation ledger, food-cost margins, wastage summary, and procurement totals."
          realtimeState={invQuery.realtimeState}
        />
        <ErrorState
          title="Unable to compile inventory reports"
          description={invQuery.error instanceof Error ? invQuery.error.message : 'Network error'}
          onRetry={() => void invQuery.refetch()}
        />
      </div>
    );
  }

  const bundle = invQuery.data;
  const menuBundle = menuQuery.data;
  const activeItems = bundle.items.filter((i) => i.isActive && !i.deletedAt);
  const itemsById = new Map(bundle.items.map((i) => [i.id, i]));
  const catsById = new Map((menuBundle?.categories ?? []).map((c) => [c.id, c.name]));

  const totalValuationPaise = bundle.hasSensitiveCostingAccess
    ? computeInventoryValuationPaise(activeItems)
    : 0;
  const totalWastageCostPaise = bundle.hasSensitiveCostingAccess
    ? bundle.wastage.reduce((acc, w) => acc + w.estimatedCostPaise, 0)
    : 0;
  const totalPoSpendPaise = bundle.hasSensitiveCostingAccess
    ? bundle.goodsReceipts.reduce((acc, g) => acc + g.totalCostPaise, 0)
    : 0;

  const profitabilityRows: MenuProfitabilityRow[] = (menuBundle?.items ?? [])
    .filter((m) => !m.deletedAt)
    .map((menuItem) => {
      const recipe = bundle.recipes.find((r) => r.menuItemId === menuItem.id && r.isActive);
      const breakdown = recipe
        ? computeRecipeCostSummary({
            recipe,
            inventoryItemsById: itemsById,
          })
        : null;
      const sellingPaise = menuItem.promoPricePaise ?? menuItem.basePricePaise;
      const taxRateBps =
        menuItem.taxRateBpsOverride ?? menuBundle?.taxConfig.defaultTaxRateBps ?? 0;
      const margin = computeMenuMarginMetrics({
        sellingPricePaise: sellingPaise,
        taxRateBps,
        ingredientCostPaise: breakdown?.costPerServingPaise ?? 0,
      });

      return {
        menuItemId: menuItem.id,
        itemName: menuItem.name,
        categoryName: catsById.get(menuItem.categoryId) ?? 'Menu',
        recipeId: recipe?.id ?? null,
        recipeVersion: recipe?.versionNumber ?? null,
        hasRecipe: Boolean(recipe),
        sellingPricePaise: sellingPaise,
        taxRateBps,
        sellingExclTaxPaise: margin.sellingExclTaxPaise,
        ingredientCostPaise: breakdown?.costPerServingPaise ?? 0,
        ingredientGrossMarginPaise: margin.ingredientGrossMarginPaise,
        ingredientGrossMarginPct: margin.ingredientGrossMarginPct,
        foodCostPct: margin.foodCostPct,
      };
    });

  const handleExportStockCsv = () => {
    downloadInventoryCsvReport({
      filename: 'restropilot-stock-valuation.csv',
      headers: [
        'SKU',
        'Ingredient',
        'Type',
        'On Hand',
        'Reserved',
        'Available',
        'Unit',
        'Reorder Level',
        'Unit Cost (Minor)',
        'Valuation (Minor)',
      ],
      rows: activeItems.map((i) => [
        i.sku,
        i.name,
        i.itemType,
        i.currentQuantity,
        i.reservedQuantity,
        i.availableQuantity,
        i.unit,
        i.lowStockThreshold,
        bundle.hasSensitiveCostingAccess ? i.averageCostPaise || i.currentUnitCostPaise : null,
        bundle.hasSensitiveCostingAccess ? i.estimatedValuationPaise : null,
      ]),
    });
  };

  const handleExportMarginsCsv = () => {
    downloadInventoryCsvReport({
      filename: 'restropilot-menu-food-costing.csv',
      headers: [
        'Menu Dish',
        'Category',
        'Recipe Version',
        'Selling Excl Tax (Minor)',
        'Ingredient Cost (Minor)',
        'Ingredient Gross Margin (Minor)',
        'Food Cost %',
      ],
      rows: profitabilityRows.map((r) => [
        r.itemName,
        r.categoryName,
        r.recipeVersion ?? 'Unmapped',
        r.sellingExclTaxPaise,
        r.ingredientCostPaise,
        r.ingredientGrossMarginPaise,
        r.foodCostPct ?? 'N/A',
      ]),
    });
  };

  const handleExportWastageCsv = () => {
    downloadInventoryCsvReport({
      filename: 'restropilot-wastage-report.csv',
      headers: [
        'Date',
        'Ingredient',
        'Reason',
        'Base Qty',
        'Unit',
        'Already Consumed In Prep',
        'Estimated Cost (Minor)',
        'Notes',
      ],
      rows: bundle.wastage.map((w) => [
        w.recordedAt,
        itemsById.get(w.inventoryItemId)?.name ?? 'Ingredient',
        w.reason,
        w.baseQuantity,
        w.unitCode,
        w.alreadyConsumedInPrep,
        bundle.hasSensitiveCostingAccess ? w.estimatedCostPaise : null,
        w.notes ?? '',
      ]),
    });
  };

  return (
    <div className="space-y-6">
      <InventoryStudioHeader
        restaurantName={restaurantName}
        title="Inventory Intelligence Reports"
        description="Formula-safe CSV exports and live menu food-cost margin analytics."
        realtimeState={invQuery.realtimeState}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleExportStockCsv}>
              <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Export Valuation CSV
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Print Summary
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard
          title="Stock Valuation"
          value={
            bundle.hasSensitiveCostingAccess
              ? formatCurrencyFromPaise(totalValuationPaise, currency)
              : 'Restricted'
          }
          accent="available"
        />
        <StatCard
          title="Recorded GRN Spend"
          value={
            bundle.hasSensitiveCostingAccess
              ? formatCurrencyFromPaise(totalPoSpendPaise, currency)
              : 'Restricted'
          }
          accent="primary"
        />
        <StatCard
          title="Recorded Wastage"
          value={
            bundle.hasSensitiveCostingAccess
              ? formatCurrencyFromPaise(totalWastageCostPaise, currency)
              : `${bundle.wastage.length} log(s)`
          }
          accent="ember"
        />
        <StatCard
          title="Mapped Dishes"
          value={`${profitabilityRows.filter((r) => r.hasRecipe).length} / ${profitabilityRows.length}`}
          accent="info"
        />
      </div>

      <BentoCard
        title="Menu Food Cost & Ingredient Gross Margin Report"
        description="Ingredient gross margin reflects mapped recipe ingredient costs only and does not represent operating net profit."
        action={
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={handleExportMarginsCsv}>
              <Download className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Food Cost CSV
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={handleExportWastageCsv}>
              <Download className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Wastage CSV
            </Button>
          </div>
        }
      >
        <DataTable<MenuProfitabilityRow>
          rows={profitabilityRows}
          rowKey={(row) => row.menuItemId}
          emptyMessage="Create menu items and recipes to analyze food costing."
          columns={[
            {
              key: 'dish',
              header: 'Menu Dish',
              render: (row) => (
                <div>
                  <p className="font-semibold text-foreground">{row.itemName}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.categoryName} · {row.hasRecipe ? `Recipe v${row.recipeVersion}` : 'Unmapped'}
                  </p>
                </div>
              ),
            },
            {
              key: 'sell',
              header: 'Selling (Excl Tax)',
              align: 'right',
              render: (row) => formatCurrencyFromPaise(row.sellingExclTaxPaise, currency),
            },
            {
              key: 'cost',
              header: 'Ingredient Cost',
              align: 'right',
              render: (row) =>
                bundle.hasSensitiveCostingAccess
                  ? formatCurrencyFromPaise(row.ingredientCostPaise, currency)
                  : 'Restricted',
            },
            {
              key: 'margin',
              header: 'Ingredient Gross Margin',
              align: 'right',
              render: (row) =>
                bundle.hasSensitiveCostingAccess
                  ? `${formatCurrencyFromPaise(row.ingredientGrossMarginPaise, currency)} (${row.foodCostPct ?? '—'}% cost)`
                  : 'Restricted',
            },
          ]}
        />
      </BentoCard>
    </div>
  );
}
