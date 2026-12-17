import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@restropilot/ui';
import { RegisterRestaurantWizardPage } from './pages/RegisterRestaurantWizardPage';

vi.mock('./hooks/usePlatformData', () => ({
  useSubscriptionPlans: () => ({
    data: [
      {
        id: 'p1',
        planCode: 'STARTER',
        name: 'Starter',
        pricePaise: 149900,
        currency: 'INR',
        billingInterval: 'MONTHLY',
        maxTables: 10,
        maxStaff: 5,
        features: ['Basic menu'],
        isActive: true,
        createdAt: '',
        updatedAt: '',
      },
    ],
  }),
  usePlatformMutations: () => ({
    registerRestaurant: { isPending: false, mutateAsync: vi.fn() },
    resendInvitation: { isPending: false, mutateAsync: vi.fn() },
  }),
}));

describe('super-admin RegisterRestaurantWizardPage', () => {
  it('validates step 1 before advancing to step 2', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ThemeProvider defaultTheme="light">
            <RegisterRestaurantWizardPage />
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('Step 1 — Business Information')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
