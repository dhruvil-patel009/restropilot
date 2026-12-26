import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { AuthProvider, TenantProvider } from '@restropilot/auth';
import { getSupabaseEnv } from '@restropilot/config';
import type { UserRole } from '@restropilot/types';
import { ThemeProvider } from '@restropilot/ui';
import App from './App';
import './index.css';

const queryClient = new QueryClient();
const supabaseClient = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
export const KITCHEN_APP_ROLES: readonly UserRole[] = [
  'KITCHEN_STAFF',
  'MANAGER',
  'RESTAURANT_ADMIN',
];

const clearKitchenQueries = () => {
  void queryClient.cancelQueries();
  queryClient.clear();
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeProvider defaultTheme="dark" storageKey="restropilot-kds-theme">
          <AuthProvider client={supabaseClient} onClearCache={clearKitchenQueries}>
            <TenantProvider
              client={supabaseClient}
              allowedRoles={KITCHEN_APP_ROLES}
              onTenantChange={clearKitchenQueries}
            >
              <App />
            </TenantProvider>
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);
