import { z } from 'https://esm.sh/zod@3.24.1';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  createServiceClient,
  generateSecureToken,
  requireAuthenticatedUser,
  sha256Hex,
} from '../_shared/supabase.ts';

const ALLOWED_STAFF_ROLES = [
  'RESTAURANT_ADMIN',
  'MANAGER',
  'CASHIER',
  'WAITER',
  'KITCHEN_STAFF',
  'INVENTORY_MANAGER',
] as const;

const ALLOWED_DEPARTMENTS = [
  'MANAGEMENT',
  'SERVICE',
  'KITCHEN',
  'CASHIER',
  'INVENTORY',
  'SUPPORT',
] as const;

const inviteSchema = z.object({
  action: z.literal('invite'),
  restaurantId: z.string().uuid(),
  email: z.string().trim().email().max(180),
  recipientName: z.string().trim().min(2).max(120),
  intendedRole: z.enum(ALLOWED_STAFF_ROLES),
  department: z.enum(ALLOWED_DEPARTMENTS).default('SERVICE'),
  jobTitle: z.string().trim().max(80).optional().default(''),
  employeeCodeDraft: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,24}$/)
    .optional(),
  phone: z.string().trim().max(24).optional().default(''),
  invitationNotes: z.string().trim().max(240).optional().default(''),
  invitationRedirectUrl: z.string().url().optional(),
});

const resendSchema = z.object({
  action: z.literal('resend'),
  restaurantId: z.string().uuid(),
  invitationId: z.string().uuid(),
  invitationRedirectUrl: z.string().url().optional(),
});

const revokeSchema = z.object({
  action: z.literal('revoke'),
  restaurantId: z.string().uuid(),
  invitationId: z.string().uuid(),
  reason: z.string().trim().max(240).optional().default(''),
});

const payloadSchema = z.discriminatedUnion('action', [inviteSchema, resendSchema, revokeSchema]);

const RESEND_COOLDOWN_MS = 60_000;

