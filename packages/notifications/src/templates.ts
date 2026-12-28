export const ALLOWED_TEMPLATE_PLACEHOLDERS = [
  'restaurant_name',
  'table_number',
  'order_number',
  'invoice_number',
  'amount',
  'staff_name',
  'report_date',
  'subscription_expiry_date',
  'receipt_url',
] as const;

export type TemplatePlaceholder = (typeof ALLOWED_TEMPLATE_PLACEHOLDERS)[number];

export type SupportedNotificationLanguage = 'en' | 'hi' | 'gu';

const PLACEHOLDER_REGEX = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
const UNSAFE_TEMPLATE_REGEX = /(<script|javascript:|onerror=|onload=|\$\{)/i;

export function validateTemplateText(template: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!template.trim()) {
    errors.push('Template content cannot be empty.');
  }
  if (UNSAFE_TEMPLATE_REGEX.test(template)) {
    errors.push('Template contains disallowed script or expression syntax.');
  }
  const matches = template.matchAll(PLACEHOLDER_REGEX);
  for (const match of matches) {
    const key = match[1] ?? '';
    if (!(ALLOWED_TEMPLATE_PLACEHOLDERS as readonly string[]).includes(key)) {
      errors.push(`Disallowed placeholder: {{${key}}}`);
    }
  }
  return { valid: errors.length === 0, errors };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderTemplateString(
  template: string,
  values: Partial<Record<TemplatePlaceholder, string | number>>,
  options: { htmlEscape?: boolean } = {}
): string {
  return template.replace(PLACEHOLDER_REGEX, (_, key: string) => {
    const raw = values[key as TemplatePlaceholder];
    const str = raw !== undefined && raw !== null ? String(raw) : '';
    return options.htmlEscape ? escapeHtml(str) : str;
  });
}

export function buildBrandedEmailHtml(params: {
  restaurantName: string;
  title: string;
  body: string;
  actionLabel?: string;
  actionUrl?: string;
}): { html: string; text: string } {
  const safeRestaurant = escapeHtml(params.restaurantName);
  const safeTitle = escapeHtml(params.title);
  const safeBody = escapeHtml(params.body);
  const ctaHtml =
    params.actionUrl && params.actionLabel
      ? `<p style="margin-top:20px;"><a href="${escapeHtml(params.actionUrl)}" style="display:inline-block;padding:10px 18px;background:#8B5CF6;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">${escapeHtml(params.actionLabel)}</a></p>`
      : '';

  const html = `<!doctype html>
<html>
  <body style="font-family:Inter,system-ui,sans-serif;background:#090E1A;color:#F8FAFC;padding:24px;">
    <div style="max-width:560px;margin:0 auto;background:#151D30;border:1px solid #26324D;border-radius:12px;padding:24px;">
      <p style="font-size:12px;color:#94A3B8;margin:0 0 8px 0;">${safeRestaurant} · RestroPilot</p>
      <h1 style="font-size:18px;margin:0 0 12px 0;color:#F8FAFC;">${safeTitle}</h1>
      <p style="font-size:14px;line-height:1.6;color:#CBD5E1;margin:0;">${safeBody}</p>
      ${ctaHtml}
    </div>
  </body>
</html>`;

  const text = `${params.restaurantName}\n\n${params.title}\n\n${params.body}${
    params.actionUrl ? `\n\n${params.actionLabel ?? 'Open'}: ${params.actionUrl}` : ''
  }`;

  return { html, text };
}
