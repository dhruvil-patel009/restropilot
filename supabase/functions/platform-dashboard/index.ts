import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, requirePlatformAdmin } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }
  if (req.method !== 'GET') {
    return jsonResponse(req, 405, { error: 'Method not allowed' });
  }

  try {
    const adminClient = createServiceClient();
    const auth = await requirePlatformAdmin(req, adminClient);
    if (!auth.user) {
      return jsonResponse(req, auth.status, { error: auth.error });
    }

    const { data, error } = await adminClient.rpc('get_platform_dashboard_metrics');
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