async function callerCanInviteStaff(
  adminClient: ReturnType<typeof createServiceClient>,
  restaurantId: string,
  userId: string
): Promise<boolean> {
  const { data: mem } = await adminClient
    .from('restaurant_members')
    .select('role, is_active, restaurants!inner(is_active, deleted_at)')
    .eq('restaurant_id', restaurantId)
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle();

  if (!mem) return false;
  const { data: rp } = await adminClient
    .from('role_permissions')
    .select('permission')
    .eq('role', mem.role)
    .eq('permission', 'staff.invite')
    .maybeSingle();

  return Boolean(rp);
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
    const { user, error: authErr } = await requireAuthenticatedUser(req, adminClient);
    if (!user) {
      return jsonResponse(req, 401, { error: authErr ?? 'Authentication required' });
    }

    const rawBody = await req.json();
    // Explicitly reject any attempt to escalate to SUPER_ADMIN or CUSTOMER before union parse
    if (
      rawBody &&
      typeof rawBody === 'object' &&
      'intendedRole' in rawBody &&
      (rawBody.intendedRole === 'SUPER_ADMIN' || rawBody.intendedRole === 'CUSTOMER')
    ) {
      return jsonResponse(req, 403, {
        error: 'Restaurant administrators cannot assign SUPER_ADMIN or CUSTOMER roles.',
      });
    }

    const parsed = payloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonResponse(req, 400, {
        error: parsed.error.issues[0]?.message ?? 'Invalid invitation payload',
      });
    }

    const input = parsed.data;
    const allowed = await callerCanInviteStaff(adminClient, input.restaurantId, user.id);
    if (!allowed) {
      return jsonResponse(req, 403, {
        error: 'Unauthorized: staff.invite permission required for this restaurant.',
      });
    }

    const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
    const fallbackAdminUrl = Deno.env.get('ADMIN_WEB_URL') ?? 'https://app.restropilot.example';

    if (input.action === 'invite') {
      const rawToken = generateSecureToken();
      const tokenHash = await sha256Hex(rawToken);

      const { data: created, error: createErr } = await adminClient.rpc(
        'create_staff_invitation_atomic',
        {
          p_restaurant_id: input.restaurantId,
          p_actor_user_id: user.id,
          p_email: input.email,
          p_recipient_name: input.recipientName,
          p_intended_role: input.intendedRole,
          p_department: input.department,
          p_job_title: input.jobTitle || null,
          p_employee_code_draft: input.employeeCodeDraft ?? null,
          p_phone: input.phone || null,
          p_token_hash: tokenHash,
          p_invitation_notes: input.invitationNotes || null,
          p_request_id: requestId,
        }
      );

      if (createErr || !created) {
        const msg = createErr?.message ?? 'Unable to create invitation';
        const status = createErr?.code === '23505' ? 409 : createErr?.code === '42501' ? 403 : 400;
        return jsonResponse(req, status, { error: msg });
      }

      const invitationId = (created as { invitationId: string }).invitationId;
      const redirectBase =
        input.invitationRedirectUrl ?? `${fallbackAdminUrl.replace(/\/+$/, '')}/accept-invitation`;
      const redirectTo = `${redirectBase}?token=${encodeURIComponent(rawToken)}`;

      let deliveryStatus: 'SENT' | 'DELIVERY_FAILED' = 'SENT';
      let deliveryError: string | null = null;

      const { error: inviteErr } = await adminClient.auth.admin.inviteUserByEmail(input.email, {
        redirectTo,
        data: { full_name: input.recipientName },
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
        .eq('id', invitationId);

      return jsonResponse(req, 200, {
        invitationId,
        deliveryStatus,
        deliveryError,
        expiresAt: (created as { expiresAt: string }).expiresAt,
      });
    }

    if (input.action === 'resend') {
      const { data: inv, error: invErr } = await adminClient
        .from('restaurant_invitations')
        .select('*')
        .eq('id', input.invitationId)
        .eq('restaurant_id', input.restaurantId)
        .maybeSingle();

      if (invErr || !inv) {
        return jsonResponse(req, 404, { error: 'Invitation not found in this restaurant.' });
      }
      if (inv.status !== 'PENDING') {
        return jsonResponse(req, 400, { error: `Cannot resend invitation with status ${inv.status}.` });
      }
      if (inv.last_delivery_attempt_at) {
        const elapsed = Date.now() - new Date(inv.last_delivery_attempt_at).getTime();
        if (elapsed < RESEND_COOLDOWN_MS) {
          return jsonResponse(req, 429, {
            error: 'Please wait 60 seconds before resending this invitation.',
          });
        }
      }

      const rawToken = generateSecureToken();
      const tokenHash = await sha256Hex(rawToken);
      const redirectBase =
        input.invitationRedirectUrl ?? `${fallbackAdminUrl.replace(/\/+$/, '')}/accept-invitation`;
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
        p_actor_user_id: user.id,
        p_action: 'STAFF_INVITATION_RESENT',
        p_entity_type: 'restaurant_invitation',
        p_entity_id: inv.id,
        p_request_id: requestId,
        p_metadata: { deliveryStatus },
      });

      return jsonResponse(req, 200, {
        invitationId: inv.id,
        deliveryStatus,
        deliveryError,
      });
    }

    // Revoke action
    const { data: revRes, error: revErr } = await adminClient
      .from('restaurant_invitations')
      .update({
        status: 'REVOKED',
        revoked_at: new Date().toISOString(),
        revoked_by: user.id,
        revoke_reason: input.reason || null,
      })
      .eq('id', input.invitationId)
      .eq('restaurant_id', input.restaurantId)
      .eq('status', 'PENDING')
      .select('id, status')
      .maybeSingle();

    if (revErr || !revRes) {
      return jsonResponse(req, 404, { error: 'Pending invitation not found or already resolved.' });
    }

    await adminClient.rpc('record_audit_log', {
      p_restaurant_id: input.restaurantId,
      p_actor_user_id: user.id,
      p_action: 'STAFF_INVITATION_REVOKED',
      p_entity_type: 'restaurant_invitation',
      p_entity_id: input.invitationId,
      p_request_id: requestId,
      p_metadata: { reason: input.reason || null },
    });

    return jsonResponse(req, 200, {
      invitationId: revRes.id,
      status: revRes.status,
    });
  } catch (err) {
    return jsonResponse(req, 500, {
      error: err instanceof Error ? err.message : 'Unexpected server error',
    });
  }
});
