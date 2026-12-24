import { CalendarClock, Eye, FolderTree, Layers, Plus, UtensilsCrossed } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { cn } from '@restropilot/utils';
import { Breadcrumb, Button, PageHeader, StatusBadge } from '@restropilot/ui';

export interface MenuStudioHeaderProps {
  restaurantName: string;
  title: string;
  description: string;
  badgeLabel?: string;
  actions?: React.ReactNode;
}

const STUDIO_TABS = [
  { id: 'catalog', path: '/menu', label: 'Menu Catalog', icon: UtensilsCrossed },
  { id: 'categories', path: '/menu/categories', label: 'Categories', icon: FolderTree },
  { id: 'addons', path: '/menu/addons', label: 'Add-on Groups', icon: Layers },
  { id: 'schedules', path: '/menu/schedules', label: 'Schedules', icon: CalendarClock },
  { id: 'preview', path: '/menu/preview', label: 'Customer Preview', icon: Eye },
] as const;

export function MenuStudioHeader({
  restaurantName,
  title,
  description,
  badgeLabel,
  actions,
}: MenuStudioHeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const permissions = usePermissions();
  const canManage = hasPermission(permissions, 'menu.manage');

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: 'Admin', onClick: () => navigate('/dashboard') },
          { label: 'Menu Studio', onClick: () => navigate('/menu') },
          ...(location.pathname !== '/menu' ? [{ label: title }] : []),
        ]}
      />

      <PageHeader
        title={title}
        description={`${restaurantName} · ${description}`}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            {badgeLabel ? <StatusBadge label={badgeLabel} tone="emerald" /> : null}
            {!canManage ? <StatusBadge label="Read-Only Access" tone="warning" /> : null}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            {location.pathname !== '/menu/preview' ? (
              <Button variant="outline" size="sm" onClick={() => navigate('/menu/preview')}>
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>Customer Preview</span>
              </Button>
            ) : null}
            {canManage && !location.pathname.startsWith('/menu/items') ? (
              <Button size="sm" onClick={() => navigate('/menu/items/new')}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Menu Item</span>
              </Button>
            ) : null}
          </div>
        }
      />

      <nav
        aria-label="Menu Studio sections"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-card p-1.5 shadow-subtle"
      >
        {STUDIO_TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.path === '/menu'
              ? location.pathname === '/menu' || location.pathname.startsWith('/menu/items')
              : location.pathname.startsWith(tab.path);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(tab.path)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm',
                active
                  ? 'bg-emeraldDeep text-white shadow-subtle'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
