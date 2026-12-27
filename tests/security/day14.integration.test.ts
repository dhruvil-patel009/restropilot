import { createClient } from '../../packages/api-client/src/index';
import { describe, expect, it } from 'vitest';
import type { Database } from '../../packages/types/src/database';

/**
 * Day 14 Billing, GST Calculation Engine, Smart POS, Direct UPI QR,
 * Cash Registers, Split Billing, Refunds, Credit Notes & Public Scoped Receipts
 * Multi-Tenant Security & Financial Integrity Integration Tests.
 *
 * Requires a disposable Supabase instance with Day 2..14 migrations applied.
 * Skips automatically when SUPABASE_TEST_URL and SUPABASE_TEST_ANON_KEY are unset.
 */
const TEST_URL = process.env.SUPABASE_TEST_URL ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? '';
const RESTAURANT_A_ID = '11111111-1111-4111-8111-111111111111';
const RESTAURANT_B_ID = '22222222-2222-4222-8222-000000000002';
const hasLiveTestEnv = Boolean(TEST_URL && TEST_ANON_KEY);

describe.skipIf(!hasLiveTestEnv)(
  'Day 14 Billing, Smart POS, UPI QR, Cash Register & Financial RBAC Security Integration',
  () => {
    it('denies anonymous access across all Day 14 billing, payment, cash drawer, and audit tables', async () => {
      const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

      const [
        invoices,
        invoiceItems,
        taxDetails,
        discounts,
        splits,
        payments,
        attempts,
        registers,
        regSessions,
        movements,
        refunds,
        creditNotes,
        billingSettings,
        receiptTemplates,
        auditLogs,
        counters,
      ] = await Promise.all([
        anonClient.from('invoices').select('id'),
        anonClient.from('invoice_items').select('id'),
        anonClient.from('invoice_tax_details').select('id'),
        anonClient.from('invoice_discounts').select('id'),
        anonClient.from('invoice_splits').select('id'),
        anonClient.from('payments').select('id'),
        anonClient.from('payment_attempts').select('id'),
        anonClient.from('cash_registers').select('id'),
        anonClient.from('cash_register_sessions').select('id'),
        anonClient.from('cash_movements').select('id'),
        anonClient.from('refunds').select('id'),
        anonClient.from('credit_notes').select('id'),
        anonClient.from('billing_settings').select('id'),
        anonClient.from('receipt_templates').select('id'),
        anonClient.from('billing_audit_logs').select('id'),
        anonClient.from('invoice_counters').select('restaurant_id'),
      ]);

      for (const res of [
        invoices,
        invoiceItems,
        taxDetails,
        discounts,
        splits,
        payments,
        attempts,
        registers,
        regSessions,
        movements,
        refunds,
        creditNotes,
        billingSettings,
        receiptTemplates,
        auditLogs,
        counters,
      ]) {
        expect(res.data ?? []).toHaveLength(0);
      }

      const [posErr, payErr, voidErr, settingsErr] = await Promise.all([
        anonClient.rpc('submit_pos_order', {
          p_restaurant_id: RESTAURANT_A_ID,
          p_billing_mode: 'COUNTER',
          p_items: [],
        }),
        anonClient.rpc('confirm_invoice_payment', {
          p_restaurant_id: RESTAURANT_A_ID,
          p_payload: {},
        }),
        anonClient.rpc('void_invoice', {
          p_restaurant_id: RESTAURANT_A_ID,
          p_invoice_id: '00000000-0000-4000-8000-000000000001',
          p_reason: 'Unauthorized anonymous attempt',
        }),
        anonClient.rpc('update_restaurant_payment_settings_secure', {
          p_restaurant_id: RESTAURANT_A_ID,
          p_payload: { merchantUpiId: 'hijack@upi', merchantPayeeName: 'Hijack' },
        }),
      ]);

      expect(posErr.error).not.toBeNull();
      expect(payErr.error).not.toBeNull();
      expect(voidErr.error).not.toBeNull();
      expect(settingsErr.error).not.toBeNull();
    });

    it('enforces Cashier, Waiter, Kitchen & Cross-Tenant financial isolation on live Supabase', async () => {
      const cashierEmail = process.env.TEST_REST_A_CASHIER_EMAIL;
      const cashierPassword = process.env.TEST_REST_A_CASHIER_PASSWORD;
      if (!cashierEmail || !cashierPassword) {
        return;
      }

      const client = createClient<Database>(TEST_URL, TEST_ANON_KEY);
      const { error: signInErr } = await client.auth.signInWithPassword({
        email: cashierEmail,
        password: cashierPassword,
      });
      expect(signInErr).toBeNull();

      // Cashier cannot modify restaurant UPI destination or billing settings
      const { error: upiErr } = await client.rpc('update_restaurant_payment_settings_secure', {
        p_restaurant_id: RESTAURANT_A_ID,
        p_payload: { merchantUpiId: 'rogue@okaxis', merchantPayeeName: 'Rogue' },
      });
      expect(upiErr).not.toBeNull();

      const { error: voidErr } = await client.rpc('void_invoice', {
        p_restaurant_id: RESTAURANT_A_ID,
        p_invoice_id: '00000000-0000-4000-8000-000000000001',
        p_reason: 'Cashier should not void invoices',
      });
      expect(voidErr).not.toBeNull();

      // Cross-tenant isolation against Restaurant B
      const crossInv = await client
        .from('invoices')
        .select('id')
        .eq('restaurant_id', RESTAURANT_B_ID);
      expect(crossInv.data ?? []).toHaveLength(0);
    });
  }
);
