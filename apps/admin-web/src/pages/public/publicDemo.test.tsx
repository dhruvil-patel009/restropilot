import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BUSINESS_INFO, buildWhatsAppUrl } from '@restropilot/config';
import { ThemeProvider } from '@restropilot/ui';
import { HomePage } from './HomePage';

describe('RestroPilot Public Website & Official Contact Config', () => {
  it('uses official RestroPilot contact details with no dummy placeholders', () => {
    expect(BUSINESS_INFO.phone).toBe('+91 9428771385');
    expect(BUSINESS_INFO.email).toBe('restropilot.official@gmail.com');
    expect(buildWhatsAppUrl()).toContain('https://wa.me/919428771385');
  });

  it('renders homepage hero, official beta badge, and Book Free Demo CTA', () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/']}>
          <HomePage />
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(screen.getByText(/NOW LIVE — OFFICIAL BETA/i)).toBeInTheDocument();
    expect(screen.getAllByText(/One Platform\./i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /Book Free Demo/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /Start 7-Day Free Trial/i }).length).toBeGreaterThan(0);
  });

  it('automatically opens Live Demo Booking modal when /?bookDemo=true is visited', () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/?bookDemo=true']}>
          <HomePage />
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(screen.getByText(/Book Your Free Live Demo/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Request My Free Demo/i })).toBeInTheDocument();
  });
});
