import { z } from 'https://esm.sh/zod@3.24.1';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  createServiceClient,
  generateSecureToken,
  requirePlatformAdmin,
  sha256Hex,
} from '../_shared/supabase.ts';

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('activate_trial'),
    bookingId: z.string().uuid(),
    planCode: z.enum(['STARTER', 'PROFESSIONAL']).default('PROFESSIONAL'),
    trialDays: z.number().int().min(1).max(30).default(7),
    invitationRedirectUrl: z.string().url().optional(),
  }),
]);

function toSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'restaurant'}-${Math.floor(1000 + Math.random() * 9000)}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, 405, { error: 'Method not allowed' });
  }

  try {
    const adminClient = createServiceClient();
    const auth = await requirePlatformAdmin(req, adminClient);
    if (!auth.user) {
      return jsonResponse(req, auth.status, { error: auth.error });
    }

    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse(req, 400, {
        error: 'Validation failed',
        issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    const input = parsed.data;
    if (input.action === 'activate_trial') {
      const { data: booking, error: fetchErr } = await adminClient
        .from('demo_bookings')
        .select('*')
        .eq('id', input.bookingId)
        .single();

      if (fetchErr || !booking) {
        return jsonResponse(req, 404, { error: 'Booking record not found' });
      }
      if (booking.converted_restaurant_id) {
        return jsonResponse(req, 409, {
          error: 'A restaurant has already been provisioned for this lead',
          restaurantId: booking.converted_restaurant_id,
        });
      }
      if (!booking.email) {
        return jsonResponse(req, 400, {
          error: 'Customer email is required to send the Restaurant Admin invitation',
        });
      }

      const rawToken = generateSecureToken();
      const tokenHash = await sha256Hex(rawToken);
      const { data: rpcData, error: rpcError } = await adminClient.rpc(
        'register_restaurant_atomic',
        {
          p_actor_user_id: auth.user.id,
          p_idempotency_key: `trial-${booking.id}`,
          p_name: booking.restaurant_name,
          p_slug: toSlug(booking.restaurant_name),
          p_business_type: booking.business_type,
          p_contact_name: booking.full_name,
          p_contact_email: booking.email,
          p_contact_phone: booking.phone,
          p_address_line: `${booking.city}${booking.state ? `, ${booking.state}` : ''}`,
          p_city: booking.city,
          p_state: booking.state ?? 'Gujarat',
          p_postal_code: '380001',
          p_country: 'India',
          p_timezone: 'Asia/Kolkata',
          p_currency: 'INR',
          p_gstin: '',
          p_admin_name: booking.full_name,
          p_admin_email: booking.email,
          p_plan_code: input.planCode,
          p_trial_days: input.trialDays,
          p_token_hash: tokenHash,
        }
      );

      if (rpcError) {
        return jsonResponse(req, 400, { error: rpcError.message });
      }

      const restaurantId = (rpcData as { restaurantId?: string } | null)?.restaurantId ?? null;
      const now = new Date();
      const endsAt = new Date(now.getTime() + input.trialDays * 86400_000);

      await adminClient
        .from('demo_bookings')
        .update({
          status: 'TRIAL_ACTIVE',
          trial_starts_at: now.toISOString(),
          trial_ends_at: endsAt.toISOString(),
          converted_restaurant_id: restaurantId,
          assigned_to: booking.assigned_to ?? auth.user.id,
        })
        .eq('id', booking.id);

      await adminClient.from('demo_booking_activities').insert({
        booking_id: booking.id,
        action_type: 'TRIAL_ACTIVATED',
        previous_status: booking.status,
        new_status: 'TRIAL_ACTIVE',
        description: `${input.trialDays}-day ${input.planCode} trial activated (Restaurant ID: ${restaurantId})`,
        performed_by: auth.user.id,
      });

      return jsonResponse(req, 200, {
        restaurantId,
        trialStartsAt: now.toISOString(),
        trialEndsAt: endsAt.toISOString(),
        invitationToken: rawToken,
      });
    }

    return jsonResponse(req, 400, { error: 'Unsupported action' });
  } catch (err) {
    return jsonResponse(req, 500, {
      error: err instanceof Error ? err.message : 'Unexpected server error',
    });
  }
});
