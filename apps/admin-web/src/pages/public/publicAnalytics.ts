export type PublicAnalyticsEvent =
  | 'book_demo_clicked'
  | 'demo_form_opened'
  | 'demo_form_submitted'
  | 'demo_form_failed'
  | 'trial_request_clicked'
  | 'trial_request_submitted'
  | 'pricing_viewed'
  | 'plan_selected'
  | 'whatsapp_clicked'
  | 'call_clicked'
  | 'product_tour_started'
  | 'product_tour_completed'
  | 'interactive_demo_completed';

export type PublicEventSource =
  | 'Navbar'
  | 'Hero'
  | 'Pricing'
  | 'Footer'
  | 'Contact Page'
  | 'Interactive Demo'
  | 'Mobile Sticky CTA'
  | 'Downloads'
  | 'URL';

const STORAGE_KEY = 'restropilot_public_events_v1';

function getSanitizedUtm(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const out: Record<string, string> = {};
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
      const val = params.get(key);
      if (val) out[key] = val.slice(0, 64);
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Privacy-conscious event tracker: never records names, phone numbers, emails, or messages.
 */
export function trackPublicEvent(
  event: PublicAnalyticsEvent,
  context?: { source?: PublicEventSource; plan?: string; mode?: string }
): void {
  if (typeof window === 'undefined') return;
  try {
    const entry = {
      event,
      source: context?.source ?? 'Unknown',
      plan: context?.plan,
      mode: context?.mode,
      utm: getSanitizedUtm(),
      ts: new Date().toISOString(),
    };
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const list = raw ? (JSON.parse(raw) as unknown[]) : [];
    list.push(entry);
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-50)));
  } catch {
    // Never break UX on analytics storage errors
  }
}
