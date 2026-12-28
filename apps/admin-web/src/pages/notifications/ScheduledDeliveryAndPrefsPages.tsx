import * as React from 'react';
import { BellRing, RefreshCw, Save, Volume2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth, useTenant } from '@restropilot/auth';
import type { ExtendedNotificationChannel } from '@restropilot/types';
import { MockEmailProvider, playNotificationTone, type SupportedNotificationLanguage } from '@restropilot/notifications';
import {
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Input,
  PageHeader,
  StatCard,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import {
  useCommunicationSettingsData,
  useDeliveryMonitoringData,
  useScheduledReportsData,
  useUserNotificationPrefsData,
} from '../../hooks/useNotificationStudio';
import {
  createScheduledReport,
  registerWebPushSubscription,
  removeWebPushSubscriptions,
  retryDeliveryJob,
  type TenantCommunicationSettings,
  type UserNotificationPreferences,
} from '../../services/notificationService';

export function ScheduledReportsPage() {
  const { activeRestaurantId } = useTenant();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: schedules = [] } = useScheduledReportsData();

  const [name, setName] = React.useState('Daily Sales Summary');
  const [reportType, setReportType] = React.useState('DAILY_SALES');
  const [scheduleCron, setScheduleCron] = React.useState('0 22 * * *');
  const [channel, setChannel] = React.useState<ExtendedNotificationChannel>('EMAIL');
  const [toast, setToast] = React.useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurantId || !user?.id) return;
    await createScheduledReport({
      restaurantId: activeRestaurantId,
      userId: user.id,
      name: name.trim(),
      reportType,
      scheduleCron,
      timezone: 'Asia/Kolkata',
      channel,
    });
    await queryClient.invalidateQueries({ queryKey: ['notif-schedules', activeRestaurantId] });
    setToast('Scheduled report saved.');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Notifications' }, { label: 'Scheduled Reports' }]} />
      <PageHeader
        title="Scheduled Business Reports & Reminders"
        description="Automate daily/weekly/monthly Day 15 BI summaries and subscription expiry reminders."
        actions={
          <Link to="/notifications" className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted">
            ← Notification Center
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader><CardTitle className="text-base">Add Report Schedule</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleCreate(e)} className="space-y-3 text-xs">
              <div>
                <label className="font-medium">Schedule Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="font-medium">Report Type</label>
                <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                  <option value="DAILY_SALES">Daily Sales Summary</option>
                  <option value="WEEKLY_BUSINESS">Weekly Business Summary</option>
                  <option value="MONTHLY_PERFORMANCE">Monthly Performance</option>
                  <option value="INVENTORY_HEALTH">Inventory Health</option>
                  <option value="OUTSTANDING_PAYMENTS">Outstanding Payments</option>
                  <option value="SUBSCRIPTION_REMINDER">Subscription Expiry Reminder</option>
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-medium">Cron Expression</label>
                  <Input value={scheduleCron} onChange={(e) => setScheduleCron(e.target.value)} required />
                </div>
                <div>
                  <label className="font-medium">Channel</label>
                  <select value={channel} onChange={(e) => setChannel(e.target.value as ExtendedNotificationChannel)} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                    <option value="EMAIL">Email</option>
                    <option value="IN_APP">In-App</option>
                  </select>
                </div>
              </div>
              <Button type="submit" size="sm">Create Schedule</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader><CardTitle className="text-base">Active Schedules</CardTitle></CardHeader>
          <CardContent>
            <DataTable
              rows={schedules}
              rowKey={(r) => r.id}
              emptyMessage="No scheduled reports configured yet."
              columns={[
                { key: 'name', header: 'Name', render: (r) => <span className="font-semibold">{r.name}</span> },
                { key: 'type', header: 'Report', render: (r) => <StatusBadge label={r.reportType} tone="info" /> },
                { key: 'cron', header: 'Cron', render: (r) => <span className="font-mono">{r.scheduleCron}</span> },
                { key: 'ch', header: 'Channel', render: (r) => r.channel },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}

export function DeliveryMonitoringPage() {
  const { activeRestaurantId } = useTenant();
  const queryClient = useQueryClient();
  const { data, isLoading } = useDeliveryMonitoringData();
  const [toast, setToast] = React.useState<string | null>(null);

  const jobs = data?.jobs ?? [];
  const logs = data?.logs ?? [];

  const handleRetry = async (jobId: string) => {
    if (!activeRestaurantId) return;
    await retryDeliveryJob(activeRestaurantId, jobId);
    await queryClient.invalidateQueries({ queryKey: ['notif-delivery', activeRestaurantId] });
    setToast('Job scheduled for retry.');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Notifications' }, { label: 'Delivery Monitoring' }]} />
      <PageHeader
        title="Delivery Queue & Sanitized Logs"
        description="Monitor pending jobs, retries, dead-letter queue, and sanitized provider delivery logs."
        actions={
          <Link to="/notifications" className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted">
            ← Notification Center
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard title="Pending / Scheduled" value={String(jobs.filter((j) => j.status === 'PENDING' || j.status === 'RETRY_SCHEDULED').length)} />
        <StatCard title="Accepted / Delivered" value={String(jobs.filter((j) => j.status === 'PROVIDER_ACCEPTED' || j.status === 'DELIVERED').length)} deltaTone="positive" />
        <StatCard title="Failed / Dead Letter" value={String(jobs.filter((j) => j.status === 'FAILED' || j.status === 'DEAD_LETTER').length)} deltaTone="warning" />
        <StatCard title="Sanitized Log Entries" value={String(logs.length)} />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Delivery Queue</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            rows={jobs}
            rowKey={(r) => r.id}
            emptyMessage={isLoading ? 'Loading queue...' : 'No delivery jobs recorded.'}
            columns={[
              { key: 'ch', header: 'Channel', render: (r) => r.channel },
              { key: 'st', header: 'Status', render: (r) => <StatusBadge label={r.status} tone={r.status === 'DEAD_LETTER' || r.status === 'FAILED' ? 'error' : 'info'} /> },
              { key: 'ret', header: 'Retries', render: (r) => `${r.retryCount} / ${r.maxRetries}` },
              { key: 'err', header: 'Error', render: (r) => r.lastError ?? '—' },
              {
                key: 'act',
                header: 'Action',
                render: (r) =>
                  r.status === 'FAILED' || r.status === 'DEAD_LETTER' ? (
                    <Button variant="outline" size="sm" onClick={() => void handleRetry(r.id)}>
                      <RefreshCw className="mr-1 h-3 w-3" /> Retry
                    </Button>
                  ) : null,
              },
            ]}
          />
        </CardContent>
      </Card>

      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}

export function NotificationPreferencesPage() {
  const { activeRestaurantId } = useTenant();
  const { user } = useAuth();
  const { query, mutation } = useUserNotificationPrefsData();
  const [form, setForm] = React.useState<UserNotificationPreferences | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (query.data) setForm(query.data);
  }, [query.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    await mutation.mutateAsync(form);
    setToast('Personal notification preferences saved.');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Breadcrumb items={[{ label: 'Notifications' }, { label: 'My Preferences' }]} />
      <PageHeader
        title="Notification Preferences"
        description="Configure channels, sound volume, quiet hours, and Web Push registration."
        actions={
          <Link to="/notifications" className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted">
            ← Notification Center
          </Link>
        }
      />
      {form ? (
        <Card>
          <CardContent className="pt-6">
            <form onSubmit={(e) => void handleSave(e)} className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.inAppEnabled} onChange={(e) => setForm({ ...form, inAppEnabled: e.target.checked })} /> In-App Notifications</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.webPushEnabled} onChange={(e) => setForm({ ...form, webPushEnabled: e.target.checked })} /> Web Push Alerts</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.emailEnabled} onChange={(e) => setForm({ ...form, emailEnabled: e.target.checked })} /> Email Summaries</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.desktopEnabled} onChange={(e) => setForm({ ...form, desktopEnabled: e.target.checked })} /> Desktop Native Alerts</label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="font-medium">Language</label>
                  <select value={form.preferredLanguage} onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value as SupportedNotificationLanguage })} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                    <option value="gu">Gujarati</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium">Quiet Hours Start</label>
                  <Input type="time" value={form.quietHoursStart} onChange={(e) => setForm({ ...form, quietHoursStart: e.target.value })} />
                </div>
                <div>
                  <label className="font-medium">Quiet Hours End</label>
                  <Input type="time" value={form.quietHoursEnd} onChange={(e) => setForm({ ...form, quietHoursEnd: e.target.value })} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.soundEnabled} onChange={(e) => setForm({ ...form, soundEnabled: e.target.checked })} /> Enable Alert Sound</label>
                <Button type="button" variant="outline" size="sm" onClick={() => playNotificationTone(form.soundVolume)}>
                  <Volume2 className="mr-1.5 h-3.5 w-3.5" /> Test Chime
                </Button>
                {activeRestaurantId && user?.id ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void registerWebPushSubscription({
                        restaurantId: activeRestaurantId,
                        userId: user.id,
                      }).then((r) => setToast(r.message))
                    }
                  >
                    <BellRing className="mr-1.5 h-3.5 w-3.5" /> Register Browser Push
                  </Button>
                ) : null}
                {user?.id ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => void removeWebPushSubscriptions(user.id).then(() => setToast('Removed browser push subscriptions.'))}>
                    Disable Push
                  </Button>
                ) : null}
              </div>
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={mutation.isPending}>
                  <Save className="mr-1.5 h-3.5 w-3.5" /> Save Preferences
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}

