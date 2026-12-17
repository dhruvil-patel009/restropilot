import { createClient, type SupabaseClient, type User } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

export function createServiceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !serviceRoleKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function requireAuthenticatedUser(
  req: Request,
  adminClient: SupabaseClient
): Promise<{ user: User | null; error: string | null }> {
  const authHeader = req.headers.get('authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { user: null, error: 'Missing Authorization bearer token' };
  }

  const { data, error } = await adminClient.auth.getUser(token);
  if (error || !data.user) {
    return { user: null, error: 'Invalid or expired authentication token' };
  }
  return { user: data.user, error: null };
}

export async function requirePlatformAdmin(
  req: Request,
  adminClient: SupabaseClient
): Promise<{ user: User | null; error: string | null; status: number }> {
  const { user, error } = await requireAuthenticatedUser(req, adminClient);
  if (!user) {
    return { user: null, error: error ?? 'Unauthorized', status: 401 };
  }

  const { data: adminRow, error: adminErr } = await adminClient
    .from('platform_admins')
    .select('id')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (adminErr || !adminRow) {
    return { user: null, error: 'Platform administrator authorization required', status: 403 };
  }

  return { user, error: null, status: 200 };
}

export async function sha256Hex(raw: string): Promise<string> {
  const encoded = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSecureToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
