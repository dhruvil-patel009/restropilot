import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import type { Database } from '@restropilot/types/database';

/**
 * Cross-Tenant PostgreSQL Row Level Security (RLS) Integration Tests.
 *
 * Requires a disposable local/dev Supabase instance with migrations 000100..001300
 * and dev_rbac_fixtures.sql applied.
 *
 * Never uses service-role credentials for RLS assertions.
 * Skips automatically when SUPABASE_TEST_URL and SUPABASE_TEST_ANON_KEY are unset.
 */
const TEST_URL = process.env.SUPABASE_TEST_URL ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? '';
const RESTAURANT_A_ID = '11111111-1111-4111-8111-111111111111';
const RESTAURANT_B_ID = '22222222-2222-4222-8222-222222222222';

const hasLiveTestEnv = Boolean(TEST_URL && TEST_ANON_KEY);

describe.skipIf(!hasLiveTestEnv)('PostgreSQL RLS Cross-Tenant Integration', () => {
  it('denies anonymous users from reading private restaurant tables', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
    const { data: restaurants } = await anonClient.from('restaurants').select('id');
    const { data: invoices } = await anonClient.from('invoices').select('id');
    const { data: customers } = await anonClient.from('customers').select('id');

    expect(restaurants ?? []).toHaveLength(0);
    expect(invoices ?? []).toHaveLength(0);
    expect(customers ?? []).toHaveLength(0);
  });

  it('enforces cross-tenant isolation and role boundaries for authenticated dev users', async () => {
    const restAAdminEmail = process.env.TEST_REST_A_ADMIN_EMAIL;
    const restAAdminPassword = process.env.TEST_REST_A_ADMIN_PASSWORD;
    const kitchenEmail = process.env.TEST_REST_A_KITCHEN_EMAIL;
    const kitchenPassword = process.env.TEST_REST_A_KITCHEN_PASSWORD;

    if (!restAAdminEmail || !restAAdminPassword) {
      return;
    }

    const adminClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
    const { error: signInErr } = await adminClient.auth.signInWithPassword({
      email: restAAdminEmail,
      password: restAAdminPassword,
    });
    expect(signInErr).toBeNull();

    // Restaurant A admin cannot read Restaurant B records
    const { data: restBData } = await adminClient
      .from('restaurants')
      .select('id')
      .eq('id', RESTAURANT_B_ID);
    expect(restBData ?? []).toHaveLength(0);

    // Restaurant A admin cannot insert records into Restaurant B
    const { error: crossInsertErr } = await adminClient.from('menu_categories').insert({
      restaurant_id: RESTAURANT_B_ID,
      name: 'Unauthorized Cross-Tenant Category',
    });
    expect(crossInsertErr).not.toBeNull();

    // User cannot change their own membership role or become platform_admin
    const { error: roleEscalationErr } = await adminClient
      .from('restaurant_members')
      .update({ role: 'RESTAURANT_ADMIN' })
      .eq('restaurant_id', RESTAURANT_A_ID);
    expect(roleEscalationErr).not.toBeNull();

    const { error: platformAdminErr } = await adminClient.from('platform_admins').insert({
      user_id: '00000000-0000-4000-8000-000000000000',
    });
    expect(platformAdminErr).not.toBeNull();

    // Ordinary staff cannot access platform admin helper
    const { data: isPlatAdmin } = await adminClient.rpc('is_platform_admin');
    expect(isPlatAdmin).toBe(false);

    if (kitchenEmail && kitchenPassword) {
      const kitchenClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
      await kitchenClient.auth.signInWithPassword({
        email: kitchenEmail,
        password: kitchenPassword,
      });
      const { data: kitchenInvoices } = await kitchenClient
        .from('invoices')
        .select('id')
        .eq('restaurant_id', RESTAURANT_A_ID);
      expect(kitchenInvoices ?? []).toHaveLength(0);
    }
  });
});
