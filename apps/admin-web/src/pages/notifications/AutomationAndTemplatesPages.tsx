import * as React from 'react';
import { Eye, Plus, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth, useTenant } from '@restropilot/auth';
import type { ExtendedNotificationChannel } from '@restropilot/types';
import {
  ALLOWED_RECIPIENT_STRATEGIES,
  ALLOWED_TEMPLATE_PLACEHOLDERS,
  buildBrandedEmailHtml,
  NOTIFICATION_EVENT_TYPES,
  renderTemplateString,
  validateAutomationRule,
  validateTemplateText,
  type SupportedNotificationLanguage,
} from '@restropilot/notifications';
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
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import {
  useAutomationRulesData,
  useNotificationTemplatesData,
} from '../../hooks/useNotificationStudio';
import {
  createAutomationRule,
  toggleAutomationRule,
  upsertNotificationTemplate,
} from '../../services/notificationService';

export function CommunicationAutomationStudioPage() {
  const { activeRestaurantId } = useTenant();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: rules = [] } = useAutomationRulesData();

  const [name, setName] = React.useState('Food Ready -> Assigned Waiter');
  const [triggerEvent, setTriggerEvent] = React.useState<string>('ORDER_READY');
  const [recipientStrategy, setRecipientStrategy] = React.useState<string>('ASSIGNED_WAITER');
  const [channel, setChannel] = React.useState<ExtendedNotificationChannel>('IN_APP');
  const [delaySeconds, setDelaySeconds] = React.useState(0);
  const [cooldownSeconds, setCooldownSeconds] = React.useState(60);
  const [respectQuietHours, setRespectQuietHours] = React.useState(true);
  const [toast, setToast] = React.useState<string | null>(null);

  const validation = validateAutomationRule({
    name,
    triggerEvent,
    recipientStrategy,
    channel,
    delaySeconds,
    cooldownSeconds,
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurantId || !user?.id || !validation.valid) return;
    try {
      await createAutomationRule({
        restaurantId: activeRestaurantId,
        userId: user.id,
        name: name.trim(),
        triggerEvent,
        recipientStrategy,
        channel,
        delaySeconds,
        cooldownSeconds,
        respectQuietHours,
      });
      await queryClient.invalidateQueries({ queryKey: ['notif-rules', activeRestaurantId] });
      setToast('Automation rule created (dry-run validated, loop-safe).');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Unable to save rule');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Notifications' }, { label: 'Communication Automation Studio' }]} />
      <PageHeader
        title="Communication Automation Studio"
        description="Allowlisted trigger-to-action rules with cooldown loop prevention and quiet-hour enforcement."
        actions={
          <Link to="/notifications" className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted">
            ← Notification Center
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              Rule Builder
            </CardTitle>
            <CardDescription>Dry-run preview updates below before enabling.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleCreate(e)} className="space-y-3 text-xs">
              <div>
                <label className="font-medium">Rule Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1" required />
              </div>
              <div>
                <label className="font-medium">Trigger Event</label>
                <select value={triggerEvent} onChange={(e) => setTriggerEvent(e.target.value)} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                  {NOTIFICATION_EVENT_TYPES.map((ev) => <option key={ev} value={ev}>{ev}</option>)}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-medium">Recipient Strategy</label>
                  <select value={recipientStrategy} onChange={(e) => setRecipientStrategy(e.target.value)} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                    {ALLOWED_RECIPIENT_STRATEGIES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-medium">Channel</label>
                  <select value={channel} onChange={(e) => setChannel(e.target.value as ExtendedNotificationChannel)} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                    <option value="IN_APP">In-App</option>
                    <option value="WEB_PUSH">Web Push</option>
                    <option value="EMAIL">Email</option>
                    <option value="DESKTOP">Desktop</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-medium">Delay (sec)</label>
                  <Input type="number" min={0} max={86400} value={delaySeconds} onChange={(e) => setDelaySeconds(Number(e.target.value))} />
                </div>
                <div>
                  <label className="font-medium">Loop Cooldown (sec)</label>
                  <Input type="number" min={0} max={86400} value={cooldownSeconds} onChange={(e) => setCooldownSeconds(Number(e.target.value))} />
                </div>
              </div>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={respectQuietHours} onChange={(e) => setRespectQuietHours(e.target.checked)} />
                <span>Respect user quiet hours</span>
              </label>

              <div className="rounded-lg border bg-muted/40 p-2.5 text-[11px]">
                <strong>Dry-Run Flow:</strong> When <code>{triggerEvent}</code> fires → resolve <code>{recipientStrategy}</code> → deliver via <code>{channel}</code> (cooldown {cooldownSeconds}s).
              </div>

              {!validation.valid ? <p className="text-destructive">{validation.errors.join(' ')}</p> : null}

              <Button type="submit" size="sm" disabled={!validation.valid}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Save Automation Rule
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader><CardTitle className="text-base">Configured Automation Rules</CardTitle></CardHeader>
          <CardContent>
            <DataTable
              rows={rules}
              rowKey={(r) => r.id}
              emptyMessage="No automation rules configured yet."
              columns={[
                { key: 'name', header: 'Rule', render: (r) => <span className="font-semibold">{r.name}</span> },
                { key: 'trig', header: 'Trigger', render: (r) => <StatusBadge label={r.triggerEvent} tone="info" /> },
                { key: 'rec', header: 'Target', render: (r) => r.recipientStrategy },
                { key: 'ch', header: 'Channel', render: (r) => r.channel },
                {
                  key: 'act',
                  header: 'Status',
                  render: (r) => (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        activeRestaurantId &&
                        void toggleAutomationRule(r.id, activeRestaurantId, !r.isActive).then(() =>
                          queryClient.invalidateQueries({ queryKey: ['notif-rules', activeRestaurantId] })
                        )
                      }
                    >
                      {r.isActive ? 'Active' : 'Paused'}
                    </Button>
                  ),
                },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}

export function NotificationTemplatesPage() {
  const { activeRestaurantId, activeMembership } = useTenant();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: templates = [] } = useNotificationTemplatesData();

  const [name, setName] = React.useState('Order Ready Alert');
  const [eventType, setEventType] = React.useState<string>('ORDER_READY');
  const [channel, setChannel] = React.useState<ExtendedNotificationChannel>('IN_APP');
  const [language, setLanguage] = React.useState<SupportedNotificationLanguage>('en');
  const [titleTemplate, setTitleTemplate] = React.useState('Order {{order_number}} Ready');
  const [bodyTemplate, setBodyTemplate] = React.useState('Order {{order_number}} for {{table_number}} at {{restaurant_name}} is ready to serve.');
  const [toast, setToast] = React.useState<string | null>(null);

  const titleVal = validateTemplateText(titleTemplate);
  const bodyVal = validateTemplateText(bodyTemplate);
  const isValid = titleVal.valid && bodyVal.valid;

  const sampleVars = {
    restaurant_name: activeMembership?.restaurantName ?? 'Orbit Bistro',
    table_number: 'Table 04',
    order_number: 'ORD-1042',
    invoice_number: 'INV-2026-089',
    amount: '₹1,240.00',
    staff_name: 'Aarav',
    report_date: new Date().toISOString().slice(0, 10),
    subscription_expiry_date: '2027-01-15',
    receipt_url: 'https://restropilot.app/receipt/demo',
  };

  const renderedTitle = renderTemplateString(titleTemplate, sampleVars);
  const renderedBody = renderTemplateString(bodyTemplate, sampleVars);
  const emailPreview = buildBrandedEmailHtml({
    restaurantName: sampleVars.restaurant_name,
    title: renderedTitle,
    body: renderedBody,
    actionLabel: 'View in RestroPilot',
    actionUrl: 'https://restropilot.app/notifications',
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurantId || !user?.id || !isValid) return;
    try {
      await upsertNotificationTemplate({
        restaurantId: activeRestaurantId,
        userId: user.id,
        name: name.trim(),
        eventType,
        channel,
        language,
        titleTemplate,
        bodyTemplate,
      });
      await queryClient.invalidateQueries({ queryKey: ['notif-templates', activeRestaurantId] });
      setToast('Multilingual template saved.');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Unable to save template');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Notifications' }, { label: 'Multilingual Templates' }]} />
      <PageHeader
        title="Notification Template Studio"
        description="Manage English, Hindi, and Gujarati templates with strict placeholder validation and HTML email preview."
        actions={
          <Link to="/notifications" className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted">
            ← Notification Center
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader><CardTitle className="text-base">Template Editor</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-medium">Template Name</label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div>
                  <label className="font-medium">Language</label>
                  <select value={language} onChange={(e) => setLanguage(e.target.value as SupportedNotificationLanguage)} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                    <option value="en">English (en)</option>
                    <option value="hi">Hindi (hi)</option>
                    <option value="gu">Gujarati (gu)</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-medium">Event Type</label>
                  <select value={eventType} onChange={(e) => setEventType(e.target.value)} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                    {NOTIFICATION_EVENT_TYPES.map((ev) => <option key={ev} value={ev}>{ev}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-medium">Channel</label>
                  <select value={channel} onChange={(e) => setChannel(e.target.value as ExtendedNotificationChannel)} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                    <option value="IN_APP">In-App</option>
                    <option value="WEB_PUSH">Web Push</option>
                    <option value="EMAIL">Email</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-medium">Title Template</label>
                <Input value={titleTemplate} onChange={(e) => setTitleTemplate(e.target.value)} required />
              </div>
              <div>
                <label className="font-medium">Body Template</label>
                <textarea
                  rows={3}
                  value={bodyTemplate}
                  onChange={(e) => setBodyTemplate(e.target.value)}
                  className="mt-1 w-full rounded-md border bg-background p-2 text-xs"
                  required
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Allowed placeholders: {ALLOWED_TEMPLATE_PLACEHOLDERS.map((p) => `{{${p}}}`).join(', ')}
              </p>
              {!isValid ? <p className="text-destructive">{[...titleVal.errors, ...bodyVal.errors].join(' ')}</p> : null}
              <Button type="submit" size="sm" disabled={!isValid}>Save Template</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Eye className="h-4 w-4 text-primary" />
              Live & Email Preview (Synthetic Data)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="rounded-lg border p-3">
              <p className="font-semibold text-foreground">{renderedTitle}</p>
              <p className="mt-1 text-muted-foreground">{renderedBody}</p>
            </div>
            <div>
              <p className="mb-1.5 font-semibold">Branded HTML Email Preview</p>
              <iframe
                title="Email template preview"
                srcDoc={emailPreview.html}
                className="h-56 w-full rounded-lg border bg-background"
                sandbox=""
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Saved Templates</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            rows={templates}
            rowKey={(r) => r.id}
            emptyMessage="No custom templates saved yet."
            columns={[
              { key: 'name', header: 'Name', render: (r) => <span className="font-semibold">{r.name}</span> },
              { key: 'ev', header: 'Event', render: (r) => r.eventType },
              { key: 'lang', header: 'Lang', render: (r) => <StatusBadge label={r.language.toUpperCase()} tone="info" /> },
              { key: 'ch', header: 'Channel', render: (r) => r.channel },
            ]}
          />
        </CardContent>
      </Card>

      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
