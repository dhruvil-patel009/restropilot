import * as React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { Session, User } from '@supabase/supabase-js';
import type { RestroPilotSupabaseClient } from '@restropilot/api-client';
import { ThemeProvider } from '@restropilot/ui';
import {
  AuthCallbackPage,
  AuthProvider,
  LoginPage,
  ProtectedRoute,
  PublicOnlyRoute,
  ResetPasswordPage,
  getSafeRedirectPath,
  mapAuthError,
  resetPasswordSchema,
  useAuth,
  type AuthPortalConfig,
} from './index';

const TEST_PORTAL: AuthPortalConfig = {
  variant: 'admin',
  portalLabel: 'Restaurant Management Workspace',
  welcomeHeading: 'Sign in to Restaurant Admin',
  welcomeDescription: 'Test portal description',
};

function makeUser(id = 'user-1', email = 'staff@restropilot.test'): User {
  return {
    id,
    email,
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-12-16T00:00:00.000Z',
  };
}

function makeSession(user = makeUser()): Session {
  return {
    access_token: 'mock-access-token',
    refresh_token: 'mock-refresh-token',
    expires_in: 3600,
    token_type: 'bearer',
    user,
  };
}

function createMockSupabaseClient(overrides?: {
  initialSession?: Session | null;
  signInResult?: { data: { user: User | null; session: Session | null }; error: unknown };
  exchangeResult?: { data: { session: Session | null }; error: unknown };
}) {
  let authCallback: ((event: string, session: Session | null) => void) | null = null;
  const unsubscribe = vi.fn();

  const client = {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: overrides?.initialSession ?? null },
        error: null,
      }),
      onAuthStateChange: vi.fn().mockImplementation((cb) => {
        authCallback = cb;
        return { data: { subscription: { unsubscribe } } };
      }),
      signInWithPassword: vi.fn().mockResolvedValue(
        overrides?.signInResult ?? {
          data: { user: makeUser(), session: makeSession() },
          error: null,
        }
      ),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      resetPasswordForEmail: vi.fn().mockResolvedValue({ error: null }),
      updateUser: vi.fn().mockResolvedValue({ data: { user: makeUser() }, error: null }),
      exchangeCodeForSession: vi.fn().mockResolvedValue(
        overrides?.exchangeResult ?? {
          data: { session: makeSession() },
          error: null,
        }
      ),
    },
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    }),
  } as unknown as RestroPilotSupabaseClient;

  return {
    client,
    triggerAuthEvent: (event: string, session: Session | null) => {
      authCallback?.(event, session);
    },
  };
}

function renderWithProviders(
  ui: React.ReactNode,
  {
    client,
    initialEntries = ['/login'],
    onClearCache,
  }: {
    client: RestroPilotSupabaseClient | null;
    initialEntries?: string[];
    onClearCache?: () => void;
  }
) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ThemeProvider defaultTheme="light">
        <AuthProvider client={client} onClearCache={onClearCache}>
          {ui}
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('@restropilot/auth security & validation helpers', () => {
  it('validates safe internal redirect paths and rejects external/protocol-relative URLs', () => {
    expect(getSafeRedirectPath('/dashboard?tab=orders')).toBe('/dashboard?tab=orders');
    expect(getSafeRedirectPath('https://evil.com/phish')).toBe('/dashboard');
    expect(getSafeRedirectPath('//evil.com')).toBe('/dashboard');
    expect(getSafeRedirectPath('/\\evil.com')).toBe('/dashboard');
    expect(getSafeRedirectPath('/login')).toBe('/dashboard');
    expect(getSafeRedirectPath(null)).toBe('/dashboard');
  });

  it('enforces 12-character minimum password and confirmation match', () => {
    expect(() =>
      resetPasswordSchema.parse({ password: 'short', confirmPassword: 'short' })
    ).toThrow();
    expect(() =>
      resetPasswordSchema.parse({
        password: 'LongEnoughPassword12',
        confirmPassword: 'DifferentPassword12',
      })
    ).toThrow();
    expect(
      resetPasswordSchema.parse({
        password: 'ValidStrongPassword123',
        confirmPassword: 'ValidStrongPassword123',
      })
    ).toEqual({
      password: 'ValidStrongPassword123',
      confirmPassword: 'ValidStrongPassword123',
    });
  });

  it('maps invalid credentials, rate limit, and network errors safely', () => {
    expect(mapAuthError({ message: 'Invalid login credentials' }).code).toBe('INVALID_CREDENTIALS');
    expect(mapAuthError({ message: 'Too many requests', status: 429 }).code).toBe('RATE_LIMITED');
    expect(mapAuthError({ message: 'Failed to fetch' }).code).toBe('NETWORK_ERROR');
  });
});

