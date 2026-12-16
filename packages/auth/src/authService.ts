import type { Session, User } from '@supabase/supabase-js';
import type { RestroPilotSupabaseClient } from '@restropilot/api-client';
import { mapAuthError } from './errors';
import type { MappedAuthError } from './types';

function notConfiguredError(): MappedAuthError {
  return mapAuthError('missing supabase configuration');
}

export async function signInWithEmailPassword(
  client: RestroPilotSupabaseClient | null,
  email: string,
  password: string
): Promise<{ user: User | null; session: Session | null; error: MappedAuthError | null }> {
  if (!client) {
    return { user: null, session: null, error: notConfiguredError() };
  }

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { user: null, session: null, error: mapAuthError(error) };
    }
    return { user: data.user, session: data.session, error: null };
  } catch (err) {
    return { user: null, session: null, error: mapAuthError(err) };
  }
}

export async function signOutSession(client: RestroPilotSupabaseClient | null): Promise<void> {
  if (!client) return;
  try {
    await client.auth.signOut();
  } catch {
    // Sign-out errors should not leave stale local UI state
  }
}

export async function getSession(
  client: RestroPilotSupabaseClient | null
): Promise<{ session: Session | null; error: MappedAuthError | null }> {
  if (!client) {
    return { session: null, error: null };
  }

  try {
    const { data, error } = await client.auth.getSession();
    if (error) {
      return { session: null, error: mapAuthError(error) };
    }
    return { session: data.session, error: null };
  } catch (err) {
    return { session: null, error: mapAuthError(err) };
  }
}

export async function getCurrentUser(
  client: RestroPilotSupabaseClient | null
): Promise<{ user: User | null; error: MappedAuthError | null }> {
  if (!client) {
    return { user: null, error: null };
  }

  try {
    const { data, error } = await client.auth.getUser();
    if (error) {
      return { user: null, error: mapAuthError(error) };
    }
    return { user: data.user, error: null };
  } catch (err) {
    return { user: null, error: mapAuthError(err) };
  }
}

export async function requestPasswordReset(
  client: RestroPilotSupabaseClient | null,
  email: string,
  redirectUrl: string
): Promise<{ error: MappedAuthError | null }> {
  if (!client) {
    return { error: notConfiguredError() };
  }

  try {
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: redirectUrl,
    });
    if (error) {
      return { error: mapAuthError(error) };
    }
    return { error: null };
  } catch (err) {
    return { error: mapAuthError(err) };
  }
}

export async function updatePassword(
  client: RestroPilotSupabaseClient | null,
  password: string
): Promise<{ error: MappedAuthError | null }> {
  if (!client) {
    return { error: notConfiguredError() };
  }

  try {
    const { error } = await client.auth.updateUser({ password });
    if (error) {
      return { error: mapAuthError(error) };
    }
    return { error: null };
  } catch (err) {
    return { error: mapAuthError(err) };
  }
}

export async function exchangeCodeForSession(
  client: RestroPilotSupabaseClient | null,
  code: string
): Promise<{ session: Session | null; error: MappedAuthError | null }> {
  if (!client) {
    return { session: null, error: notConfiguredError() };
  }

  try {
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (error) {
      return { session: null, error: mapAuthError(error) };
    }
    return { session: data.session, error: null };
  } catch (err) {
    return { session: null, error: mapAuthError(err) };
  }
}
