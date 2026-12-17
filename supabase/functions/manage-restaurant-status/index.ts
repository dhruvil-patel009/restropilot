import { z } from 'https://esm.sh/zod@3.24.1';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, requirePlatformAdmin } from '../_shared/supabase.ts';

const statusSchema = z.object({
  restaurantId: z.string().uuid(),
  status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'ARCHIVED']),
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

    const parsed = statusSchema.safeParse(await req.json());
    if (!parsed.success) {
      return jsonResponse(req, 400, { error: 'Invalid status payload' });
    }

    const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
    const { data, error } = await adminClient.rpc('manage_restaurant_status_atomic', {
      p_actor_user_id: auth.user.id,
      p_restaurant_id: parsed.data.restaurantId,
      p_next_status: parsed.data.status,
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
