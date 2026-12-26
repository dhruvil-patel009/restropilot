import * as React from 'react';
import { Copy, ExternalLink, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  Button,
  ErrorState,
  FoodReadyBoardView,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { KitchenStudioHeader } from '../../components/kitchen/KitchenStudioHeader';
import { useKitchenStudioBundle } from '../../hooks/useKitchenData';
import { useOrderStudioBundle } from '../../hooks/useOrderData';

export function FoodReadyPreviewPage() {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canManage = hasPermission(permissions, 'kitchen.settings.manage');

  const kitchenQuery = useKitchenStudioBundle();
  const orderQuery = useOrderStudioBundle();
  const [toast, setToast] = React.useState<string | null>(null);

  if (kitchenQuery.isLoading || orderQuery.isLoading) return <SkeletonLoader lines={8} />;

  if (kitchenQuery.error || orderQuery.error || !kitchenQuery.data || !orderQuery.data) {
    return (
      <ErrorState
        title="Unable to preview Food Ready Display"
        description="Verify kitchen and order read permissions."
        onRetry={() => {
          void kitchenQuery.refetch();
          void orderQuery.refetch();
        }}
      />
    );
  }

  const { settings, restaurant } = kitchenQuery.data;
  const publicOrders = orderQuery.data.orders
    .filter((o) => o.status === 'PREPARING' || o.status === 'READY')
    .map((o) => ({
      orderNumber: o.orderNumber,
      status: o.status as 'PREPARING' | 'READY',
      updatedAt: o.updatedAt,
    }));

  const customerBaseUrl =
    (import.meta.env.VITE_CUSTOMER_APP_URL as string | undefined)?.replace(/\/+$/, '') ||
    window.location.origin;
  const displayUrl = settings.foodReadyToken
    ? `${customerBaseUrl}/food-ready/${settings.foodReadyToken}`
    : null;

  return (
    <div className="space-y-6">
      <KitchenStudioHeader
        restaurantName={restaurant.name}
        title="Food Ready Customer Display"
        description="Optional waiting-area status board displaying strictly order numbers (PREPARING / READY) without customer PII or internal items."
        realtimeState={kitchenQuery.realtimeState}
        actions={
          canManage ? (
            <Button variant="outline" size="sm" onClick={() => navigate('/settings/kitchen')}>
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>Display Visibility Settings</span>
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 text-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-heading text-sm font-bold text-foreground">
              Public Display Status:
            </span>
            <StatusBadge
              label={settings.foodReadyDisplayEnabled ? 'Enabled Publicly' : 'Disabled'}
              tone={settings.foodReadyDisplayEnabled ? 'success' : 'warning'}
            />
          </div>
          {displayUrl ? (
            <p className="font-mono text-[11px] text-muted-foreground">{displayUrl}</p>
          ) : (
            <p className="text-muted-foreground">
              Enable Food Ready Display in Kitchen Settings to generate your opaque waiting-area link.
            </p>
          )}
        </div>

        {displayUrl ? (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard?.writeText(displayUrl);
                setToast('Food Ready Display URL copied to clipboard.');
              }}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Screen URL</span>
            </Button>
            {settings.foodReadyDisplayEnabled ? (
              <Button
                size="sm"
                variant="glow"
                onClick={() => window.open(displayUrl, '_blank', 'noopener,noreferrer')}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Public Screen</span>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-3xl border shadow-elevated">
        <FoodReadyBoardView
          restaurantName={restaurant.name}
          orders={publicOrders}
          isRealtimeConnected={kitchenQuery.realtimeState === 'CONNECTED'}
          isPreviewBanner
          onRefresh={() => void orderQuery.refetch()}
        />
      </div>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast title="Display URL Copied" description={toast} tone="success" onClose={() => setToast(null)} />
        </div>
      ) : null}
    </div>
  );
}
