import { describe, expect, it } from 'vitest';
import {
  buildPublicTableQrUrl,
  getSupabaseEnv,
  resolveAdminInvitationRedirectUrl,
  resolveCustomerAppBaseUrl,
} from './index';

describe('@restropilot/config environment validation', () => {
  it('handles missing environment variables gracefully', () => {
    const env = getSupabaseEnv({});
    expect(env.isConfigured).toBe(false);
    expect(env.validationErrors).toEqual([]);
    expect(env.appEnv).toBe('development');
  });

  it('supports VITE_SUPABASE_PUBLISHABLE_KEY', () => {
    const env = getSupabaseEnv({
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo_key',
    });
    expect(env.isConfigured).toBe(true);
    expect(env.publishableKey).toBe('sb_publishable_demo_key');
    expect(env.anonKey).toBe('sb_publishable_demo_key');
    expect(env.validationErrors).toEqual([]);
  });

  it('supports legacy VITE_SUPABASE_ANON_KEY fallback', () => {
    const env = getSupabaseEnv({
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'anon_demo_key',
    });
    expect(env.isConfigured).toBe(true);
    expect(env.publishableKey).toBe('anon_demo_key');
  });

  it('reports validation errors for malformed URL without throwing', () => {
    const env = getSupabaseEnv({
      VITE_SUPABASE_URL: 'not-a-valid-url',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo_key',
    });
    expect(env.isConfigured).toBe(false);
    expect(env.validationErrors.length).toBeGreaterThan(0);
  });

  it('rejects localhost QR URLs in production and builds opaque public QR links', () => {
    const prodMissing = resolveCustomerAppBaseUrl({ VITE_APP_ENV: 'production' });
    expect(prodMissing.isConfiguredForProduction).toBe(false);
    expect(prodMissing.error).toBeDefined();

    const prodLocalhost = resolveCustomerAppBaseUrl({
      VITE_APP_ENV: 'production',
      VITE_CUSTOMER_APP_URL: 'http://localhost:3004',
    });
    expect(prodLocalhost.isConfiguredForProduction).toBe(false);
    expect(() =>
      buildPublicTableQrUrl('opaque_token_32chars_placeholder', {
        VITE_APP_ENV: 'production',
        VITE_CUSTOMER_APP_URL: 'http://localhost:3004',
      })
    ).toThrow();

    const prodValid = buildPublicTableQrUrl('AbCdEfGhIjKlMnOpQrStUvWxYz123456', {
      VITE_APP_ENV: 'production',
      VITE_CUSTOMER_APP_URL: 'https://menu.restropilot.app/',
    });
    expect(prodValid).toBe('https://menu.restropilot.app/q/AbCdEfGhIjKlMnOpQrStUvWxYz123456');
  });

  it('resolves admin invitation redirect URLs for Vercel, localhost, and VITE_ADMIN_APP_URL', () => {
    expect(
      resolveAdminInvitationRedirectUrl({}, 'https://restropilot-superadmin.vercel.app')
    ).toBe('https://restropilot-admin.vercel.app/accept-invitation');

    expect(resolveAdminInvitationRedirectUrl({}, 'http://localhost:3004')).toBe(
      'http://localhost:3000/accept-invitation'
    );

    expect(
      resolveAdminInvitationRedirectUrl(
        {
          VITE_APP_ENV: 'production',
          VITE_ADMIN_APP_URL: 'https://admin.custom.app/',
        },
        'https://restropilot-superadmin.vercel.app'
      )
    ).toBe('https://admin.custom.app/accept-invitation');

    expect(
      resolveAdminInvitationRedirectUrl(
        {
          VITE_APP_ENV: 'production',
          VITE_ADMIN_APP_URL: 'http://localhost:3000',
        },
        'https://restropilot-superadmin.vercel.app'
      )
    ).toBe('https://restropilot-admin.vercel.app/accept-invitation');
  });
});
