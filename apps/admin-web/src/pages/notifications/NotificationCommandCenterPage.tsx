import * as React from 'react';
import {
  Archive,
  Bell,
  BellRing,
  CheckCheck,
  Clock,
  Filter,
  Mail,
  Settings,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth, useTenant } from '@restropilot/auth';
import {
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  ResponsiveModal,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { useNotificationInbox } from '../../hooks/useNotificationStudio';
import {
  registerWebPushSubscription,
  updateNotificationState,
  type NotificationInboxRow,
} from '../../services/notificationService';

const CATEGORY_TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'UNREAD', label: 'Unread' },
  { id: 'ORDERS', label: 'Orders' },
  { id: 'KITCHEN', label: 'Kitchen' },
  { id: 'WAITER', label: 'Waiter' },
  { id: 'BILLING', label: 'Billing' },
  { id: 'INVENTORY', label: 'Inventory' },
  { id: 'STAFF', label: 'Staff' },
  { id: 'REPORTS', label: 'Reports' },
  { id: 'SUBSCRIPTION', label: 'Subscription' },
  { id: 'ARCHIVED', label: 'Archived' },
];

export function NotificationCommandCenterPage() {
  const { category: routeCategory } = useParams<{ category?: string }>();
  const { activeRestaurantId } = useTenant();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = React.useState(routeCategory?.toUpperCase() || 'ALL');
  const [priorityFilter, setPriorityFilter] = React.useState<string>('ALL');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selected, setSelected] = React.useState<NotificationInboxRow | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (routeCategory) setActiveTab(routeCategory.toUpperCase());
  }, [routeCategory]);

  const { data: rows = [], isLoading, error, refetch } = useNotificationInbox({
    category: activeTab !== 'ALL' && activeTab !== 'UNREAD' && activeTab !== 'ARCHIVED' ? activeTab : undefined,
    unreadOnly: activeTab === 'UNREAD',
    archived: activeTab === 'ARCHIVED',
  });

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (priorityFilter !== 'ALL' && r.priority !== priorityFilter) return false;
      if (q && !r.title.toLowerCase().includes(q) && !r.body.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, priorityFilter, searchQuery]);

  const unreadCount = rows.filter((r) => !r.isRead).length;

  const handleMarkAllRead = async () => {
    if (!activeRestaurantId) return;
    await updateNotificationState({ restaurantId: activeRestaurantId, markAll: true });
    await queryClient.invalidateQueries({ queryKey: ['notif-inbox', activeRestaurantId] });
    setToast('All visible notifications marked as read.');
  };

  const handleArchive = async (id: string) => {
    if (!activeRestaurantId) return;
    await updateNotificationState({
      restaurantId: activeRestaurantId,
      notificationIds: [id],
      archive: true,
    });
    await queryClient.invalidateQueries({ queryKey: ['notif-inbox', activeRestaurantId] });
    setSelected(null);
    setToast('Notification archived.');
  };

  const handleEnableWebPush = async () => {
    if (!activeRestaurantId || !user?.id) return;
    const res = await registerWebPushSubscription({
      restaurantId: activeRestaurantId,
      userId: user.id,
      vapidPublicKey: import.meta.env.VITE_WEB_PUSH_VAPID_PUBLIC_KEY as string | undefined,
    });
    setToast(res.message);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'RestroPilot' }, { label: 'Notification Command Center' }]} />

      <PageHeader
        title="Notification Command Center"
        description="Realtime multi-tenant alerts, operational inbox, and communication automation."
        badge={<StatusBadge label={`${unreadCount} Unread`} tone={unreadCount > 0 ? 'warning' : 'success'} />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void handleEnableWebPush()}>
              <BellRing className="mr-1.5 h-3.5 w-3.5" />
              Enable Web Push
            </Button>
            <Button variant="outline" size="sm" onClick={() => void handleMarkAllRead()}>
              <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
              Mark All Read
            </Button>
            <Link
              to="/notifications/automation"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Automation Studio
            </Link>
          </div>
        }
      />

      {/* Studio Sub-navigation */}
      <nav aria-label="Notification Studio Modules" className="flex flex-wrap gap-2">
        <Link to="/notifications/automation" className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted">
          <Sparkles className="h-3.5 w-3.5 text-primary" /> Automation Rules
        </Link>
        <Link to="/notifications/templates" className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted">
          <Mail className="h-3.5 w-3.5 text-primary" /> Multilingual Templates
        </Link>
        <Link to="/notifications/schedules" className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted">
          <Clock className="h-3.5 w-3.5 text-primary" /> Scheduled Reports
        </Link>
        <Link to="/notifications/delivery" className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted">
          <Bell className="h-3.5 w-3.5 text-primary" /> Delivery Queue & Logs
        </Link>
        <Link to="/notifications/preferences" className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted">
          <Sliders className="h-3.5 w-3.5 text-primary" /> My Preferences
        </Link>
        <Link to="/notifications/settings" className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted">
          <Settings className="h-3.5 w-3.5 text-primary" /> Communication Settings
        </Link>
      </nav>

      {/* Category Pills & Search */}
      <Card>
        <CardContent className="space-y-3 pt-4">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notifications by title or message..."
              className="max-w-sm"
            />
            <div className="flex items-center gap-1.5 text-xs">
              <Filter className="h-3.5 w-3.5 text-muted-foreground" />
              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="h-9 rounded-md border bg-background px-2.5 text-xs"
              >
                <option value="ALL">All Priorities</option>
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="NORMAL">Normal</option>
                <option value="LOW">Low</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Inbox List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Live Notification Inbox ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {isLoading ? (
            <SkeletonLoader lines={5} />
          ) : error ? (
            <ErrorState title="Unable to load notifications" description={String(error)} onRetry={() => void refetch()} />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No notifications in this view"
              description="Realtime operational alerts for orders, kitchen, waiter requests, billing, and inventory appear here."
            />
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelected(item)}
                className={`cursor-pointer rounded-xl border p-3.5 transition-colors hover:border-primary/40 ${
                  item.isRead ? 'bg-background/60 opacity-80' : 'border-primary/30 bg-primary/5'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!item.isRead ? <span className="h-2 w-2 rounded-full bg-accent" /> : null}
                    <span className="text-sm font-semibold text-foreground">{item.title}</span>
                    <StatusBadge label={item.category} tone="info" />
                    <StatusBadge
                      label={item.priority}
                      tone={item.priority === 'CRITICAL' ? 'error' : item.priority === 'HIGH' ? 'warning' : 'neutral'}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{item.body}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <ResponsiveModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title ?? 'Notification Details'}
      >
        {selected ? (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <StatusBadge label={selected.category} tone="info" />
              <StatusBadge label={selected.priority} tone="warning" />
              <StatusBadge label={selected.channel} tone="neutral" />
            </div>
            <p className="text-sm text-foreground">{selected.body}</p>
            <p className="text-muted-foreground">Received: {new Date(selected.createdAt).toLocaleString()}</p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => void handleArchive(selected.id)}>
                <Archive className="mr-1.5 h-3.5 w-3.5" /> Archive
              </Button>
              {selected.actionUrl ? (
                <Link
                  to={selected.actionUrl}
                  className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground"
                >
                  Open Destination →
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </ResponsiveModal>

      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
