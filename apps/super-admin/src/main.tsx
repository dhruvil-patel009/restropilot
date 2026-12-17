import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { AuthProvider, TenantProvider } from '@restropilot/auth';
import { getSupabaseEnv } from '@restropilot/config';
import { ThemeProvider } from '@restropilot/ui';
import App from './App';
import './index.css';

const queryClient = new QueryClient();
const supabaseClient = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));

const clearPlatformQueries = () => {
  void queryClient.cancelQueries();
  queryClient.clear();
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeProvider defaultTheme="light" storageKey="restropilot-super-admin-theme">
          <AuthProvider client={supabaseClient} onClearCache={clearPlatformQueries}>
            <TenantProvider client={supabaseClient} onTenantChange={clearPlatformQueries}>
              <App />
            </TenantProvider>
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);
