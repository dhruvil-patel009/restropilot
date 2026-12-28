import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient } from '../_shared/supabase.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: getCorsHeaders(req) });
  }

  if (req.method !== 'GET') {
    return jsonResponse(req, 405, { error: 'Method not allowed' });
  }

  const url = new URL(req.url);
  const token = (url.searchParams.get('token') ?? '').trim();

  if (!token || token.length < 24 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return jsonResponse(req, 400, {
      status: 'INVALID',
      message: 'Invalid digital receipt token.',
    });
  }

  const serviceClient = createServiceClient();
  const { data, error } = await serviceClient.rpc('get_public_receipt_by_token', {
    p_receipt_token: token,
  });

  if (error || !data) {
    return jsonResponse(req, 500, {
      status: 'UNAVAILABLE',
      message: 'Unable to fetch digital receipt.',
    });
  }

  const res = data as { status?: string };
  if (res.status === 'INVALID') {
    return jsonResponse(req, 404, data as Record<string, unknown>);
  }
  if (res.status === 'EXPIRED') {
    return jsonResponse(req, 410, data as Record<string, unknown>);
  }

  return jsonResponse(req, 200, data as Record<string, unknown>);
});
