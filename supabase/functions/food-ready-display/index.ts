import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, sha256Hex } from '../_shared/supabase.ts';

interface PublicFoodReadyRpcResponse {
  status: 'ACTIVE' | 'DISABLED' | 'INVALID' | 'UNAVAILABLE' | 'RATE_LIMITED';
  message?: string;
  channelKey?: string | null;
  themePreference?: string;
  restaurant?: {
    publicName: string;
    logoPath?: string | null;
    primaryColor: string;
    accentColor: string;
  };
  orders?: Array<{
    orderNumber: string;
    status: 'PREPARING' | 'READY';
    updatedAt: string;
  }>;
  fetchedAt?: string;
}

function getClientIp(req: Request): string {
  const cf = req.headers.get('cf-connecting-ip');
  if (cf && cf.trim()) return cf.trim();
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim()) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return 'unknown';
}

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
      message: 'Invalid food ready display URL token.',
    });
  }

  const serviceClient = createServiceClient();
  const ipHash = await sha256Hex(`${getClientIp(req)}::food_ready_v1`);

  const { data, error } = await serviceClient.rpc('get_public_food_ready_display', {
    p_token: token,
    p_client_ip_hash: ipHash,
  });

  if (error || !data) {
    return jsonResponse(req, 500, {
      status: 'UNAVAILABLE',
      message: 'Unable to reach food ready display service.',
    });
  }

  const res = data as PublicFoodReadyRpcResponse;

  if (res.status === 'RATE_LIMITED') {
    return jsonResponse(req, 429, { status: 'RATE_LIMITED', message: res.message });
  }

  if (res.status !== 'ACTIVE' || !res.restaurant) {
    const httpStatus = res.status === 'INVALID' ? 404 : 403;
    return jsonResponse(req, httpStatus, {
      status: res.status,
      message: res.message ?? 'Food ready display unavailable.',
    });
  }

  let logoUrl: string | null = null;
  if (res.restaurant.logoPath) {
    const { data: signed } = await serviceClient.storage
      .from('restaurant-assets')
      .createSignedUrl(res.restaurant.logoPath, 3600);
    logoUrl = signed?.signedUrl ?? null;
  }

  // Strip storage path before returning strictly public status projection
  return jsonResponse(req, 200, {
    status: 'ACTIVE',
    channelKey: res.channelKey ?? null,
    themePreference: res.themePreference ?? 'orbit-dark',
    restaurant: {
      publicName: res.restaurant.publicName,
      logoUrl,
      primaryColor: res.restaurant.primaryColor,
      accentColor: res.restaurant.accentColor,
    },
    orders: res.orders ?? [],
    fetchedAt: res.fetchedAt,
  });
});
