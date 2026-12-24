import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import type { Database } from '@restropilot/types/database';

/**
 * Day 8 Table Management, Floor Studio & Secure QR Code Security Integration Tests.
 *
 * Requires a disposable Supabase instance with Day 2..8 migrations applied.
 * Skips automatically when SUPABASE_TEST_URL and SUPABASE_TEST_ANON_KEY are unset.
 */
const TEST_URL = process.env.SUPABASE_TEST_URL ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? '';
const RESTAURANT_A_ID = '11111111-1111-4111-8111-111111111111';
const RESTAURANT_B_ID = '22222222-2222-4222-8222-222222222222';
const hasLiveTestEnv = Boolean(TEST_URL && TEST_ANON_KEY);

describe.skipIf(!hasLiveTestEnv)('Day 8 Table, Floor Studio & QR Security Integration', () => {
  it('blocks anonymous SELECT and direct table writes across all Day 8 tables', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

    const [floors, sections, tables, layouts, qrs, history, rateLimits] = await Promise.all([
      anonClient.from('restaurant_floors').select('id'),
      anonClient.from('restaurant_sections').select('id'),
      anonClient.from('restaurant_tables').select('id'),
      anonClient.from('table_layouts').select('id'),
      anonClient.from('table_qr_codes').select('id'),
      anonClient.from('table_status_history').select('id'),
      anonClient.from('qr_resolution_rate_limits').select('id'),
    ]);

    expect(floors.data ?? []).toHaveLength(0);
    expect(sections.data ?? []).toHaveLength(0);
    expect(tables.data ?? []).toHaveLength(0);
    expect(layouts.data ?? []).toHaveLength(0);
    expect(qrs.data ?? []).toHaveLength(0);
    expect(history.data ?? []).toHaveLength(0);
    expect(rateLimits.data ?? []).toHaveLength(0);

    const { error: insertFloorErr } = await anonClient.from('restaurant_floors').insert({
      restaurant_id: RESTAURANT_A_ID,
      name: 'Unauthorized Direct Floor',
    });
    expect(insertFloorErr).not.toBeNull();

    const { error: insertQrErr } = await anonClient.from('table_qr_codes').insert({
      restaurant_id: RESTAURANT_A_ID,
      table_id: '00000000-0000-4000-8000-000000000001',
      token: 'forged_token_32_characters_long_001',
    });
    expect(insertQrErr).not.toBeNull();
  });

  it('rejects unauthenticated management RPC calls while safely rejecting invalid public QR tokens', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

    const { error: floorRpcErr } = await anonClient.rpc('save_restaurant_floor', {
      p_restaurant_id: RESTAURANT_A_ID,
      p_name: 'Anon Roof',
    });
    expect(floorRpcErr).not.toBeNull();

    const { error: qrRpcErr } = await anonClient.rpc('regenerate_table_qr', {
      p_restaurant_id: RESTAURANT_A_ID,
      p_table_id: '00000000-0000-4000-8000-000000000001',
    });
    expect(qrRpcErr).not.toBeNull();

    const { data: badTokenRes, error: badTokenErr } = await anonClient.rpc(
      'resolve_public_table_qr',
      { p_token: 'nonexistent_opaque_token_that_fails_999' }
    );
    expect(badTokenErr).toBeNull();
    expect((badTokenRes as { status?: string } | null)?.status).toBe('INVALID');
  });

  it('enforces cross-tenant isolation, role permissions, floor archive guard, and QR regeneration invalidation', async () => {
    const adminEmail = process.env.TEST_REST_A_ADMIN_EMAIL;
    const adminPassword = process.env.TEST_REST_A_ADMIN_PASSWORD;
    const waiterEmail = process.env.TEST_REST_A_WAITER_EMAIL;
    const waiterPassword = process.env.TEST_REST_A_WAITER_PASSWORD;

    if (!adminEmail || !adminPassword) {
      return;
    }

    const adminClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
    const { error: signInErr } = await adminClient.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    });
    expect(signInErr).toBeNull();

    // Cross-tenant mutations rejected
    const { error: crossFloorErr } = await adminClient.rpc('save_restaurant_floor', {
      p_restaurant_id: RESTAURANT_B_ID,
      p_name: 'Cross Tenant Attack Floor',
    });
    expect(crossFloorErr).not.toBeNull();

    // Create floor, table, verify active QR resolution, regenerate & confirm previous token invalidated
    const { data: floorData, error: floorErr } = await adminClient.rpc('save_restaurant_floor', {
      p_restaurant_id: RESTAURANT_A_ID,
      p_name: `SecFloor-${Date.now()}`,
    });
    expect(floorErr).toBeNull();
    const floorId = (floorData as { id: string }).id;

    const { data: tableRes, error: tableErr } = await adminClient.rpc('save_restaurant_table', {
      p_restaurant_id: RESTAURANT_A_ID,
      p_floor_id: floorId,
      p_table_code: `SEC${String(Date.now()).slice(-4)}`,
      p_display_name: 'Security Test Table',
      p_capacity: 4,
    });
    expect(tableErr).toBeNull();
    const tblPayload = tableRes as { table: { id: string }; qrCode: { token: string } };

    // Floor with active table cannot be archived without reassignment
    const { error: archiveGuardErr } = await adminClient.rpc('archive_restaurant_floor', {
      p_restaurant_id: RESTAURANT_A_ID,
      p_floor_id: floorId,
    });
    expect(archiveGuardErr).not.toBeNull();

    // Waiter can update status, but cannot modify floor layout or regenerate QRs
    if (waiterEmail && waiterPassword) {
      const waiterClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
      await waiterClient.auth.signInWithPassword({
        email: waiterEmail,
        password: waiterPassword,
      });

      const { error: statusOkErr } = await waiterClient.rpc('update_table_status', {
        p_restaurant_id: RESTAURANT_A_ID,
        p_table_id: tblPayload.table.id,
        p_new_status: 'RESERVED',
        p_reason: 'VIP phone reservation',
      });
      expect(statusOkErr).toBeNull();

      const { error: waiterLayoutErr } = await waiterClient.rpc('save_restaurant_floor', {
        p_restaurant_id: RESTAURANT_A_ID,
        p_name: 'Unauthorized Waiter Floor',
      });
      expect(waiterLayoutErr).not.toBeNull();

      const { error: waiterQrErr } = await waiterClient.rpc('regenerate_table_qr', {
        p_restaurant_id: RESTAURANT_A_ID,
        p_table_id: tblPayload.table.id,
      });
      expect(waiterQrErr).not.toBeNull();
    }

    // Regenerate QR token and confirm old token reports REGENERATED while exposing no private data
    const { data: regenData, error: regenErr } = await adminClient.rpc('regenerate_table_qr', {
      p_restaurant_id: RESTAURANT_A_ID,
      p_table_id: tblPayload.table.id,
      p_reason: 'Test rotation',
    });
    expect(regenErr).toBeNull();
    const newToken = (regenData as { token: string }).token;
    expect(newToken).not.toBe(tblPayload.qrCode.token);

    const anonCheckClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
    const { data: oldCheck } = await anonCheckClient.rpc('resolve_public_table_qr', {
      p_token: tblPayload.qrCode.token,
    });
    expect((oldCheck as { status?: string } | null)?.status).toBe('REGENERATED');

    const { data: newCheck } = await anonCheckClient.rpc('resolve_public_table_qr', {
      p_token: newToken,
    });
    const resolvedNew = newCheck as {
      status?: string;
      table?: { displayName?: string; status?: unknown };
    } | null;
    expect(resolvedNew?.status).toBe('VALID');
    expect(resolvedNew?.table?.displayName).toBe('Security Test Table');
    expect(resolvedNew?.table?.status).toBeUndefined();
  });
});
