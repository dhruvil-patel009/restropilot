import {
  Activity,
  BarChart3,
  ChefHat,
  History,
  Maximize2,
  MonitorPlay,
  Route,
  Settings,
  Sliders,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { Breadcrumb, Button, OrbitTabs, PageHeader, StatusBadge } from '@restropilot/ui';
import type { KitchenRealtimeState } from '../../hooks/useKitchenData';

export interface KitchenStudioHeaderProps {
  restaurantName: string;
  title: string;
  description: string;
  realtimeState?: KitchenRealtimeState;
  activeCount?: number;
  actions?: React.ReactNode;
}

const KITCHEN_TABS = [
  { id: 'board', label: 'Command Center', path: '/kitchen', Icon: ChefHat },
  { id: 'fullscreen', label: 'Fullscreen KDS', path: '/kitchen/fullscreen', Icon: Maximize2 },
  { id: 'stations', label: 'Stations & Chefs', path: '/kitchen/stations', Icon: Sliders },
  { id: 'routing', label: 'Menu Routing', path: '/kitchen/routing', Icon: Route },
  { id: 'history', label: 'Ticket History', path: '/kitchen/history', Icon: History },
  { id: 'performance', label: 'Performance', path: '/kitchen/performance', Icon: BarChart3 },
  { id: 'food-ready', label: 'Food Ready TV', path: '/kitchen/food-ready', Icon: MonitorPlay },
] as const;

export function KitchenStudioHeader({
  restaurantName,
  title,
  description,
  realtimeState = 'CONNECTED',
  activeCount = 0,
  actions,
}: KitchenStudioHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canManageSettings = hasPermission(permissions, 'kitchen.settings.manage');

  const activeId =
    KITCHEN_TABS.find((t) =>
      t.path === '/kitchen'
        ? location.pathname === '/kitchen' ||
          location.pathname.startsWith('/kitchen/station/') ||
          location.pathname.startsWith('/kitchen/tickets/')
        : location.pathname.startsWith(t.path)
    )?.id ?? 'board';

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: 'Orbit OS', onClick: () => navigate('/dashboard') },
          { label: 'Kitchen Studio', onClick: () => navigate('/kitchen') },
          ...(location.pathname !== '/kitchen' ? [{ label: title }] : []),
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
                  ? 'KDS Live Sync'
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
            {activeCount > 0 ? (
              <StatusBadge label={`${activeCount} Active KOTs`} tone="warning" dot={false} />
            ) : null}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            {canManageSettings ? (
              <Button variant="outline" size="sm" onClick={() => navigate('/settings/kitchen')}>
                <Settings className="h-4 w-4" aria-hidden="true" />
                <span>Kitchen Settings</span>
              </Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => navigate('/orders')}>
              <Activity className="h-4 w-4" aria-hidden="true" />
              <span>Order Center</span>
            </Button>
          </div>
        }
      />

      <OrbitTabs
        ariaLabel="Kitchen Display System modules"
        activeId={activeId}
        onSelect={(id) => {
          const found = KITCHEN_TABS.find((t) => t.id === id);
          if (found) navigate(found.path);
        }}
        tabs={KITCHEN_TABS.map(({ id, label, Icon }) => ({
          id,
          label,
          icon: <Icon className="h-4 w-4" aria-hidden="true" />,
          badge: id === 'board' && activeCount > 0 ? activeCount : undefined,
        }))}
      />
    </div>
  );
}
