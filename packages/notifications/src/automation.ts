import type { ExtendedNotificationChannel } from '@restropilot/types';
import { NOTIFICATION_EVENT_TYPES, type NotificationEventType } from './events';

export const ALLOWED_RECIPIENT_STRATEGIES = [
  'ASSIGNED_WAITER',
  'KITCHEN_STAFF',
  'CASHIER',
  'MANAGER',
  'RESTAURANT_ADMIN',
  'INVENTORY_MANAGER',
  'CUSTOMER_SESSION',
] as const;

export type RecipientStrategy = (typeof ALLOWED_RECIPIENT_STRATEGIES)[number];

export interface AutomationRuleInput {
  name: string;
  triggerEvent: string;
  recipientStrategy: string;
  channel: ExtendedNotificationChannel;
  delaySeconds: number;
  cooldownSeconds: number;
}

export function validateAutomationRule(rule: AutomationRuleInput): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (rule.name.trim().length < 2) {
    errors.push('Rule name must be at least 2 characters.');
  }
  if (!(NOTIFICATION_EVENT_TYPES as readonly string[]).includes(rule.triggerEvent)) {
    errors.push(`Unsupported trigger event: ${rule.triggerEvent}`);
  }
  if (!(ALLOWED_RECIPIENT_STRATEGIES as readonly string[]).includes(rule.recipientStrategy)) {
    errors.push(`Disallowed recipient strategy: ${rule.recipientStrategy}`);
  }
  if (rule.delaySeconds < 0 || rule.delaySeconds > 86400) {
    errors.push('Delay must be between 0 and 86400 seconds.');
  }
  if (rule.cooldownSeconds < 0 || rule.cooldownSeconds > 86400) {
    errors.push('Cooldown must be between 0 and 86400 seconds.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Prevents automation loops and duplicate bursts using event-rule cooldown tracking.
 */
export function shouldSuppressByCooldown(
  lastTriggeredAtIso: string | null | undefined,
  cooldownSeconds: number,
  now = new Date()
): boolean {
  if (!lastTriggeredAtIso || cooldownSeconds <= 0) return false;
  const elapsedSec = (now.getTime() - new Date(lastTriggeredAtIso).getTime()) / 1000;
  return elapsedSec >= 0 && elapsedSec < cooldownSeconds;
}

/**
 * Evaluates whether current local HH:mm falls inside user quiet hours (supports overnight ranges like 22:00-07:00).
 */
export function isWithinQuietHours(
  quietStart: string | null | undefined,
  quietEnd: string | null | undefined,
  timezone = 'Asia/Kolkata',
  now = new Date()
): boolean {
  if (!quietStart || !quietEnd) return false;
  const parseMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  };
  const localTime = now.toLocaleTimeString('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const currentMin = parseMin(localTime);
  const startMin = parseMin(quietStart);
  const endMin = parseMin(quietEnd);

  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return currentMin >= startMin && currentMin < endMin;
  }
  // Overnight quiet window (e.g. 22:00 -> 07:00)
  return currentMin >= startMin || currentMin < endMin;
}

export function isLoopRiskEvent(triggerEvent: NotificationEventType, emittedEvent: NotificationEventType): boolean {
  return triggerEvent === emittedEvent;
}
