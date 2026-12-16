import { Route, Routes } from 'react-router-dom';
import { Building, CreditCard, ShieldCheck, Users } from 'lucide-react';
import { BRAND, getSupabaseEnv } from '@restropilot/config';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  ThemeToggle,
} from '@restropilot/ui';

function SuperAdminWelcomePage() {
  const supabaseEnv = getSupabaseEnv(import.meta.env);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-64 flex-col bg-sidebar p-5 text-sidebar-foreground md:flex">
        <div className="flex items-center gap-2.5 border-b border-white/10 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight">{BRAND.name}</p>
            <p className="text-xs text-emerald-200/80">Platform Control</p>
          </div>
        </div>

        <div className="mt-6 space-y-2 text-xs text-emerald-100/80">
          <p className="font-semibold uppercase tracking-wider text-emerald-300">Scope</p>
          <p>Multi-tenant onboarding, subscriptions, and platform governance.</p>
        </div>
      </aside>

      <main className="flex-1 p-6 sm:p-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <PageHeader
            title="Restaurant Platform Management"
            description={`${BRAND.name} Super Admin — ${BRAND.tagline}`}
            badge={<Badge variant="warning">Day 1 — Project Foundation</Badge>}
            actions={<ThemeToggle />}
          />

          <Card>
            <CardHeader>
              <CardTitle>Platform Status</CardTitle>
              <CardDescription>Super Admin Console (Port 3004)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Supabase Client</span>
                <Badge variant={supabaseEnv.isConfigured ? 'success' : 'outline'}>
                  {supabaseEnv.isConfigured ? 'Configured' : 'Not configured (Day 1)'}
                </Badge>
              </div>
              <div className="grid gap-2 pt-2 sm:grid-cols-3">
                <div className="rounded-md border p-3">
                  <Building className="mb-1.5 h-4 w-4 text-primary" aria-hidden="true" />
                  <p className="font-medium">Tenant Registry</p>
                  <p className="text-xs text-muted-foreground">Planned Day 2+</p>
                </div>
                <div className="rounded-md border p-3">
                  <CreditCard className="mb-1.5 h-4 w-4 text-primary" aria-hidden="true" />
                  <p className="font-medium">Subscriptions</p>
                  <p className="text-xs text-muted-foreground">Planned Day 24+</p>
                </div>
                <div className="rounded-md border p-3">
                  <Users className="mb-1.5 h-4 w-4 text-primary" aria-hidden="true" />
                  <p className="font-medium">Admin Invites</p>
                  <p className="text-xs text-muted-foreground">Planned Day 2+</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <EmptyState
            title="No tenant restaurants registered yet"
            description="Restaurant onboarding, subscription plans, and platform support tools will be implemented in later phases."
          />
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<SuperAdminWelcomePage />} />
    </Routes>
  );
}
