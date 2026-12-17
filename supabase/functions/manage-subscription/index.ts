import { z } from 'https://esm.sh/zod@3.24.1';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, requirePlatformAdmin } from '../_shared/supabase.ts';

const manageSubSchema = z.object({
  subscriptionId: z.string().uuid(),
  planCode: z.string().trim().toUpperCase().optional(),
  nextStatus: z.enum(['TRIAL', 'TRIALING', 'ACTIVE', 'EXPIRED', 'CANCELLED', 'PAST_DUE', 'SUSPENDED']).optional(),
  extendTrialDays: z.number().int().min(1).max(90).optional(),
  reason: z.string().trim().max(300).optional(),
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

    const parsed = manageSubSchema.safeParse(await req.json());
    if (!parsed.success) {
      return jsonResponse(req, 400, { error: 'Invalid subscription update payload' });
    }

    const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
    const { data, error } = await adminClient.rpc('manage_subscription_atomic', {
      p_actor_user_id: auth.user.id,
      p_subscription_id: parsed.data.subscriptionId,
      p_plan_code: parsed.data.planCode ?? null,
      p_next_status: parsed.data.nextStatus ?? null,
      p_extend_trial_days: parsed.data.extendTrialDays ?? null,
      p_reason: parsed.data.reason ?? null,
      p_request_id: requestId,
    });

    if (error) {
      return jsonResponse(req, 400, { error: error.message });
    }

    return jsonResponse(req, 200, (data ?? {}) as Record<string, unknown>);
  } catch (err) {
    return jsonResponse(req, 500, {
      error: err instanceof Error ? err.message : 'Unexpected server error',
    });
  }
});
