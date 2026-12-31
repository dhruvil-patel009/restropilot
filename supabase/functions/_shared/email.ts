export interface EmailSendRequest {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export interface EmailSendResult {
  status: 'SENT' | 'SKIPPED' | 'FAILED';
  provider: string;
  error?: string;
}

const OFFICIAL_EMAIL = 'restropilot.official@gmail.com';
const OFFICIAL_PHONE = '+91 9428771385';
const OFFICIAL_WHATSAPP_URL = 'https://wa.me/919428771385';
const OFFICIAL_LOGO_URL = 'https://restropilot-admin.vercel.app/brand/chef.png';

function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getEmailConfig() {
  const provider = (Deno.env.get('EMAIL_PROVIDER') ?? '').trim().toLowerCase();
  const brevoApiKey = (Deno.env.get('BREVO_API_KEY') ?? '').trim();
  const resendApiKey = (Deno.env.get('RESEND_API_KEY') ?? '').trim();
  const from = (
    Deno.env.get('EMAIL_FROM') ??
    Deno.env.get('BREVO_FROM_EMAIL') ??
    Deno.env.get('RESEND_FROM_EMAIL') ??
    (brevoApiKey ? OFFICIAL_EMAIL : '')
  ).trim();
  const fromName = (Deno.env.get('EMAIL_FROM_NAME') ?? 'RestroPilot').trim() || 'RestroPilot';
  const replyTo = (Deno.env.get('EMAIL_REPLY_TO') ?? '').trim() || OFFICIAL_EMAIL;
  const adminRecipient =
    (
      Deno.env.get('ADMIN_NOTIFICATION_EMAIL') ??
      Deno.env.get('DEMO_ADMIN_NOTIFY_EMAIL') ??
      ''
    ).trim() || OFFICIAL_EMAIL;
  const appEnv = (Deno.env.get('APP_ENV') ?? Deno.env.get('VITE_APP_ENV') ?? 'development').trim();

  const resolvedProvider =
    provider || (brevoApiKey ? 'brevo' : resendApiKey ? 'resend' : 'none');

  return {
    provider: resolvedProvider,
    brevoApiKey,
    resendApiKey,
    from,
    fromName,
    replyTo,
    adminRecipient,
    appEnv,
    isConfigured:
      resolvedProvider === 'brevo'
        ? Boolean(brevoApiKey && from)
        : Boolean(resendApiKey && from),
  };
}

export async function sendConfiguredEmail(req: EmailSendRequest): Promise<EmailSendResult> {
  const cfg = getEmailConfig();

  if (cfg.appEnv === 'test' || !cfg.isConfigured) {
    return {
      status: 'SKIPPED',
      provider: cfg.provider,
      error: !cfg.isConfigured
        ? 'Email provider credentials (BREVO_API_KEY or RESEND_API_KEY / EMAIL_FROM) not configured'
        : 'Skipped in test environment',
    };
  }

  try {
    if (cfg.provider === 'brevo') {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': cfg.brevoApiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: cfg.fromName, email: cfg.from },
          to: [{ email: req.to }],
          replyTo: { email: req.replyTo ?? cfg.replyTo },
          subject: req.subject,
          htmlContent: req.html,
          textContent: req.text,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        return {
          status: 'FAILED',
          provider: 'brevo',
          error: `HTTP ${res.status}: ${errBody.slice(0, 200)}`,
        };
      }

      return { status: 'SENT', provider: 'brevo' };
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: cfg.from,
        to: [req.to],
        reply_to: req.replyTo ?? cfg.replyTo,
        subject: req.subject,
        html: req.html,
        text: req.text,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      return {
        status: 'FAILED',
        provider: 'resend',
        error: `HTTP ${res.status}: ${errBody.slice(0, 200)}`,
      };
    }

    return { status: 'SENT', provider: 'resend' };
  } catch (err) {
    return {
      status: 'FAILED',
      provider: cfg.provider,
      error: err instanceof Error ? err.message : 'Email send error',
    };
  }
}

