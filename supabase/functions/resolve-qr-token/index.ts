import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, sha256Hex } from '../_shared/supabase.ts';

interface PublicResolutionRpcPayload {
  status:
    | 'VALID'
    | 'INVALID'
    | 'INACTIVE_QR'
    | 'REGENERATED'
    | 'INACTIVE_TABLE'
    | 'INACTIVE_RESTAURANT'
    | 'RATE_LIMITED';
  message: string;
  restaurant?: {
    publicName: string;
    tagline?: string | null;
    logoPath?: string | null;
    primaryColor: string;
    accentColor: string;
    menuTheme: string;
  };
  table?: {
    displayName: string;
    tableCode: string;
    floorName?: string | null;
    sectionName?: string | null;
  };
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

  if (!token || token.length < 16 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return jsonResponse(req, 400, {
      status: 'INVALID',
      message: 'This QR code is not recognized. Please ask restaurant staff for assistance.',
    });
  }

  const serviceClient = createServiceClient();
  const ipHash = await sha256Hex(`${getClientIp(req)}::qr_resolve_v1`);

  const { data, error } = await serviceClient.rpc('resolve_public_table_qr', {
    p_token: token,
    p_client_ip_hash: ipHash,
  });

  if (error || !data) {
    return jsonResponse(req, 500, {
      status: 'INVALID',
      message: 'Unable to verify table QR code right now. Please try again shortly.',
    });
  }

  const result = data as PublicResolutionRpcPayload;

  if (result.status === 'RATE_LIMITED') {
    return jsonResponse(req, 429, {
      status: 'RATE_LIMITED',
      message: result.message,
    });
  }

  if (result.status !== 'VALID' || !result.restaurant || !result.table) {
    const httpStatus = result.status === 'INVALID' ? 404 : 403;
    return jsonResponse(req, httpStatus, {
      status: result.status,
      message: result.message,
    });
  }

  let signedLogoUrl: string | null = null;
  if (result.restaurant.logoPath) {
    const { data: signed } = await serviceClient.storage
      .from('restaurant-assets')
      .createSignedUrl(result.restaurant.logoPath, 3600);
    signedLogoUrl = signed?.signedUrl ?? null;
  }

  // Strip internal storage path from public JSON response
  return jsonResponse(req, 200, {
    status: 'VALID',
    message: result.message,
    restaurant: {
      publicName: result.restaurant.publicName,
      tagline: result.restaurant.tagline ?? null,
      logoUrl: signedLogoUrl,
      primaryColor: result.restaurant.primaryColor,
      accentColor: result.restaurant.accentColor,
      menuTheme: result.restaurant.menuTheme,
    },
    table: {
      displayName: result.table.displayName,
      tableCode: result.table.tableCode,
      floorName: result.table.floorName ?? null,
      sectionName: result.table.sectionName ?? null,
    },
  });
});
