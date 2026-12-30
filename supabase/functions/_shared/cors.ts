const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'http://localhost:3003',
  'http://localhost:3004',
];

export function getCorsHeaders(req: Request): Record<string, string> {
  const envOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(/[\s,]+/)
    .map((o) => o.trim())
    .filter(Boolean);
  const allowlist = Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...envOrigins]));
  const origin = req.headers.get('origin') ?? '';
  const isLocalDevOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const allowedOrigin =
    allowlist.includes(origin) || isLocalDevOrigin ? origin : allowlist[0]!;

  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-request-id',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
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