export function buildAdminNewLeadEmail(b: {
  bookingReference: string;
  requestType: string;
  fullName: string;
  restaurantName: string;
  phone: string;
  email: string | null;
  city: string;
  businessType: string;
  preferredDate: string | null;
  preferredSlotLabel: string | null;
  preferredLanguage: string;
  interestedPlan: string | null;
  message: string | null;
  adminBookingUrl: string;
}): { subject: string; html: string; text: string } {
  const isTrial = b.requestType === 'FREE_TRIAL';
  const isContact = b.requestType === 'CONTACT_ENQUIRY';
  const badgeLabel = isTrial
    ? '7-DAY FREE TRIAL REQUEST'
    : isContact
      ? 'CONTACT ENQUIRY'
      : 'LIVE DEMO BOOKING';

  const subject = isTrial
    ? `New 7-Day Free Trial Request | ${b.restaurantName} | ${b.bookingReference}`
    : isContact
      ? `New Contact Enquiry | ${b.restaurantName} | ${b.bookingReference}`
      : `New Live Demo Request | ${b.restaurantName} | ${b.bookingReference}`;

  const text = [
    subject,
    `Booking Reference: ${b.bookingReference}`,
    `Customer Name: ${b.fullName}`,
    `Restaurant: ${b.restaurantName}`,
    `Mobile: ${b.phone}`,
    `Email: ${b.email || 'Not provided'}`,
    `City: ${b.city}`,
    `Business Type: ${b.businessType}`,
    `Preferred Date: ${b.preferredDate || 'N/A'}`,
    `Preferred Time (IST): ${b.preferredSlotLabel || 'N/A'}`,
    `Language: ${b.preferredLanguage}`,
    `Interested Plan: ${b.interestedPlan || 'Help Me Choose'}`,
    `Message: ${b.message || 'None'}`,
    `Super Admin Details: ${b.adminBookingUrl}`,
  ].join('\n');

  const safeRef = escapeHtml(b.bookingReference);
  const safeName = escapeHtml(b.fullName);
  const safeRest = escapeHtml(b.restaurantName);
  const safePhone = escapeHtml(b.phone);
  const safeEmail = escapeHtml(b.email || 'Not provided');
  const safeCity = escapeHtml(b.city);
  const safeBiz = escapeHtml(b.businessType);
  const safeSlot = escapeHtml(`${b.preferredDate || '—'} · ${b.preferredSlotLabel || '—'} IST`);
  const safeLangPlan = escapeHtml(`${b.preferredLanguage} · ${b.interestedPlan || 'Help Me Choose'}`);
  const safeMsg = escapeHtml(b.message || '—');
  const safeUrl = escapeHtml(b.adminBookingUrl);
  const waHref = `${OFFICIAL_WHATSAPP_URL}`;

  const html = `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#18181b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e4e4e7;">
    <tr>
      <td style="background:#101010;padding:24px 28px;border-bottom:3px solid #FFB800;">
        <table role="presentation" cellspacing="0" cellpadding="0">
          <tr>
            <td style="padding-right:12px;vertical-align:middle;">
              <img src="${OFFICIAL_LOGO_URL}" alt="RestroPilot" width="42" height="42" style="display:block;border-radius:10px;background:#1B1B1B;padding:3px;" />
            </td>
            <td style="vertical-align:middle;">
              <div style="font-size:11px;font-weight:800;letter-spacing:1.5px;color:#FFB800;">${badgeLabel}</div>
              <div style="margin-top:4px;font-size:20px;font-weight:800;color:#ffffff;">${safeRest}</div>
              <div style="margin-top:2px;font-size:12px;color:#d4d4d8;">Reference: <strong style="color:#FFB800;">${safeRef}</strong></div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;">
          <tr><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;color:#71717a;width:160px;">Customer Name</td><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;font-weight:600;">${safeName}</td></tr>
          <tr><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;color:#71717a;">Mobile / WhatsApp</td><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;font-weight:700;">${safePhone}</td></tr>
          <tr><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;color:#71717a;">Email</td><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;">${safeEmail}</td></tr>
          <tr><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;color:#71717a;">City &amp; Format</td><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;">${safeCity} · ${safeBiz}</td></tr>
          <tr><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;color:#71717a;">Preferred Slot</td><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;font-weight:600;color:#b45309;">${safeSlot}</td></tr>
          <tr><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;color:#71717a;">Language &amp; Plan</td><td style="padding:9px 0;border-bottom:1px solid #f4f4f5;">${safeLangPlan}</td></tr>
          <tr><td style="padding:9px 0;color:#71717a;vertical-align:top;">Message</td><td style="padding:9px 0;">${safeMsg}</td></tr>
        </table>
        <div style="margin-top:24px;">
          <a href="${safeUrl}" style="display:inline-block;background:#FFB800;color:#101010;font-weight:800;font-size:14px;padding:12px 22px;border-radius:10px;text-decoration:none;margin-right:10px;">
            Manage Lead in Super Admin
          </a>
          <a href="${waHref}" style="display:inline-block;background:#16A34A;color:#ffffff;font-weight:700;font-size:14px;padding:12px 18px;border-radius:10px;text-decoration:none;">
            Open WhatsApp
          </a>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}

export function buildCustomerReceiptEmail(b: {
  bookingReference: string;
  requestType: string;
  fullName: string;
  restaurantName: string;
  preferredDate: string | null;
  preferredSlotLabel: string | null;
  preferredLanguage: string;
}): { subject: string; html: string; text: string } {
  const isTrial = b.requestType === 'FREE_TRIAL';
  const subject = isTrial
    ? `Your RestroPilot 7-Day Free Trial Request (${b.bookingReference})`
    : `Your RestroPilot Live Demo Request (${b.bookingReference})`;

  const text = [
    `Hello ${b.fullName},`,
    '',
    `Thank you for choosing RestroPilot for ${b.restaurantName}.`,
    `Booking ID: ${b.bookingReference}`,
    isTrial
      ? 'Status: Pending Trial Setup'
      : `Preferred Slot: ${b.preferredDate ?? 'TBD'} (${b.preferredSlotLabel ?? 'TBD'} IST) — Status: Awaiting Confirmation`,
    `Preferred Language: ${b.preferredLanguage}`,
    '',
    `Need quick assistance? Call/WhatsApp ${OFFICIAL_PHONE} or reply to ${OFFICIAL_EMAIL}.`,
    `WhatsApp: ${OFFICIAL_WHATSAPP_URL}`,
    '',
    'Regards,',
    'Dhruvil Patel — RestroPilot',
  ].join('\n');

  const safeName = escapeHtml(b.fullName);
  const safeRest = escapeHtml(b.restaurantName);
  const safeRef = escapeHtml(b.bookingReference);
  const safeDate = escapeHtml(b.preferredDate ?? 'TBD');
  const safeSlot = escapeHtml(b.preferredSlotLabel ?? 'TBD');
  const safeLang = escapeHtml(b.preferredLanguage);

  const html = `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#FAFAF8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#18181b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e4e4e7;">
    <tr>
      <td style="background:#101010;padding:24px 28px;border-bottom:3px solid #FFB800;">
        <table role="presentation" cellspacing="0" cellpadding="0">
          <tr>
            <td style="padding-right:12px;vertical-align:middle;">
              <img src="${OFFICIAL_LOGO_URL}" alt="RestroPilot" width="42" height="42" style="display:block;border-radius:10px;background:#1B1B1B;padding:3px;" />
            </td>
            <td style="vertical-align:middle;">
              <div style="font-size:20px;font-weight:800;color:#ffffff;">Restro<span style="color:#FFB800;">Pilot</span></div>
              <div style="margin-top:3px;font-size:12px;color:#d4d4d8;">One Platform. Complete Control.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;">
        <div style="display:inline-block;background:#FEF3C7;color:#92400E;font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px;letter-spacing:0.6px;">
          REQUEST RECEIVED
        </div>
        <h2 style="margin:14px 0 8px;font-size:22px;color:#101010;">Thank you, ${safeName}!</h2>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#52525b;">
          We have received your ${isTrial ? '7-day free trial request' : 'live demo booking'} for <strong>${safeRest}</strong>. Our team will reach out shortly to confirm.
        </p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FAFAF8;border:1px solid #e4e4e7;border-radius:12px;padding:16px;font-size:14px;">
          <tr><td style="padding:6px 12px;color:#71717a;">Booking ID</td><td style="padding:6px 12px;font-weight:800;font-family:monospace;color:#101010;">${safeRef}</td></tr>
          ${
            isTrial
              ? '<tr><td style="padding:6px 12px;color:#71717a;">Status</td><td style="padding:6px 12px;font-weight:700;color:#b45309;">Pending Trial Setup</td></tr>'
              : `<tr><td style="padding:6px 12px;color:#71717a;">Preferred Slot</td><td style="padding:6px 12px;font-weight:700;">${safeDate} · ${safeSlot} IST</td></tr>
                 <tr><td style="padding:6px 12px;color:#71717a;">Status</td><td style="padding:6px 12px;font-weight:700;color:#b45309;">Awaiting Confirmation</td></tr>`
          }
          <tr><td style="padding:6px 12px;color:#71717a;">Language</td><td style="padding:6px 12px;font-weight:600;">${safeLang}</td></tr>
        </table>

        <div style="margin-top:22px;">
          <a href="${OFFICIAL_WHATSAPP_URL}" style="display:inline-block;background:#16A34A;color:#ffffff;font-weight:700;font-size:14px;padding:12px 20px;border-radius:10px;text-decoration:none;margin-right:10px;">
            Chat on WhatsApp
          </a>
          <a href="tel:+919428771385" style="display:inline-block;background:#101010;color:#ffffff;font-weight:700;font-size:14px;padding:12px 18px;border-radius:10px;text-decoration:none;">
            Call ${OFFICIAL_PHONE}
          </a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="background:#f4f4f5;padding:16px 28px;font-size:12px;color:#71717a;">
        RestroPilot · ${OFFICIAL_PHONE} · ${OFFICIAL_EMAIL}
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}
