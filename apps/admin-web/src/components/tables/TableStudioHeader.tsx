import * as React from 'react';
import {
  Grid3x3,
  Layers,
  LayoutGrid,
  Palette,
  QrCode,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Breadcrumb, OrbitTabs, PageHeader, StatusBadge } from '@restropilot/ui';

export interface TableStudioHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
}

const TABS = [
  { id: 'overview', label: 'Table Overview', path: '/tables', icon: LayoutGrid },
  { id: 'floor', label: 'Floor Studio', path: '/tables/floor-studio', icon: Grid3x3 },
  { id: 'sections', label: 'Floors & Sections', path: '/tables/floors-sections', icon: Layers },
  { id: 'qr', label: 'QR Management', path: '/tables/qr', icon: QrCode },
  { id: 'designer', label: 'QR Card Designer', path: '/tables/qr-designer', icon: Palette },
] as const;

export function TableStudioHeader({ title, description, actions }: TableStudioHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const activeId =
    TABS.find((tab) =>
      tab.path === '/tables'
        ? location.pathname === '/tables'
        : location.pathname.startsWith(tab.path)
    )?.id ?? 'overview';

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: 'Orbit OS', onClick: () => navigate('/dashboard') },
          { label: 'Table Studio', onClick: () => navigate('/tables') },
          ...(location.pathname !== '/tables' ? [{ label: title }] : []),
        ]}
      />

      <PageHeader
        title={title}
        description={description}
        badge={<StatusBadge label="Floor & QR Sync" tone="emerald" />}
        actions={actions}
      />

      <OrbitTabs
        ariaLabel="Table Management Studio sections"
        activeId={activeId}
        onSelect={(id) => {
          const found = TABS.find((t) => t.id === id);
          if (found) navigate(found.path);
        }}
        tabs={TABS.map(({ id, label, icon: Icon }) => ({
          id,
          label,
          icon: <Icon className="h-4 w-4" aria-hidden="true" />,
        }))}
      />
    </div>
  );
}