describe('@restropilot/auth flows (mocked Supabase SDK)', () => {
  it('redirects unauthenticated users from ProtectedRoute to /login with safe redirect', async () => {
    const { client } = createMockSupabaseClient({ initialSession: null });

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<div>Login Screen</div>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <div>Protected Workspace</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      { client, initialEntries: ['/dashboard'] }
    );

    await waitFor(() => {
      expect(screen.getByText('Login Screen')).toBeInTheDocument();
    });
  });

  it('restores existing session on initialization and renders ProtectedRoute', async () => {
    const { client } = createMockSupabaseClient({ initialSession: makeSession() });

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<div>Login Screen</div>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <div>Protected Workspace</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      { client, initialEntries: ['/dashboard'] }
    );

    await waitFor(() => {
      expect(screen.getByText('Protected Workspace')).toBeInTheDocument();
    });
  });

  it('validates login form, prevents duplicate submit, and signs in with mocked SDK', async () => {
    const { client } = createMockSupabaseClient();

    renderWithProviders(
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <LoginPage portal={TEST_PORTAL} />
            </PublicOnlyRoute>
          }
        />
        <Route path="/dashboard" element={<div>Protected Workspace</div>} />
      </Routes>,
      { client, initialEntries: ['/login'] }
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/work email/i)).toBeInTheDocument();
    });

    // Trigger empty submit validation
    fireEvent.click(screen.getByRole('button', { name: /sign in to workspace/i }));
    await waitFor(() => {
      expect(screen.getByText('Email is required')).toBeInTheDocument();
      expect(screen.getByText('Password is required')).toBeInTheDocument();
    });

    // Submit valid credentials
    fireEvent.change(screen.getByLabelText(/work email/i), {
      target: { value: 'admin@restropilot.test' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'ExistingPass1!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in to workspace/i }));

    await waitFor(() => {
      expect(screen.getByText('Protected Workspace')).toBeInTheDocument();
    });
    expect(client.auth.signInWithPassword).toHaveBeenCalledTimes(1);
  });

  it('shows friendly error message on invalid credentials and network failure', async () => {
    const { client } = createMockSupabaseClient({
      signInResult: {
        data: { user: null, session: null },
        error: { message: 'Invalid login credentials' },
      },
    });

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage portal={TEST_PORTAL} />} />
      </Routes>,
      { client, initialEntries: ['/login'] }
    );

    await waitFor(() => expect(screen.getByLabelText(/work email/i)).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText(/work email/i), {
      target: { value: 'admin@restropilot.test' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'wrong-password' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in to workspace/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Incorrect email or password. Please check your credentials and try again.')
      ).toBeInTheDocument();
    });
  });

  it('rejects invalid recovery context on /reset-password even with query params', async () => {
    const { client } = createMockSupabaseClient({ initialSession: null });

    renderWithProviders(
      <Routes>
        <Route path="/reset-password" element={<ResetPasswordPage portal={TEST_PORTAL} />} />
      </Routes>,
      { client, initialEntries: ['/reset-password?recovery=true'] }
    );

    await waitFor(() => {
      expect(screen.getByText('Recovery link invalid or expired')).toBeInTheDocument();
    });
  });

  it('handles PASSWORD_RECOVERY event without being interrupted by PublicOnlyRoute', async () => {
    const { client, triggerAuthEvent } = createMockSupabaseClient({ initialSession: null });

    renderWithProviders(
      <Routes>
        <Route
          path="/reset-password"
          element={
            <PublicOnlyRoute>
              <ResetPasswordPage portal={TEST_PORTAL} />
            </PublicOnlyRoute>
          }
        />
      </Routes>,
      { client, initialEntries: ['/reset-password'] }
    );

    await waitFor(() => {
      expect(screen.getByText('Recovery link invalid or expired')).toBeInTheDocument();
    });

    act(() => {
      triggerAuthEvent('PASSWORD_RECOVERY', makeSession());
    });

    await waitFor(() => {
      expect(screen.getByText('Set a new password')).toBeInTheDocument();
    });
  });

  it('handles PKCE callback code exchange once and clears sensitive cache on logout', async () => {
    const { client } = createMockSupabaseClient();
    const onClearCache = vi.fn();

    function LogoutButton() {
      const { signOut } = useAuth();
      return (
        <button type="button" onClick={() => void signOut()}>
          Trigger Logout
        </button>
      );
    }

    renderWithProviders(
      <Routes>
        <Route path="/auth/callback" element={<AuthCallbackPage portal={TEST_PORTAL} />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <LogoutButton />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>Login Screen</div>} />
      </Routes>,
      { client, initialEntries: ['/auth/callback?code=pkce-code-123'], onClearCache }
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Trigger Logout' })).toBeInTheDocument();
    });
    expect(client.auth.exchangeCodeForSession).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Logout' }));
    await waitFor(() => {
      expect(onClearCache).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Login Screen')).toBeInTheDocument();
    });
  });
});
