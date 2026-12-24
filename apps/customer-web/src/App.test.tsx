import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@restropilot/ui';
import App from './App';
import * as QrLandingModule from './services/qrResolutionService';

describe('customer-web public menu & Day 8 QR resolution access', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders the digital menu publicly without requiring authentication', () => {
    render(
      <MemoryRouter>
        <ThemeProvider defaultTheme="light">
          <App />
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Paneer Tikka')).toBeInTheDocument();
    expect(screen.getByText('Table T-01')).toBeInTheDocument();
    expect(screen.queryByText(/sign in/i)).not.toBeInTheDocument();
  });

  it('renders valid branded table check-in on /q/:token without exposing operational status or secrets', async () => {
    vi.spyOn(QrLandingModule, 'resolvePublicQrToken').mockResolvedValueOnce({
      status: 'VALID',
      message: 'Welcome to Emerald Spice Kitchen',
      restaurant: {
        publicName: 'Emerald Spice Kitchen',
        tagline: 'Artisanal Regional Cuisine',
        logoUrl: null,
        primaryColor: '#065F46',
        accentColor: '#D97706',
        menuTheme: 'emerald',
      },
      table: {
        displayName: 'Table 04',
        tableCode: 'T04',
        floorName: 'Ground Floor',
        sectionName: 'AC Dining',
      },
    });

    render(
      <MemoryRouter initialEntries={['/q/AbCdEfGhIjKlMnOpQrStUvWxYz123456']}>
        <ThemeProvider defaultTheme="light">
          <App />
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Emerald Spice Kitchen' })).toBeInTheDocument();
    });

    expect(screen.getByText('Table 04')).toBeInTheDocument();
    expect(screen.getByText('Ground Floor · AC Dining')).toBeInTheDocument();
    expect(screen.queryByText(/admin/i)).not.toBeInTheDocument();
  });

  it('handles regenerated or invalid QR tokens gracefully without leaking tenant data', async () => {
    vi.spyOn(QrLandingModule, 'resolvePublicQrToken').mockResolvedValueOnce({
      status: 'REGENERATED',
      message: 'This table QR code has been replaced with a newer card.',
    });

    render(
      <MemoryRouter initialEntries={['/q/old_invalidated_token_32characters_01']}>
        <ThemeProvider defaultTheme="light">
          <App />
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Updated QR Card Required' })).toBeInTheDocument();
    });

    expect(screen.getByText(/replaced with a newer card/i)).toBeInTheDocument();
  });
});
