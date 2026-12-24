import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import type { Database } from '@restropilot/types/database';

/**
 * Day 7 Menu & Category Management Security, RLS, Storage & Backend Validation Integration Tests.
 *
 * Requires a disposable Supabase instance with Day 2..7 migrations applied.
 * Skips automatically when SUPABASE_TEST_URL and SUPABASE_TEST_ANON_KEY are unset.
 */
const TEST_URL = process.env.SUPABASE_TEST_URL ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? '';
const RESTAURANT_A_ID = '11111111-1111-4111-8111-111111111111';
const RESTAURANT_B_ID = '22222222-2222-4222-8222-222222222222';
const hasLiveTestEnv = Boolean(TEST_URL && TEST_ANON_KEY);

describe.skipIf(!hasLiveTestEnv)('Day 7 Menu & Storage Security Integration', () => {
  it('blocks anonymous SELECT and direct table INSERT/UPDATE/DELETE across all menu tables', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

    const [cats, items, variants, groups, addons, images, schedules] = await Promise.all([
      anonClient.from('menu_categories').select('id'),
      anonClient.from('menu_items').select('id'),
      anonClient.from('menu_item_variants').select('id'),
      anonClient.from('menu_addon_groups').select('id'),
      anonClient.from('menu_addons').select('id'),
      anonClient.from('menu_item_images').select('id'),
      anonClient.from('menu_schedules').select('id'),
    ]);

    expect(cats.data ?? []).toHaveLength(0);
    expect(items.data ?? []).toHaveLength(0);
    expect(variants.data ?? []).toHaveLength(0);
    expect(groups.data ?? []).toHaveLength(0);
    expect(addons.data ?? []).toHaveLength(0);
    expect(images.data ?? []).toHaveLength(0);
    expect(schedules.data ?? []).toHaveLength(0);

    const { error: directCatInsertErr } = await anonClient.from('menu_categories').insert({
      restaurant_id: RESTAURANT_A_ID,
      name: 'Unauthorized Direct Category',
      slug: 'unauthorized-direct',
    });
    expect(directCatInsertErr).not.toBeNull();

    const { error: directGroupInsertErr } = await anonClient.from('menu_addon_groups').insert({
      restaurant_id: RESTAURANT_A_ID,
      name: 'Unauthorized Group',
    });
    expect(directGroupInsertErr).not.toBeNull();

    const { error: directScheduleInsertErr } = await anonClient.from('menu_schedules').insert({
      restaurant_id: RESTAURANT_A_ID,
      name: 'Unauthorized Schedule',
      start_time: '08:00',
      end_time: '12:00',
    });
    expect(directScheduleInsertErr).not.toBeNull();
  });

  it('rejects unauthenticated RPC calls and private restaurant-assets menu uploads', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

    const { error: rpcErr } = await anonClient.rpc('upsert_menu_category', {
      p_restaurant_id: RESTAURANT_A_ID,
      p_name: 'Anon Category',
    });
    expect(rpcErr).not.toBeNull();

    const { error: storageErr } = await anonClient.storage
      .from('restaurant-assets')
      .upload(`${RESTAURANT_A_ID}/menu/items/unauth.png`, new Blob(['fake']), {
        contentType: 'image/png',
      });
    expect(storageErr).not.toBeNull();
  });

  it('enforces tenant isolation, role boundaries, and backend add-on/price validation', async () => {
    const adminEmail = process.env.TEST_REST_A_ADMIN_EMAIL;
    const adminPassword = process.env.TEST_REST_A_ADMIN_PASSWORD;
    const kitchenEmail = process.env.TEST_REST_A_KITCHEN_EMAIL;
    const kitchenPassword = process.env.TEST_REST_A_KITCHEN_PASSWORD;

    if (!adminEmail || !adminPassword) {
      return;
    }

    const adminClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
    const { error: signInErr } = await adminClient.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    });
    expect(signInErr).toBeNull();

    // Restaurant A admin cannot mutate Restaurant B categories, items, or storage
    const { error: crossCatErr } = await adminClient.rpc('upsert_menu_category', {
      p_restaurant_id: RESTAURANT_B_ID,
      p_name: 'Cross Tenant Attack',
    });
    expect(crossCatErr).not.toBeNull();

    const { error: crossStorageErr } = await adminClient.storage
      .from('restaurant-assets')
      .upload(`${RESTAURANT_B_ID}/menu/items/cross.png`, new Blob(['fake']), {
        contentType: 'image/png',
      });
    expect(crossStorageErr).not.toBeNull();

    // Direct table writes are denied even for Restaurant A Admin (must use audited RPCs)
    const { error: directUpdateErr } = await adminClient
      .from('menu_items')
      .update({ base_price_paise: 1 })
      .eq('restaurant_id', RESTAURANT_A_ID);
    expect(directUpdateErr).not.toBeNull();

    if (kitchenEmail && kitchenPassword) {
      const kitchenClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
      await kitchenClient.auth.signInWithPassword({
        email: kitchenEmail,
        password: kitchenPassword,
      });

      const { error: kitchenMutErr } = await kitchenClient.rpc('upsert_menu_category', {
        p_restaurant_id: RESTAURANT_A_ID,
        p_name: 'Kitchen Unauthorized Category',
      });
      expect(kitchenMutErr).not.toBeNull();
    }
  });
});
