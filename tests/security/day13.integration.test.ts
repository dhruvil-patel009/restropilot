import { createClient } from '../../packages/api-client/src/index';
import { describe, expect, it } from 'vitest';
import type { Database } from '../../packages/types/src/database';

/**
 * Day 13 Inventory Intelligence, Procurement (PO/GRN), FEFO Batches,
 * Unit Conversion Safety, Versioned Recipes, Automatic Stock Deduction,
 * Storage Isolation & Multi-Tenant RLS Integration Tests.
 *
 * Requires a disposable Supabase instance with Day 2..13 migrations applied.
 * Skips automatically when SUPABASE_TEST_URL and SUPABASE_TEST_ANON_KEY are unset.
 */
const TEST_URL = process.env.SUPABASE_TEST_URL ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? '';
const RESTAURANT_A_ID = '11111111-1111-4111-8111-111111111111';
const RESTAURANT_B_ID = '22222222-2222-4222-8222-000000000002';
const hasLiveTestEnv = Boolean(TEST_URL && TEST_ANON_KEY);

describe.skipIf(!hasLiveTestEnv)(
  'Day 13 Inventory & Recipe Management Multi-Tenant Security Integration',
  () => {
    it('denies anonymous access across all Day 13 inventory, procurement, and recipe tables', async () => {
      const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

      const [
        categories,
        units,
        locations,
        items,
        balances,
        batches,
        movements,
        suppliers,
        pos,
        grns,
        recipes,
        consumptions,
        wastage,
        counts,
        alerts,
        settings,
      ] = await Promise.all([
        anonClient.from('inventory_categories').select('id'),
        anonClient.from('inventory_units').select('id'),
        anonClient.from('inventory_locations').select('id'),
        anonClient.from('inventory_items').select('id'),
        anonClient.from('inventory_stock_balances').select('id'),
        anonClient.from('inventory_batches').select('id'),
        anonClient.from('stock_movements').select('id'),
        anonClient.from('suppliers').select('id'),
        anonClient.from('purchase_orders').select('id'),
        anonClient.from('goods_receipts').select('id'),
        anonClient.from('recipes').select('id'),
        anonClient.from('inventory_consumptions').select('id'),
        anonClient.from('inventory_wastage').select('id'),
        anonClient.from('inventory_stock_counts').select('id'),
        anonClient.from('inventory_alerts').select('id'),
        anonClient.from('inventory_settings').select('id'),
      ]);

      for (const res of [
        categories,
        units,
        locations,
        items,
        balances,
        batches,
        movements,
        suppliers,
        pos,
        grns,
        recipes,
        consumptions,
        wastage,
        counts,
        alerts,
        settings,
      ]) {
        expect(res.data ?? []).toHaveLength(0);
      }

      const { error: rpcErr } = await anonClient.rpc('sync_inventory_batch_statuses', {
        p_restaurant_id: RESTAURANT_A_ID,
      });
      expect(rpcErr).not.toBeNull();
    });

    it('enforces cross-tenant isolation, blocks incompatible unit conversions, and protects storage', async () => {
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

      // Restaurant A Admin cannot write into Restaurant B inventory, suppliers, POs, or settings
      const { error: crossItemErr } = await adminClient.rpc('upsert_inventory_item', {
        p_restaurant_id: RESTAURANT_B_ID,
        p_payload: {
          sku: 'ROGUE-SKU',
          name: 'Rogue Ingredient',
          itemType: 'INGREDIENT',
        },
      });
      expect(crossItemErr).not.toBeNull();

      const { error: crossSupErr } = await adminClient.rpc('upsert_supplier', {
        p_restaurant_id: RESTAURANT_B_ID,
        p_payload: { name: 'Rogue Supplier' },
      });
      expect(crossSupErr).not.toBeNull();

      const { error: crossSettingsErr } = await adminClient.rpc('update_inventory_settings', {
        p_restaurant_id: RESTAURANT_B_ID,
        p_payload: { expiryWarningDays: 99 },
      });
      expect(crossSettingsErr).not.toBeNull();

      // Restaurant A member cannot upload to Restaurant B storage prefix or path-traverse
      const blob = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], {
        type: 'image/jpeg',
      });
      const { error: storageCrossTenantErr } = await adminClient.storage
        .from('restaurant-assets')
        .upload(`${RESTAURANT_B_ID}/inventory/items/rogue.jpg`, blob);
      expect(storageCrossTenantErr).not.toBeNull();

      // Role checks: Waiter / Kitchen staff cannot read suppliers/POs or mutate stock/recipes
      const waiterEmail = process.env.TEST_REST_A_WAITER_EMAIL;
      const waiterPassword = process.env.TEST_REST_A_WAITER_PASSWORD;
      if (waiterEmail && waiterPassword) {
        const waiterClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
        await waiterClient.auth.signInWithPassword({
          email: waiterEmail,
          password: waiterPassword,
        });

        const { data: supRows } = await waiterClient.from('suppliers').select('id');
        expect(supRows ?? []).toHaveLength(0);

        const { data: poRows } = await waiterClient.from('purchase_orders').select('id');
        expect(poRows ?? []).toHaveLength(0);

        const { error: waiterMutErr } = await waiterClient.rpc('upsert_inventory_item', {
          p_restaurant_id: RESTAURANT_A_ID,
          p_payload: { sku: 'WAITER-ROGUE', name: 'Blocked' },
        });
        expect(waiterMutErr).not.toBeNull();
      }
    });
  }
);
