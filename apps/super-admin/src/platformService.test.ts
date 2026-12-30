import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@restropilot/api-client', () => ({
  createRestroPilotSupabaseClient: () => ({
    auth: {
      getSession: async () => ({
        data: { session: { access_token: 'test-es256-jwt' } },
      }),
    },
  }),
}));

vi.mock('@restropilot/config', async () => {
  const actual = await vi.importActual<typeof import('@restropilot/config')>('@restropilot/config');
  return {
    ...actual,
    getSupabaseEnv: () => ({
      url: 'https://demo.supabase.co',
      publishableKey: 'sb_publishable_demo',
      anonKey: 'sb_publishable_demo',
      appEnv: 'production',
      isConfigured: true,
      validationErrors: [],
    }),
  };
});

import { registerRestaurant, resendInvitation } from './services/platformService';

describe('super-admin platformService Edge Function invocations', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends invitationRedirectUrl on registerRestaurant and resendInvitation', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            restaurantId: 'rest-1',
            subscriptionId: 'sub-1',
            invitationId: 'inv-1',
            deliveryStatus: 'SENT',
            deliveryError: null,
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('window', { location: { origin: 'https://restropilot-superadmin.vercel.app' } });

    await registerRestaurant({
      name: 'Spice Villa',
      slug: 'spice-villa',
      businessType: 'Casual Dining',
      contactName: 'Aarav Patel',
      contactEmail: 'owner@spicevilla.test',
      contactPhone: '+919876543210',
      addressLine: '12 MG Road',
      city: 'Ahmedabad',
      state: 'Gujarat',
      postalCode: '380001',
      country: 'India',
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      gstin: '',
      adminName: 'Aarav Patel',
      adminEmail: 'owner@spicevilla.test',
      planCode: 'STARTER',
      trialDays: 14,
      idempotencyKey: 'idem-key-123456',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as { invitationRedirectUrl?: string };
    expect(body.invitationRedirectUrl).toBe('https://restropilot-admin.vercel.app/accept-invitation');

    await resendInvitation('inv-1');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, resendInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    const resendBody = JSON.parse(String(resendInit.body)) as { invitationRedirectUrl?: string };
    expect(resendBody.invitationRedirectUrl).toBe(
      'https://restropilot-admin.vercel.app/accept-invitation'
    );
  });

  it('surfaces readable errors for CORS/network blocks and non-JSON gateway responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(resendInvitation('inv-1')).rejects.toThrow(/Verify CORS and network connectivity/i);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 }))
    );
    await expect(resendInvitation('inv-1')).rejects.toThrow(/Edge Function resend-invitation failed \(502\)/);
  });
});
