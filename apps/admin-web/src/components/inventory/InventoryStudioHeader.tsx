import type { ReactNode } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  ChefHat,
  Package2,
  Settings,
  Timer,
  Truck,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { Breadcrumb, Button, OrbitTabs, PageHeader, StatusBadge } from '@restropilot/ui';
import type { InventoryRealtimeState } from '../../hooks/useInventoryData';

export interface InventoryStudioHeaderProps {
  restaurantName: string;
  title: string;
  description: string;
  realtimeState?: InventoryRealtimeState;
  openAlertsCount?: number;
  lowStockCount?: number;
  actions?: ReactNode;
}

const INVENTORY_TABS = [
  { id: 'overview', label: 'Command Center', path: '/inventory', Icon: Boxes, perm: 'inventory.read' as const },
  { id: 'items', label: 'Ingredients & Units', path: '/inventory/items', Icon: Package2, perm: 'inventory.read' as const },
  { id: 'operations', label: 'Stock, Audits & Wastage', path: '/inventory/operations', Icon: ArrowLeftRight, perm: 'inventory.read' as const },
  { id: 'batches', label: 'Batches & Expiry', path: '/inventory/batches', Icon: Timer, perm: 'inventory.read' as const },
  { id: 'purchasing', label: 'Suppliers & POs', path: '/inventory/purchasing', Icon: Truck, perm: 'inventory.purchases.manage' as const },
  { id: 'recipes', label: 'Recipe & Cost Studio', path: '/inventory/recipes', Icon: ChefHat, perm: 'inventory.recipes.manage' as const },
  { id: 'reports', label: 'Reports & Export', path: '/inventory/reports', Icon: BarChart3, perm: 'inventory.reports.read' as const },
] as const;

export function InventoryStudioHeader({
  restaurantName,
  title,
  description,
  realtimeState = 'CONNECTED',
  openAlertsCount = 0,
  lowStockCount = 0,
  actions,
}: InventoryStudioHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canManageSettings = hasPermission(permissions, 'inventory.settings.manage');

  const visibleTabs = INVENTORY_TABS.filter((tab) => {
    if (tab.id === 'purchasing') {
      return (
        hasPermission(permissions, 'inventory.purchases.manage') ||
        hasPermission(permissions, 'inventory.suppliers.manage')
      );
    }
    if (tab.id === 'recipes') {
      return (
        hasPermission(permissions, 'inventory.recipes.manage') ||
        hasPermission(permissions, 'inventory.costing.read')
      );
    }
    return hasPermission(permissions, tab.perm);
  });

  const activeId =
    visibleTabs.find((tab) =>
      tab.path === '/inventory'
        ? location.pathname === '/inventory'
        : location.pathname.startsWith(tab.path)
    )?.id ?? 'overview';

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: 'Orbit OS', onClick: () => navigate('/dashboard') },
          { label: 'Inventory Intelligence', onClick: () => navigate('/inventory') },
          ...(location.pathname !== '/inventory' ? [{ label: title }] : []),
        ]}
      />

      <PageHeader
        title={title}
        description={`${restaurantName} · ${description}`}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={
                realtimeState === 'CONNECTED'
                  ? 'Live Ledger Sync'
                  : realtimeState === 'RECONNECTING'
                    ? 'Reconnecting…'
                    : 'Polling Sync'
              }
              tone={
                realtimeState === 'CONNECTED'
                  ? 'emerald'
                  : realtimeState === 'RECONNECTING'
                    ? 'warning'
                    : 'info'
              }
              pulse={realtimeState === 'CONNECTED'}
            />
            {openAlertsCount > 0 ? (
              <StatusBadge label={`${openAlertsCount} Open Alert(s)`} tone="error" />
            ) : null}
            {lowStockCount > 0 ? (
              <StatusBadge label={`${lowStockCount} Low / Out`} tone="warning" dot={false} />
            ) : null}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            {canManageSettings ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate('/settings/inventory')}
              >
                <Settings className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Inventory Settings
              </Button>
            ) : null}
          </div>
        }
      />

      <OrbitTabs
        ariaLabel="Inventory Studio sections"
        tabs={visibleTabs.map((tab) => ({
          id: tab.id,
          label: tab.label,
          icon: <tab.Icon className="h-3.5 w-3.5" aria-hidden="true" />,
        }))}
        activeId={activeId}
        onSelect={(nextId) => {
          const target = visibleTabs.find((tab) => tab.id === nextId);
          if (target) navigate(target.path);
        }}
      />
    </div>
  );
}
