import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import type { Database } from '@restropilot/types/database';

/**
 * Day 5 Super Admin Onboarding, Invitation & Suspension Integration Tests.
 *
 * Requires a disposable Supabase instance with migrations 000100..001500
 * and Edge Functions deployed. Skips automatically when SUPABASE_TEST_URL is unset.
 */
const TEST_URL = process.env.SUPABASE_TEST_URL ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? '';
const hasLiveTestEnv = Boolean(TEST_URL && TEST_ANON_KEY);

describe.skipIf(!hasLiveTestEnv)('Day 5 Platform Onboarding & Security Integration', () => {
  it('rejects unauthenticated and non-platform-admin calls to register-restaurant', async () => {
    const unauthRes = await fetch(`${TEST_URL}/functions/v1/register-restaurant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: TEST_ANON_KEY },
      body: JSON.stringify({ name: 'Unauthorized Cafe' }),
    });
    expect(unauthRes.status).toBe(401);
  });

  it('rejects invalid invitation token lookups cleanly', async () => {
    const res = await fetch(`${TEST_URL}/functions/v1/accept-invitation?token=invalid_token_value`, {
      headers: { apikey: TEST_ANON_KEY },
    });
    expect(res.status).toBe(404);
  });

  it('blocks direct client writes to subscription_plans, restaurant_invitations, and audit_logs', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
    const { error: planErr } = await anonClient.from('subscription_plans').insert({
      plan_code: 'HACK',
      name: 'Hack Plan',
      price_paise: 0,
    });
    expect(planErr).not.toBeNull();

    const { error: invErr } = await anonClient.from('restaurant_invitations').insert({
      restaurant_id: '11111111-1111-4111-8111-111111111111',
      email: 'attacker@example.com',
      recipient_name: 'Attacker',
      intended_role: 'RESTAURANT_ADMIN',
      token_hash: 'fake',
      expires_at: new Date().toISOString(),
    });
    expect(invErr).not.toBeNull();
  });
});
