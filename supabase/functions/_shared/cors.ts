const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'http://localhost:3003',
  'http://localhost:3004',
  'https://restropilot-admin.vercel.app',
  'https://restropilot-customer.vercel.app',
  'https://restropilot-waiter.vercel.app',
  'https://restropilot-kitchen.vercel.app',
  'https://restropilot-superadmin.vercel.app',
];

function isTrustedOrigin(origin: string, allowlist: readonly string[]): boolean {
  if (!origin) return false;
  if (allowlist.includes(origin)) return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

export function getCorsHeaders(req: Request): Record<string, string> {
  const envOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(/[\s,]+/)
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const allowlist = Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...envOrigins]));
  const origin = (req.headers.get('origin') ?? '').trim().replace(/\/+$/, '');
  const allowedOrigin = isTrustedOrigin(origin, allowlist) ? origin : allowlist[0]!;

  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-request-id',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function jsonResponse(
  req: Request,
  status: number,
  body: Record<string, unknown>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...getCorsHeaders(req),
      'Content-Type': 'application/json',
    },
  });
}