export function CommunicationSettingsPage() {
  const { query, mutation } = useCommunicationSettingsData();
  const [form, setForm] = React.useState<TenantCommunicationSettings | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const emailProvider = React.useMemo(() => new MockEmailProvider(), []);

  React.useEffect(() => {
    if (query.data) setForm(query.data);
  }, [query.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    await mutation.mutateAsync(form);
    setToast('Communication settings saved.');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Breadcrumb items={[{ label: 'Notifications' }, { label: 'Communication Settings' }]} />
      <PageHeader
        title="Communication Settings"
        description="Configure sender branding, retry limits, manual WhatsApp receipt sharing, and inspect provider readiness."
        actions={
          <Link to="/notifications" className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted">
            ← Notification Center
          </Link>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Provider Configuration Status</CardTitle>
          <CardDescription>Secrets remain strictly on the backend; unconfigured providers use safe fallbacks.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3 text-xs">
          <StatusBadge label={`Email: ${emailProvider.isConfigured ? 'Configured' : 'Mock Dev Adapter'}`} tone={emailProvider.isConfigured ? 'success' : 'warning'} />
          <StatusBadge label={`Web Push VAPID: ${import.meta.env.VITE_WEB_PUSH_VAPID_PUBLIC_KEY ? 'Key Present' : 'Not Configured'}`} tone={import.meta.env.VITE_WEB_PUSH_VAPID_PUBLIC_KEY ? 'success' : 'warning'} />
        </CardContent>
      </Card>

      {form ? (
        <Card>
          <CardContent className="pt-6">
            <form onSubmit={(e) => void handleSave(e)} className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-medium">Sender Display Name</label>
                  <Input value={form.senderDisplayName} onChange={(e) => setForm({ ...form, senderDisplayName: e.target.value })} required />
                </div>
                <div>
                  <label className="font-medium">Max Delivery Retries (1–5)</label>
                  <Input type="number" min={1} max={5} value={form.maxRetries} onChange={(e) => setForm({ ...form, maxRetries: Number(e.target.value) })} />
                </div>
              </div>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.receiptSharingEnabled} onChange={(e) => setForm({ ...form, receiptSharingEnabled: e.target.checked })} /> Enable Digital Receipt Links</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.whatsappManualShareEnabled} onChange={(e) => setForm({ ...form, whatsappManualShareEnabled: e.target.checked })} /> Enable User-Initiated WhatsApp Receipt Sharing</label>
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={mutation.isPending}>
                  <Save className="mr-1.5 h-3.5 w-3.5" /> Save Settings
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
