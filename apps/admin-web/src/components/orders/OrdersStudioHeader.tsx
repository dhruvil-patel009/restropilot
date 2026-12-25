import { BellRing, ClipboardList, History, PlusCircle, ShoppingBag, Users } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { Breadcrumb, Button, OrbitTabs, PageHeader, StatusBadge } from '@restropilot/ui';

export interface OrdersStudioHeaderProps {
  restaurantName: string;
  title: string;
  description: string;
  pendingCount?: number;
  requestsCount?: number;
  actions?: React.ReactNode;
}

const ORDER_TABS = [
  { id: 'command', label: 'Live Command Center', path: '/orders', Icon: ShoppingBag },
  { id: 'sessions', label: 'Active Sessions', path: '/orders/sessions', Icon: Users },
  { id: 'manual', label: 'Manual Order Studio', path: '/orders/manual', Icon: PlusCircle },
  { id: 'requests', label: 'Service Requests', path: '/orders/requests', Icon: BellRing },
  { id: 'history', label: 'Order History', path: '/orders/history', Icon: History },
] as const;

export function OrdersStudioHeader({
  restaurantName,
  title,
  description,
  pendingCount = 0,
  requestsCount = 0,
  actions,
}: OrdersStudioHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canCreate = hasPermission(permissions, 'order.create');

  const activeId =
    ORDER_TABS.find((t) =>
      t.path === '/orders'
        ? location.pathname === '/orders'
        : location.pathname.startsWith(t.path)
    )?.id ?? 'command';

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: 'Orbit OS', onClick: () => navigate('/dashboard') },
          { label: 'Orders Studio', onClick: () => navigate('/orders') },
          ...(location.pathname !== '/orders' ? [{ label: title }] : []),
        ]}
      />

      <PageHeader
        title={title}
        description={`${restaurantName} · ${description}`}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            {pendingCount > 0 ? (
              <StatusBadge label={`${pendingCount} Pending Approval`} tone="warning" pulse />
            ) : (
              <StatusBadge label="Live Sync Active" tone="emerald" pulse />
            )}
            {requestsCount > 0 ? (
              <StatusBadge label={`${requestsCount} Table Requests`} tone="ember" pulse />
            ) : null}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            {canCreate && location.pathname !== '/orders/manual' ? (
              <Button variant="glow" size="sm" onClick={() => navigate('/orders/manual')}>
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>New Manual Order</span>
              </Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => navigate('/settings/orders')}>
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              <span>Order Rules</span>
            </Button>
          </div>
        }
      />

      <OrbitTabs
        ariaLabel="Order Management Studio sections"
        activeId={activeId}
        onSelect={(id) => {
          const found = ORDER_TABS.find((t) => t.id === id);
          if (found) navigate(found.path);
        }}
        tabs={ORDER_TABS.map(({ id, label, Icon }) => ({
          id,
          label,
          icon: <Icon className="h-4 w-4" aria-hidden="true" />,
          badge:
            id === 'command' && pendingCount > 0
              ? pendingCount
              : id === 'requests' && requestsCount > 0
                ? requestsCount
                : undefined,
        }))}
      />
    </div>
  );
}
