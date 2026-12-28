import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type {
  DeliveryJobStatus,
  ExtendedNotificationChannel,
  Json,
  NotificationCategory,
  NotificationPriority,
} from '@restropilot/types';
import {
  validateAutomationRule,
  validateTemplateText,
  type SupportedNotificationLanguage,
} from '@restropilot/notifications';

function getClient() {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase client is not configured');
  }
  return client;
}

export interface NotificationInboxRow {
  id: string;
  restaurantId: string;
  recipientUserId: string | null;
  channel: ExtendedNotificationChannel;
  category: NotificationCategory;
  priority: NotificationPriority;
  notificationType: string;
  title: string;
  body: string;
  actionUrl: string | null;
  isRead: boolean;
  isArchived: boolean;
  createdAt: string;
}

export interface NotificationTemplateRow {
  id: string;
  restaurantId: string;
  name: string;
  eventType: string;
  channel: ExtendedNotificationChannel;
  language: SupportedNotificationLanguage;
  titleTemplate: string;
  bodyTemplate: string;
  version: number;
  isActive: boolean;
  updatedAt: string;
}

export interface NotificationRuleRow {
  id: string;
  restaurantId: string;
  name: string;
  triggerEvent: string;
  recipientStrategy: string;
  channel: ExtendedNotificationChannel;
  templateId: string | null;
  delaySeconds: number;
  cooldownSeconds: number;
  respectQuietHours: boolean;
  isActive: boolean;
}

export interface ScheduledReportRow {
  id: string;
  restaurantId: string;
  name: string;
  reportType: string;
  scheduleCron: string;
  timezone: string;
  channel: ExtendedNotificationChannel;
  recipientRoles: string[];
  isEnabled: boolean;
  lastRunAt: string | null;
}

export interface DeliveryJobRow {
  id: string;
  restaurantId: string | null;
  channel: ExtendedNotificationChannel;
  status: DeliveryJobStatus;
  retryCount: number;
  maxRetries: number;
  nextAttemptAt: string;
  lastError: string | null;
  createdAt: string;
}

export interface DeliveryLogRow {
  id: string;
  jobId: string;
  channel: ExtendedNotificationChannel;
  status: DeliveryJobStatus;
  providerName: string;
  sanitizedError: string | null;
  attemptedAt: string;
}

export interface UserNotificationPreferences {
  inAppEnabled: boolean;
  webPushEnabled: boolean;
  emailEnabled: boolean;
  desktopEnabled: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  preferredLanguage: SupportedNotificationLanguage;
  quietHoursStart: string;
  quietHoursEnd: string;
}

export interface TenantCommunicationSettings {
  enabledChannels: string[];
  senderDisplayName: string;
  defaultLanguage: SupportedNotificationLanguage;
  maxRetries: number;
  receiptSharingEnabled: boolean;
  whatsappManualShareEnabled: boolean;
}

export async function fetchNotificationInbox(
  restaurantId: string,
  options: { category?: string; unreadOnly?: boolean; archived?: boolean; limit?: number } = {}
): Promise<NotificationInboxRow[]> {
  const client = getClient();
  let query = client
    .from('notifications')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('is_archived', Boolean(options.archived))
    .order('created_at', { ascending: false })
    .limit(options.limit ?? 60);

  if (options.unreadOnly) {
    query = query.eq('is_read', false);
  }
  if (options.category && options.category !== 'ALL') {
    query = query.eq('category', options.category);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    restaurantId: String(r.restaurant_id),
    recipientUserId: r.recipient_user_id ? String(r.recipient_user_id) : null,
    channel: (r.channel as ExtendedNotificationChannel) ?? 'IN_APP',
    category: (r.category as NotificationCategory) ?? 'SYSTEM',
    priority: (r.priority as NotificationPriority) ?? 'NORMAL',
    notificationType: String(r.notification_type ?? 'SYSTEM'),
    title: String(r.title),
    body: String(r.body),
    actionUrl: r.action_url ? String(r.action_url) : null,
    isRead: Boolean(r.is_read),
    isArchived: Boolean(r.is_archived),
    createdAt: String(r.created_at),
  }));
}

