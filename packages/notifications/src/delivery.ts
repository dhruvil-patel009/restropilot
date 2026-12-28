import type { DeliveryJobStatus } from '@restropilot/types';

/**
 * Computes exponential backoff in milliseconds (e.g. 30s, 2m, 8m, capped at 30m).
 */
export function computeNextRetryDelayMs(retryCount: number, baseDelayMs = 30_000): number {
  const safeRetry = Math.max(0, retryCount);
  return Math.min(30 * 60_000, baseDelayMs * Math.pow(4, safeRetry));
}

export function evaluateDeliveryFailure(params: {
  retryCount: number;
  maxRetries: number;
  permanentFailure?: boolean;
}): { nextStatus: DeliveryJobStatus; nextRetryCount: number; delayMs: number } {
  const nextRetryCount = params.retryCount + 1;
  if (params.permanentFailure || nextRetryCount > params.maxRetries) {
    return {
      nextStatus: 'DEAD_LETTER',
      nextRetryCount,
      delayMs: 0,
    };
  }
  return {
    nextStatus: 'RETRY_SCHEDULED',
    nextRetryCount,
    delayMs: computeNextRetryDelayMs(params.retryCount),
  };
}

/**
 * Builds a user-initiated WhatsApp share URL (no unofficial scraping or background automation).
 */
export function buildWhatsAppReceiptShareUrl(params: {
  restaurantName: string;
  invoiceNumber: string;
  receiptUrl: string;
  amountFormatted?: string;
}): string {
  const amountLine = params.amountFormatted ? ` (${params.amountFormatted})` : '';
  const message = `Thank you for dining at ${params.restaurantName}! Here is your digital receipt for ${params.invoiceNumber}${amountLine}: ${params.receiptUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

// --- Future Day 17 Desktop & Day 18 Mobile Push Interfaces ---
export interface DesktopNotificationPayload {
  id: string;
  title: string;
  body: string;
  route?: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
}

export interface DesktopNotificationBridge {
  isSupported(): boolean;
  sendNativeNotification(payload: DesktopNotificationPayload): Promise<boolean>;
}

export interface MobilePushMessage {
  token: string;
  platform: 'ANDROID' | 'IOS';
  title: string;
  body: string;
  deepLink?: string;
  data?: Record<string, string>;
}

export interface MobilePushProviderAdapter {
  readonly providerName: string;
  send(message: MobilePushMessage): Promise<{ accepted: boolean; providerMessageId?: string; error?: string }>;
}

export interface EmailSendRequest {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailProviderAdapter {
  readonly providerName: string;
  readonly isConfigured: boolean;
  send(request: EmailSendRequest): Promise<{ accepted: boolean; messageId?: string; error?: string }>;
}

/**
 * Development-only mock email adapter (never claims live SMTP delivery when unconfigured).
 */
export class MockEmailProvider implements EmailProviderAdapter {
  readonly providerName = 'development-mock';
  readonly isConfigured = false;

  async send(request: EmailSendRequest): Promise<{ accepted: boolean; messageId?: string; error?: string }> {
    if (!request.to.includes('@')) {
      return { accepted: false, error: 'Invalid recipient email address' };
    }
    return {
      accepted: true,
      messageId: `mock-${Date.now()}`,
    };
  }
}

/**
 * Plays a short Web Audio chime when user interaction has unlocked audio and sound is enabled.
 */
export function playNotificationTone(volumePct = 70): void {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(Math.max(0.01, Math.min(1, volumePct / 100)) * 0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch {
    // Ignore autoplay restriction errors when user has not interacted yet
  }
}
