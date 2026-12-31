import { z } from 'https://esm.sh/zod@3.24.1';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient } from '../_shared/supabase.ts';
import {
  buildAdminNewLeadEmail,
  buildCustomerReceiptEmail,
  getEmailConfig,
  sendConfiguredEmail,
} from '../_shared/email.ts';

function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, '');
  let national = digits;
  if (digits.length === 12 && digits.startsWith('91')) national = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) national = digits.slice(1);
  return /^[6-9]\d{9}$/.test(national) ? `+91${national}` : null;
}

const SLOT_LABEL_TO_TIMES: Record<string, { start: string; end: string }> = {
  '10:00 AM – 11:00 AM': { start: '10:00', end: '11:00' },
  '11:00 AM – 12:00 PM': { start: '11:00', end: '12:00' },
  '12:00 PM – 01:00 PM': { start: '12:00', end: '13:00' },
  '02:00 PM – 03:00 PM': { start: '14:00', end: '15:00' },
  '03:00 PM – 04:00 PM': { start: '15:00', end: '16:00' },
  '04:00 PM – 05:00 PM': { start: '16:00', end: '17:00' },
  '05:00 PM – 06:00 PM': { start: '17:00', end: '18:00' },
};

function formatSlotLabel(startHHmm: string, endHHmm: string): string {
  const fmt = (t: string) => {
    const [hStr, mStr] = t.split(':');
    const h = Number(hStr ?? 0);
    const period = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${String(h12).padStart(2, '0')}:${mStr ?? '00'} ${period}`;
  };
  return `${fmt(startHHmm)} – ${fmt(endHHmm)}`;
}

function parseSlotTimes(slot: string): { start: string; end: string; label: string } | null {
  const preset = SLOT_LABEL_TO_TIMES[slot];
  if (preset) return { ...preset, label: slot };
  const match = slot.match(/^(\d{2}:\d{2})\s*[-–]\s*(\d{2}:\d{2})$/);
  if (match) {
    return {
      start: match[1]!,
      end: match[2]!,
      label: formatSlotLabel(match[1]!, match[2]!),
    };
  }
  return null;
}

const submissionSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120),
  requestType: z.enum(['LIVE_DEMO', 'FREE_TRIAL', 'CONTACT_ENQUIRY']),
  fullName: z.string().trim().min(2).max(100),
  restaurantName: z.string().trim().min(2).max(150).default('General Enquiry'),
  phone: z.string().trim().min(10).max(20),
  email: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().min(2).max(80).default('India'),
  state: z.string().trim().max(80).optional().default(''),
  businessType: z.string().trim().min(2).max(60).default('Restaurant'),
  tableRange: z.string().trim().max(60).optional().default(''),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  preferredTimeSlot: z.string().trim().max(60).optional(),
  preferredLanguage: z.enum(['Gujarati', 'Hindi', 'English']).default('English'),
  interestedPlan: z.string().trim().max(60).optional().default('Help Me Choose'),
  message: z.string().trim().max(1000).optional().default(''),
  consentAccepted: z.literal(true),
  source: z.string().trim().max(80).optional().default('website'),
  website: z.string().max(200).optional().default(''), // Honeypot
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }

  const adminClient = createServiceClient();

  if (req.method === 'GET') {
    const url = new URL(req.url);
    const dateParam = url.searchParams.get('date') ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return jsonResponse(req, 400, { error: 'Valid date (YYYY-MM-DD) is required' });
    }

    const { data, error } = await adminClient.rpc('get_public_demo_slot_availability', {
      p_date: dateParam,
    });
    if (error) {
      return jsonResponse(req, 500, { error: 'Failed to load slot availability' });
    }

    const slots = (data ?? []).map((row: {
      slot_id: string;
      start_time: string;
      end_time: string;
      capacity: number;
      booked_count: number;
      is_available: boolean;
    }) => ({
      id: row.slot_id,
      startTime: row.start_time,
      endTime: row.end_time,
      label: formatSlotLabel(row.start_time, row.end_time),
      capacity: row.capacity,
      bookedCount: row.booked_count,
      available: row.is_available,
    }));

    return jsonResponse(req, 200, { date: dateParam, timezone: 'Asia/Kolkata', slots });
  }

  if (req.method !== 'POST') {
    return jsonResponse(req, 405, { error: 'Method not allowed' });
  }

  try {
    const rawBody = await req.json();
    const parsed = submissionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonResponse(req, 400, {
        error: 'Validation failed',
        issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    const input = parsed.data;

    // Honeypot check
    if (input.website.trim().length > 0) {
      return jsonResponse(req, 400, { error: 'Invalid submission' });
    }

    const normalizedPhone = normalizeIndianPhone(input.phone);
    if (!normalizedPhone) {
      return jsonResponse(req, 400, { error: 'Enter a valid 10-digit Indian mobile number' });
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return jsonResponse(req, 400, { error: 'Enter a valid email address' });
    }
    if (input.requestType === 'FREE_TRIAL' && !normalizedEmail) {
      return jsonResponse(req, 400, { error: 'Email address is required for a 7-day free trial request' });
    }

    // Idempotency check
    const { data: existing } = await adminClient
      .from('demo_bookings')
      .select('id, booking_reference, restaurant_name, preferred_date, preferred_slot_label, preferred_language, status')
      .eq('idempotency_key', input.idempotencyKey)
      .maybeSingle();

    if (existing) {
      return jsonResponse(req, 200, {
        replayed: true,
        bookingId: existing.id,
        bookingReference: existing.booking_reference,
        restaurantName: existing.restaurant_name,
        preferredDate: existing.preferred_date,
        preferredSlotLabel: existing.preferred_slot_label,
        preferredLanguage: existing.preferred_language,
        status: existing.status,
      });
    }

    // Rate limiting by IP + Phone (max 6 submissions per 15 mins)
    const clientIp = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0]!.trim();
    const bucketKey = `ip:${clientIp}`;
    const nowIso = new Date().toISOString();
    const { data: rlRow } = await adminClient
      .from('demo_submission_rate_limits')
      .select('attempt_count, window_started_at')
      .eq('bucket_key', bucketKey)
      .maybeSingle();

    if (rlRow) {
      const elapsedMs = Date.now() - new Date(rlRow.window_started_at).getTime();
      if (elapsedMs < 15 * 60 * 1000 && rlRow.attempt_count >= 10) {
        return jsonResponse(req, 429, {
          error: 'Too many requests. Please wait a few minutes or chat with us on WhatsApp.',
        });
      }
      if (elapsedMs >= 15 * 60 * 1000) {
        await adminClient
          .from('demo_submission_rate_limits')
          .update({ attempt_count: 1, window_started_at: nowIso })
          .eq('bucket_key', bucketKey);
      } else {
        await adminClient
          .from('demo_submission_rate_limits')
          .update({ attempt_count: rlRow.attempt_count + 1 })
          .eq('bucket_key', bucketKey);
      }
    } else {
      await adminClient
        .from('demo_submission_rate_limits')
        .insert({ bucket_key: bucketKey, attempt_count: 1, window_started_at: nowIso });
    }

    // Validate preferred date/time for LIVE_DEMO in IST
    let preferredStartAt: string | null = null;
    let preferredEndAt: string | null = null;
    let preferredSlotLabel: string | null = null;

    if (input.requestType === 'LIVE_DEMO') {
      if (!input.preferredDate || !input.preferredTimeSlot) {
        return jsonResponse(req, 400, { error: 'Preferred demo date and time slot are required' });
      }
      const slotTimes = parseSlotTimes(input.preferredTimeSlot);
      if (!slotTimes) {
        return jsonResponse(req, 400, { error: 'Invalid preferred time slot' });
      }

      const startIst = new Date(`${input.preferredDate}T${slotTimes.start}:00+05:30`);
      const endIst = new Date(`${input.preferredDate}T${slotTimes.end}:00+05:30`);
      if (Number.isNaN(startIst.getTime()) || startIst.getTime() <= Date.now()) {
        return jsonResponse(req, 400, { error: 'Please choose a future demo date and time slot' });
      }

      preferredStartAt = startIst.toISOString();
      preferredEndAt = endIst.toISOString();
      preferredSlotLabel = slotTimes.label;
    }

    // Generate concurrency-safe booking reference
    const { data: refData, error: refError } = await adminClient.rpc('generate_demo_booking_reference', {
      p_request_type: input.requestType,
    });
    if (refError || !refData) {
      return jsonResponse(req, 500, { error: 'Could not generate booking reference' });
    }

    const bookingReference = String(refData);

    const { data: created, error: insertError } = await adminClient
      .from('demo_bookings')
      .insert({
        booking_reference: bookingReference,
        request_type: input.requestType,
        full_name: input.fullName,
        restaurant_name: input.restaurantName,
        phone: normalizedPhone,
        email: normalizedEmail || null,
        city: input.city,
        state: input.state || null,
        business_type: input.businessType,
        table_range: input.tableRange || null,
        preferred_date: input.preferredDate ?? null,
        preferred_start_at: preferredStartAt,
        preferred_end_at: preferredEndAt,
        preferred_slot_label: preferredSlotLabel,
        timezone: 'Asia/Kolkata',
        preferred_language: input.preferredLanguage,
        interested_plan: input.interestedPlan || null,
        message: input.message || null,
        status: 'PENDING',
        source: input.source,
        idempotency_key: input.idempotencyKey,
        consent_accepted_at: nowIso,
        consent_version: 'v1.0',
      })
      .select('*')
      .single();

    if (insertError || !created) {
      return jsonResponse(req, 500, { error: 'Failed to save booking request. Please try again.' });
    }

    // Activity timeline entry
    await adminClient.from('demo_booking_activities').insert({
      booking_id: created.id,
      action_type: 'BOOKING_RECEIVED',
      previous_status: null,
      new_status: 'PENDING',
      description: `${input.requestType.replace('_', ' ')} received via ${input.source}`,
    });

    // Queue & attempt email notifications (non-blocking)
    const emailCfg = getEmailConfig();
    const superAdminBase =
      (Deno.env.get('SUPER_ADMIN_APP_URL') ?? 'https://restropilot-superadmin.vercel.app').replace(/\/+$/, '');
    const adminPayload = buildAdminNewLeadEmail({
      bookingReference,
      requestType: input.requestType,
      fullName: input.fullName,
      restaurantName: input.restaurantName,
      phone: normalizedPhone,
      email: normalizedEmail || null,
      city: input.city,
      businessType: input.businessType,
      preferredDate: input.preferredDate ?? null,
      preferredSlotLabel,
      preferredLanguage: input.preferredLanguage,
      interestedPlan: input.interestedPlan || null,
      message: input.message || null,
      adminBookingUrl: `${superAdminBase}/demo-bookings/${created.id}`,
    });

    const adminEmailRes = await sendConfiguredEmail({
      to: emailCfg.adminRecipient,
      subject: adminPayload.subject,
      html: adminPayload.html,
      text: adminPayload.text,
    });

    await adminClient.from('demo_notification_outbox').insert({
      booking_id: created.id,
      notification_type: 'ADMIN_NEW_LEAD',
      delivery_channel: 'EMAIL',
      recipient: emailCfg.adminRecipient,
      subject: adminPayload.subject,
      delivery_status: adminEmailRes.status,
      last_error: adminEmailRes.error ?? null,
      sent_at: adminEmailRes.status === 'SENT' ? new Date().toISOString() : null,
    });

    if (normalizedEmail) {
      const custPayload = buildCustomerReceiptEmail({
        bookingReference,
        requestType: input.requestType,
        fullName: input.fullName,
        restaurantName: input.restaurantName,
        preferredDate: input.preferredDate ?? null,
        preferredSlotLabel,
        preferredLanguage: input.preferredLanguage,
      });

      const custEmailRes = await sendConfiguredEmail({
        to: normalizedEmail,
        subject: custPayload.subject,
        html: custPayload.html,
        text: custPayload.text,
      });

      await adminClient.from('demo_notification_outbox').insert({
        booking_id: created.id,
        notification_type: 'CUSTOMER_RECEIPT',
        delivery_channel: 'EMAIL',
        recipient: normalizedEmail,
        subject: custPayload.subject,
        delivery_status: custEmailRes.status,
        last_error: custEmailRes.error ?? null,
        sent_at: custEmailRes.status === 'SENT' ? new Date().toISOString() : null,
      });
    }

    return jsonResponse(req, 201, {
      replayed: false,
      bookingId: created.id,
      bookingReference: created.booking_reference,
      restaurantName: created.restaurant_name,
      preferredDate: created.preferred_date,
      preferredSlotLabel: created.preferred_slot_label,
      preferredLanguage: created.preferred_language,
      status: created.status,
    });
  } catch (err) {
    return jsonResponse(req, 500, {
      error: err instanceof Error ? err.message : 'Unexpected server error',
    });
  }
});
