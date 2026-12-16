import type { RestroPilotSupabaseClient } from '@restropilot/api-client';
import type { UserProfile } from '@restropilot/types';
import type { AuthProfileStatus } from './types';

export interface ProfileFetchResult {
  profile: UserProfile | null;
  status: AuthProfileStatus;
}

/**
 * Fetches the authenticated user's own profile row.
 * Gracefully handles RLS denial (e.g. before Day 3/4 policies are applied) or missing rows.
 */
export async function fetchOwnProfile(
  client: RestroPilotSupabaseClient | null,
  userId: string
): Promise<ProfileFetchResult> {
  if (!client) {
    return { profile: null, status: 'idle' };
  }

  try {
    const { data, error } = await client
      .from('profiles')
      .select('id, email, full_name, phone, avatar_url, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      const code = (error.code ?? '').toUpperCase();
      const msg = (error.message ?? '').toLowerCase();
      if (code === '42501' || msg.includes('permission denied') || msg.includes('row-level security')) {
        return { profile: null, status: 'denied' };
      }
      return { profile: null, status: 'error' };
    }

    if (!data) {
      return { profile: null, status: 'missing' };
    }

    return {
      status: 'loaded',
      profile: {
        id: data.id,
        email: data.email ?? '',
        fullName: data.full_name,
        phone: data.phone ?? undefined,
        avatarUrl: data.avatar_url ?? undefined,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      },
    };
  } catch {
    return { profile: null, status: 'error' };
  }
}
