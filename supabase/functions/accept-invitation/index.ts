import { z } from 'https://esm.sh/zod@3.24.1';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  createServiceClient,
  requireAuthenticatedUser,
  sha256Hex,
} from '../_shared/supabase.ts';

const acceptSchema = z.object({
  token: z.string().trim().min(16).max(256),
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }

  try {
    const adminClient = createServiceClient();

    // GET ?token=... returns safe invitation metadata (never exposes token_hash or secrets)
    if (req.method === 'GET') {
      const url = new URL(req.url);
      const token = (url.searchParams.get('token') ?? '').trim();
      if (!token) {
        return jsonResponse(req, 400, { error: 'Missing invitation token' });
      }
      const tokenHash = await sha256Hex(token);
      const { data: inv, error } = await adminClient
        .from('restaurant_invitations')
        .select('id, restaurant_id, email, recipient_name, intended_role, status, expires_at, restaurants(name)')
        .eq('token_hash', tokenHash)
        .maybeSingle();

      if (error || !inv) {
        return jsonResponse(req, 404, { status: 'INVALID', error: 'Invitation not found' });
      }

      const isExpired = inv.status === 'PENDING' && new Date(inv.expires_at).getTime() <= Date.now();
      return jsonResponse(req, 200, {
        status: isExpired ? 'EXPIRED' : inv.status,
        restaurantName: (inv.restaurants as { name?: string } | null)?.name ?? 'RestroPilot Restaurant',
        recipientName: inv.recipient_name,
        intendedRole: inv.intended_role,
        expiresAt: inv.expires_at,
      });
    }

    if (req.method !== 'POST') {
      return jsonResponse(req, 405, { error: 'Method not allowed' });
    }

    const { user, error: authErr } = await requireAuthenticatedUser(req, adminClient);
    if (!user || !user.email) {
      return jsonResponse(req, 401, { error: authErr ?? 'Authentication required' });
    }

    const parsed = acceptSchema.safeParse(await req.json());
    if (!parsed.success) {
      return jsonResponse(req, 400, { error: 'Invalid invitation token' });
    }

    const tokenHash = await sha256Hex(parsed.data.token);
    const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();

    const { data: rpcData, error: rpcErr } = await adminClient.rpc('accept_restaurant_invitation', {
      p_token_hash: tokenHash,
      p_accepting_user_id: user.id,
      p_accepting_user_email: user.email,
      p_request_id: requestId,
    });

    if (rpcErr || !rpcData) {
      const msg = rpcErr?.message ?? 'Invitation acceptance failed';
      const status = rpcErr?.code === '42501' ? 403 : rpcErr?.code === 'P0002' ? 404 : 400;
      return jsonResponse(req, status, { error: msg });
    }

    return jsonResponse(req, 200, rpcData as Record<string, unknown>);
  } catch (err) {
    return jsonResponse(req, 500, {
      error: err instanceof Error ? err.message : 'Unexpected server error',
    });
  }
});
