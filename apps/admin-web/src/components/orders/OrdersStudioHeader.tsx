import { BellRing, ClipboardList, History, PlusCircle, ShoppingBag, Users } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { cn } from '@restropilot/utils';
import { Breadcrumb, Button, PageHeader, StatusBadge } from '@restropilot/ui';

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

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: 'Dashboard', onClick: () => navigate('/dashboard') },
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
              <StatusBadge label={`${pendingCount} Pending Approval`} tone="warning" />
            ) : (
              <StatusBadge label="Live Sync Active" tone="emerald" />
            )}
            {requestsCount > 0 ? (
              <StatusBadge label={`${requestsCount} Table Requests`} tone="info" />
            ) : null}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            {canCreate && location.pathname !== '/orders/manual' ? (
              <Button size="sm" onClick={() => navigate('/orders/manual')}>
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

      <nav
        aria-label="Order Management Studio sections"
        className="flex flex-wrap gap-1.5 rounded-xl border bg-card p-1.5 shadow-subtle"
      >
        {ORDER_TABS.map(({ id, label, path, Icon }) => {
          const active =
            path === '/orders'
              ? location.pathname === '/orders'
              : location.pathname.startsWith(path);
          const badge =
            id === 'command' && pendingCount > 0
              ? pendingCount
              : id === 'requests' && requestsCount > 0
                ? requestsCount
                : 0;
          return (
            <Link
              key={path}
              to={path}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm',
                active
                  ? 'bg-emeraldDeep text-white shadow-sm'
                  : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{label}</span>
              {badge > 0 ? (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                    active ? 'bg-amber-400 text-slate-950' : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                  )}
                >
                  {badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
