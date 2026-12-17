import { z } from 'https://esm.sh/zod@3.24.1';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  createServiceClient,
  generateSecureToken,
  requirePlatformAdmin,
  sha256Hex,
} from '../_shared/supabase.ts';

const resendSchema = z.object({
  invitationId: z.string().uuid(),
  invitationRedirectUrl: z.string().url().optional(),
});

const COOLDOWN_MS = 60_000;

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

    const parsed = resendSchema.safeParse(await req.json());
    if (!parsed.success) {
      return jsonResponse(req, 400, { error: 'Invalid invitationId' });
    }

    const { data: inv, error: invErr } = await adminClient
      .from('restaurant_invitations')
      .select('*')
      .eq('id', parsed.data.invitationId)
      .maybeSingle();

    if (invErr || !inv) {
      return jsonResponse(req, 404, { error: 'Invitation not found' });
    }

    if (inv.status !== 'PENDING') {
      return jsonResponse(req, 400, { error: `Cannot resend invitation with status ${inv.status}` });
    }

    if (inv.last_delivery_attempt_at) {
      const elapsed = Date.now() - new Date(inv.last_delivery_attempt_at).getTime();
      if (elapsed < COOLDOWN_MS) {
        return jsonResponse(req, 429, {
          error: 'Please wait 60 seconds before resending this invitation.',
        });
      }
    }

    const rawToken = generateSecureToken();
    const tokenHash = await sha256Hex(rawToken);
    const redirectBase =
      parsed.data.invitationRedirectUrl ??
      `${Deno.env.get('ADMIN_WEB_URL') ?? 'http://localhost:3000'}/accept-invitation`;
    const redirectTo = `${redirectBase}?token=${encodeURIComponent(rawToken)}`;

    let deliveryStatus: 'SENT' | 'DELIVERY_FAILED' = 'SENT';
    let deliveryError: string | null = null;

    const { error: inviteErr } = await adminClient.auth.admin.inviteUserByEmail(inv.email, {
      redirectTo,
      data: { full_name: inv.recipient_name },
    });

    if (inviteErr) {
      deliveryStatus = 'DELIVERY_FAILED';
      deliveryError = inviteErr.message.slice(0, 240);
    }

    await adminClient
      .from('restaurant_invitations')
      .update({
        token_hash: tokenHash,
        expires_at: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
        delivery_status: deliveryStatus,
        delivery_attempt_count: (inv.delivery_attempt_count ?? 0) + 1,
        last_delivery_attempt_at: new Date().toISOString(),
        delivery_error: deliveryError,
      })
      .eq('id', inv.id);

    await adminClient.rpc('record_audit_log', {
      p_restaurant_id: inv.restaurant_id,
      p_actor_user_id: auth.user.id,
      p_action: 'INVITATION_RESENT',
      p_entity_type: 'restaurant_invitation',
      p_entity_id: inv.id,
      p_request_id: req.headers.get('x-request-id') ?? crypto.randomUUID(),
      p_metadata: { deliveryStatus },
    });

    return jsonResponse(req, 200, {
      invitationId: inv.id,
      deliveryStatus,
      deliveryError,
    });
  } catch (err) {
    return jsonResponse(req, 500, {
      error: err instanceof Error ? err.message : 'Unexpected server error',
    });
  }
});
