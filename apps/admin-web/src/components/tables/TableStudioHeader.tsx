import * as React from 'react';
import {
  Grid3x3,
  Layers,
  LayoutGrid,
  Palette,
  QrCode,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@restropilot/utils';
import { Breadcrumb, PageHeader } from '@restropilot/ui';

export interface TableStudioHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
}

const TABS = [
  { label: 'Table Overview', path: '/tables', icon: LayoutGrid },
  { label: 'Floor Studio', path: '/tables/floor-studio', icon: Grid3x3 },
  { label: 'Floors & Sections', path: '/tables/floors-sections', icon: Layers },
  { label: 'QR Management', path: '/tables/qr', icon: QrCode },
  { label: 'QR Card Designer', path: '/tables/qr-designer', icon: Palette },
] as const;

export function TableStudioHeader({ title, description, actions }: TableStudioHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: 'Dashboard', onClick: () => navigate('/dashboard') },
          { label: 'Table Management', onClick: () => navigate('/tables') },
          ...(location.pathname !== '/tables' ? [{ label: title }] : []),
        ]}
      />

      <PageHeader title={title} description={description} actions={actions} />

      <nav
        aria-label="Table Management Studio sections"
        className="flex flex-wrap gap-1.5 rounded-xl border bg-card p-1.5 shadow-subtle"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.path === '/tables'
              ? location.pathname === '/tables'
              : location.pathname.startsWith(tab.path);
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm',
                active
                  ? 'bg-emeraldDeep text-white shadow-sm'
                  : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
