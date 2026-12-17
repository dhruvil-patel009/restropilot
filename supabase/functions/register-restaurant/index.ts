import { z } from 'https://esm.sh/zod@3.24.1';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  createServiceClient,
  generateSecureToken,
  requirePlatformAdmin,
  sha256Hex,
} from '../_shared/supabase.ts';

const registerSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().toLowerCase().min(2).max(80).regex(/^[a-z0-9-]+$/),
  businessType: z.string().trim().min(2).max(60),
  contactName: z.string().trim().min(2).max(120),
  contactEmail: z.string().trim().toLowerCase().email(),
  contactPhone: z.string().trim().min(6).max(24),
  addressLine: z.string().trim().min(3).max(240),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(80).default('India'),
  timezone: z.string().trim().min(2).default('Asia/Kolkata'),
  currency: z.string().trim().toUpperCase().length(3).default('INR'),
  gstin: z.string().trim().max(20).optional().default(''),
  adminName: z.string().trim().min(2).max(120),
  adminEmail: z.string().trim().toLowerCase().email(),
  planCode: z.string().trim().toUpperCase().min(2).max(40),
  trialDays: z.number().int().min(0).max(90).default(14),
  invitationRedirectUrl: z.string().url().optional(),
});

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
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse(req, 400, {
        error: 'Validation failed',
        issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    const input = parsed.data;
    const rawToken = generateSecureToken();
    const tokenHash = await sha256Hex(rawToken);
    const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();

    // Step 1: Atomic database initialization
    const { data: rpcData, error: rpcError } = await adminClient.rpc(
      'register_restaurant_atomic',
      {
        p_actor_user_id: auth.user.id,
        p_idempotency_key: input.idempotencyKey,
        p_name: input.name,
        p_slug: input.slug,
        p_business_type: input.businessType,
        p_contact_name: input.contactName,
        p_contact_email: input.contactEmail,
        p_contact_phone: input.contactPhone,
        p_address_line: input.addressLine,
        p_city: input.city,
        p_state: input.state,
        p_postal_code: input.postalCode,
        p_country: input.country,
        p_timezone: input.timezone,
        p_currency: input.currency,
        p_gstin: input.gstin,
        p_admin_name: input.adminName,
        p_admin_email: input.adminEmail,
        p_plan_code: input.planCode,
        p_trial_days: input.trialDays,
        p_invitation_token_hash: tokenHash,
        p_request_id: requestId,
      }
    );

    if (rpcError || !rpcData) {
      const msg = rpcError?.message ?? 'Restaurant registration failed';
      const status = msg.toLowerCase().includes('duplicate') || rpcError?.code === '23505' ? 409 : 400;
      return jsonResponse(req, status, { error: msg });
    }

    const result = rpcData as {
      restaurantId: string;
      subscriptionId: string;
      invitationId: string;
      idempotentReplay: boolean;
    };

    if (result.idempotentReplay) {
      return jsonResponse(req, 200, {
        ...result,
        deliveryStatus: 'PENDING_DELIVERY',
        deliveryMessage: 'Idempotent replay: existing registration returned.',
      });
    }

    // Step 2: External email delivery happens separately AFTER DB commit
    const redirectBase =
      input.invitationRedirectUrl ??
      `${Deno.env.get('ADMIN_WEB_URL') ?? 'http://localhost:3000'}/accept-invitation`;
    const redirectTo = `${redirectBase}?token=${encodeURIComponent(rawToken)}`;

    let deliveryStatus: 'SENT' | 'DELIVERY_FAILED' = 'SENT';
    let deliveryError: string | null = null;

    const { error: inviteErr } = await adminClient.auth.admin.inviteUserByEmail(input.adminEmail, {
      redirectTo,
      data: { full_name: input.adminName },
    });

    if (inviteErr) {
      deliveryStatus = 'DELIVERY_FAILED';
      deliveryError = inviteErr.message.slice(0, 240);
    }

    await adminClient
      .from('restaurant_invitations')
      .update({
        delivery_status: deliveryStatus,
        delivery_attempt_count: 1,
        last_delivery_attempt_at: new Date().toISOString(),
        delivery_error: deliveryError,
      })
      .eq('id', result.invitationId);

    return jsonResponse(req, 201, {
      restaurantId: result.restaurantId,
      subscriptionId: result.subscriptionId,
      invitationId: result.invitationId,
      deliveryStatus,
      deliveryError,
    });
  } catch (err) {
    return jsonResponse(req, 500, {
      error: err instanceof Error ? err.message : 'Unexpected server error',
    });
  }
});
