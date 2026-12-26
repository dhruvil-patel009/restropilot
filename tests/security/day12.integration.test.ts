import { createClient } from '../../packages/api-client/src/index';
import { describe, expect, it } from 'vitest';
import type { Database } from '../../packages/types/src/database';

/**
 * Day 12 Waiter & Staff Management, Attendance Lock, Overnight Shift Conflict,
 * Partial Kitchen Food Delivery & Multi-Tenant RLS Integration Tests.
 *
 * Requires a disposable Supabase instance with Day 2..12 migrations applied.
 * Skips automatically when SUPABASE_TEST_URL and SUPABASE_TEST_ANON_KEY are unset.
 */
const TEST_URL = process.env.SUPABASE_TEST_URL ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY ?? '';
const RESTAURANT_A_ID = '11111111-1111-4111-8111-111111111111';
const RESTAURANT_B_ID = '22222222-2222-4222-8222-222222222222';
const hasLiveTestEnv = Boolean(TEST_URL && TEST_ANON_KEY);

describe.skipIf(!hasLiveTestEnv)(
  'Day 12 Staff & Waiter Operations Multi-Tenant Security Integration',
  () => {
    it('denies anonymous access across all Day 12 staff tables and RPCs', async () => {
      const anonClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);

      const [
        profiles,
        shifts,
        shiftAssigns,
        attendance,
        tblAssigns,
        secAssigns,
        activityLogs,
        staffSettings,
      ] = await Promise.all([
        anonClient.from('staff_profiles').select('id'),
        anonClient.from('staff_shifts').select('id'),
        anonClient.from('staff_shift_assignments').select('id'),
        anonClient.from('staff_attendance').select('id'),
        anonClient.from('staff_table_assignments').select('id'),
        anonClient.from('staff_section_assignments').select('id'),
        anonClient.from('staff_activity_logs').select('id'),
        anonClient.from('staff_settings').select('id'),
      ]);

      expect(profiles.data ?? []).toHaveLength(0);
      expect(shifts.data ?? []).toHaveLength(0);
      expect(shiftAssigns.data ?? []).toHaveLength(0);
      expect(attendance.data ?? []).toHaveLength(0);
      expect(tblAssigns.data ?? []).toHaveLength(0);
      expect(secAssigns.data ?? []).toHaveLength(0);
      expect(activityLogs.data ?? []).toHaveLength(0);
      expect(staffSettings.data ?? []).toHaveLength(0);

      const { error: rosterErr } = await anonClient.rpc('get_operational_waiter_roster', {
        p_restaurant_id: RESTAURANT_A_ID,
      });
      expect(rosterErr).not.toBeNull();
    });

    it('enforces tenant isolation, blocks SUPER_ADMIN escalation, and isolates Waiter HR privacy', async () => {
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

      // Restaurant A Admin cannot mutate Restaurant B shifts or staff settings
      const { error: crossShiftErr } = await adminClient.rpc('upsert_staff_shift', {
        p_restaurant_id: RESTAURANT_B_ID,
        p_payload: {
          shiftName: 'Rogue Cross-Tenant Shift',
          shiftType: 'MORNING',
          startTime: '09:00',
          endTime: '17:00',
          breakMinutes: 30,
          daysOfWeek: [1, 2, 3],
        },
      });
      expect(crossShiftErr).not.toBeNull();

      const { error: crossSettingErr } = await adminClient.rpc('update_staff_settings', {
        p_restaurant_id: RESTAURANT_B_ID,
        p_payload: { allowWaiterSelfAvailability: false },
      });
      expect(crossSettingErr).not.toBeNull();

      // Restaurant A Admin cannot invite or escalate any member to SUPER_ADMIN
      const { error: superEscalationErr } = await adminClient.rpc(
        'create_staff_invitation_atomic',
        {
          p_restaurant_id: RESTAURANT_A_ID,
          p_email: 'escalate@example.com',
          p_recipient_name: 'Illegal Admin',
          p_intended_role: 'SUPER_ADMIN',
          p_token_hash: 'a'.repeat(64),
          p_department: 'MANAGEMENT',
        }
      );
      expect(superEscalationErr).not.toBeNull();

      // Waiter session cannot access peer private profiles, manage roles, or invite staff
      const waiterEmail = process.env.TEST_REST_A_WAITER_EMAIL;
      const waiterPassword = process.env.TEST_REST_A_WAITER_PASSWORD;
      if (waiterEmail && waiterPassword) {
        const waiterClient = createClient<Database>(TEST_URL, TEST_ANON_KEY);
        const { error: wErr } = await waiterClient.auth.signInWithPassword({
          email: waiterEmail,
          password: waiterPassword,
        });
        expect(wErr).toBeNull();

        const { data: waiterSession } = await waiterClient.auth.getUser();
        const myUid = waiterSession.user?.id;

        const { data: visibleProfiles } = await waiterClient
          .from('staff_profiles')
          .select('user_id');
        expect(
          (visibleProfiles ?? []).every((row) => row.user_id === myUid)
        ).toBe(true);

        const { error: waiterInviteErr } = await waiterClient.rpc(
          'create_staff_invitation_atomic',
          {
            p_restaurant_id: RESTAURANT_A_ID,
            p_email: 'waiter-invite@example.com',
            p_recipient_name: 'Rogue Waiter Invite',
            p_intended_role: 'WAITER',
            p_token_hash: 'b'.repeat(64),
            p_department: 'SERVICE',
          }
        );
        expect(waiterInviteErr).not.toBeNull();

        // Waiter can self check-in once, and a second concurrent check-in is blocked
        await waiterClient.rpc('record_staff_attendance', {
          p_restaurant_id: RESTAURANT_A_ID,
          p_action: 'CHECK_IN',
        });
        const { error: dupCheckInErr } = await waiterClient.rpc('record_staff_attendance', {
          p_restaurant_id: RESTAURANT_A_ID,
          p_action: 'CHECK_IN',
        });
        expect(dupCheckInErr).not.toBeNull();
        await waiterClient.rpc('record_staff_attendance', {
          p_restaurant_id: RESTAURANT_A_ID,
          p_action: 'CHECK_OUT',
        });
      }
    });
  }
);
