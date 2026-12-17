import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import type { Database } from '@restropilot/types/database';

/**
 * Day 6 Restaurant Settings, Storage & Onboarding Security Integration Tests.
 *
 * Requires a disposable Supabase instance with Day 6 migrations applied.
 * Skips automatically when SUPABASE_TEST_URL is unset.
 */
const TEST_URL = process.env.SUPABASE_TEST_URL ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? '';
const hasLiveTestEnv = Boolean(TEST_URL && TEST_ANON_KEY);

describe.skipIf(!hasLiveTestEnv)('Day 6 Restaurant Settings & Storage Security', () => {
  it('blocks anonymous reads and direct writes to restaurant_settings and operating hours', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

    const { data: settingsRows } = await anonClient.from('restaurant_settings').select('id');
    expect(settingsRows ?? []).toHaveLength(0);

    const { error: writeHoursErr } = await anonClient.from('restaurant_operating_hours').insert({
      restaurant_id: '11111111-1111-4111-8111-111111111111',
      day_of_week: 1,
      is_closed: false,
      intervals: [{ open: '09:00', close: '22:00' }],
    });
    expect(writeHoursErr).not.toBeNull();
  });

  it('rejects unauthenticated RPC calls to settings mutation functions', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

    // @ts-expect-error Day 6 RPC verified at runtime against live DB
    const { error } = await anonClient.rpc('update_restaurant_business_profile', {
      p_restaurant_id: '11111111-1111-4111-8111-111111111111',
      p_payload: { name: 'Unauthorized Rename' },
      p_expected_version: 1,
    });
    expect(error).not.toBeNull();
  });

  it('rejects unauthenticated uploads to private restaurant-assets storage bucket', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
    const { error } = await anonClient.storage
      .from('restaurant-assets')
      .upload('11111111-1111-4111-8111-111111111111/branding/test.png', new Blob(['fake']), {
        contentType: 'image/png',
      });
    expect(error).not.toBeNull();
  });
});