export async function updateNotificationState(params: {
  restaurantId: string;
  notificationIds?: string[];
  markAll?: boolean;
  archive?: boolean;
}): Promise<number> {
  const client = getClient();
  const { data, error } = await client.rpc('update_notification_read_state', {
    p_restaurant_id: params.restaurantId,
    p_notification_ids: params.notificationIds ?? null,
    p_mark_all: Boolean(params.markAll),
    p_archive: Boolean(params.archive),
  });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

export function subscribeToRestaurantNotifications(
  restaurantId: string,
  onNewNotification: () => void
): () => void {
  const client = getClient();
  const channel = client
    .channel(`notifications:${restaurantId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `restaurant_id=eq.${restaurantId}`,
      },
      () => {
        onNewNotification();
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

// --- Web Push Subscription Registration ---
export async function registerWebPushSubscription(params: {
  restaurantId: string;
  userId: string;
  vapidPublicKey?: string;
}): Promise<{ supported: boolean; permission: NotificationPermission | 'unsupported'; message: string }> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return {
      supported: false,
      permission: 'unsupported',
      message: 'Web Push is not supported in this browser; in-app notifications remain active.',
    };
  }

  const permission = await window.Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      supported: true,
      permission,
      message: 'Browser notification permission was not granted. In-app alerts remain active.',
    };
  }

  const reg = await navigator.serviceWorker.register('/sw-notifications.js');
  if (!params.vapidPublicKey) {
    return {
      supported: true,
      permission,
      message: 'Service worker registered. Configure VITE_WEB_PUSH_VAPID_PUBLIC_KEY to bind PushManager.',
    };
  }

  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: params.vapidPublicKey,
  });
  const json = sub.toJSON();
  const client = getClient();
  const { error } = await client.from('push_subscriptions').upsert(
    {
      restaurant_id: params.restaurantId,
      user_id: params.userId,
      endpoint: sub.endpoint,
      p256dh: json.keys?.p256dh ?? '',
      auth_secret: json.keys?.auth ?? '',
      user_agent: navigator.userAgent.slice(0, 200),
      is_active: true,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,endpoint' }
  );
  if (error) throw new Error(error.message);

  return {
    supported: true,
    permission,
    message: 'Web Push subscription registered for this browser.',
  };
}

export async function removeWebPushSubscriptions(userId: string): Promise<void> {
  const client = getClient();
  await client.from('push_subscriptions').delete().eq('user_id', userId);
}

// --- Templates, Rules, Scheduled Reports, Delivery Queue & Preferences ---
export async function fetchNotificationTemplates(restaurantId: string): Promise<NotificationTemplateRow[]> {
  const client = getClient();
  const { data, error } = await client
    .from('notification_templates')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    restaurantId: String(r.restaurant_id),
    name: String(r.name),
    eventType: String(r.event_type),
    channel: r.channel as ExtendedNotificationChannel,
    language: (r.language as SupportedNotificationLanguage) ?? 'en',
    titleTemplate: String(r.title_template),
    bodyTemplate: String(r.body_template),
    version: Number(r.version ?? 1),
    isActive: Boolean(r.is_active),
    updatedAt: String(r.updated_at),
  }));
}

export async function upsertNotificationTemplate(params: {
  restaurantId: string;
  userId: string;
  name: string;
  eventType: string;
  channel: ExtendedNotificationChannel;
  language: SupportedNotificationLanguage;
  titleTemplate: string;
  bodyTemplate: string;
}): Promise<void> {
  const titleVal = validateTemplateText(params.titleTemplate);
  const bodyVal = validateTemplateText(params.bodyTemplate);
  if (!titleVal.valid || !bodyVal.valid) {
    throw new Error([...titleVal.errors, ...bodyVal.errors].join(' '));
  }

  const client = getClient();
  const { error } = await client.from('notification_templates').upsert(
    {
      restaurant_id: params.restaurantId,
      created_by: params.userId,
      name: params.name,
      event_type: params.eventType,
      channel: params.channel,
      language: params.language,
      title_template: params.titleTemplate,
      body_template: params.bodyTemplate,
      is_active: true,
    },
    { onConflict: 'restaurant_id,event_type,channel,language' }
  );
  if (error) throw new Error(error.message);
}

export async function fetchAutomationRules(restaurantId: string): Promise<NotificationRuleRow[]> {
  const client = getClient();
  const { data, error } = await client
    .from('notification_rules')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    restaurantId: String(r.restaurant_id),
    name: String(r.name),
    triggerEvent: String(r.trigger_event),
    recipientStrategy: String(r.recipient_strategy),
    channel: r.channel as ExtendedNotificationChannel,
    templateId: r.template_id ? String(r.template_id) : null,
    delaySeconds: Number(r.delay_seconds ?? 0),
    cooldownSeconds: Number(r.cooldown_seconds ?? 60),
    respectQuietHours: Boolean(r.respect_quiet_hours),
    isActive: Boolean(r.is_active),
  }));
}

export async function createAutomationRule(params: {
  restaurantId: string;
  userId: string;
  name: string;
  triggerEvent: string;
  recipientStrategy: string;
  channel: ExtendedNotificationChannel;
  delaySeconds: number;
  cooldownSeconds: number;
  respectQuietHours: boolean;
}): Promise<void> {
  const validation = validateAutomationRule(params);
  if (!validation.valid) {
    throw new Error(validation.errors.join(' '));
  }
  const client = getClient();
  const { error } = await client.from('notification_rules').insert({
    restaurant_id: params.restaurantId,
    created_by: params.userId,
    name: params.name,
    trigger_event: params.triggerEvent,
    recipient_strategy: params.recipientStrategy,
    channel: params.channel,
    delay_seconds: params.delaySeconds,
    cooldown_seconds: params.cooldownSeconds,
    respect_quiet_hours: params.respectQuietHours,
    is_active: true,
  });
  if (error) throw new Error(error.message);
}

export async function toggleAutomationRule(ruleId: string, restaurantId: string, isActive: boolean): Promise<void> {
  const client = getClient();
  const { error } = await client
    .from('notification_rules')
    .update({ is_active: isActive })
    .eq('id', ruleId)
    .eq('restaurant_id', restaurantId);
  if (error) throw new Error(error.message);
}

export async function fetchScheduledReports(restaurantId: string): Promise<ScheduledReportRow[]> {
  const client = getClient();
  const { data, error } = await client
    .from('scheduled_notifications')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    restaurantId: String(r.restaurant_id),
    name: String(r.name),
    reportType: String(r.report_type),
    scheduleCron: String(r.schedule_cron),
    timezone: String(r.timezone ?? 'Asia/Kolkata'),
    channel: r.channel as ExtendedNotificationChannel,
    recipientRoles: Array.isArray(r.recipient_roles) ? (r.recipient_roles as string[]) : ['RESTAURANT_ADMIN'],
    isEnabled: Boolean(r.is_enabled),
    lastRunAt: r.last_run_at ? String(r.last_run_at) : null,
  }));
}

export async function createScheduledReport(params: {
  restaurantId: string;
  userId: string;
  name: string;
  reportType: string;
  scheduleCron: string;
  timezone: string;
  channel: ExtendedNotificationChannel;
}): Promise<void> {
  const client = getClient();
  const { error } = await client.from('scheduled_notifications').insert({
    restaurant_id: params.restaurantId,
    created_by: params.userId,
    name: params.name,
    report_type: params.reportType,
    schedule_cron: params.scheduleCron,
    timezone: params.timezone,
    channel: params.channel,
    is_enabled: true,
  });
  if (error) throw new Error(error.message);
}

export async function fetchDeliveryMonitoring(restaurantId: string): Promise<{
  jobs: DeliveryJobRow[];
  logs: DeliveryLogRow[];
}> {
  const client = getClient();
  const [jobsRes, logsRes] = await Promise.all([
    client
      .from('notification_delivery_jobs')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(100),
    client
      .from('notification_delivery_logs')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('attempted_at', { ascending: false })
      .limit(100),
  ]);

  if (jobsRes.error) throw new Error(jobsRes.error.message);
  if (logsRes.error) throw new Error(logsRes.error.message);

  return {
    jobs: (jobsRes.data ?? []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      restaurantId: r.restaurant_id ? String(r.restaurant_id) : null,
      channel: r.channel as ExtendedNotificationChannel,
      status: r.status as DeliveryJobStatus,
      retryCount: Number(r.retry_count ?? 0),
      maxRetries: Number(r.max_retries ?? 3),
      nextAttemptAt: String(r.next_attempt_at),
      lastError: r.last_error ? String(r.last_error) : null,
      createdAt: String(r.created_at),
    })),
    logs: (logsRes.data ?? []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      jobId: String(r.job_id),
      channel: r.channel as ExtendedNotificationChannel,
      status: r.status as DeliveryJobStatus,
      providerName: String(r.provider_name ?? 'internal'),
      sanitizedError: r.sanitized_error ? String(r.sanitized_error) : null,
      attemptedAt: String(r.attempted_at),
    })),
  };
}

export async function retryDeliveryJob(restaurantId: string, jobId: string): Promise<void> {
  const client = getClient();
  const { error } = await client.rpc('retry_notification_delivery_job', {
    p_restaurant_id: restaurantId,
    p_job_id: jobId,
  });
  if (error) throw new Error(error.message);
}

export async function fetchUserNotificationPreferences(
  restaurantId: string,
  userId: string
): Promise<UserNotificationPreferences> {
  const client = getClient();
  const { data } = await client
    .from('notification_preferences')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('user_id', userId)
    .maybeSingle();

  return {
    inAppEnabled: data?.in_app_enabled ?? true,
    webPushEnabled: data?.web_push_enabled ?? false,
    emailEnabled: data?.email_enabled ?? true,
    desktopEnabled: data?.desktop_enabled ?? true,
    soundEnabled: data?.sound_enabled ?? true,
    soundVolume: Number(data?.sound_volume ?? 70),
    preferredLanguage: (data?.preferred_language as SupportedNotificationLanguage) ?? 'en',
    quietHoursStart: data?.quiet_hours_start ?? '23:00',
    quietHoursEnd: data?.quiet_hours_end ?? '07:00',
  };
}

export async function saveUserNotificationPreferences(
  restaurantId: string,
  userId: string,
  prefs: UserNotificationPreferences
): Promise<void> {
  const client = getClient();
  const { error } = await client.from('notification_preferences').upsert(
    {
      restaurant_id: restaurantId,
      user_id: userId,
      in_app_enabled: prefs.inAppEnabled,
      web_push_enabled: prefs.webPushEnabled,
      email_enabled: prefs.emailEnabled,
      desktop_enabled: prefs.desktopEnabled,
      sound_enabled: prefs.soundEnabled,
      sound_volume: prefs.soundVolume,
      preferred_language: prefs.preferredLanguage,
      quiet_hours_start: prefs.quietHoursStart || null,
      quiet_hours_end: prefs.quietHoursEnd || null,
      category_settings: {} as Json,
    },
    { onConflict: 'restaurant_id,user_id' }
  );
  if (error) throw new Error(error.message);
}

export async function fetchCommunicationSettings(restaurantId: string): Promise<TenantCommunicationSettings> {
  const client = getClient();
  const { data } = await client
    .from('communication_settings')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .maybeSingle();

  return {
    enabledChannels: data?.enabled_channels ?? ['IN_APP', 'WEB_PUSH'],
    senderDisplayName: data?.sender_display_name ?? 'RestroPilot Alerts',
    defaultLanguage: (data?.default_language as SupportedNotificationLanguage) ?? 'en',
    maxRetries: Number(data?.max_retries ?? 3),
    receiptSharingEnabled: data?.receipt_sharing_enabled ?? true,
    whatsappManualShareEnabled: data?.whatsapp_manual_share_enabled ?? true,
  };
}

export async function saveCommunicationSettings(
  restaurantId: string,
  settings: TenantCommunicationSettings
): Promise<void> {
  const client = getClient();
  const { error } = await client.from('communication_settings').upsert(
    {
      restaurant_id: restaurantId,
      enabled_channels: settings.enabledChannels,
      sender_display_name: settings.senderDisplayName,
      default_language: settings.defaultLanguage,
      max_retries: settings.maxRetries,
      receipt_sharing_enabled: settings.receiptSharingEnabled,
      whatsapp_manual_share_enabled: settings.whatsappManualShareEnabled,
    },
    { onConflict: 'restaurant_id' }
  );
  if (error) throw new Error(error.message);
}
