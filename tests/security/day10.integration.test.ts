import { createClient } from '../../packages/api-client/src/index';
import { describe, expect, it } from 'vitest';
import type { Database } from '../../packages/types/src/database';

/**
 * Day 10 Customer Ordering, Table Session Authorization, Server-Side Pricing & RLS Security Integration Tests.
 *
 * Requires a disposable Supabase instance with Day 2..10 migrations applied.
 * Skips automatically when SUPABASE_TEST_URL and SUPABASE_TEST_ANON_KEY are unset.
 */
const TEST_URL = process.env.SUPABASE_TEST_URL ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? '';
const RESTAURANT_A_ID = '11111111-1111-4111-8111-111111111111';
const RESTAURANT_B_ID = '22222222-2222-4222-8222-222222222222';
const hasLiveTestEnv = Boolean(TEST_URL && TEST_ANON_KEY);

describe.skipIf(!hasLiveTestEnv)('Day 10 Customer Ordering & Multi-Tenant Security Integration', () => {
  it('blocks anonymous SELECT/INSERT on orders, table sessions, credentials, counters, and service requests', async () => {
    const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

    const [orders, items, sessions, creds, requests, counters] = await Promise.all([
      anonClient.from('orders').select('id'),
      anonClient.from('order_items').select('id'),
      anonClient.from('table_sessions').select('id'),
      anonClient.from('dining_session_credentials').select('id'),
      anonClient.from('service_requests').select('id'),
      anonClient.from('order_counters').select('restaurant_id'),
    ]);

    expect(orders.data ?? []).toHaveLength(0);
    expect(items.data ?? []).toHaveLength(0);
    expect(sessions.data ?? []).toHaveLength(0);
    expect(creds.data ?? []).toHaveLength(0);
    expect(requests.data ?? []).toHaveLength(0);
    expect(counters.data ?? []).toHaveLength(0);

    // Invalid QR token must never authorize ordering or leak restaurant IDs
    const { data: stateRes, error: stateErr } = await anonClient.rpc('get_public_ordering_state', {
      p_qr_token: 'nonexistent_day10_qr_token_0001',
    });
    expect(stateErr).toBeNull();
    expect((stateRes as { status?: string } | null)?.status).toBe('INVALID_QR');
  });

  it('prevents cross-tenant order tampering, preserves server-calculated prices, enforces idempotency, and isolates guest orders per credential', async () => {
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

    // Cross-tenant ordering policy modification must be rejected
    const { error: crossPolicyErr } = await adminClient.rpc(
      'update_restaurant_ordering_policy',
      {
        p_restaurant_id: RESTAURANT_B_ID,
        p_payload: { qrOrderingEnabled: true, diningAuthPolicy: 'SHORT_LIVED_QR_TOKEN' },
      }
    );
    expect(crossPolicyErr).not.toBeNull();

    // Cross-tenant session open must be rejected
    const { error: crossSessionErr } = await adminClient.rpc('open_table_session', {
      p_restaurant_id: RESTAURANT_B_ID,
      p_table_id: '22222222-2222-4222-8222-222222222222',
      p_guest_count: 2,
    });
    expect(crossSessionErr).not.toBeNull();

    // Verify customer session credential isolation & idempotency via service_role RPC when SERVICE_ROLE_KEY is supplied in test env
    const serviceRoleKey = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
    if (!serviceRoleKey) {
      return;
    }
    const serviceClient = createClient<Database>(TEST_URL, serviceRoleKey);

    // Enable SHORT_LIVED_QR_TOKEN for Restaurant A cleanly
    await adminClient.rpc('update_restaurant_ordering_policy', {
      p_restaurant_id: RESTAURANT_A_ID,
      p_payload: {
        qrOrderingEnabled: true,
        diningAuthPolicy: 'SHORT_LIVED_QR_TOKEN',
        requireWaiterApproval: true,
        allowAdditionalOrders: true,
        customerCancelWindowMinutes: 5,
      },
    });

    // Pick first active table QR & available menu item
    const { data: qrRow } = await serviceClient
      .from('table_qr_codes')
      .select('qr_token')
      .eq('restaurant_id', RESTAURANT_A_ID)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    const { data: menuItem } = await serviceClient
      .from('menu_items')
      .select('id, base_price_paise')
      .eq('restaurant_id', RESTAURANT_A_ID)
      .eq('availability_status', 'AVAILABLE')
      .is('deleted_at', null)
      .limit(1)
      .maybeSingle();

    if (!qrRow || !menuItem) {
      return;
    }

    // Guest 1 establishes credential 1
    const { data: cred1Res } = await serviceClient.rpc('establish_customer_dining_session', {
      p_qr_token: qrRow.qr_token,
      p_device_label: 'Guest-Phone-1',
    });
    const cred1 = (cred1Res as { sessionToken: string }).sessionToken;

    // Guest 2 at the same table establishes credential 2
    const { data: cred2Res } = await serviceClient.rpc('establish_customer_dining_session', {
      p_qr_token: qrRow.qr_token,
      p_device_label: 'Guest-Phone-2',
    });
    const cred2 = (cred2Res as { sessionToken: string }).sessionToken;

    // Guest 1 submits order with intentionally tampered client price (1 paise)
    const idemKey = `sec_test_${Date.now()}`;
    const { data: ordRes1 } = await serviceClient.rpc('submit_customer_qr_order', {
      p_qr_token: qrRow.qr_token,
      p_session_token: cred1,
      p_items: [
        {
          menuItemId: menuItem.id,
          variantId: null,
          addonIds: [],
          quantity: 1,
          clientEstimatedUnitPaise: 1,
        },
      ],
      p_idempotency_key: idemKey,
      p_accept_price_change: true,
    });
    const createdOrder = (ordRes1 as { order: { id: string; order_number: string; subtotal_paise: number } }).order;
    expect(createdOrder.subtotal_paise).toBeGreaterThanOrEqual(menuItem.base_price_paise);

    // Repeating same idempotency key with same payload must replay without duplicating order
    const { data: replayRes } = await serviceClient.rpc('submit_customer_qr_order', {
      p_qr_token: qrRow.qr_token,
      p_session_token: cred1,
      p_items: [
        {
          menuItemId: menuItem.id,
          variantId: null,
          addonIds: [],
          quantity: 1,
          clientEstimatedUnitPaise: 1,
        },
      ],
      p_idempotency_key: idemKey,
      p_accept_price_change: true,
    });
    expect((replayRes as { idempotentReplay: boolean; order: { id: string } }).idempotentReplay).toBe(true);
    expect((replayRes as { order: { id: string } }).order.id).toBe(createdOrder.id);

    // Guest 2 at the SAME table must NOT see or cancel Guest 1's order
    const { data: guest2View } = await serviceClient.rpc('get_customer_session_orders', {
      p_qr_token: qrRow.qr_token,
      p_session_token: cred2,
    });
    expect((guest2View as { orders: Array<{ id: string }> }).orders).toHaveLength(0);

    const { error: guest2CancelErr } = await serviceClient.rpc('cancel_customer_qr_order', {
      p_qr_token: qrRow.qr_token,
      p_session_token: cred2,
      p_order_id: createdOrder.id,
      p_reason: 'Unauthorized cross-guest cancel',
    });
    expect(guest2CancelErr).not.toBeNull();
  });
});
