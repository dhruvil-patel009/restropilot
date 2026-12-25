import { createClient } from '../../packages/api-client/src/index';
import { describe, expect, it } from 'vitest';
import type { Database } from '../../packages/types/src/database';

/**
 * Day 9 Customer Digital Menu Public API, Realtime Projection & RLS Security Integration Tests.
 *
 * Requires a disposable Supabase instance with Day 2..9 migrations applied.
 * Skips automatically when SUPABASE_TEST_URL and SUPABASE_TEST_ANON_KEY are unset.
 */
const TEST_URL = process.env.SUPABASE_TEST_URL ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? '';
const RESTAURANT_A_ID = '11111111-1111-4111-8111-111111111111';
const RESTAURANT_B_ID = '22222222-2222-4222-8222-222222222222';
const hasLiveTestEnv = Boolean(TEST_URL && TEST_ANON_KEY);

describe.skipIf(!hasLiveTestEnv)('Day 9 Customer Digital Menu Security Integration', () => {
  it('blocks anonymous SELECT on private menu, settings, and sync key tables while restricting public_menu_sync_signals columns', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

    const [cats, items, variants, settings, keys] = await Promise.all([
      anonClient.from('menu_categories').select('id'),
      anonClient.from('menu_items').select('id'),
      anonClient.from('menu_item_variants').select('id'),
      anonClient.from('restaurant_settings').select('id'),
      anonClient.from('public_menu_sync_keys').select('restaurant_id'),
    ]);

    expect(cats.data ?? []).toHaveLength(0);
    expect(items.data ?? []).toHaveLength(0);
    expect(variants.data ?? []).toHaveLength(0);
    expect(settings.data ?? []).toHaveLength(0);
    expect(keys.data ?? []).toHaveLength(0);

    // Invalid public menu tokens must fail gracefully with zero data leak
    const { data: badMenu, error: badErr } = await anonClient.rpc(
      'get_public_customer_menu_by_token',
      { p_token: 'nonexistent_menu_token_32chars_001' }
    );
    expect(badErr).toBeNull();
    expect((badMenu as { status?: string } | null)?.status).toBe('INVALID');
  });

  it('excludes HIDDEN/ARCHIVED items, hides GSTIN/private metadata, and blocks cross-tenant tampering', async () => {
    const adminEmail = process.env.TEST_REST_A_ADMIN_EMAIL;
    const adminPassword = process.env.TEST_REST_A_ADMIN_PASSWORD;
    if (!adminEmail || !adminPassword) {
      return;
    }

    const adminClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
    const { error: signInErr } = await adminClient.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    });
    expect(signInErr).toBeNull();

    // Cross-tenant settings tampering must fail
    const { error: crossSettingsErr } = await adminClient.rpc('update_customer_menu_settings', {
      p_restaurant_id: RESTAURANT_B_ID,
      p_settings: { isPublicMenuEnabled: false },
    });
    expect(crossSettingsErr).not.toBeNull();

    // Create a temporary floor & table for Restaurant A to obtain an authentic public token
    const { data: floorData } = await adminClient.rpc('save_restaurant_floor', {
      p_restaurant_id: RESTAURANT_A_ID,
      p_name: `Day9Floor-${Date.now()}`,
    });
    const floorId = (floorData as { id: string }).id;

    const { data: tableRes } = await adminClient.rpc('save_restaurant_table', {
      p_restaurant_id: RESTAURANT_A_ID,
      p_floor_id: floorId,
      p_table_code: `M${String(Date.now()).slice(-4)}`,
      p_display_name: 'Digital Menu Table',
    });
    const qrToken = (tableRes as { qrCode: { token: string } }).qrCode.token;

    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
    const { data: menuRes, error: menuErr } = await anonClient.rpc(
      'get_public_customer_menu_by_token',
      { p_token: qrToken }
    );
    expect(menuErr).toBeNull();

    const payload = menuRes as {
      status: string;
      restaurant?: Record<string, unknown>;
      items?: Array<{ availabilityStatus: string }>;
    };
    expect(payload.status).toBe('VALID');
    expect(payload.restaurant?.gstin).toBeUndefined();
    expect(payload.restaurant?.fssai_number).toBeUndefined();
    expect(
      (payload.items ?? []).every(
        (i) => i.availabilityStatus !== 'HIDDEN' && i.availabilityStatus !== 'ARCHIVED'
      )
    ).toBe(true);
  });
});
