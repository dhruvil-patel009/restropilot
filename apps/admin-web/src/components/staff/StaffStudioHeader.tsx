import {
  Activity,
  BarChart3,
  CalendarDays,
  Clock,
  LayoutGrid,
  Settings,
  ShieldCheck,
  Table2,
  Users,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { Breadcrumb, Button, OrbitTabs, PageHeader, StatusBadge } from '@restropilot/ui';
import type { StaffRealtimeState } from '../../hooks/useStaffData';

export interface StaffStudioHeaderProps {
  restaurantName: string;
  title: string;
  description: string;
  realtimeState?: StaffRealtimeState;
  unassignedTablesCount?: number;
  pendingRequestsCount?: number;
  actions?: React.ReactNode;
}

const STAFF_TABS = [
  { id: 'overview', label: 'Command Center', path: '/staff', Icon: Users, perm: 'staff.read' as const },
  { id: 'assignments', label: 'Table & Section Studio', path: '/staff/assignments', Icon: Table2, perm: 'staff.read' as const },
  { id: 'shifts', label: 'Shift Planner', path: '/staff/shifts', Icon: CalendarDays, perm: 'staff.read' as const },
  { id: 'attendance', label: 'Attendance', path: '/staff/attendance', Icon: Clock, perm: 'staff.read' as const },
  { id: 'operations', label: 'Manager Ops', path: '/staff/operations', Icon: LayoutGrid, perm: 'staff.read' as const },
  { id: 'activity', label: 'Activity Feed', path: '/staff/activity', Icon: Activity, perm: 'staff.activity.read' as const },
  { id: 'performance', label: 'Performance', path: '/staff/performance', Icon: BarChart3, perm: 'staff.read' as const },
] as const;

export function StaffStudioHeader({
  restaurantName,
  title,
  description,
  realtimeState = 'CONNECTED',
  unassignedTablesCount = 0,
  pendingRequestsCount = 0,
  actions,
}: StaffStudioHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canManageSettings = hasPermission(permissions, 'staff.settings.manage');

  const visibleTabs = STAFF_TABS.filter((t) => hasPermission(permissions, t.perm));

  const activeId =
    visibleTabs.find((t) =>
      t.path === '/staff'
        ? location.pathname === '/staff'
        : location.pathname.startsWith(t.path)
    )?.id ?? 'overview';

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: 'Orbit OS', onClick: () => navigate('/dashboard') },
          { label: 'Staff & Waiters', onClick: () => navigate('/staff') },
          ...(location.pathname !== '/staff' ? [{ label: title }] : []),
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
                  ? 'Live Roster Sync'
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
            {unassignedTablesCount > 0 ? (
              <StatusBadge
                label={`${unassignedTablesCount} Unassigned Table(s)`}
                tone="warning"
                dot={false}
              />
            ) : null}
            {pendingRequestsCount > 0 ? (
              <StatusBadge
                label={`${pendingRequestsCount} Active Request(s)`}
                tone="ember"
                dot={false}
              />
            ) : null}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            {canManageSettings ? (
              <Button variant="outline" size="sm" onClick={() => navigate('/settings/staff')}>
                <Settings className="h-4 w-4" aria-hidden="true" />
                <span>Staff Settings</span>
              </Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => navigate('/orders')}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Orders Hub</span>
            </Button>
          </div>
        }
      />

      <OrbitTabs
        ariaLabel="Staff Command Center modules"
        activeId={activeId}
        onSelect={(id) => {
          const target = visibleTabs.find((t) => t.id === id);
          if (target) navigate(target.path);
        }}
        tabs={visibleTabs.map(({ id, label, Icon }) => ({
          id,
          label,
          icon: <Icon className="h-4 w-4" aria-hidden="true" />,
          badge:
            id === 'assignments' && unassignedTablesCount > 0
              ? unassignedTablesCount
              : id === 'operations' && pendingRequestsCount > 0
                ? pendingRequestsCount
                : undefined,
        }))}
      />
    </div>
  );
}
