import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '@restropilot/ui';
import App from './App';

describe('customer-web public menu access', () => {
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
});
