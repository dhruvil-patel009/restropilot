import { createClient } from '../../packages/api-client/src/index';
import { describe, expect, it } from 'vitest';
import type { Database } from '../../packages/types/src/database';

/**
 * Day 11 Kitchen Display System (KDS), Auto-KOT Generation, Partial Item Prep & RLS Security Integration Tests.
 *
 * Requires a disposable Supabase instance with Day 2..11 migrations applied.
 * Skips automatically when SUPABASE_TEST_URL and SUPABASE_TEST_ANON_KEY are unset.
 */
const TEST_URL = process.env.SUPABASE_TEST_URL ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? '';
const RESTAURANT_A_ID = '11111111-1111-4111-8111-111111111111';
const RESTAURANT_B_ID = '22222222-2222-4222-8222-222222222222';
const hasLiveTestEnv = Boolean(TEST_URL && TEST_ANON_KEY);

describe.skipIf(!hasLiveTestEnv)('Day 11 Kitchen Display System & Multi-Tenant Security Integration', () => {
  it('blocks anonymous SELECT/INSERT on kitchen tables and public food-ready signals reject invalid tokens', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

    const [stations, tickets, ticketItems, kSettings, history, prints, members] = await Promise.all([
      anonClient.from('kitchen_stations').select('id'),
      anonClient.from('kitchen_tickets').select('id'),
      anonClient.from('kitchen_ticket_items').select('id'),
      anonClient.from('kitchen_settings').select('id'),
      anonClient.from('kitchen_status_history').select('id'),
      anonClient.from('kitchen_print_jobs').select('id'),
      anonClient.from('kitchen_station_members').select('id'),
    ]);

    expect(stations.data ?? []).toHaveLength(0);
    expect(tickets.data ?? []).toHaveLength(0);
    expect(ticketItems.data ?? []).toHaveLength(0);
    expect(kSettings.data ?? []).toHaveLength(0);
    expect(history.data ?? []).toHaveLength(0);
    expect(prints.data ?? []).toHaveLength(0);
    expect(members.data ?? []).toHaveLength(0);

    // Public food ready projection must reject forged tokens without leaking tenant data
    const { data: pubRes, error: pubErr } = await anonClient.rpc('get_public_food_ready_display', {
      p_token: 'nonexistent_day11_display_token_001',
    });
    expect(pubErr).toBeNull();
    expect((pubRes as { status?: string } | null)?.status).toBe('INVALID');
  });

  it('prevents cross-tenant kitchen mutations and enforces unauthorized role rejection', async () => {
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

    // Cross-tenant kitchen station creation must fail
    const { error: crossStationErr } = await adminClient.rpc('upsert_kitchen_station', {
      p_restaurant_id: RESTAURANT_B_ID,
      p_payload: {
        name: 'Rogue Station',
        code: 'ROGUE',
        colorHex: '#EF4444',
        defaultPrepMinutes: 10,
      },
    });
    expect(crossStationErr).not.toBeNull();

    // Cross-tenant kitchen settings modification must fail
    const { error: crossSettingErr } = await adminClient.rpc('update_kitchen_settings', {
      p_restaurant_id: RESTAURANT_B_ID,
      p_payload: {
        foodReadyDisplayEnabled: true,
      },
    });
    expect(crossSettingErr).not.toBeNull();

    // Waiter role (if provided) must not be able to manage stations or update item readiness
    const waiterEmail = process.env.TEST_REST_A_WAITER_EMAIL;
    const waiterPassword = process.env.TEST_REST_A_WAITER_PASSWORD;
    if (waiterEmail && waiterPassword) {
      const waiterClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
      const { error: wSignInErr } = await waiterClient.auth.signInWithPassword({
        email: waiterEmail,
        password: waiterPassword,
      });
      expect(wSignInErr).toBeNull();

      const { error: waiterStationErr } = await waiterClient.rpc('upsert_kitchen_station', {
        p_restaurant_id: RESTAURANT_A_ID,
        p_payload: { name: 'Waiter Hijack', code: 'HIJACK', colorHex: '#10B981', defaultPrepMinutes: 10 },
      });
      expect(waiterStationErr).not.toBeNull();

      const { error: waiterPrintErr } = await waiterClient.rpc('record_kitchen_print_job', {
        p_restaurant_id: RESTAURANT_A_ID,
        p_ticket_id: '00000000-0000-4000-8000-000000000001',
        p_paper_size: '80mm',
        p_status: 'PRINTED',
      });
      expect(waiterPrintErr).not.toBeNull();
    }
  });
});
