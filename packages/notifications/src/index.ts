export type NotificationChannel = 'IN_APP' | 'REALTIME' | 'BROWSER_PUSH' | 'WEB_PUSH' | 'EMAIL' | 'DESKTOP' | 'MOBILE_PUSH';

export interface NotificationContract {
  id: string;
  restaurantId: string;
  channel: NotificationChannel;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export {
  EVENT_METADATA,
  NOTIFICATION_EVENT_TYPES,
  resolveEligibleRecipients,
  type CandidateRecipient,
  type NotificationEventType,
  type RecipientResolutionInput,
} from './events';

export {
  ALLOWED_TEMPLATE_PLACEHOLDERS,
  buildBrandedEmailHtml,
  renderTemplateString,
  validateTemplateText,
  type SupportedNotificationLanguage,
  type TemplatePlaceholder,
} from './templates';

export {
  ALLOWED_RECIPIENT_STRATEGIES,
  isLoopRiskEvent,
  isWithinQuietHours,
  shouldSuppressByCooldown,
  validateAutomationRule,
  type AutomationRuleInput,
  type RecipientStrategy,
} from './automation';

export {
  buildWhatsAppReceiptShareUrl,
  computeNextRetryDelayMs,
  evaluateDeliveryFailure,
  MockEmailProvider,
  playNotificationTone,
  type DesktopNotificationBridge,
  type DesktopNotificationPayload,
  type EmailProviderAdapter,
  type EmailSendRequest,
  type MobilePushMessage,
  type MobilePushProviderAdapter,
} from './delivery';
